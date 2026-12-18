import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { createCombatState } from '../src/game/combat.ts';
import { GAME_EVENTS_MAP } from '../src/game/data/events.ts';
import {
  applyAiImproviseOutcome, attemptCombatRetreat, createInventoryItem, evaluateChoiceAvailability,
  finalizeDeathCheck, moveToMapNode, performCombatAttack, performCombatSpell, persistRunAndWorld,
  resolveEventChoice, selectNextEventForNode,
} from '../src/game/engine.ts';
import { computeDeterministicImproviseOutcome, VALID_MATCHED_ACTIONS } from '../src/game/sharedCatalog.ts';
import { loadStorageSnapshot, RUN_STORAGE_KEY, saveWorldHistory, WORLD_STORAGE_KEY } from '../src/game/storage.ts';
import { countItem, deathCause, fixedRoll, move, newSession, type Session } from './v011-fixtures.ts';

// 每个场景使用独立的内存存档，同时覆盖真实 JSON 编解码和双信封提交。
beforeEach((context) => {
  assert.ok('after' in context);
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const records = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => records.get(key) ?? null,
      setItem: (key: string, value: string) => records.set(key, value),
      removeItem: (key: string) => records.delete(key),
    },
  });
  context.after(() => {
    if (prior) Object.defineProperty(globalThis, 'localStorage', prior);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
});

function reload(): Session {
  const snap = loadStorageSnapshot();
  assert.equal(snap.status, 'OK');
  assert.ok(snap.activeRun);
  return { state: snap.activeRun, world: snap.world };
}

function roundTrip({ state, world }: Session): Session {
  const saved = persistRunAndWorld(state, world);
  assert.ok(saved.ok, saved.reason);
  return reload();
}

function choose({ state, world }: Session, id: string, roll = fixedRoll) {
  return resolveEventChoice(state, world, id, roll);
}

const thicket = 'event_forage_thicket_multi';
const pick = 'pick_berries_bundle';
const rift = 'main_rift_monolith';
const survey = 'decipher_high_sanity';

function forage() {
  const start = choose(newSession(), 'search_cold_ash', () => 0.75);
  assert.equal(start.state.currentEventId, thicket);
  return start;
}

test('C-01 连点、保存重载、离开后折返同一节点都不刷新领取资格', () => {
  const first = choose(forage(), pick);
  assert.equal(first.state.multiEventPickedChoiceIds.includes(pick), true);
  assert.deepEqual(choose(first, pick).state, first.state);
  const saved = roundTrip(first);
  assert.deepEqual(choose(saved, pick).state, saved.state);
  const left = choose(saved, 'leave_thicket');
  assert.notEqual(left.state.currentEventId, thicket);
  const away = move(left, 'pine_trail');
  const back = moveToMapNode(away.state, away.world, 'camp_edge', () => 0.78);
  assert.equal(back.state.currentEventId, thicket);
  assert.ok(evaluateChoiceAvailability(GAME_EVENTS_MAP[thicket].choices[0], back.state).disabledReason);
  assert.deepEqual(choose(back, pick).state, back.state);
  assert.equal(choose(back, 'dig_roots_fungi').state.turn, back.state.turn + 1);
  const otherNode = { ...away, state: { ...away.state, currentEventId: thicket } };
  assert.equal(choose(otherNode, pick).state.turn, away.state.turn + 1);
  const fresh = forage();
  assert.equal(choose(fresh, pick).state.turn, fresh.state.turn + 1);
});

test('C-01 黑浆果不接受过期点击，随机池排除已领及付不起的选项', () => {
  const first = choose(forage(), pick);
  first.state.statuses.randomizeNextChoice = true;
  first.state.stamina = 8; // 已采莓，挖掘需 9，花需 10，只能离开
  const saved = roundTrip(first);
  assert.deepEqual(choose(saved, pick, () => 0).state, saved.state);
  assert.deepEqual(choose(saved, 'dig_roots_fungi', () => 0).state, saved.state);
  assert.deepEqual(choose(saved, 'unknown', () => 0).state, saved.state);
  const left = choose(saved, 'leave_thicket', () => 0);
  assert.equal(left.state.stamina, 5);
  assert.equal(left.state.statuses.randomizeNextChoice, false);
  assert.deepEqual(left.state.inventory, first.state.inventory);
});

