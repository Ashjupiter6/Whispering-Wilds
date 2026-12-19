import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import {
  REPUTATION_DELTA_TIERS,
  RESOURCE_CONFIG,
  WILDS_CALL_TIERS,
} from '../src/game/config.ts';
import { GAME_EVENTS, GAME_EVENTS_MAP } from '../src/game/data/events.ts';
import { ITEMS_CATALOG } from '../src/game/data/items.ts';
import { MAP_NODES } from '../src/game/data/map.ts';
import { buildNpcTradeSession, ENEMIES_CATALOG } from '../src/game/data/npcs.ts';
import { SPELLS_CATALOG } from '../src/game/data/spells.ts';
import {
  buyFromTradeSession,
  buyFromTradeSessionWithWorld,
  createInventoryItem,
  evaluateChoiceAvailability,
  finalizeDeathCheck,
  persistRunAndWorld,
  resolveEventChoice,
} from '../src/game/engine.ts';
import { enterEvent, isAuthorizedWorldFlag } from '../src/game/eventProgress.ts';
import { evaluateEventEligibility } from '../src/game/events/conditions.ts';
import {
  ARC_MYCELIUM_EVENTS,
  E12_OUTER_BERRY_POOL,
  getE03ForceHarvestPoisonChance,
  getE12OuterBerriesBleedChance,
} from '../src/game/events/packs/arcMycelium.ts';
import {
  ARC_RAVEN_TRADE_EVENTS,
  E06_MONKEY_FOOD_POOL,
  rollE06MonkeyRewardCount,
} from '../src/game/events/packs/arcRavenTrade.ts';
import { LEGACY_GAME_EVENTS } from '../src/game/events/packs/legacyEvents.ts';
import { validateEventRegistry } from '../src/game/events/registry.ts';
import { normalizeUnitRoll, resolveChoiceEffect } from '../src/game/events/resolver.ts';
import {
  applyCaravanRelationAction,
  applyOrchardRelationAction,
  applyRavenRelationAction,
  getConsumableCaravanDiscountGen,
  getConsumableGentleOrchardGen,
  getUnredeemedPawnedMemoryGen,
  isCaravanWanted,
  isRavenGrudgeActive,
} from '../src/game/events/worldRelations.ts';
import {
  loadStorageSnapshot,
  resetMemoryStorageForTests,
} from '../src/game/storage.ts';
import { countItem, deathCause, fixedRoll, newSession } from './v011-fixtures.ts';

function sequenceRng(values: number[]): () => number {
  let idx = 0;
  return () => {
    const val = values[Math.min(idx, values.length - 1)];
    idx += 1;
    return val;
  };
}

beforeEach((context) => {
  assert.ok('after' in context);
  resetMemoryStorageForTests();
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const records = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => records.get(key) ?? null,
      setItem: (key: string, value: string) => records.set(key, value),
      removeItem: (key: string) => records.delete(key),
      clear: () => records.clear(),
    },
  });
  context.after(() => {
    if (prior) Object.defineProperty(globalThis, 'localStorage', prior);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
});

test('P0-资源结算：E01 固定消耗 10 理智、保留条件与遗物转移且同周目不可重复领取', () => {
  // 1. 第 1 代在 pine_trail 死亡并遗留 hunter_spear
  const gen1 = newSession('exiled_hunter');
  const spear = createInventoryItem('hunter_spear', 1, fixedRoll);
  gen1.state.currentNodeId = 'pine_trail';
  gen1.state.inventory = [structuredClone(spear)];
  const dead = finalizeDeathCheck({ ...gen1.state, hp: 0 }, gen1.world, deathCause, fixedRoll);
  assert.ok(persistRunAndWorld(dead.state, dead.world).ok);

  // 2. 高理智隐藏不可执行
  const gen2 = newSession('grave_scavenger', loadStorageSnapshot().world);
  gen2.state.currentNodeId = 'elk_glade';
  gen2.state.wildsCall = 0;
  gen2.state.sanity = RESOURCE_CONFIG.lowSanityThreshold + 1;
  const highSanE01 = enterEvent(gen2.state, 'event_b2_inverted_resin_grove', { reason: 'encounter' });
  const listenChoice = GAME_EVENTS_MAP.event_b2_inverted_resin_grove.choices.find(
    (c) => c.id === 'e01_listen_forest_echo'
  )!;
  assert.equal(evaluateChoiceAvailability(listenChoice, highSanE01, gen2.world).visible, false);
  const blockedHighSan = resolveEventChoice(highSanE01, gen2.world, 'e01_listen_forest_echo', fixedRoll);
  assert.equal(blockedHighSan.state, highSanE01);

  // 3. 低理智执行：精确扣除 10 理智 + 转移前任遗物 + 写入双标记
  const lowSanState = { ...highSanE01, sanity: 30 };
  const heard = resolveEventChoice(lowSanState, gen2.world, 'e01_listen_forest_echo', () => 0);
  assert.equal(heard.error, undefined);
  assert.equal(heard.state.sanity, 20);
  assert.equal(heard.state.inventory.some((i) => i.instanceId === spear.instanceId), true);
  assert.ok(heard.state.worldMemory.some((m) => m.flag === 'b2_e01_forest_echo_heard'));
  assert.equal(heard.world.worldFlags.includes('b2_forest_echo'), true);
  assert.equal(isAuthorizedWorldFlag(heard.world, 'b2_forest_echo'), true);

  // 4. 同周目再次进入 E01 不可重复领取，新周目进入亦不可重复领取同一具已被取走的遗体
  const reEntered = enterEvent(heard.state, 'event_b2_inverted_resin_grove', { reason: 'encounter' });
  const dupAttempt = resolveEventChoice(reEntered, heard.world, 'e01_listen_forest_echo', fixedRoll);
  assert.equal(dupAttempt.state, reEntered);
  assert.equal(dupAttempt.state.inventory.filter((i) => i.instanceId === spear.instanceId).length, 1);
  assert.equal(evaluateEventEligibility(GAME_EVENTS_MAP.event_b2_inverted_resin_grove, heard.state, heard.world, MAP_NODES.elk_glade), false);

  const dead2 = finalizeDeathCheck({ ...heard.state, hp: 0 }, heard.world, deathCause, fixedRoll);
  const gen3 = newSession('grave_scavenger', dead2.world);
  gen3.state.currentNodeId = 'elk_glade';
  gen3.state.sanity = 20;
  gen3.state.wildsCall = 0;
  const gen3E01 = enterEvent(gen3.state, 'event_b2_inverted_resin_grove', { reason: 'encounter' });
  const gen3Heard = resolveEventChoice(gen3E01, gen3.world, 'e01_listen_forest_echo', fixedRoll);
  assert.equal(gen3Heard.state.sanity, 10);
  assert.equal(gen3Heard.state.inventory.some((i) => i.instanceId === spear.instanceId), false);
});

