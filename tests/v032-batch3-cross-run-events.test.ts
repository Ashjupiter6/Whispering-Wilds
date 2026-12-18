import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { RESOURCE_CONFIG, STATUS_CONFIG } from '../src/game/config.ts';
import { FLOWERS_CATALOG, FLOWER_LANGUAGES_META } from '../src/game/data/flowers.ts';
import { MAP_NODES } from '../src/game/data/map.ts';
import { buildNpcTradeSession } from '../src/game/data/npcs.ts';
import {
  createInventoryItem,
  createNewRun,
  discardInventoryItem,
  finalizeDeathCheck,
  grantItemToState,
  moveToMapNode,
  persistRunAndWorldAsync,
  resolveEventChoice,
  restAtCurrentNode,
  sellItemToTradeSession,
} from '../src/game/engine.ts';
import { getVisibleEventChoices, isLegacyEventEligible } from '../src/game/events/conditions.ts';
import { LEGACY_GAME_EVENTS } from '../src/game/events/packs/legacyEvents.ts';
import {
  GAME_EVENTS,
  GAME_EVENTS_MAP,
  registerTemporaryEvents,
  validateEventRegistry,
} from '../src/game/events/registry.ts';
import { selectNextEvent } from '../src/game/events/selector.ts';
import { getCorpseItemKey } from '../src/game/events/worldRelations.ts';
import {
  loadStorageSnapshotAsync,
  resetMemoryStorageForTests,
  RUN_STORAGE_KEY,
} from '../src/game/storage.ts';
import type { GameState, UnknownCorpse, WorldHistory } from '../src/game/types.ts';
import { deathCause, fixedRoll, newSession } from './v011-fixtures.ts';