test('C-01 旧存档的本次已选列表迁移后离场重进仍不可再领', () => {
  const first = choose(forage(), pick);
  const legacy = { ...first.state, eventRewardClaims: undefined, completedUniqueEvents: undefined };
  localStorage.setItem(RUN_STORAGE_KEY, JSON.stringify(legacy));
  localStorage.setItem(WORLD_STORAGE_KEY, JSON.stringify(first.world));
  const saved = roundTrip(reload());
  const left = choose(saved, 'leave_thicket');
  const returned = { ...left, state: { ...left.state, currentEventId: thicket } };
  assert.deepEqual(choose(returned, pick).state, returned.state);
});

test('C-01 领取记录不能在同一周目倒退，显式重开有独立领取资格', () => {
  const saved = roundTrip(choose(forage(), pick));
  const cleared = { ...saved.state, eventRewardClaims: {}, multiEventPickedChoiceIds: [] };
  assert.equal(persistRunAndWorld(cleared, saved.world).ok, false);
  const next = newSession('exiled_hunter', saved.world);
  assert.ok(persistRunAndWorld(next.state, next.world, {
    mode: 'RESTART', expectedReplacedRunId: saved.state.runId,
  }).ok);
  const open = choose(reload(), 'search_cold_ash', () => 0.75);
  assert.equal(roundTrip(choose(open, pick)).state.turn, open.state.turn + 1);
});

test('C-01 写入中断不吞掉奖励，重试后过期的第二次提交不能再次发奖', () => {
  const saved = roundTrip(forage());
  const first = choose(saved, pick);
  const original = localStorage.setItem;
  localStorage.setItem = (key, value) => {
    if (key === WORLD_STORAGE_KEY) throw new Error('模拟世界写入中断');
    original(key, value);
  };
  try {
    assert.equal(persistRunAndWorld(first.state, first.world).reason, 'WRITE_FAILED');
  } finally {
    localStorage.setItem = original;
  }
  assert.deepEqual(reload(), saved);
  const again = roundTrip(choose(reload(), pick));
  assert.equal(persistRunAndWorld(first.state, first.world).reason, 'VERSION_CONFLICT');
  assert.deepEqual(reload(), again);
  assert.deepEqual(choose(again, pick).state, again.state);
});

test('C-01 随机结算只登记实际抽中的选项，三个采集选项各可领取一次', () => {
  const start = forage();
  start.state.statuses.randomizeNextChoice = true;
  let result = roundTrip(choose(start, 'leave_thicket', () => 0));
  assert.deepEqual(result.state.multiEventPickedChoiceIds, [pick]);
  for (const id of ['gather_wild_bloom', 'dig_roots_fungi']) {
    const before = result.state.turn;
    result = roundTrip(choose(result, id));
    assert.equal(result.state.turn, before + 1);
    assert.deepEqual(choose(result, id).state, result.state);
  }
  assert.notEqual(choose(result, 'leave_thicket').state.currentEventId, thicket);
});

const action = {
  narrative: '观察周围', riskTier: 'low' as const, staminaCost: 5, hpDelta: 0,
  goldDelta: 999, grantedFlag: null, worldEchoNote: null, advanceTurn: true,
};

test('C-02 所有自由行动和风险档均无独立金币来源，旧响应也不能发金', () => {
  const { state, world } = newSession();
  for (const matched_action of VALID_MATCHED_ACTIONS) {
    for (const risk_tier of ['low', 'medium', 'high', 'absurd'] as const) {
      const delta = computeDeterministicImproviseOutcome({
        rawInput: '观察周围', realInventoryIds: [], weather: state.weather,
        baseCombat: state.baseCombat, wildsCall: state.wildsCall,
        ai: { matched_action, risk_tier, is_valid_attempt: true, used_item_ids: [],
          granted_flag: null, world_echo_note: null, short_narrative: '观察周围' },
      });
      assert.equal(delta.goldDelta, 0);
    }
  }
  const result = roundTrip(applyAiImproviseOutcome(state, world, action, fixedRoll));
  assert.equal(result.state.turn, state.turn + 1);
  assert.equal(result.state.gold, state.gold);
  assert.ok(!result.state.lastOutcome?.badges.some(b => b.kind === 'gold'));
});

