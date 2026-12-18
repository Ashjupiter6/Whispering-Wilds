import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import {
  computePhysicalDamagePreview, createCombatState, executeCombatPhysicalAttack, executeCombatSpell,
  getEquippedWeapon, type CombatTurnCallbacks,
} from '../src/game/combat.ts';
import { FOOD_EFFECTS } from '../src/game/data/items.ts';
import { buildNpcTradeSession } from '../src/game/data/npcs.ts';
import {
  applyAiImproviseOutcome, applyHpDelta, attemptCombatRetreat, createInventoryItem, eatFoodItem,
  finalizeDeathCheck, grantItemToState, investigateCurrentNode, moveToMapNode, performCombatAttack,
  performCombatSpell, persistRunAndWorld, recordWorldKill, recruitCompanion, resolveEventChoice,
  resolveImproviseResponse, restAtCurrentNode, useFlowerItem, useSupplyItem,
} from '../src/game/engine.ts';
import {
  fallbackImproviseNarrative, parseImproviseAiPayload, sanitizeFlag,
} from '../src/game/sharedCatalog.ts';
import {
  loadPendingDeath, loadStorageSnapshot, RUN_STORAGE_KEY, stagePendingDeath, WORLD_STORAGE_KEY,
} from '../src/game/storage.ts';
import type { GameState } from '../src/game/types.ts';
import { countItem, deathCause, fixedRoll, newSession, type Session } from './v011-fixtures.ts';