test('P0-资源结算：E03 强行采摘体力不足零副作用、正常结算数值、尊重 7 行动中毒免疫', () => {
  const s = newSession('amnesiac_scholar');
  s.state.currentNodeId = 'mist_hollow';
  s.state.wildsCall = 0;
  s.state.sanity = 80;
  s.state.inventory = [];

  // 体力不足 (9 < 10) 完全不扣费不发奖，且中毒随机判定不得提前执行
  let e03FailRngCalls = 0;
  const lowStam = enterEvent({ ...s.state, stamina: 9 }, 'event_b2_profane_mushroom_ring', {
    reason: 'encounter',
  });
  const failRes = resolveEventChoice(lowStam, s.world, 'e03_force_harvest', () => {
    e03FailRngCalls += 1;
    return 0;
  });
  assert.ok(failRes.error);
  assert.equal(e03FailRngCalls, 0);
  assert.equal(failRes.state, lowStam);
  assert.equal(countItem(failRes.state, 'milk_mushroom'), 0);
  assert.equal(countItem(failRes.state, 'matsutake'), 0);

  // RNG 透传不会改变原有 24 个 Legacy 事件的随机调用行为
  let legacyRngCalls = 0;
  const legacyEv = GAME_EVENTS_MAP.main_camp_departure;
  const legacyChoice = legacyEv.choices.find((c) => c.id === 'pray_at_marker')!;
  resolveChoiceEffect(legacyEv, legacyChoice, s.state, s.world, () => {
    legacyRngCalls += 1;
    return 0.25;
  });
  assert.equal(legacyRngCalls, 0);

  // 体力充足 (50)：扣 10 体力、理智 -8、奶白蘑菇 +2、松茸 +1、菌落声誉 -3、荒野呼唤 +2
  const okState = enterEvent({ ...s.state, stamina: 50 }, 'event_b2_profane_mushroom_ring', {
    reason: 'encounter',
  });
  const okRes = resolveEventChoice(okState, s.world, 'e03_force_harvest', () => 0.99);
  assert.equal(okRes.error, undefined);
  assert.equal(okRes.state.stamina, 40);
  assert.equal(okRes.state.sanity, 72);
  assert.equal(countItem(okRes.state, 'milk_mushroom'), 2);
  assert.equal(countItem(okRes.state, 'matsutake'), 1);
  assert.equal(okRes.state.factionReputations.mycelium, -3);
  assert.equal(okRes.state.wildsCall, 2);
  assert.equal(okRes.state.statuses.poisoned, false);

  // 重复提交拦截
  const reEntered = enterEvent(okRes.state, 'event_b2_profane_mushroom_ring', { reason: 'encounter' });
  const dup = resolveEventChoice(reEntered, okRes.world, 'e03_force_harvest', () => 0.99);
  assert.equal(dup.state, reEntered);

  // 奶白蘑菇 7 行动中毒免疫：即使 rng=0 命中中毒概率也不得陷入 poisoned
  const imm = newSession('amnesiac_scholar');
  imm.state.currentNodeId = 'mist_hollow';
  imm.state.stamina = 40;
  imm.state.statuses.poisonImmuneActions = 7;
  const immE03 = enterEvent(imm.state, 'event_b2_profane_mushroom_ring', { reason: 'encounter' });
  const immRes = resolveEventChoice(immE03, imm.world, 'e03_force_harvest', () => 0);
  assert.equal(immRes.state.statuses.poisoned, false);
  assert.equal(immRes.state.statuses.poisonImmuneActions, 6);
});