test('C-02 先验实际体力成本，拒绝时无状态变化，恰好足额及既有减免正常生效', () => {
  const { state, world } = newSession();
  state.stamina = 4;
  const before = structuredClone({ state, world });
  const refused = applyAiImproviseOutcome(state, world, { ...action, hpDelta: -2 }, () => assert.fail('不得抽取事件'));
  assert.deepEqual({ state: refused.state, world: refused.world }, before);
  const exact = applyAiImproviseOutcome({ ...state, stamina: 5 }, world, action, fixedRoll);
  assert.equal(exact.state.stamina, 0);
  assert.equal(exact.state.turn, state.turn + 1);
  state.modifiers = [{ id: 'nimble', kind: 'blessing', remainingActions: 2 }];
  assert.equal(applyAiImproviseOutcome(state, world, action, fixedRoll).state.stamina, 0);
  state.modifiers = [];
  state.stamina = 0;
  state.flowerLanguage.inversionActionsLeft = 1;
  const inverted = applyAiImproviseOutcome(state, world, action, fixedRoll);
  assert.equal(inverted.state.stamina, 5);
  assert.equal(inverted.state.flowerLanguage.inversionActionsLeft, 0);
  assert.equal(inverted.state.gold, state.gold);
});

// 控制敌方仅剩 1 点生命，使物攻、施法、撤退和非战斗入口到达同一未见主线。
for (const route of ['物攻取胜', '法术取胜', '撤退', '自由行动', '普通选择', '地图移动']) {
  test('H-05 ' + route + '进入界碑时只登记已见，成功后所有分支共享一次领取', () => {
    const { state, world } = newSession('amnesiac_scholar');
    state.currentNodeId = 'whisper_rift';
    state.currentEventId = 'event_traveler_rest_fire';
    state.wildsCall = 48;
    const fight = createCombatState('wild_boar', state).nextState;
    fight.combat!.enemyHp = 1;
    const enter = () => {
      switch (route) {
        case '物攻取胜': return performCombatAttack(fight, world, fixedRoll);
        case '法术取胜': return performCombatSpell(fight, world, 'ember_bolt', fixedRoll);
        case '撤退': return attemptCombatRetreat(fight, world, fixedRoll);
        case '自由行动': return applyAiImproviseOutcome(state, world, action, fixedRoll);
        case '普通选择': return choose({ state, world }, 'warm_hands_no_sleep');
        default: return move({ state: { ...state, currentNodeId: 'fungal_bog' }, world }, 'whisper_rift');
      }
    };
    const found = roundTrip(enter());
    assert.equal(found.state.currentEventId, rift);
    assert.ok(found.state.seenUniqueEvents.includes(rift));
    assert.ok(!found.state.completedUniqueEvents.includes(rift));
    assert.equal(found.state.eventRewardClaims[rift], undefined);
    const tired = { ...found, state: { ...found.state, stamina: 7 } };
    assert.deepEqual(choose(tired, survey).state, tired.state);
    const after = roundTrip(choose(found, survey));
    assert.ok(after.state.completedUniqueEvents.includes(rift));
    assert.equal(after.state.eventRewardClaims[rift], survey);
    assert.equal(countItem(after.state, 'cracked_compass'), 1);
    assert.notEqual(after.state.currentEventId, rift);
    assert.deepEqual(choose(after, survey).state, after.state);
    for (const choice of GAME_EVENTS_MAP[rift].choices) {
      const replay = { ...after.state, currentEventId: rift, sanity: choice.id === 'listen_low_sanity' ? 30 : 80 };
      assert.deepEqual(resolveEventChoice(replay, after.world, choice.id, fixedRoll).state, replay);
    }
    const back = move(move(after, 'fungal_bog'), 'whisper_rift');
    assert.notEqual(back.state.currentEventId, rift);
    assert.equal(countItem(back.state, 'enhance_stone'), 0);
    assert.deepEqual(performCombatAttack(after.state, after.world, fixedRoll).state, after.state);
  });
}