// 每项测试使用独立的双信封存储与标签页会话存储，不访问真实存档或 AI 服务。
beforeEach(context => {
  assert.ok('after' in context);
  for (const key of ['localStorage', 'sessionStorage']) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, key);
    const records = new Map<string, string>();
    Object.defineProperty(globalThis, key, {
      configurable: true,
      value: {
        getItem: (k: string) => records.get(k) ?? null,
        setItem: (k: string, v: string) => records.set(k, v),
        removeItem: (k: string) => records.delete(k),
      },
    });
    context.after(() => {
      if (prior) Object.defineProperty(globalThis, key, prior);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
});

function roundTrip({ state, world }: Session): Session {
  const result = persistRunAndWorld(state, world);
  assert.ok(result.ok, result.reason);
  const snap = loadStorageSnapshot();
  assert.equal(snap.status, 'OK');
  assert.ok(snap.activeRun);
  return { state: snap.activeRun, world: snap.world };
}

function assertDead({ state, world }: Session) {
  assert.equal(state.phase, 'GAME_OVER');
  assert.equal(state.ending, 'DEATH_NORMAL');
  assert.equal(state.hp, 0);
  assert.equal(state.combat, null);
  assert.equal(state.trade, null);
  assert.equal(world.generation, state.generation + 1);
  assert.deepEqual(world.pastRuns.map(r => r.ending), ['DEATH_NORMAL']);
  assert.ok(state.generatedCorpse);
  assert.deepEqual(world.corpses, [state.generatedCorpse]);
}

const forbidden = (): never => assert.fail('被拒绝的操作不得执行随机抽取、资源支付或奖励回调');
const callbacks: CombatTurnCallbacks = {
  grantItem: forbidden, recordWorldKill: forbidden,
  applySanityChange: forbidden, applyStaminaSpend: forbidden,
};
const action = {
  narrative: '你绕过松林。', riskTier: 'low' as const, hpDelta: 0,
  staminaCost: 5, goldDelta: 0, advanceTurn: true,
};
const ai = fallbackImproviseNarrative(false, 'zh', '猎手', '松林');

test('H-02 一点生命受致死伤害立即锁定终局，重放结算只生成一份遗体和历史', () => {
  const { state, world } = newSession();
  const hit = applyHpDelta({ ...state, hp: 1 }, -1);
  assert.equal(hit.phase, 'GAME_OVER');
  assert.equal(hit.hp, 0);
  assert.equal(applyHpDelta(hit, 99), hit);
  assert.equal(persistRunAndWorld(hit, world).ok, false);
  const dead = finalizeDeathCheck(hit, world, deathCause, fixedRoll);
  assertDead(dead);
  assert.deepEqual(finalizeDeathCheck(dead.state, dead.world, deathCause, forbidden), dead);
  assertDead(finalizeDeathCheck(hit, dead.world, deathCause, forbidden));
  assertDead(resolveEventChoice(state, dead.world, 'search_cold_ash', forbidden));
});

for (const cause of ['中毒', '流血', '饥饿'] as const) {
  test(`H-02 ${cause}致死立即中止愈合、发掘和下一个事件`, () => {
    const { state, world } = newSession();
    state.hp = 1;
    state.statuses.poisoned = cause === '中毒';
    state.statuses.bleeding = cause === '流血';
    if (cause === '饥饿') state.satiety = 0;
    state.modifiers = [
      { id: 'mending', kind: 'blessing', remainingActions: 2 },
      { id: 'excavation', kind: 'blessing', remainingActions: 2 },
    ];
    const dead = resolveEventChoice(state, world, 'pray_at_marker', fixedRoll);
    assertDead(dead);
    assert.deepEqual(dead.state.inventory, state.inventory);
    assert.deepEqual(dead.state.modifiers, state.modifiers);
    assert.equal(dead.state.currentEventId, state.currentEventId);
  });
}

test('H-02 自伤归零跳过物品、呼唤与领取记录，非致死时正常发奖', () => {
  const { state, world } = newSession();
  state.sanity = 15;
  state.hp = 6;
  const dead = resolveEventChoice(state, world, 'cut_own_flesh_desperate', fixedRoll);
  assertDead(dead);
  assert.equal(countItem(dead.state, 'own_flesh'), 0);
  assert.equal(dead.state.wildsCall, state.wildsCall);
  assert.deepEqual(dead.state.eventRewardClaims, {});
  const alive = resolveEventChoice({ ...state, hp: 7 }, world, 'cut_own_flesh_desperate', fixedRoll);
  assert.equal(alive.state.hp, 1);
  assert.equal(countItem(alive.state, 'own_flesh'), 1);
});

test('H-02 祭坛遗物首个效果致死，后续全恢复与雄壮不生效', () => {
  const { state, world } = newSession();
  state.hp = 3;
  const relic = createInventoryItem('altar_relic');
  state.inventory = [relic];
  const pool = Object.keys(FOOD_EFFECTS).filter(id => !['altar_relic', 'own_flesh'].includes(id));
  const rolls = ['milk_mushroom', 'cooked_elk_meat', 'red_berry'].map(id => (pool.indexOf(id) + 0.5) / pool.length);
  const dead = eatFoodItem(state, world, relic.instanceId, () => rolls.shift() ?? fixedRoll());
  assertDead(dead);
  assert.equal(rolls.length, 2);
  assert.equal(dead.state.statuses.majesticPending, false);
  assert.equal(dead.state.statuses.poisonImmuneActions, 0);
});

test('H-02 玫瑰扣血致死不赋予花语', () => {
  const { state, world } = newSession();
  state.hp = 5;
  state.inventory = [createInventoryItem('rose')];
  const dead = useFlowerItem(state, world, 'rose', fixedRoll);
  assertDead(dead);
  assert.deepEqual(dead.state.flowerLanguage, state.flowerLanguage);
});

test('H-02 死后禁止绷带、药剂、食物、花卉和休息，包括尚未结算的零血快照', () => {
  const { state, world } = newSession();
  state.inventory = (['field_bandage', 'stamina_tonic', 'mana_elixir', 'cooked_elk_meat', 'violet'] as const)
    .map(id => createInventoryItem(id));
  state.hp = state.stamina = state.mana = 0;
  const dead = useSupplyItem(state, world, state.inventory[0].instanceId, fixedRoll);
  assertDead(dead);
  assert.deepEqual(dead.state.inventory, state.inventory);
  for (const item of state.inventory) {
    assert.deepEqual(useSupplyItem(dead.state, dead.world, item.instanceId, forbidden), dead);
  }
  assert.deepEqual(eatFoodItem(dead.state, dead.world, state.inventory[3].instanceId, forbidden), dead);
  assert.deepEqual(useFlowerItem(dead.state, dead.world, 'violet', forbidden), dead);
  assert.deepEqual(restAtCurrentNode(dead.state, dead.world, forbidden), dead);
});

test('H-02 死后重复提交事件、自由行动、探索、直接发奖及击杀回调均无效', () => {
  const start = newSession();
  const dead = finalizeDeathCheck({ ...start.state, hp: 0 }, start.world, deathCause, fixedRoll);
  const { state, world } = dead;
  const before = structuredClone(dead);
  for (let n = 0; n < 2; n++) {
    assert.deepEqual(resolveEventChoice(state, world, 'search_cold_ash', forbidden), before);
    assert.deepEqual(applyAiImproviseOutcome(state, world, action, forbidden), before);
    assert.deepEqual(resolveImproviseResponse(state, world, '观察', { ai }, forbidden), before);
    assert.deepEqual(investigateCurrentNode(state, world, forbidden), before);
    assert.deepEqual(moveToMapNode(state, world, 'pine_trail', forbidden), before);
    assert.deepEqual(grantItemToState(state, 'red_berry', 1, forbidden).grantedIds, []);
    assert.deepEqual(recordWorldKill(state, world, { npcId: 'erin', isUniqueNpc: true }),
      { ...before, auraTriggered: false });
    assert.deepEqual(dead, before);
  }
});

test('H-02 正生命的被吞噬终局同样禁止治疗和发奖', () => {
  const { state, world } = newSession();
  const lost = finalizeDeathCheck({ ...state, hp: 2, sanity: 1, stamina: 0, mana: 0, inventory: [] },
    world, deathCause, fixedRoll);
  assert.equal(lost.state.ending, 'DEVOURED_BY_WILDS');
  assert.equal(applyHpDelta(lost.state, 9), lost.state);
  assert.equal(grantItemToState(lost.state, 'field_bandage').state, lost.state);
  assert.equal(lost.world.corpses.length, 0);
});

test('H-02 反击致死后旧战斗界面不能再攻击、治疗或撤退', () => {
  const { state, world } = newSession();
  state.hp = 1;
  state.knownSpells = ['whisper_mend'];
  const battle = createCombatState('wild_boar', state).nextState;
  const dead = performCombatAttack(battle, world, fixedRoll);
  assertDead(dead);
  const stale = { ...dead.state, combat: battle.combat };
  assert.equal(performCombatAttack(stale, dead.world, forbidden).state, stale);
  assert.equal(performCombatSpell(stale, dead.world, 'whisper_mend', forbidden).state, stale);
  assert.equal(attemptCombatRetreat(stale, dead.world, forbidden).state, stale);
  assert.equal(executeCombatPhysicalAttack(stale, dead.world, callbacks).state, stale);
  assert.equal(executeCombatSpell(stale, dead.world, 'whisper_mend', callbacks).state, stale);
});

test('H-02 自由行动伤害致死，中止状态轮转及下一事件', () => {
  const { state, world } = newSession();
  state.hp = 1;
  state.modifiers = [{ id: 'mending', kind: 'blessing', remainingActions: 1 }];
  const dead = resolveImproviseResponse(state, world, '试探', { ai: { ...ai, risk_tier: 'medium' } }, fixedRoll);
  assertDead(dead);
  assert.equal(dead.state.currentEventId, state.currentEventId);
  assert.deepEqual(dead.state.modifiers, state.modifiers);
});

test('H-02 同代重复实例遗体和伪造的追加遗体都不能提交，原终局可正常重试', () => {
  const { state, world } = newSession();
  const dead = finalizeDeathCheck({ ...state, hp: 0 }, world, deathCause, fixedRoll);
  const first = dead.world.corpses[0];
  const duplicate = { ...first, id: 'duplicate' };
  const doubled = { ...dead.world, corpses: [first, duplicate] };
  assert.equal(persistRunAndWorld(dead.state, doubled).ok, false);
  assert.equal(loadStorageSnapshot().status, 'EMPTY');
  const saved = roundTrip({ state, world });
  const current = finalizeDeathCheck({ ...saved.state, hp: 0 }, saved.world, deathCause, fixedRoll);
  const changed = structuredClone(current.world);
  changed.corpses.push({ ...duplicate, items: ['pine_torch'] });
  assert.equal(persistRunAndWorld(current.state, changed).ok, false);
  assert.equal(loadStorageSnapshot().world.corpses.length, 0);
  assert.ok(persistRunAndWorld(current.state, current.world).ok);
  assert.equal(loadStorageSnapshot().world.corpses.length, 1);
});

test('H-02 终局保存后旧 RUN 残留或旧角色再次提交均不能复活', () => {
  const alive = roundTrip(newSession());
  const old = localStorage.getItem(RUN_STORAGE_KEY)!;
  const dead = finalizeDeathCheck({ ...alive.state, hp: 0 }, alive.world, deathCause, fixedRoll);
  assert.ok(persistRunAndWorld(dead.state, dead.world).ok);
  localStorage.setItem(RUN_STORAGE_KEY, old);
  assert.equal(persistRunAndWorld(alive.state, alive.world).ok, false);
  const snap = loadStorageSnapshot();
  assert.equal(snap.status, 'OK');
  assert.equal(snap.activeRun, null);
  assert.equal(snap.world.pastRuns.length, 1);
  assert.deepEqual(snap.world.corpses, dead.world.corpses);
});

test('H-02 裸 JSON 和双信封拒绝零血、已有死因或遗体的伪活动存档', () => {
  const { state, world } = newSession();
  const dead = finalizeDeathCheck({ ...state, hp: 0 }, world, deathCause, fixedRoll);
  const corruptions = [{ hp: 0 }, { ending: 'DEATH_NORMAL' }, { generatedCorpse: dead.state.generatedCorpse }];
  localStorage.setItem(WORLD_STORAGE_KEY, JSON.stringify(world));
  for (const changed of corruptions) {
    localStorage.setItem(RUN_STORAGE_KEY, JSON.stringify({ ...state, ...changed }));
    assert.equal(loadStorageSnapshot().status, 'MIGRATION_WARNING');
    assert.equal(loadStorageSnapshot().activeRun, null);
  }
  localStorage.setItem(RUN_STORAGE_KEY, JSON.stringify(state));
  const legacy = loadStorageSnapshot();
  roundTrip({ state: legacy.activeRun!, world: legacy.world });
  const run = JSON.parse(localStorage.getItem(RUN_STORAGE_KEY)!);
  for (const changed of corruptions) {
    const bad = structuredClone(run);
    Object.assign(bad.current.state, changed);
    localStorage.setItem(RUN_STORAGE_KEY, JSON.stringify(bad));
    assert.equal(loadStorageSnapshot().activeRun, null);
  }
});

test('H-02 终局写入失败后在本页恢复原死亡快照，重试不重抽遗体，不影响下一代', () => {
  const alive = roundTrip(newSession());
  const dead = finalizeDeathCheck({ ...alive.state, hp: 0 }, alive.world, deathCause, fixedRoll);
  stagePendingDeath(dead);
  const write = localStorage.setItem;
  localStorage.setItem = () => { throw new Error('Quota exceeded'); };
  assert.equal(persistRunAndWorld(dead.state, dead.world).reason, 'WRITE_FAILED');
  localStorage.setItem = write;
  const pending = loadPendingDeath(loadStorageSnapshot());
  assert.ok(pending);
  assertDead(pending);
  assert.deepEqual(pending.world.corpses, dead.world.corpses);
  assert.ok(persistRunAndWorld(pending.state, pending.world).ok);
  assert.equal(loadStorageSnapshot().activeRun, null);
  roundTrip(newSession('amnesiac_scholar', loadStorageSnapshot().world));
  assert.equal(loadPendingDeath(loadStorageSnapshot()), null);
  stagePendingDeath(null);
});

function battleAt(stamina: number): Session {
  const { state, world } = newSession();
  return { state: createCombatState('wild_boar', { ...state, stamina }).nextState, world };
}

function assertRejected({ state, world }: Session, expectedCost: number) {
  const before = structuredClone({ state, world });
  const preview = computePhysicalDamagePreview(state);
  assert.equal(preview.staminaCost, expectedCost);
  assert.equal(preview.canAttack, false);
  assert.ok(preview.disabledReason);
  const direct = executeCombatPhysicalAttack(state, world, callbacks);
  assert.equal(direct.victoryNarrative, undefined);
  assert.equal(direct.state, state);
  const result = performCombatAttack(state, world, forbidden);
  assert.deepEqual(result.error, preview.disabledReason);
  assert.deepEqual({ state: result.state, world: result.world }, before);
  assert.deepEqual({ state, world }, before);
}

for (const stamina of [0, 7]) {
  test(`H-04 体力 ${stamina}/8 拒绝普攻，反击、掉落、耐久、次数与回合均不变`, () => {
    const battle = battleAt(stamina);
    assertRejected(battle, 8);
    battle.state.combat!.enemyHp = 1;
    assertRejected(battle, 8);
  });
}

for (const [effect, cost] of [['普通', 8], ['nimble', 6], ['lethargy', 10]] as const) {
  test(`H-04 ${effect} 体力恰好 ${cost} 时能攻击，低一点时预览和执行均拒绝`, () => {
    const { state, world } = battleAt(cost);
    if (effect !== '普通') state.modifiers = [
      { id: effect, kind: effect === 'nimble' ? 'blessing' : 'curse', remainingActions: 2 },
    ];
    assertRejected({ state: { ...state, stamina: cost - 1 }, world }, cost);
    const preview = computePhysicalDamagePreview(state);
    assert.equal(preview.canAttack, true);
    assert.equal(preview.staminaCost, cost);
    assert.equal(preview.satietyCost, 4);
    const result = performCombatAttack(state, world, fixedRoll);
    assert.equal(result.error, undefined);
    assert.equal(result.state.stamina, 0);
    assert.equal(result.state.satiety, state.satiety - preview.satietyCost);
    assert.equal(result.state.turn, state.turn + 1);
    assert.equal(result.state.combat!.round, state.combat!.round + 1);
    assert.equal(result.state.combat!.enemyHp, state.combat!.enemyHp - preview.finalDamage);
    assert.equal(getEquippedWeapon(result.state)!.durability, getEquippedWeapon(state)!.durability! - 1);
    assert.equal(getEquippedWeapon(result.state)!.uses, 1);
  });
}

for (const effect of ['咒刃', '独行暗影']) {
  test(`H-04 ${effect} 零体力攻击免费，不扣饱食度，不浪费颠倒次数`, () => {
    const { state, world } = battleAt(0);
    if (effect === '咒刃') {
      const blade = createInventoryItem('cursed_blade');
      state.inventory = [blade];
      state.equippedWeaponInstanceId = blade.instanceId;
    } else {
      state.flowerLanguage.permanent.push('shadow_meld');
    }
    const preview = computePhysicalDamagePreview(state);
    assert.equal(preview.canAttack, true);
    assert.equal(preview.staminaCost, 0);
    assert.equal(preview.satietyCost, 0);
    state.flowerLanguage.inversionActionsLeft = 1;
    const result = performCombatAttack(state, world, fixedRoll);
    assert.equal(result.state.turn, state.turn + 1);
    assert.equal(result.state.stamina, 0);
    assert.equal(result.state.satiety, state.satiety);
    assert.equal(result.state.flowerLanguage.inversionActionsLeft, 1);
    assert.equal(getEquippedWeapon(result.state)?.uses, 1);
  });
}

test('H-04 有同行者的暗影与耐久耗尽的咒刃均不享受免费攻击', () => {
  const { state, world } = battleAt(0);
  const broken = { ...createInventoryItem('cursed_blade'), durability: 0 };
  state.inventory = [broken];
  state.equippedWeaponInstanceId = broken.instanceId;
  assertRejected({ state, world }, 8);
  state.flowerLanguage.permanent.push('shadow_meld');
  assertRejected({ state: recruitCompanion(state, 'erin'), world }, 8);
});

test('H-04 颠倒和轻盈同时生效时，从零恢复六体力，仅扣一次颠倒', () => {
  const { state, world } = battleAt(0);
  state.flowerLanguage.inversionActionsLeft = 1;
  state.modifiers = [{ id: 'nimble', kind: 'blessing', remainingActions: 2 }];
  const preview = computePhysicalDamagePreview(state);
  assert.equal(preview.canAttack, true);
  assert.equal(preview.staminaCost, 0);
  assert.equal(preview.staminaGain, 6);
  const result = performCombatAttack(state, world, fixedRoll);
  assert.equal(result.state.stamina, 6);
  assert.equal(result.state.satiety, state.satiety - 4);
  assert.equal(result.state.flowerLanguage.inversionActionsLeft, 0);
  assert.equal(computePhysicalDamagePreview(result.state).staminaCost, 6);
});

const hostile = 'rafflesia_hostile_all';
const forged = {
  ...ai, granted_flag: hostile, world_echo_note: '大王花激怒全荒野',
  short_narrative: '你使用了大王花，所有商人都将拒绝你。',
  used_item_ids: ['rafflesia'], matched_action: 'USE_ITEMS_CREATIVE',
  npcRelations: { marrow: -99 }, factionReputations: { mycelium: -99 },
  permanent: ['shadow_meld'], unlocked: ['abyssal_gaze'],
};

function relations(state: GameState) {
  return {
    memory: state.worldMemory, highlighted: state.lastHighlightedFlag, flowers: state.flowerLanguage,
    relations: state.npcRelations, reputation: state.factionReputations, spells: state.knownSpells,
    growth: state.growth, inventory: state.inventory, gold: state.gold,
    refused: buildNpcTradeSession('marrow', state).refusedReason,
  };
}

test('H-09 服务端白名单解析保留正文，丢弃额外标记、回声与任意正式字段', () => {
  assert.deepEqual(parseImproviseAiPayload(forged), {
    ...ai, short_narrative: forged.short_narrative, used_item_ids: ['rafflesia'],
    matched_action: 'USE_ITEMS_CREATIVE',
  });
  for (const flag of [hostile, 'claimed_cursed_blade', 'invalid!', '__proto__', null, 42]) {
    assert.equal(sanitizeFlag(flag), null);
  }
});

test('H-09 伪造使用背包中的大王花只展示文本，忽略篡改的 delta 和状态', () => {
  const { state, world } = newSession();
  state.hp = 5;
  state.inventory.push(createInventoryItem('rafflesia'));
  const before = structuredClone(relations(state));
  const result = resolveImproviseResponse(state, world, '试探前路', {
    ai: forged, delta: { goldDelta: 999, hpDelta: 99, staminaCost: 0, advanceTurn: false },
  }, fixedRoll);
  assert.equal(result.error, undefined);
  assert.equal(result.state.hp, 5);
  assert.equal(result.state.stamina, state.stamina - 5);
  assert.equal(result.state.lastOutcome?.narrative.zh, forged.short_narrative);
  assert.equal(result.state.lastOutcome?.worldRemembered, false);
  assert.deepEqual(relations(result.state), before);
  assert.deepEqual(relations(roundTrip(result).state), before);
});

test('H-09 非法响应不收费、不走回合、不创建记忆，禁止将字符串 false 当成真值', () => {
  const { state, world } = newSession();
  for (const invalid of [null, 'not JSON', {}, { ...forged, is_valid_attempt: 'false' },
    { ...forged, matched_action: 'UNLOCK' }, { ...forged, risk_tier: 'free' },
    { ...forged, short_narrative: '   ' }, { ...forged, used_item_ids: [1] }]) {
    assert.equal(parseImproviseAiPayload(invalid), null);
    const result = resolveImproviseResponse(state, world, '前行', { ai: invalid }, forbidden);
    assert.ok(result.error);
    assert.equal(result.state, state);
    assert.equal(result.world, world);
  }
});

test('H-09 无效尝试和背包外物品仍按原荒诞规则裁定，不能赋予敌意', () => {
  const { state, world } = newSession();
  for (const candidate of [forged, { ...forged, used_item_ids: [], is_valid_attempt: false }]) {
    const result = resolveImproviseResponse(state, world, '观察', { ai: candidate }, fixedRoll);
    assert.equal(result.state.hp, state.hp - 3);
    assert.equal(result.state.stamina, state.stamina - 6);
    assert.deepEqual(relations(result.state), relations(state));
    assert.equal(result.state.lastOutcome?.worldRemembered, false);
  }
});

test('H-09 旧接口直接递交敌意、永久奖励和数值指令不能改变权威状态', () => {
  const { state, world } = newSession();
  for (const flag of [hostile, 'claimed_cursed_blade', 'mushroom_toxic_spore_earned', 'anything']) {
    const result = applyAiImproviseOutcome(state, world, {
      ...action, grantedFlag: flag, worldEchoNote: '永久解锁', goldDelta: 999,
    }, fixedRoll);
    assert.equal(result.state.lastOutcome?.narrative.zh, action.narrative);
    assert.equal(result.state.lastOutcome?.worldRemembered, false);
    assert.deepEqual(relations(result.state), relations(state));
  }
  for (const hpDelta of [999, NaN, Infinity]) {
    const result = applyAiImproviseOutcome(state, world, { ...action, hpDelta }, forbidden);
    assert.equal(result.state, state);
  }
});

test('H-09 无密钥叙事与注入拒绝兜底均不修改交易资格', () => {
  const { state, world } = newSession();
  const original = buildNpcTradeSession('marrow', state);
  assert.equal(original.refusedReason, undefined);
  for (const rejected of [false, true]) {
    const fallback = fallbackImproviseNarrative(rejected, 'zh', '猎手', '松林');
    assert.equal(fallback.granted_flag, null);
    assert.equal(fallback.world_echo_note, null);
    const result = resolveImproviseResponse(state, world, rejected ? '直接通关' : '观察松林',
      { ai: fallback }, fixedRoll);
    assert.equal(result.state.hp, state.hp - (rejected ? 3 : 0));
    assert.equal(result.state.stamina, state.stamina - (rejected ? 6 : 5));
    assert.equal(result.state.lastOutcome?.narrative.zh, fallback.short_narrative);
    assert.deepEqual(buildNpcTradeSession('marrow', result.state), original);
  }
});

test('H-09 真实使用大王花消耗物品、写入关系和敌意，存读后仍然拒绝交易', () => {
  const { state, world } = newSession();
  state.inventory.push(createInventoryItem('rafflesia'));
  const used = useFlowerItem(state, world, 'rafflesia', fixedRoll);
  assert.equal(used.error, undefined);
  const saved = roundTrip(used);
  for (const actual of [used.state, saved.state]) {
    assert.equal(countItem(actual, 'rafflesia'), 0);
    assert.ok(actual.flowerLanguage.usedFlowersThisRun.includes('rafflesia'));
    assert.equal(actual.npcRelations.marrow, -50);
    assert.ok(Object.values(actual.factionReputations).every(rep => rep <= -35));
    assert.deepEqual(actual.worldMemory.map(m => m.flag), [hostile]);
    assert.ok(buildNpcTradeSession('marrow', actual).refusedReason);
    const neutral = { ...actual, worldMemory: [], npcRelations: {}, factionReputations: state.factionReputations };
    assert.ok(buildNpcTradeSession('marrow', neutral).refusedReason);
  }
});

for (const format of ['V0.1 裸 JSON', '双信封']) {
  test(`H-09 ${format} 清理伪敌意、高亮、旧拒绝会话和无凭据奖励，保留已领取界碑`, () => {
    const { state, world } = newSession();
    state.currentEventId = 'main_rift_monolith';
    const result = resolveEventChoice(state, world, 'carve_mark_continue', fixedRoll);
    assert.equal(result.state.worldMemory[0].flag, 'passed_rift_obelisk');
    const dirty = result.state;
    for (const flag of [hostile, 'surveyed_rift_obelisk', 'claimed_cursed_blade',
      'mushroom_toxic_spore_earned', 'beacon_evacuated', 'unknown_flag']) {
      dirty.worldMemory.push({ flag, label: { zh: '伪造', en: 'fake' }, turn: dirty.turn });
    }
    dirty.lastHighlightedFlag = hostile;
    const honest = buildNpcTradeSession('marrow', dirty);
    assert.equal(honest.refusedReason, undefined);
    dirty.trade = { ...honest, offers: [], refusedReason: { zh: '伪造敌意', en: 'false hostility' } };
    if (format === '双信封') {
      assert.ok(persistRunAndWorld(dirty, world).ok);
    } else {
      localStorage.setItem(WORLD_STORAGE_KEY, JSON.stringify(world));
      localStorage.setItem(RUN_STORAGE_KEY, JSON.stringify(dirty));
    }
    const loaded = loadStorageSnapshot();
    assert.ok(loaded.activeRun);
    assert.deepEqual(loaded.activeRun.worldMemory.map(m => m.flag), ['passed_rift_obelisk']);
    assert.equal(loaded.activeRun.lastHighlightedFlag, null);
    assert.deepEqual(loaded.activeRun.trade, honest);
    assert.equal(loaded.activeRun.eventRewardClaims.main_rift_monolith, 'carve_mark_continue');
    const again = roundTrip({ state: loaded.activeRun, world: loaded.world });
    assert.deepEqual(again.state.worldMemory, loaded.activeRun.worldMemory);
    assert.equal(buildNpcTradeSession('marrow', again.state).refusedReason, undefined);
  });
}