test('P0-资源结算与隔离：E05/E06/E11/E12 金币与体力门槛零扣费、死后禁动与重复提交拦截', () => {
  // 1. E05 金币不足 (31 < 32) 不扣费且保留未赎回状态
  const base = newSession('amnesiac_scholar');
  const pawnedWorld = {
    ...applyRavenRelationAction(base.world, 'pawn_memory', 1).world,
    generation: 2,
    pastRuns: [
      {
        generation: 1,
        originName: base.state.origin.name,
        ending: 'DEATH_NORMAL' as const,
        turns: 4,
        deepestNodeName: MAP_NODES.bone_cairn.name,
      },
    ],
  };
  const sE05 = newSession('exiled_hunter', pawnedWorld);
  sE05.state.currentNodeId = 'bone_cairn';
  sE05.state.gold = 31;
  const inE05 = enterEvent(sE05.state, 'event_b2_raven_lost_pawnshop', { reason: 'encounter' });
  const e05Fail = resolveEventChoice(inE05, pawnedWorld, 'e05_redeem_memory', fixedRoll);
  assert.ok(e05Fail.error);
  assert.equal(e05Fail.state, inE05);
  assert.equal(e05Fail.state.gold, 31);
  assert.equal(getUnredeemedPawnedMemoryGen(e05Fail.world, 2), 1);

  // 2. E06 触发条件校验（wildsCall < 20 不可触发）与金币不足 (7 < 8) 零扣费不抽奖励
  const sE06 = newSession('exiled_hunter');
  assert.equal(
    evaluateEventEligibility(
      GAME_EVENTS_MAP.event_b2_caged_caravan,
      { ...sE06.state, wildsCall: 19 },
      sE06.world,
      MAP_NODES.hunter_cabin
    ),
    false
  );
  const inE06LowGold = enterEvent(
    { ...sE06.state, currentNodeId: 'hunter_cabin', wildsCall: 25, gold: 7, inventory: [] },
    'event_b2_caged_caravan',
    { reason: 'encounter' }
  );
  const e06Fail = resolveEventChoice(inE06LowGold, sE06.world, 'e06_buy_cage_monkey', () => 0);
  assert.ok(e06Fail.error);
  assert.equal(e06Fail.state, inE06LowGold);
  assert.equal(e06Fail.state.inventory.length, 0);

  // 危险档 (wildsCall=40) 必须隐藏 e06_buy_cage_monkey 且禁止执行
  const e06Danger = enterEvent(
    { ...sE06.state, currentNodeId: 'hunter_cabin', wildsCall: 40, gold: 50 },
    'event_b2_caged_caravan',
    { reason: 'encounter' }
  );
  const monkeyChoice = GAME_EVENTS_MAP.event_b2_caged_caravan.choices.find(
    (c) => c.id === 'e06_buy_cage_monkey'
  )!;
  assert.equal(evaluateChoiceAvailability(monkeyChoice, e06Danger, sE06.world).visible, false);
  assert.equal(resolveEventChoice(e06Danger, sE06.world, 'e06_buy_cage_monkey', () => 0).state, e06Danger);

  // 3. E11 体力不足 (14 < 15) 零扣费；通缉态必须隐藏且不可执行
  const sE11 = newSession('exiled_hunter');
  const inE11LowStam = enterEvent(
    { ...sE11.state, currentNodeId: 'mist_hollow', stamina: 14, gold: 0, inventory: [] },
    'event_b2_sealed_wax_crate',
    { reason: 'encounter' }
  );
  const e11Fail = resolveEventChoice(inE11LowStam, sE11.world, 'e11_help_cart_friendly', fixedRoll);
  assert.ok(e11Fail.error);
  assert.equal(e11Fail.state, inE11LowStam);
  assert.equal(e11Fail.state.gold, 0);
  assert.equal(e11Fail.world, sE11.world);

  const wantedWorld = applyCaravanRelationAction(sE11.world, 'trigger_wanted', 1).world;
  const inE11Wanted = enterEvent(
    { ...sE11.state, currentNodeId: 'mist_hollow', stamina: 50 },
    'event_b2_sealed_wax_crate',
    { reason: 'encounter' }
  );
  const friendlyChoice = GAME_EVENTS_MAP.event_b2_sealed_wax_crate.choices.find(
    (c) => c.id === 'e11_help_cart_friendly'
  )!;
  assert.equal(evaluateChoiceAvailability(friendlyChoice, inE11Wanted, wantedWorld).visible, false);
  assert.equal(
    resolveEventChoice(inE11Wanted, wantedWorld, 'e11_help_cart_friendly', fixedRoll).state,
    inE11Wanted
  );

  // 4. E12 外围采集体力不足 (6 < 7) 零副作用
  const sE12 = newSession('exiled_hunter');
  const inE12LowStam = enterEvent(
    { ...sE12.state, currentNodeId: 'elk_glade', stamina: 6, inventory: [] },
    'event_b2_crimson_thorn_orchard',
    { reason: 'encounter' }
  );
  const e12Fail = resolveEventChoice(inE12LowStam, sE12.world, 'e12_pick_outer_berries', () => 0);
  assert.ok(e12Fail.error);
  assert.equal(e12Fail.state, inE12LowStam);
  assert.equal(e12Fail.state.inventory.length, 0);

  // 5. 死亡状态 (hp=0 / phase='GAME_OVER') 禁止结算任何 P0 选项
  const orchardWorld = {
    ...applyOrchardRelationAction(pawnedWorld, 'grant_gentle', 1).world,
    generation: 2,
  };
  const deadCases: Array<{ eventId: string; choiceId: string; world?: typeof orchardWorld }> = [
    { eventId: 'event_b2_inverted_resin_grove', choiceId: 'e01_listen_forest_echo', world: sE11.world },
    { eventId: 'event_b2_profane_mushroom_ring', choiceId: 'e03_force_harvest' },
    { eventId: 'event_b2_raven_lost_pawnshop', choiceId: 'e05_redeem_memory', world: pawnedWorld },
    { eventId: 'event_b2_caged_caravan', choiceId: 'e06_buy_cage_monkey' },
    { eventId: 'event_b2_sealed_wax_crate', choiceId: 'e11_help_cart_friendly' },
    { eventId: 'event_b2_crimson_thorn_orchard', choiceId: 'e12_pick_outer_berries' },
    { eventId: 'event_b2_crimson_thorn_orchard', choiceId: 'e12_gentle_orchard_harvest', world: orchardWorld },
  ];
  for (const c of deadCases) {
    const w = c.world ?? sE11.world;
    const deadSession = newSession('grave_scavenger', w);
    deadSession.state.hp = 0;
    deadSession.state.phase = 'GAME_OVER';
    deadSession.state.ending = 'DEATH_NORMAL';
    deadSession.state.sanity = 20;
    deadSession.state.gold = 100;
    deadSession.state.wildsCall = 25;
    deadSession.state.currentEventId = c.eventId;
    const beforeInv = deadSession.state.inventory.length;
    const res = resolveEventChoice(deadSession.state, w, c.choiceId, () => 0);
    assert.equal(res.state.inventory.length, beforeInv, `${c.choiceId} 死后不得发放物品`);
    assert.equal(res.state.gold, 100, `${c.choiceId} 死后不得改动金币`);
  }
});