test('H-05 有限来源的 6 金正常发放，丢失已见标记也不能再次抽中或领奖', () => {
  const start = newSession();
  start.state.currentNodeId = 'whisper_rift';
  start.state.currentEventId = rift;
  const reward = choose(start, 'carve_mark_continue');
  assert.equal(reward.state.gold, start.state.gold + 6);
  const stale = { ...reward.state, seenUniqueEvents: [] };
  assert.notEqual(selectNextEventForNode(stale, reward.world, 'whisper_rift', () => 0).eventId, rift);
  const replay = { ...stale, currentEventId: rift, completedUniqueEvents: [] };
  assert.deepEqual(resolveEventChoice(replay, reward.world, survey, fixedRoll).state, replay);
});

test('H-05 低理智分支随机领奖后，重载及另一选项的过期提交都不能二次结算', () => {
  const start = newSession();
  start.state.currentNodeId = 'whisper_rift';
  start.state.currentEventId = rift;
  start.state.sanity = 40;
  start.state.statuses.randomizeNextChoice = true;
  const before = roundTrip(start);
  const other = choose(before, 'carve_mark_continue', fixedRoll);
  const got = roundTrip(choose(before, 'carve_mark_continue', () => 0));
  assert.equal(got.state.eventRewardClaims[rift], 'listen_low_sanity');
  assert.equal(countItem(got.state, 'altar_relic'), 1);
  assert.ok(got.state.knownSpells.includes('abyssal_gaze'));
  assert.equal(got.state.gold, start.state.gold);
  assert.equal(persistRunAndWorld(other.state, other.world).reason, 'VERSION_CONFLICT');
  assert.deepEqual(reload(), got);
});

test('H-08 死亡、跨代、重载及再次死亡均保留相同实例，遗体只领取一次', () => {
  const hunter = move(newSession(), 'pine_trail');
  const spear = { ...createInventoryItem('hunter_spear'), durability: 1, enhanceLevel: 2, uses: 13,
    affixes: [{ source: 'test', value: 4 }] };
  const cane = { ...createInventoryItem('sugarcane', 1, fixedRoll), charges: 1 };
  const originals = structuredClone([spear, cane]);
  hunter.state.inventory = [spear, cane];
  const dead = finalizeDeathCheck({ ...hunter.state, hp: 0 }, hunter.world, deathCause, fixedRoll);
  spear.affixes[0].value = 99;
  assert.ok(persistRunAndWorld(dead.state, dead.world).ok);
  const heir = move(newSession('amnesiac_scholar', loadStorageSnapshot().world), 'pine_trail');
  heir.state.statuses.replaceNextFoodWithEternal = true;
  const before = roundTrip(heir);
  const taken = roundTrip(choose(before, 'loot_corpse_pack'));
  for (const item of originals) {
    assert.deepEqual(taken.state.inventory.filter(i => i.instanceId === item.instanceId), [item]);
  }
  assert.equal(taken.state.statuses.replaceNextFoodWithEternal, true);
  assert.equal(taken.world.corpses[0].looted, true);
  assert.equal(persistRunAndWorld(choose(before, 'loot_corpse_pack').state, before.world).ok, false);
  const back = move(move(taken, 'camp_edge'), 'pine_trail');
  assert.notEqual(back.state.currentEventId, 'history_unknown_corpse');
  assert.equal(countItem(back.state, 'hunter_spear'), 1);
  const again = finalizeDeathCheck({ ...back.state, hp: 0,
    inventory: back.state.inventory.filter(i => i.itemId === 'hunter_spear') }, back.world, deathCause, fixedRoll);
  assert.ok(persistRunAndWorld(again.state, again.world).ok);
  const third = move(newSession('amnesiac_scholar', loadStorageSnapshot().world), 'pine_trail');
  const last = roundTrip(choose(third, 'loot_corpse_pack'));
  assert.deepEqual(last.state.inventory.filter(i => i.itemId === 'hunter_spear'), [originals[0]]);
});