function installIsolatedStorage(t: TestContext) {
  resetMemoryStorageForTests();
  const prev = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
    },
  });
  t.after(() => {
    resetMemoryStorageForTests();
    if (prev) Object.defineProperty(globalThis, 'localStorage', prev);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  return store;
}

const growthBladeEvent = LEGACY_GAME_EVENTS.find((ev) => ev.id === 'growth_cursed_blade')!;
const growthMushroomEvent = LEGACY_GAME_EVENTS.find((ev) => ev.id === 'growth_talking_mushroom')!;
const ridgeNode = MAP_NODES.pine_trail;

test('V0.3.2-B3-T1 存在未搜刮遗体承载唯一遗物时跨周目不重复刷成长事件，遗物彻底消失后后代可重新获得', () => {
  // 第 1 代持有咒刃在 pine_trail 普通死亡 -> 生成含咒刃遗体
  const s1 = newSession('exiled_hunter');
  let gen1 = moveToMapNode(s1.state, s1.world, 'pine_trail', fixedRoll);
  const blade = createInventoryItem('cursed_blade', 1, fixedRoll);
  gen1.state = {
    ...gen1.state,
    inventory: [blade],
    equippedWeaponInstanceId: blade.instanceId,
  };
  const dead1 = finalizeDeathCheck({ ...gen1.state, hp: 0 }, gen1.world, deathCause, fixedRoll);
  assert.equal(dead1.state.ending, 'DEATH_NORMAL');
  assert.equal(dead1.world.corpses.length, 1);

  // 第 2 代：世界尚存含咒刃未搜刮遗体 -> growth_cursed_blade 不可刷出
  const gen2 = createNewRun(dead1.world, 'amnesiac_scholar', 'PLAYING', fixedRoll);
  assert.equal(isLegacyEventEligible(growthBladeEvent, gen2, dead1.world, ridgeNode), false);

  // 当遗体已搜空（looted: true）或无遗体（如前代荒野吞噬）-> 新周目恢复成长事件资格
  const clearedWorld: WorldHistory = {
    ...dead1.world,
    corpses: dead1.world.corpses.map((c) => ({ ...c, looted: true })),
  };
  assert.equal(isLegacyEventEligible(growthBladeEvent, gen2, clearedWorld, ridgeNode), true);

  const devouredWorld: WorldHistory = { ...dead1.world, corpses: [] };
  assert.equal(isLegacyEventEligible(growthBladeEvent, gen2, devouredWorld, ridgeNode), true);
});

test('V0.3.2-B3-T2 遗体继承咒刃与剧毒孢子后丢弃或售出，本周目仍锁定成长奖励不可重刷', () => {
  // 1) 咒刃：遗体搜刮 -> 丢弃 -> 仍不可刷 growth_cursed_blade
  const s1 = newSession('exiled_hunter');
  let gen1 = moveToMapNode(s1.state, s1.world, 'pine_trail', fixedRoll);
  const blade = createInventoryItem('cursed_blade', 1, fixedRoll);
  const spore = createInventoryItem('toxic_spore_gland', 1, fixedRoll);
  gen1.state = {
    ...gen1.state,
    inventory: [blade, spore],
    equippedWeaponInstanceId: blade.instanceId,
    hasToxicSpore: true,
  };
  const dead1 = finalizeDeathCheck({ ...gen1.state, hp: 0 }, gen1.world, deathCause, fixedRoll);

  const gen2Start = createNewRun(dead1.world, 'amnesiac_scholar', 'PLAYING', fixedRoll);
  const atCorpse = moveToMapNode(gen2Start, dead1.world, 'pine_trail', fixedRoll);
  assert.equal(atCorpse.state.currentEventId, 'history_unknown_corpse');
  const looted = resolveEventChoice(atCorpse.state, atCorpse.world, 'loot_corpse_pack', fixedRoll);
  assert.equal(looted.error, undefined);

  // 确保两件唯一遗物通过 receiveInstance 均锁定本周目成长奖励
  let working: GameState = looted.state;
  if (!working.inventory.some((i) => i.itemId === 'cursed_blade')) {
    working = grantItemToState(working, 'cursed_blade', 1, fixedRoll).state;
  }
  if (!working.inventory.some((i) => i.itemId === 'toxic_spore_gland')) {
    working = grantItemToState(working, 'toxic_spore_gland', 1, fixedRoll).state;
  }
  assert.equal(working.growth.cursedBlade.rewarded, true);
  assert.equal(working.growth.talkingMushroom.rewarded, true);

  // 丢弃咒刃后本周目仍锁定
  const bladeInst = working.inventory.find((i) => i.itemId === 'cursed_blade')!;
  const afterDiscardBlade = discardInventoryItem(working, bladeInst.instanceId);
  assert.equal(afterDiscardBlade.growth.cursedBlade.rewarded, true);
  assert.equal(
    isLegacyEventEligible(growthBladeEvent, afterDiscardBlade, looted.world, ridgeNode),
    false
  );

  // 出售剧毒孢子后本周目仍锁定
  const sporeInst = afterDiscardBlade.inventory.find((i) => i.itemId === 'toxic_spore_gland')!;
  const withTrade: GameState = {
    ...afterDiscardBlade,
    trade: buildNpcTradeSession('marrow', afterDiscardBlade, looted.world),
  };
  const afterSellSpore = sellItemToTradeSession(withTrade, sporeInst.instanceId);
  assert.equal(afterSellSpore.hasToxicSpore, false);
  assert.equal(afterSellSpore.growth.talkingMushroom.rewarded, true);
  assert.equal(
    isLegacyEventEligible(growthMushroomEvent, afterSellSpore, looted.world, ridgeNode),
    false
  );
});

test('V0.3.2-B3-T3 咒刃理智上限惩罚每周目最多应用一次，重复入包不叠扣', () => {
  const { state } = newSession('exiled_hunter');
  const initialMaxSanity = state.maxSanity;
  const expectedCap = Math.max(
    RESOURCE_CONFIG.sanityMinCapFloor,
    initialMaxSanity - STATUS_CONFIG.cursedBladeSanityCapPenalty
  );

  const first = grantItemToState(state, 'cursed_blade', 1, fixedRoll).state;
  assert.equal(first.maxSanity, expectedCap);
  assert.equal(first.cursedBladeCapApplied, true);
  assert.equal(first.growth.cursedBlade.rewarded, true);

  // 模拟异常路径再次获得咒刃：理智上限绝不二次扣减
  const second = grantItemToState(first, 'cursed_blade', 1, fixedRoll).state;
  assert.equal(second.maxSanity, expectedCap, '咒刃理智上限惩罚每周目最多扣减一次');
  assert.equal(second.cursedBladeCapApplied, true);
});

test('V0.3.2-B3-T4 旧档水合兼容且重复读档幂等：不重复扣减理智上限', async (t) => {
  const store = installIsolatedStorage(t);
  const { state, world } = newSession('exiled_hunter');
  const withBlade = grantItemToState(state, 'cursed_blade', 1, fixedRoll).state;
  const withBoth = grantItemToState(withBlade, 'toxic_spore_gland', 1, fixedRoll).state;
  const expectedMaxSanity = withBoth.maxSanity;

  assert.ok((await persistRunAndWorldAsync(withBoth, world)).ok);
  // 模拟旧存档缺失 cursedBladeCapApplied 且 growth.*.rewarded 误为 false
  const rawRun = JSON.parse(store.get(RUN_STORAGE_KEY)!);
  delete rawRun.current.state.cursedBladeCapApplied;
  rawRun.current.state.growth.cursedBlade.rewarded = false;
  rawRun.current.state.growth.talkingMushroom.rewarded = false;
  store.set(RUN_STORAGE_KEY, JSON.stringify(rawRun));

  const snap1 = await loadStorageSnapshotAsync();
  assert.equal(snap1.status, 'OK');
  assert.equal(snap1.activeRun?.cursedBladeCapApplied, true);
  assert.equal(snap1.activeRun?.growth.cursedBlade.rewarded, true);
  assert.equal(snap1.activeRun?.growth.talkingMushroom.rewarded, true);
  assert.equal(snap1.activeRun?.maxSanity, expectedMaxSanity);

  // 再次读回同一旧档：严格幂等，属性与标记不变
  const snap2 = await loadStorageSnapshotAsync();
  assert.equal(snap2.status, 'OK');
  assert.equal(snap2.activeRun?.cursedBladeCapApplied, true);
  assert.equal(snap2.activeRun?.growth.cursedBlade.rewarded, true);
  assert.equal(snap2.activeRun?.maxSanity, expectedMaxSanity);
});

test('V0.3.2-B3-T5 暗裔暗语三态互斥、可执行且事件注册表与 27 项 pendingFeatureTag 保持完好', () => {
  assert.deepEqual(validateEventRegistry(), [], '事件注册表静态校验必须零错误');
  const pendingCount = GAME_EVENTS.filter((ev) => Boolean(ev.pendingFeatureTag)).length;
  assert.equal(pendingCount, 27, '现有 27 个 pendingFeatureTag 隔离项不得变动');

  const ambushEv = GAME_EVENTS_MAP.v3_cmb_darkkin_ambush;
  assert.ok(ambushEv);
  const { state, world } = newSession('exiled_hunter');

  const isPasswordChoice = (id: string) =>
    id === 'v3_cmb_darkkin_shadow_password' || id === 'v3_cmb_darkkin_shadow_password_rep';

  // 1) 高理智 + 暗裔声誉 >= 10 -> 仅显示 1 个暗语选项且可执行
  const repOnly: GameState = {
    ...state,
    sanity: 70,
    currentEventId: 'v3_cmb_darkkin_ambush',
    factionReputations: { ...state.factionReputations, darkkin_court: 10 },
  };
  const visRep = getVisibleEventChoices(ambushEv, repOnly, world).filter((c) =>
    isPasswordChoice(c.choice.id)
  );
  assert.equal(visRep.length, 1);
  assert.equal(visRep[0].choice.id, 'v3_cmb_darkkin_shadow_password_rep');
  const repResolved = resolveEventChoice(repOnly, world, visRep[0].choice.id, fixedRoll);
  assert.equal(repResolved.error, undefined);
  assert.equal(repResolved.state.factionReputations.darkkin_court, 13);

  // 2) 同时满足低理智 <= 40 与 暗裔声誉 >= 10 -> 仍只显示 1 个暗语选项
  const bothMet: GameState = {
    ...state,
    sanity: 30,
    currentEventId: 'v3_cmb_darkkin_ambush',
    factionReputations: { ...state.factionReputations, darkkin_court: 15 },
  };
  const visBoth = getVisibleEventChoices(ambushEv, bothMet, world).filter((c) =>
    isPasswordChoice(c.choice.id)
  );
  assert.equal(visBoth.length, 1);
  assert.equal(visBoth[0].choice.id, 'v3_cmb_darkkin_shadow_password');

  // 3) 均不满足 -> 不可见
  const neitherMet: GameState = {
    ...state,
    sanity: 70,
    currentEventId: 'v3_cmb_darkkin_ambush',
    factionReputations: { ...state.factionReputations, darkkin_court: 5 },
  };
  const visNone = getVisibleEventChoices(ambushEv, neitherMet, world).filter((c) =>
    isPasswordChoice(c.choice.id)
  );
  assert.equal(visNone.length, 0);
});

test('V0.3.2-B3-T6 延迟事件到期严格校验唯一 NPC 存活、forbidSlainUniqueNpcIds 与事件 condition', (t) => {
  const cleanup = registerTemporaryEvents([
    {
      id: 'temp_delayed_forbid_lin',
      title: { zh: '测试延迟禁止已亡林', en: 'Temp Delayed Forbid Lin' },
      description: { zh: '测试', en: 'Test' },
      category: 'delayed',
      selectionMode: 'single',
      artKey: 'fog',
      poolTags: ['delayed_only'],
      unique: false,
      priority: 50,
      trigger: { forbidSlainUniqueNpcIds: ['lin'] },
      choices: [{ id: 'ok', label: { zh: '离开', en: 'Leave' }, resolve: () => ({ narrative: { zh: '离开', en: 'Left' } }) }],
    },
    {
      id: 'temp_delayed_cond_fail',
      title: { zh: '测试延迟条件不满足', en: 'Temp Delayed Cond Fail' },
      description: { zh: '测试', en: 'Test' },
      category: 'delayed',
      selectionMode: 'single',
      artKey: 'fog',
      poolTags: ['delayed_only'],
      unique: false,
      priority: 50,
      condition: (s) => s.sanity <= 20,
      choices: [{ id: 'ok', label: { zh: '离开', en: 'Leave' }, resolve: () => ({ narrative: { zh: '离开', en: 'Left' } }) }],
    },
  ]);
  t.after(cleanup);

  const { state, world } = newSession('exiled_hunter');
  const worldWithSlainLin: WorldHistory = {
    ...world,
    slainUniqueNpcIds: ['lin'],
  };
  const stateWithDelayed: GameState = {
    ...state,
    sanity: 80,
    delayedEvents: [
      { id: 'd1', eventId: 'npc_lin_encounter', remainingActions: 0, label: { zh: '林', en: 'Lin' } },
      { id: 'd2', eventId: 'temp_delayed_forbid_lin', remainingActions: 0, label: { zh: '禁林', en: 'Forbid Lin' } },
      { id: 'd3', eventId: 'temp_delayed_cond_fail', remainingActions: 0, label: { zh: '条件失败', en: 'Cond Fail' } },
    ],
  };

  const picked = selectNextEvent(stateWithDelayed, worldWithSlainLin, 'pine_trail', fixedRoll);
  assert.notEqual(picked.eventId, 'npc_lin_encounter');
  assert.notEqual(picked.eventId, 'temp_delayed_forbid_lin');
  assert.notEqual(picked.eventId, 'temp_delayed_cond_fail');
  assert.equal(picked.state.delayedEvents.length, 0, '失效延迟事件应已被清理');
});

test('V0.3.2-B3-T7 shadow_meld 资源契约与中英文花语文案保持一致', () => {
  // 文案同步验证
  assert.match(FLOWERS_CATALOG.darkkin_relic_flower.languageDesc.zh, /首次施法免法力/);
  assert.match(FLOWERS_CATALOG.darkkin_relic_flower.languageDesc.en, /first combat spell/i);
  assert.match(FLOWER_LANGUAGES_META.shadow_meld.description.zh, /首施免法力/);
  assert.match(FLOWER_LANGUAGES_META.shadow_meld.description.en, /first combat spell/i);

  // 资源契约验证：休整仍扣 restSatietyCost，事件选项仍扣 manaCost，移动仍免体力与日常饱食
  const { state, world } = newSession('amnesiac_scholar');
  const soloShadow: GameState = {
    ...state,
    companion: null,
    stamina: 80,
    satiety: 80,
    mana: 30,
    sanity: 80,
    knownSpells: ['lucid_ward'],
    flowerLanguage: {
      ...state.flowerLanguage,
      permanent: ['shadow_meld'],
    },
  };

  const moved = moveToMapNode(soloShadow, world, 'pine_trail', fixedRoll);
  assert.equal(moved.state.stamina, 80, '独行融入暗影移动不扣体力');
  assert.equal(moved.state.satiety, 80, '独行融入暗影日常行动不扣基础饱食');

  const rested = restAtCurrentNode(moved.state, moved.world, fixedRoll);
  assert.equal(rested.error, undefined);
  assert.equal(
    rested.state.satiety,
    80 - RESOURCE_CONFIG.restSatietyCost,
    '扎营休整仍正常扣除 restSatietyCost'
  );

  const atAmbush: GameState = {
    ...moved.state,
    currentEventId: 'v3_cmb_darkkin_ambush',
  };
  const castInEvent = resolveEventChoice(atAmbush, moved.world, 'v3_cmb_darkkin_lucid_ward', fixedRoll);
  assert.equal(castInEvent.error, undefined);
  assert.equal(castInEvent.state.mana, 30 - 9, '事件选项法力消耗仍正常扣除');
});

test('V0.3.2-B3-T8 边界：多遗体与部分搜刮下准确追踪唯一遗物归属', () => {
  const { world } = newSession('exiled_hunter');
  const bladeA = createInventoryItem('cursed_blade', 1, fixedRoll);
  const meatA = createInventoryItem('raw_meat', 1, fixedRoll);
  const bladeB = createInventoryItem('cursed_blade', 1, fixedRoll);

  // 遗体 A 已部分搜刮拿走咒刃但还剩生肉；遗体 B 未搜刮且仍含咒刃
  const corpseA: UnknownCorpse = {
    generation: 1,
    originName: { zh: '前代甲', en: 'Gen 1' },
    nodeId: 'pine_trail',
    items: [bladeA, meatA],
    takenItemKeys: [getCorpseItemKey(bladeA, 0)],
    looted: false,
  };
  const corpseB: UnknownCorpse = {
    generation: 2,
    originName: { zh: '前代乙', en: 'Gen 2' },
    nodeId: 'ashen_ruins',
    items: [bladeB],
    takenItemKeys: [],
    looted: false,
  };

  const multiCorpseWorld: WorldHistory = {
    ...world,
    generation: 3,
    corpses: [corpseA, corpseB],
  };
  const gen3 = createNewRun(multiCorpseWorld, 'exiled_hunter', 'PLAYING', fixedRoll);

  // 遗体 B 仍有咒刃 -> 阻断 growth_cursed_blade
  assert.equal(isLegacyEventEligible(growthBladeEvent, gen3, multiCorpseWorld, ridgeNode), false);

  // 仅当遗体 B 的咒刃也被部分搜刮拿走后 -> 即使遗体 A 尚未 looted（只剩生肉），成长事件恢复资格
  const allBladesTakenWorld: WorldHistory = {
    ...multiCorpseWorld,
    corpses: [
      corpseA,
      { ...corpseB, takenItemKeys: [getCorpseItemKey(bladeB, 0)] },
    ],
  };
  assert.equal(isLegacyEventEligible(growthBladeEvent, gen3, allBladesTakenWorld, ridgeNode), true);
});