test('P0-概率系统：E03 四档中毒边界、E06 三档猴礼、E12 两档流血边界与 RNG 异常值安全', () => {
  // 1. E03 四档概率边界 (0-39: 10%, 40-59: 20%, 60-79: 25%, 80-100: 30%)
  const e03Boundaries = [
    { wildsCall: 0, chance: 0.1 },
    { wildsCall: 39, chance: 0.1 },
    { wildsCall: 40, chance: 0.2 },
    { wildsCall: 59, chance: 0.2 },
    { wildsCall: 60, chance: 0.25 },
    { wildsCall: 79, chance: 0.25 },
    { wildsCall: 80, chance: 0.3 },
    { wildsCall: 100, chance: 0.3 },
  ];
  for (const b of e03Boundaries) {
    assert.equal(getE03ForceHarvestPoisonChance(b.wildsCall), b.chance);
    const s = newSession('exiled_hunter');
    s.state.currentNodeId = 'mist_hollow';
    s.state.wildsCall = b.wildsCall;
    s.state.stamina = 40;
    const inE03 = enterEvent(s.state, 'event_b2_profane_mushroom_ring', { reason: 'encounter' });
    const hit = resolveEventChoice(inE03, s.world, 'e03_force_harvest', () => b.chance - 0.001);
    const miss = resolveEventChoice(inE03, s.world, 'e03_force_harvest', () => b.chance);
    assert.equal(hit.state.statuses.poisoned, true, `wildsCall=${b.wildsCall} 边界以下应中毒`);
    assert.equal(miss.state.statuses.poisoned, false, `wildsCall=${b.wildsCall} 边界值不应中毒`);
  }

  // 2. E06 三档奖励 (70% 1份 / 20% 2份 / 10% 0份)，流民声誉不变、林野古灵 +3
  assert.equal(rollE06MonkeyRewardCount(0), 1);
  assert.equal(rollE06MonkeyRewardCount(0.699), 1);
  assert.equal(rollE06MonkeyRewardCount(0.7), 2);
  assert.equal(rollE06MonkeyRewardCount(0.899), 2);
  assert.equal(rollE06MonkeyRewardCount(0.9), 0);
  assert.equal(rollE06MonkeyRewardCount(0.999), 0);

  const e06OutcomeSpecs = [
    { rolls: [0.0, 0.0], expectedCount: 1 },
    { rolls: [0.699, 0.85], expectedCount: 1 },
    { rolls: [0.7, 0.1, 0.99], expectedCount: 2 },
    { rolls: [0.899, 0.4, 0.6], expectedCount: 2 },
    { rolls: [0.9], expectedCount: 0 },
    { rolls: [0.999], expectedCount: 0 },
  ];
  for (const spec of e06OutcomeSpecs) {
    const s = newSession('exiled_hunter');
    s.state.currentNodeId = 'hunter_cabin';
    s.state.wildsCall = 30;
    s.state.gold = 20;
    s.state.inventory = [];
    const inE06 = enterEvent(s.state, 'event_b2_caged_caravan', { reason: 'encounter' });
    const res = resolveEventChoice(inE06, s.world, 'e06_buy_cage_monkey', sequenceRng(spec.rolls));
    assert.equal(res.error, undefined);
    assert.equal(res.state.gold, 12);
    assert.equal(res.state.factionReputations.wanderers, 0);
    assert.equal(res.state.factionReputations.wild_spirits, 3);
    const totalGained = res.state.inventory.reduce((acc, it) => acc + it.quantity, 0);
    assert.equal(totalGained, spec.expectedCount);
    for (const it of res.state.inventory) {
      assert.ok((E06_MONKEY_FOOD_POOL as readonly string[]).includes(it.itemId));
    }
    // 购买成功后重复提交被拦截
    const reEntered = enterEvent(res.state, 'event_b2_caged_caravan', { reason: 'encounter' });
    assert.equal(resolveEventChoice(reEntered, res.world, 'e06_buy_cage_monkey', () => 0).state, reEntered);
  }

  // 3. E12 两档流血边界 (0-59: 10%, 60-100: 20%) + 3 份红/黄/蓝浆果
  const e12Boundaries = [
    { wildsCall: 0, chance: 0.1 },
    { wildsCall: 59, chance: 0.1 },
    { wildsCall: 60, chance: 0.2 },
    { wildsCall: 100, chance: 0.2 },
  ];
  for (const b of e12Boundaries) {
    assert.equal(getE12OuterBerriesBleedChance(b.wildsCall), b.chance);
    const s = newSession('exiled_hunter');
    s.state.currentNodeId = 'elk_glade';
    s.state.wildsCall = b.wildsCall;
    s.state.stamina = 30;
    s.state.inventory = [];
    const inE12 = enterEvent(s.state, 'event_b2_crimson_thorn_orchard', { reason: 'encounter' });

    const bleedHit = resolveEventChoice(
      inE12,
      s.world,
      'e12_pick_outer_berries',
      sequenceRng([b.chance - 0.001, 0.0, 0.4, 0.8])
    );
    assert.equal(bleedHit.state.stamina, 23);
    assert.equal(bleedHit.state.statuses.bleeding, true);
    assert.equal(bleedHit.state.inventory.reduce((acc, i) => acc + i.quantity, 0), 3);
    for (const item of bleedHit.state.inventory) {
      assert.ok((E12_OUTER_BERRY_POOL as readonly string[]).includes(item.itemId));
    }

    const bleedMiss = resolveEventChoice(
      inE12,
      s.world,
      'e12_pick_outer_berries',
      sequenceRng([b.chance, 0.1, 0.5, 0.9])
    );
    assert.equal(bleedMiss.state.statuses.bleeding, false);
    assert.equal(bleedMiss.state.inventory.reduce((acc, i) => acc + i.quantity, 0), 3);
  }

  // 4. 随机数边界与异常值处理 (0, 1, 1.5, -0.2, NaN, Infinity, -Infinity)
  const extremeRolls = [0, 1, 1.5, -0.2, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
  for (const r of extremeRolls) {
    const normalized = normalizeUnitRoll(() => r);
    assert.ok(normalized >= 0 && normalized < 1, `normalizeUnitRoll(${r}) 必须落在 [0, 1)`);

    // 确保事件内消耗完预设序列后，后续引擎 tick/选事件使用安全固定值 0.5
    const safeEventRng = sequenceRng([r, 0.5]);

    const s = newSession('exiled_hunter');
    s.state.currentNodeId = 'elk_glade';
    s.state.wildsCall = 30;
    s.state.stamina = 40;
    s.state.gold = 30;
    s.state.inventory = [];

    const e03Res = resolveEventChoice(
      enterEvent(s.state, 'event_b2_profane_mushroom_ring', { reason: 'encounter' }),
      s.world,
      'e03_force_harvest',
      safeEventRng
    );
    assert.equal(e03Res.error, undefined);

    const e06Res = resolveEventChoice(
      enterEvent(s.state, 'event_b2_caged_caravan', { reason: 'encounter' }),
      s.world,
      'e06_buy_cage_monkey',
      sequenceRng([r, r, r, 0.5])
    );
    assert.equal(e06Res.error, undefined);
    for (const it of e06Res.state.inventory) {
      assert.ok(Object.hasOwn(ITEMS_CATALOG, it.itemId));
    }

    const e12Res = resolveEventChoice(
      enterEvent(s.state, 'event_b2_crimson_thorn_orchard', { reason: 'encounter' }),
      s.world,
      'e12_pick_outer_berries',
      sequenceRng([r, r, r, r, 0.5])
    );
    assert.equal(e12Res.error, undefined);
    assert.equal(e12Res.state.inventory.reduce((acc, it) => acc + it.quantity, 0), 3);
    for (const it of e12Res.state.inventory) {
      assert.ok((E12_OUTER_BERRY_POOL as readonly string[]).includes(it.itemId));
    }
  }
});

test('P0-跨周目系统：E05 赎回、E11 首件 0.85× 折扣、E12 温和果园与多标签页并发防回退', () => {
  // === A. E05 记忆赎回：无典当必隐藏、无法通过 resolver 伪造典当，赎回后清空、持久化并防多标签页回退 ===
  const cleanSession = newSession('amnesiac_scholar');
  cleanSession.state.currentNodeId = 'bone_cairn';
  cleanSession.state.gold = 100;
  const cleanE05 = enterEvent(cleanSession.state, 'event_b2_raven_lost_pawnshop', { reason: 'encounter' });
  const pawnChoice = GAME_EVENTS_MAP.event_b2_raven_lost_pawnshop.choices.find(
    (c) => c.id === 'e05_pawn_memory'
  )!;
  const pawnViaResolver = resolveChoiceEffect(
    GAME_EVENTS_MAP.event_b2_raven_lost_pawnshop,
    pawnChoice,
    cleanE05,
    cleanSession.world,
    fixedRoll
  );
  assert.equal(pawnViaResolver.ravenAction, undefined);
  const redeemChoice = GAME_EVENTS_MAP.event_b2_raven_lost_pawnshop.choices.find(
    (c) => c.id === 'e05_redeem_memory'
  )!;
  assert.equal(evaluateChoiceAvailability(redeemChoice, cleanE05, cleanSession.world).visible, false);
  assert.equal(resolveEventChoice(cleanE05, cleanSession.world, 'e05_redeem_memory', fixedRoll).state, cleanE05);

  const wPawned = {
    ...applyRavenRelationAction(cleanSession.world, 'pawn_memory', 1).world,
    generation: 2,
    pastRuns: [
      {
        generation: 1,
        originName: cleanSession.state.origin.name,
        ending: 'DEATH_NORMAL' as const,
        turns: 6,
        deepestNodeName: MAP_NODES.bone_cairn.name,
      },
    ],
  };
  const gen2E05Session = newSession('exiled_hunter', wPawned);
  gen2E05Session.state.currentNodeId = 'bone_cairn';
  gen2E05Session.state.gold = 50;
  assert.ok(persistRunAndWorld(gen2E05Session.state, gen2E05Session.world).ok);
  const snapGen2E05 = loadStorageSnapshot();
  const inGen2E05 = enterEvent(snapGen2E05.activeRun!, 'event_b2_raven_lost_pawnshop', { reason: 'encounter' });
  const redeemed = resolveEventChoice(inGen2E05, snapGen2E05.world, 'e05_redeem_memory', fixedRoll);
  assert.equal(redeemed.error, undefined);
  assert.equal(redeemed.state.gold, 18);
  assert.equal(getUnredeemedPawnedMemoryGen(redeemed.world, 2), null);
  assert.ok(redeemed.state.worldMemory.some((m) => m.flag === 'b2_e05_memory_redeemed'));

  assert.ok(persistRunAndWorld(redeemed.state, redeemed.world).ok);
  const reloadedE05 = loadStorageSnapshot();
  assert.equal(reloadedE05.status, 'OK');
  assert.ok(reloadedE05.activeRun!.worldMemory.some((m) => m.flag === 'b2_e05_memory_redeemed'));
  assert.equal(getUnredeemedPawnedMemoryGen(reloadedE05.world, 2), null);
  // 多标签页试图回退 redeemedMemoryGens 必遭 VERSION_CONFLICT
  const staleE05World = {
    ...reloadedE05.world,
    worldRelations: wPawned.worldRelations,
  };
  assert.equal(persistRunAndWorld(reloadedE05.activeRun!, staleE05World).reason, 'VERSION_CONFLICT');
  // 第 3 代不可再次赎回同一份记忆
  const deadAfterRedeem = finalizeDeathCheck({ ...reloadedE05.activeRun!, hp: 0 }, reloadedE05.world, deathCause, fixedRoll);
  const gen3E05 = newSession('amnesiac_scholar', deadAfterRedeem.world);
  assert.equal(getUnredeemedPawnedMemoryGen(gen3E05.world, 3), null);

  // === B. E11 助推：当周目获 8 金+生肉+流民+6+信誉+1，下周目首次购买享 0.85× 折扣并一次性消费 ===
  resetMemoryStorageForTests();
  localStorage.clear();
  const s11 = newSession('exiled_hunter');
  s11.state.currentNodeId = 'mist_hollow';
  s11.state.stamina = 40;
  s11.state.gold = 10;
  s11.state.inventory = [];
  assert.ok(persistRunAndWorld(s11.state, s11.world).ok);

  const inE11 = enterEvent(loadStorageSnapshot().activeRun!, 'event_b2_sealed_wax_crate', { reason: 'encounter' });
  const helped = resolveEventChoice(inE11, loadStorageSnapshot().world, 'e11_help_cart_friendly', fixedRoll);
  assert.equal(helped.error, undefined);
  assert.equal(helped.state.stamina, 25);
  assert.equal(helped.state.gold, 18);
  assert.equal(countItem(helped.state, 'raw_meat'), 1);
  assert.equal(helped.state.factionReputations.wanderers, 6);
  assert.equal(helped.world.worldRelations?.caravan.trustCount, 1);
  assert.deepEqual(helped.world.worldRelations?.caravan.discountGrantedGens, [1]);
  // 本周目尚未进入下一代，不可立即消费自己的折扣
  assert.equal(getConsumableCaravanDiscountGen(helped.world, 1), null);
  assert.ok(persistRunAndWorld(helped.state, helped.world).ok);

  // 即使通过某种方式在同一事件重复提交也无法获得多个折扣
  const dupE11 = resolveEventChoice(
    enterEvent(helped.state, 'event_b2_sealed_wax_crate', { reason: 'encounter' }),
    helped.world,
    'e11_help_cart_friendly',
    fixedRoll
  );
  assert.deepEqual(dupE11.world.worldRelations?.caravan.discountGrantedGens, [1]);

  // 死亡进入第 2 代并重载存档后消费 0.85× 首件折扣
  const snapHelped = loadStorageSnapshot();
  const dead11 = finalizeDeathCheck({ ...snapHelped.activeRun!, hp: 0 }, snapHelped.world, deathCause, fixedRoll);
  assert.ok(persistRunAndWorld(dead11.state, dead11.world).ok);
  const reloadedWorld11 = loadStorageSnapshot().world;
  const gen2TradeSessionOwner = newSession('amnesiac_scholar', reloadedWorld11);
  gen2TradeSessionOwner.state.gold = 200;
  assert.equal(getConsumableCaravanDiscountGen(reloadedWorld11, 2), 1);

  const tradeWithDiscount = buildNpcTradeSession('wanderer_peddler', gen2TradeSessionOwner.state, reloadedWorld11);
  assert.equal(tradeWithDiscount.firstItemDiscountActive, true);
  const bandageDiscountPrice = tradeWithDiscount.offers.find((o) => o.itemId === 'field_bandage')!.price;
  assert.equal(bandageDiscountPrice, Math.max(2, Math.round(ITEMS_CATALOG.field_bandage.basePrice * 0.85)));

  gen2TradeSessionOwner.state.trade = tradeWithDiscount;
  const persistedGen2 = persistRunAndWorld(gen2TradeSessionOwner.state, reloadedWorld11);
  assert.ok(persistedGen2.ok);
  const snapGen2 = loadStorageSnapshot();

  // 购买失败（金币不足 / 库存为 0 / 死后 / 传空 world 绕过）均不得消费折扣
  const noGoldBuy = buyFromTradeSessionWithWorld(
    { ...snapGen2.activeRun!, gold: bandageDiscountPrice - 1 },
    snapGen2.world,
    'field_bandage',
    fixedRoll
  );
  assert.ok(noGoldBuy.error);
  assert.equal(getConsumableCaravanDiscountGen(noGoldBuy.world!, 2), 1);

  const zeroStockState = {
    ...snapGen2.activeRun!,
    trade: {
      ...snapGen2.activeRun!.trade!,
      offers: snapGen2.activeRun!.trade!.offers.map((o) =>
        o.itemId === 'field_bandage' ? { ...o, stock: 0 } : o
      ),
    },
  };
  const zeroStockBuy = buyFromTradeSessionWithWorld(zeroStockState, snapGen2.world, 'field_bandage', fixedRoll);
  assert.equal(getConsumableCaravanDiscountGen(zeroStockBuy.world!, 2), 1);

  const deadBuy = buyFromTradeSessionWithWorld(
    { ...snapGen2.activeRun!, hp: 0, phase: 'GAME_OVER' },
    snapGen2.world,
    'field_bandage',
    fixedRoll
  );
  assert.equal(getConsumableCaravanDiscountGen(deadBuy.world!, 2), 1);

  const noWorldBuy = buyFromTradeSession(snapGen2.activeRun!, 'field_bandage', fixedRoll);
  assert.ok(noWorldBuy.error);
  assert.equal(noWorldBuy.state.gold, 200);

  const boughtFirst = buyFromTradeSessionWithWorld(
    snapGen2.activeRun!,
    snapGen2.world,
    'field_bandage',
    fixedRoll
  );
  assert.equal(boughtFirst.error, undefined);
  assert.equal(boughtFirst.state.gold, 200 - bandageDiscountPrice);
  assert.equal(boughtFirst.state.trade?.firstItemDiscountActive, false);
  assert.equal(getConsumableCaravanDiscountGen(boughtFirst.world!, 2), null);
  const bandageNormalPrice = boughtFirst.state.trade?.offers.find((o) => o.itemId === 'field_bandage')!.price;
  assert.equal(bandageNormalPrice, ITEMS_CATALOG.field_bandage.basePrice);
  assert.ok(persistRunAndWorld(boughtFirst.state, boughtFirst.world!).ok);
  const snapAfterBuy = loadStorageSnapshot();

  // 第二个标签页持未刷新的折扣会话在折扣已被消费后发起购买，必须被拦截并零扣费
  const staleTabBuy = buyFromTradeSessionWithWorld(
    snapGen2.activeRun!,
    snapAfterBuy.world,
    'field_bandage',
    fixedRoll
  );
  assert.ok(staleTabBuy.error);
  assert.equal(staleTabBuy.state.gold, 200);

  // 多标签页试图回退 discountConsumedGens 必遭冲突
  const staleDiscountWorld = {
    ...snapAfterBuy.world,
    worldRelations: reloadedWorld11.worldRelations,
  };
  assert.equal(persistRunAndWorld(snapAfterBuy.activeRun!, staleDiscountWorld).reason, 'VERSION_CONFLICT');

  // 商队通缉期间暂屏蔽折扣但清除通缉后未消费折扣仍完整保留；渡鸦记仇亦不覆盖折扣状态
  const unconsumedWorld = snapGen2.world;
  const wantedDuringDiscount = applyCaravanRelationAction(unconsumedWorld, 'trigger_wanted', 2).world;
  assert.equal(getConsumableCaravanDiscountGen(wantedDuringDiscount, 2), null);
  const wantedTradeCheck = buildNpcTradeSession('wanderer_peddler', snapGen2.activeRun!, wantedDuringDiscount);
  assert.equal(wantedTradeCheck.caravanWantedSurcharge, true);
  assert.equal(wantedTradeCheck.firstItemDiscountActive, undefined);
  const clearedWanted = applyCaravanRelationAction(wantedDuringDiscount, 'clear_wanted', 2).world;
  assert.equal(getConsumableCaravanDiscountGen(clearedWanted, 2), 1);

  const withGrudgeAndWanted = applyRavenRelationAction(
    applyCaravanRelationAction(unconsumedWorld, 'trigger_wanted', 2).world,
    'trigger_grudge',
    2
  ).world;
  assert.equal(isCaravanWanted(withGrudgeAndWanted), true);
  assert.equal(isRavenGrudgeActive(withGrudgeAndWanted), true);
  const clearedAfterGrudge = applyCaravanRelationAction(
    applyRavenRelationAction(withGrudgeAndWanted, 'appease_grudge', 2).world,
    'clear_wanted',
    2
  ).world;
  assert.equal(isRavenGrudgeActive(clearedAfterGrudge), false);
  assert.equal(getConsumableCaravanDiscountGen(clearedAfterGrudge, 2), 1);

  // === C. E12 温和果园：无凭据隐藏，有凭据 0 体力 +15 饱食 +1 基础浆果无流血，限一次且防并发回退 ===
  resetMemoryStorageForTests();
  localStorage.clear();
  const s12Clean = newSession('exiled_hunter');
  const gentleChoice = GAME_EVENTS_MAP.event_b2_crimson_thorn_orchard.choices.find(
    (c) => c.id === 'e12_gentle_orchard_harvest'
  )!;
  assert.equal(evaluateChoiceAvailability(gentleChoice, s12Clean.state, s12Clean.world).visible, false);

  // 直接向 worldFlags 注入伪造温和果园标记不得绕过来源校验
  const forgedOrchardWorld = {
    ...s12Clean.world,
    worldFlags: ['gentle_orchard', 'b2_gentle_orchard', 'b2_e12_gentle_orchard_claimed'],
  };
  assert.equal(evaluateChoiceAvailability(gentleChoice, s12Clean.state, forgedOrchardWorld).visible, false);
  assert.equal(
    resolveEventChoice(
      enterEvent(s12Clean.state, 'event_b2_crimson_thorn_orchard', { reason: 'encounter' }),
      forgedOrchardWorld,
      'e12_gentle_orchard_harvest',
      fixedRoll
    ).state.satiety,
    s12Clean.state.satiety
  );
  assert.ok(persistRunAndWorld(s12Clean.state, s12Clean.world).ok);
  const baseSnap12 = loadStorageSnapshot();
  assert.equal(
    persistRunAndWorld(baseSnap12.activeRun!, {
      ...baseSnap12.world,
      worldFlags: ['gentle_orchard'],
    }).ok,
    false
  );

  // 正常经过第 1 代授予温和果园后死亡进入第 2 代（确保 storageVersion 与 commitId 对齐）
  const baseSnapAfterReject = loadStorageSnapshot();
  const dead12Gen1 = finalizeDeathCheck(
    { ...baseSnapAfterReject.activeRun!, hp: 0 },
    applyOrchardRelationAction(baseSnapAfterReject.world, 'grant_gentle', 1).world,
    deathCause,
    fixedRoll
  );
  assert.ok(persistRunAndWorld(dead12Gen1.state, dead12Gen1.world).ok);
  const wOrchard = loadStorageSnapshot().world;
  const s12Gen2 = newSession('amnesiac_scholar', wOrchard);
  s12Gen2.state.currentNodeId = 'elk_glade';
  s12Gen2.state.stamina = 0; // 验证 0 体力仍可执行
  s12Gen2.state.satiety = 50;
  s12Gen2.state.inventory = [createInventoryItem('pine_torch', 1, fixedRoll)];
  assert.ok(persistRunAndWorld(s12Gen2.state, s12Gen2.world).ok);

  const snapS12 = loadStorageSnapshot();
  const inE12Gentle = enterEvent(snapS12.activeRun!, 'event_b2_crimson_thorn_orchard', { reason: 'encounter' });
  const claimed = resolveEventChoice(inE12Gentle, snapS12.world, 'e12_gentle_orchard_harvest', () => 0);
  assert.equal(claimed.error, undefined);
  assert.equal(claimed.state.stamina, 0);
  assert.equal(claimed.state.satiety, 63); // +15 饱食再扣常规行动基础代价 2 饱食 = +13
  assert.equal(claimed.state.statuses.bleeding, false);
  const gainedBerry = claimed.state.inventory.find((i) =>
    (E12_OUTER_BERRY_POOL as readonly string[]).includes(i.itemId)
  );
  assert.ok(gainedBerry);
  assert.equal(getConsumableGentleOrchardGen(claimed.world, 2), null);
  assert.ok(persistRunAndWorld(claimed.state, claimed.world).ok);

  const reloadedOrchard = loadStorageSnapshot();
  assert.equal(getConsumableGentleOrchardGen(reloadedOrchard.world, 2), null);
  // 同代重进不可再领
  const dupGentle = resolveEventChoice(
    enterEvent(reloadedOrchard.activeRun!, 'event_b2_crimson_thorn_orchard', { reason: 'encounter' }),
    reloadedOrchard.world,
    'e12_gentle_orchard_harvest',
    () => 0
  );
  assert.equal(dupGentle.state.satiety, reloadedOrchard.activeRun!.satiety);
  // 多标签页试图回退 gentleConsumedGens 必遭 VERSION_CONFLICT
  assert.equal(
    persistRunAndWorld(reloadedOrchard.activeRun!, {
      ...reloadedOrchard.world,
      worldRelations: wOrchard.worldRelations,
    }).reason,
    'VERSION_CONFLICT'
  );
  // 第 3 代亦不可重复领取
  const dead12 = finalizeDeathCheck({ ...reloadedOrchard.activeRun!, hp: 0 }, reloadedOrchard.world, deathCause, fixedRoll);
  const gen3Orchard = newSession('exiled_hunter', dead12.world);
  assert.equal(getConsumableGentleOrchardGen(gen3Orchard.world, 3), null);
});

test('P0-隔离验证：仅解除 6 个 balance:pending，其余 27 个未批准分支保持 Fail-Closed 且核心目录零越界', () => {
  assert.equal(LEGACY_GAME_EVENTS.length + ARC_MYCELIUM_EVENTS.length + ARC_RAVEN_TRADE_EVENTS.length, 32);
  assert.ok(GAME_EVENTS.length >= 32);
  assert.equal(LEGACY_GAME_EVENTS.length, 24);
  // V0.3.2 基线 49 + Phase 1 (21) + Phase 2 Batch 1 (8) + Batch 2 (12) + Batch 3 (4 法卷) = 94 件
  assert.equal(Object.keys(ITEMS_CATALOG).length, 94);
  // V0.3.2 基线 5 + Phase 2 Batch 1 (4) + Batch 2 (6) + Batch 3 (4 探索/经济法术) = 19 个
  assert.equal(Object.keys(SPELLS_CATALOG).length, 19);
  // V0.3.2 基线 14 + Phase 2 Batch 1 (4) + Batch 2 (6) = 24 种
  assert.equal(Object.keys(ENEMIES_CATALOG).length, 24);
  assert.deepEqual(validateEventRegistry(), []);

  const unlockedP0ChoiceIds = new Set([
    'e01_listen_forest_echo',
    'e03_force_harvest',
    'e05_redeem_memory',
    'e06_buy_cage_monkey',
    'e11_help_cart_friendly',
    'e12_pick_outer_berries',
    'e12_gentle_orchard_harvest',
  ]);
  for (const id of unlockedP0ChoiceIds) {
    const found = [...ARC_MYCELIUM_EVENTS, ...ARC_RAVEN_TRADE_EVENTS]
      .flatMap((ev) => ev.choices)
      .find((ch) => ch.id === id);
    assert.ok(found, `${id} 必须存在于 Batch 2 事件中`);
    assert.equal(found.pendingFeatureTag, undefined, `${id} 应已解除隔离`);
  }

  const expectedRemainingPendingIds = [
    // E01
    'e01_scrape_resin',
    'e01_melt_with_torch',
    'e01_melt_with_fireblast',
    'e01_extract_life_essence',
    // E03
    'e03_cast_you_are_pig',
    'e03_scold_back_low_sanity',
    'e03_feed_life_essence',
    // E05
    'e05_buy_rare_goods',
    'e05_pawn_memory',
    'e05_probe_with_charm',
    'e05_rob_pile',
    // E06
    'e06_buy_cage_pillbug',
    'e06_buy_cage_imp',
    'e06_raid_caravan',
    // E07
    'e07_cut_vines',
    'e07_betray_loot',
    'e07_purify_reverse_technique',
    'e07_purify_life_essence',
    'e07_kael_companion_assist',
    // E11
    'e11_buy_wax_crate',
    'e11_inspect_with_charm',
    // E12
    'e12_dig_demon_flower',
    'e12_soothe_thorn_whip',
    // E13
    'e13_grudge_ambush',
    'e13_buy_obituary_slip',
    'e13_sign_early_checkout_shadow',
    'e13_sign_early_checkout_low_sanity',
  ];
  assert.equal(expectedRemainingPendingIds.length, 27);

  const s = newSession('grave_scavenger');
  s.state.companion = {
    npcId: 'kael',
    name: { zh: '凯德', en: 'Kael' },
    race: 'human',
    ability: 'combat_assist',
    abilityDesc: { zh: '辅助', en: 'Assist' },
  };
  s.state.sanity = 15;
  s.state.wildsCall = 85;
  s.state.gold = 999;

  for (const ev of [...ARC_MYCELIUM_EVENTS, ...ARC_RAVEN_TRADE_EVENTS]) {
    for (const ch of ev.choices) {
      if (expectedRemainingPendingIds.includes(ch.id)) {
        assert.ok(ch.pendingFeatureTag, `${ev.id}.${ch.id} 必须保留 pendingFeatureTag`);
        const st = enterEvent({ ...s.state, currentEventId: ev.id }, ev.id, { reason: 'restore' });
        const av = evaluateChoiceAvailability(ch, st, s.world);
        if (av.visible) {
          assert.ok(av.disabledReason, `${ev.id}.${ch.id} 可见时必须锁定`);
        }
        const res = resolveEventChoice(st, s.world, ch.id, fixedRoll);
        assert.equal(res.state, st, `${ev.id}.${ch.id} 必须 Fail-Closed`);
      }
    }
  }
});