test('H-08 旧裸档只有物品 ID，明确标记重建，读档后不重复生成', () => {
  const session = newSession('amnesiac_scholar');
  session.world.generation = session.state.generation = 2;
  session.world.corpses = [{ id: 'old', nodeId: 'pine_trail', generation: 1, originName: session.state.origin.name,
    causeOfDeath: deathCause, items: ['hunter_spear'], looted: false }];
  localStorage.setItem(WORLD_STORAGE_KEY, JSON.stringify(session.world));
  localStorage.setItem(RUN_STORAGE_KEY, JSON.stringify(session.state));
  const found = move(reload(), 'pine_trail');
  const taken = roundTrip(choose(found, 'loot_corpse_pack'));
  const spear = taken.state.inventory.find(i => i.itemId === 'hunter_spear');
  assert.equal(spear?.legacyRecreated, true);
  assert.ok(taken.state.lastOutcome?.badges.some(b => b.label.zh.includes('重建')));
  const back = move(move(reload(), 'camp_edge'), 'pine_trail');
  assert.equal(countItem(back.state, 'hunter_spear'), 1);
  assert.equal(back.world.corpses[0].looted, true);
});

test('H-08 拒绝改写已提交的实例或用背包已有的同 ID 实例重复搜刮', () => {
  const hunter = move(newSession(), 'pine_trail');
  const spear = createInventoryItem('hunter_spear');
  const dead = finalizeDeathCheck({ ...hunter.state, inventory: [spear], hp: 0 }, hunter.world, deathCause, fixedRoll);
  assert.ok(persistRunAndWorld(dead.state, dead.world).ok);
  const found = move(newSession('amnesiac_scholar', loadStorageSnapshot().world), 'pine_trail');
  const altered = structuredClone(found.world);
  altered.corpses[0].items = [{ ...spear, enhanceLevel: 3 }];
  assert.equal(persistRunAndWorld(found.state, altered).ok, false);
  assert.equal(saveWorldHistory(altered).ok, false);
  altered.corpses[0].items = [{ ...spear, durability: undefined }];
  assert.equal(persistRunAndWorld(found.state, altered).reason, 'INVALID_STATE');
  assert.deepEqual(loadStorageSnapshot().world.corpses[0].items, [spear]);
  found.state.inventory.push(spear);
  const result = choose(found, 'loot_corpse_pack');
  assert.ok(result.error);
  assert.deepEqual(result.state, found.state);
  assert.deepEqual(result.world, found.world);
});

test('H-08 同类装备按实例区分，旧双信封的 ID 列表仍可领取且不改原记录', () => {
  const hunter = move(newSession(), 'pine_trail');
  const weapons = [1, 8].map(durability => ({ ...createInventoryItem('hunter_spear'), durability }));
  const dead = finalizeDeathCheck({ ...hunter.state, inventory: weapons, hp: 0 }, hunter.world, deathCause, fixedRoll);
  dead.world.corpses.push({ ...dead.world.corpses[0], id: 'older', nodeId: 'camp_edge', items: ['pine_torch'] });
  assert.ok(persistRunAndWorld(dead.state, dead.world).ok);
  const heir = newSession('amnesiac_scholar', loadStorageSnapshot().world);
  const taken = roundTrip(choose(move(heir, 'pine_trail'), 'loot_corpse_pack'));
  for (const item of weapons) {
    assert.deepEqual(taken.state.inventory.filter(i => i.instanceId === item.instanceId), [item]);
  }
  assert.equal(taken.state.equippedWeaponInstanceId, weapons[0].instanceId);
  const old = roundTrip(choose(move(taken, 'camp_edge'), 'loot_corpse_pack'));
  assert.deepEqual(old.world.corpses[1].items, ['pine_torch']);
  assert.equal(old.world.corpses[1].looted, true);
  assert.equal(old.state.inventory.find(i => i.itemId === 'pine_torch')?.legacyRecreated, true);
});
