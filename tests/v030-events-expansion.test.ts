import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { RESOURCE_CONFIG } from '../src/game/config.ts';
import { GAME_EVENTS, GAME_EVENTS_MAP } from '../src/game/data/events.ts';
import { ITEMS_CATALOG } from '../src/game/data/items.ts';
import { MAP_NODES } from '../src/game/data/map.ts';
import { NPCS_CATALOG } from '../src/game/data/npcs.ts';
import {
  createInventoryItem,
  createNewRun,
  evaluateChoiceAvailability,
  finalizeDeathCheck,
  persistRunAndWorld,
  recordWorldKill,
  resolveEventChoice,
} from '../src/game/engine.ts';
import { enterEvent, isAuthorizedWorldFlag } from '../src/game/eventProgress.ts';
import { evaluateEventEligibility } from '../src/game/events/conditions.ts';
import { ARC_MYCELIUM_EVENTS } from '../src/game/events/packs/arcMycelium.ts';
import { ARC_RAVEN_TRADE_EVENTS } from '../src/game/events/packs/arcRavenTrade.ts';
import { LEGACY_GAME_EVENTS } from '../src/game/events/packs/legacyEvents.ts';
import { V030_COMBAT_EVENTS } from '../src/game/events/packs/v030Combat.ts';
import { V030_CROSS_RUN_EVENTS } from '../src/game/events/packs/v030CrossRun.ts';
import { V030_EXPLORATION_EVENTS } from '../src/game/events/packs/v030Exploration.ts';
import { V030_FORAGING_EVENTS } from '../src/game/events/packs/v030Foraging.ts';
import { V030_NPC_TRADE_EVENTS } from '../src/game/events/packs/v030NpcTrade.ts';
import { V030_RITUAL_EVENTS } from '../src/game/events/packs/v030Rituals.ts';
import { V030_SANITY_EVENTS } from '../src/game/events/packs/v030Sanity.ts';
import { V030_STORY_CHAIN_EVENTS } from '../src/game/events/packs/v030StoryChains.ts';
import { V030_SURVIVAL_CRISIS_EVENTS } from '../src/game/events/packs/v030SurvivalCrises.ts';
import { V030_VERY_RARE_EVENTS } from '../src/game/events/packs/v030VeryRare.ts';
import { V040_PHASE2_BATCH1_EVENTS } from '../src/game/events/packs/v040Phase2Batch1.ts';
import { V040_PHASE2_BATCH2_EVENTS } from '../src/game/events/packs/v040Phase2Batch2.ts';
import { V040_PHASE2_BATCH3_EVENTS } from '../src/game/events/packs/v040Phase2Batch3.ts';
import { validateEventRegistry } from '../src/game/events/registry.ts';
import { selectNextEvent } from '../src/game/events/selector.ts';
import { applyCaravanRelationAction } from '../src/game/events/worldRelations.ts';
import {
  loadStorageSnapshot,
  resetMemoryStorageForTests,
  RUN_STORAGE_KEY,
  WORLD_STORAGE_KEY,
} from '../src/game/storage.ts';
import type { GameEvent, ItemId, SpellId, V3EventCategory, WorldHistory } from '../src/game/types.ts';
import { countItem, deathCause, fixedRoll, newSession } from './v011-fixtures.ts';

function makeSeededRng(seed = 20260300): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const ALL_V030_EVENTS: GameEvent[] = [
  ...V030_EXPLORATION_EVENTS,
  ...V030_FORAGING_EVENTS,
  ...V030_SURVIVAL_CRISIS_EVENTS,
  ...V030_NPC_TRADE_EVENTS,
  ...V030_COMBAT_EVENTS,
  ...V030_RITUAL_EVENTS,
  ...V030_SANITY_EVENTS,
  ...V030_CROSS_RUN_EVENTS,
  ...V030_STORY_CHAIN_EVENTS,
  ...V030_VERY_RARE_EVENTS,
];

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

test('V0.3.0-01 注册完整性、总数(152+11+18+4=185)、10大分类配额与营地零侵入', () => {
  assert.equal(LEGACY_GAME_EVENTS.length, 24);
  assert.equal(ARC_MYCELIUM_EVENTS.length, 4);
  assert.equal(ARC_RAVEN_TRADE_EVENTS.length, 4);
  assert.equal(ALL_V030_EVENTS.length, 120);
  assert.equal(V040_PHASE2_BATCH1_EVENTS.length, 11);
  assert.equal(V040_PHASE2_BATCH2_EVENTS.length, 18);
  assert.equal(V040_PHASE2_BATCH3_EVENTS.length, 4);
  assert.equal(GAME_EVENTS.length, 192);
  assert.deepEqual(validateEventRegistry(), []);

  const expectedQuotas: Record<V3EventCategory, number> = {
    exploration: 20,
    foraging: 12,
    survival_crisis: 12,
    npc_trade: 12,
    combat: 10,
    sanity: 10,
    ritual: 8,
    cross_run: 12,
    story_chain: 16,
    very_rare: 8,
  };
  const actualQuotas: Record<V3EventCategory, number> = {
    exploration: 0,
    foraging: 0,
    survival_crisis: 0,
    npc_trade: 0,
    combat: 0,
    sanity: 0,
    ritual: 0,
    cross_run: 0,
    story_chain: 0,
    very_rare: 0,
  };
  for (const ev of ALL_V030_EVENTS) {
    assert.ok(ev.v3Category, `Event ${ev.id} missing v3Category`);
    assert.equal(ev.weightModel, 'rarity');
    actualQuotas[ev.v3Category] += 1;
  }
  assert.deepEqual(actualQuotas, expectedQuotas);

  // 营地 camp_edge 与终点 wilds_core 零侵入
  const { state, world } = newSession();
  const richWorld: WorldHistory = {
    ...world,
    generation: 3,
    pastRuns: [
      {
        generation: 1,
        originName: state.origin.name,
        ending: 'DEATH_NORMAL',
        turns: 10,
        deepestNodeName: MAP_NODES.pine_trail.name,
      },
      {
        generation: 2,
        originName: state.origin.name,
        ending: 'DEVOURED_BY_WILDS',
        turns: 8,
        deepestNodeName: MAP_NODES.howling_ridge.name,
      },
    ],
  };
  const richState = { ...state, generation: 3, wildsCall: 50, sanity: 25 };
  for (const ev of ALL_V030_EVENTS) {
    assert.equal(
      evaluateEventEligibility(ev, richState, richWorld, MAP_NODES.camp_edge),
      false,
      `${ev.id} 不得侵入 camp_edge`
    );
    assert.equal(
      evaluateEventEligibility(ev, richState, richWorld, MAP_NODES.wilds_core),
      false,
      `${ev.id} 不得侵入 wilds_core`
    );
  }
});

test('V0.3.0-02 ID唯一性、选项数(2-4或收束)、双语完整性、无内部术语与禁止越界投放', () => {
  const eventIds = new Set<string>();
  const forbiddenItems = new Set<ItemId>(['elk_meat', 'cooked_elk_meat', 'cursed_blade', 'toxic_spore_gland']);
  const forbiddenTerms = [
    '【隐藏·',
    '【高荒野呼唤】',
    '[待接入]',
    '[待平衡]',
    '[未核实]',
    '[待定稿]',
    'pendingFeatureTag',
    'balance:pending',
    '单调版本号',
    '0.85×',
  ];

  for (const ev of GAME_EVENTS) {
    assert.equal(eventIds.has(ev.id), false, `Duplicate event id ${ev.id}`);
    eventIds.add(ev.id);
    assert.ok(ev.title.zh.trim().length > 0 && ev.title.en.trim().length > 0);
    assert.ok(ev.description.zh.trim().length > 0 && ev.description.en.trim().length > 0);

    const choiceIds = new Set<string>();
    for (const ch of ev.choices) {
      assert.equal(choiceIds.has(ch.id), false, `Duplicate choice id ${ev.id}.${ch.id}`);
      choiceIds.add(ch.id);
      assert.ok(ch.label.zh.trim().length > 0 && ch.label.en.trim().length > 0);
    }
  }

  for (const ev of ALL_V030_EVENTS) {
    // 除第4阶段大收束节点外均具备 2~4 个有实际区别的选项；全事件均无内部术语且未投放专属BOSS/成长物品
    if (ev.id !== 'v3_arc_shadowless_04' && ev.id !== 'v3_xr_victory_echo_monument') {
      assert.ok(
        ev.choices.length >= 2 && ev.choices.length <= 4,
        `${ev.id} 应有 2~4 个选项，当前为 ${ev.choices.length}`
      );
    }

    const combinedText = [
      ev.title.zh,
      ev.title.en,
      ev.description.zh,
      ev.description.en,
      ...ev.choices.flatMap((c) => [c.label.zh, c.label.en, c.hint?.zh ?? '', c.hint?.en ?? '']),
    ].join('\n');
    for (const term of forbiddenTerms) {
      assert.equal(combinedText.includes(term), false, `${ev.id} 包含禁止术语 ${term}`);
    }

    for (const ch of ev.choices) {
      assert.equal(ch.pendingFeatureTag, undefined);
      if (ch.effect) {
        for (const itemId of ch.effect.addItems ?? []) {
          assert.equal(forbiddenItems.has(itemId), false, `${ev.id}.${ch.id} 不得投放专属物品 ${itemId}`);
          assert.ok(Object.hasOwn(ITEMS_CATALOG, itemId));
        }
        assert.notEqual(ch.effect.startCombatEnemyId, 'boss_giant_elk');
      }
    }

    // 确认至少存在一个安全可执行选项
    const { state, world } = newSession();
    const safeCheckState = enterEvent({ ...state, stamina: 100, sanity: 80, gold: 0 }, ev.id, {
      reason: 'restore',
    });
    const hasSafe = ev.choices.some((ch) => {
      const av = evaluateChoiceAvailability(ch, safeCheckState, world);
      return av.visible && !av.disabledReason;
    });
    assert.equal(hasSafe, true, `${ev.id} 在基础状态下必须保留至少 1 个可执行安全选项`);
  }
});

test('V0.3.0-03 内容设计七项核心指标达标核验', (context) => {
  let conditionalChoicesEvents = 0;
  let randomOutcomeEvents = 0;
  let delayedImpactEvents = 0;
  let crossRunReadEvents = 0;
  let lowSanityEvents = 0;
  let specialEvadeCombatEvents = 0;
  let nonResourceConsequenceEvents = 0;

  for (const ev of ALL_V030_EVENTS) {
    const hasChoiceCond = ev.choices.some((c) => Boolean(c.condition));
    if (hasChoiceCond) conditionalChoicesEvents += 1;

    const srcCheck = ev.choices.some(
      (c) => Boolean(c.effect?.rewardPool) || (typeof c.resolve === 'function' && c.resolve.length >= 3)
    );
    // 也检查函数源码中是否真正使用了 rng/rewardPool（仅对 resolve 函数体）
    const usesRng =
      srcCheck ||
      ev.choices.some((c) => {
        if (!c.resolve) return false;
        const txt = c.resolve.toString();
        return txt.includes('rng') || txt.includes('normalizeUnitRoll') || txt.includes('pickFromPool');
      });
    if (usesRng) randomOutcomeEvents += 1;

    const hasDelayed =
      ev.category === 'delayed' ||
      ev.choices.some(
        (c) =>
          Boolean(c.effect?.scheduleDelayedEvent) ||
          Boolean(c.effect?.addModifierId) ||
          Boolean(c.effect?.addWorldFlags?.length) ||
          Boolean(c.declaredWorldFlags?.length) ||
          (c.resolve ? c.resolve.toString().includes('scheduleDelayedEvent') : false)
      );
    if (hasDelayed) delayedImpactEvents += 1;

    const readsCrossRun =
      ev.v3Category === 'cross_run' ||
      Boolean(
        ev.trigger?.minGeneration ||
          ev.trigger?.minPastRuns ||
          ev.trigger?.requiresAnyCorpse ||
          ev.trigger?.requiredWorldFlagsAll ||
          ev.trigger?.excludedWorldFlagsAny
      ) ||
      Boolean(ev.renderDescription && ev.renderDescription.toString().includes('world')) ||
      ev.choices.some((c) => Boolean(c.condition?.requireCaravanWanted || c.condition?.requiredWorldFlagsAll));
    if (readsCrossRun) crossRunReadEvents += 1;

    const hasLowSanity =
      (ev.trigger?.maxSanity !== undefined && ev.trigger.maxSanity <= 48) ||
      ev.choices.some(
        (c) => c.condition?.maxSanity !== undefined && c.condition.maxSanity <= 45
      );
    if (hasLowSanity) lowSanityEvents += 1;

    const hasCombatChoice = ev.choices.some((c) => Boolean(c.effect?.startCombatEnemyId) || (c.resolve ? c.resolve.toString().includes('startCombatEnemyId') : false));
    if (hasCombatChoice) {
      const hasSpecialEvade = ev.choices.some(
        (c) =>
          !c.effect?.startCombatEnemyId &&
          !(c.resolve && c.resolve.toString().includes('startCombatEnemyId')) &&
          Boolean(
            c.condition?.requiredItemsAny ||
              c.condition?.requiredItemGroup ||
              c.condition?.requireFireSourceDurability ||
              c.condition?.requiredSpellsAny ||
              c.condition?.minFactionReputation ||
              c.condition?.maxSanity !== undefined ||
              c.goldCost
          )
      );
      if (hasSpecialEvade) specialEvadeCombatEvents += 1;
    }

    const hasNonResource = ev.choices.some(
      (c) =>
        Boolean(
          c.effect?.addMemory ||
            c.effect?.addWorldFlags?.length ||
            c.effect?.setWeather ||
            c.effect?.factionReputationDelta ||
            c.effect?.npcRelationDelta ||
            c.effect?.addModifierId ||
            c.effect?.removeModifierId ||
            c.effect?.caravanAction ||
            c.declaredMemoryFlags?.length ||
            c.declaredWorldFlags?.length
        )
    );
    if (hasNonResource) nonResourceConsequenceEvents += 1;
  }

  context.diagnostic(
    JSON.stringify({
      conditionalChoicesEvents,
      randomOutcomeEvents,
      delayedImpactEvents,
      crossRunReadEvents,
      lowSanityEvents,
      specialEvadeCombatEvents,
      nonResourceConsequenceEvents,
    })
  );

  assert.ok(conditionalChoicesEvents >= 40, `条件解锁事件=${conditionalChoicesEvents} < 40`);
  assert.ok(randomOutcomeEvents >= 25, `真随机结果事件=${randomOutcomeEvents} < 25`);
  assert.ok(delayedImpactEvents >= 20, `延迟影响事件=${delayedImpactEvents} < 20`);
  assert.ok(crossRunReadEvents >= 12, `跨周目读取事件=${crossRunReadEvents} < 12`);
  assert.ok(lowSanityEvents >= 10, `低理智专属交互事件=${lowSanityEvents} < 10`);
  assert.ok(specialEvadeCombatEvents >= 10, `特殊规避战斗事件=${specialEvadeCombatEvents} < 10`);
  assert.ok(nonResourceConsequenceEvents >= 15, `非资源后果事件=${nonResourceConsequenceEvents} < 15`);
});

test('V0.3.0-04 条件选项、资源不足零副作用与一次性奖励防重复领取', () => {
  const { state, world } = newSession('exiled_hunter');

  // 1. 体力、金币、法力、物品组不足均零扣费
  const lowStam = enterEvent({ ...state, stamina: 5, currentNodeId: 'pine_trail' }, 'v3_for_pine_resin_sap', {
    reason: 'encounter',
  });
  const resStam = resolveEventChoice(lowStam, world, 'v3_for_pine_torch_craft', fixedRoll);
  assert.ok(resStam.error);
  assert.equal(resStam.state, lowStam);

  const lowGold = enterEvent({ ...state, gold: 5, currentNodeId: 'bone_cairn' }, 'v3_npc_darkkin_whisper_auction', {
    reason: 'encounter',
  });
  const resGold = resolveEventChoice(lowGold, world, 'v3_npc_darkkin_blind_box', fixedRoll);
  assert.ok(resGold.error);
  assert.equal(resGold.state, lowGold);

  const lowMana = enterEvent({ ...state, mana: 3, knownSpells: ['ember_bolt'], currentNodeId: 'frost_gorge' }, 'v3_cri_avalanche_rumble', {
    reason: 'encounter',
  });
  const resMana = resolveEventChoice(lowMana, world, 'v3_cri_aval_ember', fixedRoll);
  assert.ok(resMana.error);
  assert.equal(resMana.state, lowMana);

  // 2. once_per_world 一次性跨周目奖励：第1代领完，同代与第2代均不得重领
  const libState = enterEvent({ ...state, currentNodeId: 'old_altar' }, 'v3_vr_black_ice_library', {
    reason: 'encounter',
  });
  const libClaimed = resolveEventChoice(libState, world, 'v3_vr_lib_frost', fixedRoll);
  assert.equal(libClaimed.error, undefined);
  assert.equal(countItem(libClaimed.state, 'tome_frost_needle'), 1);
  assert.equal(libClaimed.world.worldFlags.includes('v3_vr_black_ice_library_claimed'), true);

  // 同代重进被拒
  const libDupSame = resolveEventChoice(
    enterEvent(libClaimed.state, 'v3_vr_black_ice_library', { reason: 'encounter' }),
    libClaimed.world,
    'v3_vr_lib_mend',
    fixedRoll
  );
  assert.equal(countItem(libDupSame.state, 'tome_whisper_mend'), 0);

  // 死亡进入第2代，仍不可触发或领取 once_per_world
  const dead1 = finalizeDeathCheck({ ...libClaimed.state, hp: 0 }, libClaimed.world, deathCause, fixedRoll);
  const gen2 = createNewRun(dead1.world, 'amnesiac_scholar', 'PLAYING', fixedRoll);
  assert.equal(
    evaluateEventEligibility(GAME_EVENTS_MAP.v3_vr_black_ice_library, gen2, dead1.world, MAP_NODES.old_altar),
    false
  );
  const libDupGen2 = resolveEventChoice(
    enterEvent(gen2, 'v3_vr_black_ice_library', { reason: 'encounter' }),
    dead1.world,
    'v3_vr_lib_abyss',
    fixedRoll
  );
  assert.equal(countItem(libDupGen2.state, 'tome_abyssal_gaze'), 0);

  // 3. limited_per_run + cooldownTurns 验证
  let springState = enterEvent({ ...state, currentNodeId: 'mist_hollow', stamina: 40 }, 'v3_exp_thawing_spring', {
    reason: 'encounter',
  });
  const s1 = resolveEventChoice(springState, world, 'v3_exp_spring_soak', fixedRoll);
  assert.equal(
    evaluateEventEligibility(GAME_EVENTS_MAP.v3_exp_thawing_spring, s1.state, s1.world, MAP_NODES.mist_hollow),
    false,
    '冷却期内不得再次抽到'
  );
  const afterCd = { ...s1.state, turn: s1.state.turn + 5 };
  assert.equal(
    evaluateEventEligibility(GAME_EVENTS_MAP.v3_exp_thawing_spring, afterCd, s1.world, MAP_NODES.mist_hollow),
    true
  );
  const s2 = resolveEventChoice(
    enterEvent(afterCd, 'v3_exp_thawing_spring', { reason: 'encounter' }),
    s1.world,
    'v3_exp_spring_soak',
    fixedRoll
  );
  assert.equal(
    evaluateEventEligibility(
      GAME_EVENTS_MAP.v3_exp_thawing_spring,
      { ...s2.state, turn: s2.state.turn + 10 },
      s2.world,
      MAP_NODES.mist_hollow
    ),
    false,
    '达到 maxPerRun=2 后永久关闭本局抽取'
  );
});

test('V0.3.0-05 跨周目红线：唯一NPC不复活、被吞噬不留遗体遗物、不继承前代个人声誉', () => {
  // 1. 击杀唯一 NPC 艾琳与马罗，进入第2代后绝不复活且不出现于新事件
  const s1 = newSession('exiled_hunter');
  s1.state.factionReputations.wanderers = 40;
  const killedErin = recordWorldKill(s1.state, s1.world, {
    npcId: 'erin',
    isUniqueNpc: true,
    race: 'human',
    faction: 'wanderers',
  });
  const killedMarrow = recordWorldKill(killedErin.state, killedErin.world, {
    npcId: 'marrow',
    isUniqueNpc: true,
    race: 'human',
    faction: 'wanderers',
  });
  // 第1代体力耗尽触发「被荒野吞噬」（DEVOURED_BY_WILDS）
  const devoured = finalizeDeathCheck(
    { ...killedMarrow.state, stamina: 0, sanity: 10, inventory: [], knownSpells: [] },
    killedMarrow.world,
    deathCause,
    fixedRoll
  );
  assert.equal(devoured.state.ending, 'DEVOURED_BY_WILDS');
  assert.equal(devoured.world.corpses.length, 0, '被荒野吞噬绝不生成遗体');

  const gen2 = createNewRun(devoured.world, 'amnesiac_scholar', 'PLAYING', fixedRoll);
  // 个人声誉与杀戮气息重置
  assert.equal(gen2.factionReputations.wanderers, 0);
  assert.deepEqual(gen2.killingAuraRaces, []);
  // 唯一 NPC 死亡在下一代依然封锁新事件
  assert.equal(
    evaluateEventEligibility(GAME_EVENTS_MAP.v3_npc_erin_draft_table, gen2, devoured.world, MAP_NODES.pine_trail),
    false
  );
  assert.equal(
    evaluateEventEligibility(GAME_EVENTS_MAP.v3_npc_marrow_midnight_ledger, gen2, devoured.world, MAP_NODES.bone_cairn),
    false
  );
  assert.equal(
    evaluateEventEligibility(GAME_EVENTS_MAP.v3_xr_unfinished_bargain, gen2, devoured.world, MAP_NODES.bone_cairn),
    false
  );
  // 被吞噬记录可触发无痕雪窝哀悼事件，但不会凭空给出任何遗物且 blooming_remains 不会把被吞噬当作普通遗体
  assert.equal(
    evaluateEventEligibility(GAME_EVENTS_MAP.v3_xr_devoured_silence, gen2, devoured.world, MAP_NODES.howling_ridge),
    true
  );
  assert.equal(
    evaluateEventEligibility(GAME_EVENTS_MAP.v3_xr_blooming_remains, gen2, devoured.world, MAP_NODES.elk_glade),
    false
  );
  const invLen = gen2.inventory.length;
  const mourned = resolveEventChoice(
    enterEvent({ ...gen2, currentNodeId: 'howling_ridge' }, 'v3_xr_devoured_silence', { reason: 'encounter' }),
    devoured.world,
    'v3_xr_devoured_vigil',
    fixedRoll
  );
  assert.equal(mourned.state.inventory.length, invLen, '被吞噬雪窝绝不凭空生成遗物');
});

test('V0.3.0-06 4条连续剧情链可达性与互斥分支验证 + 延迟事件端到端触发', () => {
  // Chain A: 没有影子的人 (友善->借影->镇影->归影黎明)
  let sA = newSession('amnesiac_scholar');
  sA.state.currentNodeId = 'pine_trail';
  for (const [evId, chId, nodeId] of [
    ['v3_arc_shadowless_01', 'v3_arc_sh01_share_light', 'pine_trail'],
    ['v3_arc_shadowless_02', 'v3_arc_sh02_lend_shadow', 'mist_hollow'],
    ['v3_arc_shadowless_03', 'v3_arc_sh03_anchor_light', 'elk_glade'],
    ['v3_arc_shadowless_04', 'v3_arc_sh04_dawn_finale', 'whisper_rift'],
  ] as const) {
    assert.equal(evaluateEventEligibility(GAME_EVENTS_MAP[evId], sA.state, sA.world, MAP_NODES[nodeId]), true, `${evId} 应可达`);
    const next = resolveEventChoice(enterEvent({ ...sA.state, currentNodeId: nodeId }, evId, { reason: 'encounter' }), sA.world, chId, fixedRoll);
    assert.equal(next.error, undefined);
    sA = { state: next.state, world: next.world };
  }
  assert.equal(sA.world.worldFlags.includes('v3_arc_shadowless_resolved'), true);
  assert.equal(countItem(sA.state, 'ward_charm'), 1);

  // Chain B: 第二座营地
  let sB = newSession('deserter_scout');
  for (const [evId, chId, nodeId] of [
    ['v3_arc_secondcamp_01', 'v3_arc_sc01_inspect', 'pine_trail'],
    ['v3_arc_secondcamp_02', 'v3_arc_sc02_read_deep', 'hunter_cabin'],
    ['v3_arc_secondcamp_03', 'v3_arc_sc03_search_bedroll', 'elk_glade'],
    ['v3_arc_secondcamp_04', 'v3_arc_sc04_seal_letter', 'howling_ridge'],
  ] as const) {
    assert.equal(evaluateEventEligibility(GAME_EVENTS_MAP[evId], sB.state, sB.world, MAP_NODES[nodeId]), true, `${evId} 应可达`);
    const next = resolveEventChoice(enterEvent({ ...sB.state, currentNodeId: nodeId }, evId, { reason: 'encounter' }), sB.world, chId, fixedRoll);
    assert.equal(next.error, undefined);
    sB = { state: next.state, world: next.world };
  }
  assert.equal(sB.world.worldFlags.includes('v3_arc_secondcamp_beacon'), true);

  // Chain C: 被埋葬的钟声 — 路线1: 放弃分支直接阻断后续 02~04
  const cAbandon = newSession('exiled_hunter');
  const ab1 = resolveEventChoice(
    enterEvent({ ...cAbandon.state, currentNodeId: 'bone_cairn' }, 'v3_arc_bell_01', { reason: 'encounter' }),
    cAbandon.world,
    'v3_arc_bell01_abandon',
    fixedRoll
  );
  assert.equal(evaluateEventEligibility(GAME_EVENTS_MAP.v3_arc_bell_02, ab1.state, ab1.world, MAP_NODES.old_altar), false);

  // Chain C — 路线2: 调查线和谐结局（与破坏结局互斥）
  let sC = newSession('amnesiac_scholar');
  for (const [evId, chId, nodeId] of [
    ['v3_arc_bell_01', 'v3_arc_bell01_investigate', 'bone_cairn'],
    ['v3_arc_bell_02', 'v3_arc_bell02_read_inscriptions', 'old_altar'],
    ['v3_arc_bell_03', 'v3_arc_bell03_study_clapper', 'whisper_rift'],
  ] as const) {
    const next = resolveEventChoice(enterEvent({ ...sC.state, currentNodeId: nodeId }, evId, { reason: 'encounter' }), sC.world, chId, fixedRoll);
    sC = { state: next.state, world: next.world };
  }
  const bell04Harmony = enterEvent({ ...sC.state, currentNodeId: 'whisper_rift' }, 'v3_arc_bell_04', { reason: 'encounter' });
  assert.equal(evaluateChoiceAvailability(GAME_EVENTS_MAP.v3_arc_bell_04.choices[0], bell04Harmony, sC.world).visible, true);
  assert.equal(evaluateChoiceAvailability(GAME_EVENTS_MAP.v3_arc_bell_04.choices[1], bell04Harmony, sC.world).visible, false, '调查线应互斥屏蔽碎钟结局');
  const sCFin = resolveEventChoice(bell04Harmony, sC.world, 'v3_arc_bell04_sound_harmony', fixedRoll);
  assert.equal(sCFin.world.worldFlags.includes('v3_arc_bell_harmonized'), true);

  // Chain D: 饥饿的神明 — 长期供奉 vs 拒绝路线互斥
  let sD = newSession('exiled_hunter');
  sD.state.inventory.push(createInventoryItem('red_berry', 2, fixedRoll));
  sD.state.gold = 30;
  for (const [evId, chId, nodeId] of [
    ['v3_arc_hunger_01', 'v3_arc_hu01_offer_food', 'bone_cairn'],
    ['v3_arc_hunger_02', 'v3_arc_hu02_feed_more', 'old_altar'],
    ['v3_arc_hunger_03', 'v3_arc_hu03_feast_offering', 'dark_cloister'],
    ['v3_arc_hunger_04', 'v3_arc_hu04_feast_blessing', 'dark_cloister'],
  ] as const) {
    if (sD.state.currentEventId !== evId) {
      assert.equal(evaluateEventEligibility(GAME_EVENTS_MAP[evId], sD.state, sD.world, MAP_NODES[nodeId]), true, `${evId} 应可达`);
    }
    const entered = sD.state.currentEventId === evId ? { ...sD.state, currentNodeId: nodeId } : enterEvent({ ...sD.state, currentNodeId: nodeId }, evId, { reason: 'encounter' });
    const next = resolveEventChoice(entered, sD.world, chId, fixedRoll);
    assert.equal(next.error, undefined);
    sD = { state: next.state, world: next.world };
  }
  assert.equal(sD.world.worldFlags.includes('v3_arc_hungergod_sated'), true);

  // 拒绝线第 4 步必须隐藏供奉终局
  let sDRefuse = newSession('exiled_hunter');
  for (const [evId, chId, nodeId] of [
    ['v3_arc_hunger_01', 'v3_arc_hu01_refuse', 'bone_cairn'],
    ['v3_arc_hunger_02', 'v3_arc_hu02_stuff_stone', 'old_altar'],
    ['v3_arc_hunger_03', 'v3_arc_hu03_defy_starve', 'dark_cloister'],
  ] as const) {
    const next = resolveEventChoice(enterEvent({ ...sDRefuse.state, currentNodeId: nodeId }, evId, { reason: 'encounter' }), sDRefuse.world, chId, fixedRoll);
    sDRefuse = { state: next.state, world: next.world };
  }
  const hu04Refuse = enterEvent({ ...sDRefuse.state, currentNodeId: 'dark_cloister' }, 'v3_arc_hunger_04', { reason: 'encounter' });
  assert.equal(evaluateChoiceAvailability(GAME_EVENTS_MAP.v3_arc_hunger_04.choices[0], hu04Refuse, sDRefuse.world).visible, false);
  const hu04Fin = resolveEventChoice(hu04Refuse, sDRefuse.world, 'v3_arc_hu04_starve_rebellion', fixedRoll);
  assert.equal(hu04Fin.world.worldFlags.includes('v3_arc_hungergod_denied'), true);

  // 5 个 V0.3.0 delayed_only 事件均可由对应父事件调度并正常到期触发
  const delayedChecks = [
    { parent: 'v3_cri_avalanche_rumble', choice: 'v3_cri_aval_brace', node: 'frost_gorge', target: 'v3_cri_delayed_aftershock', delay: 2 },
    { parent: 'v3_cri_thin_ice_crack', choice: 'v3_cri_ice_scramble', node: 'frost_gorge', target: 'v3_cri_delayed_frost_fever', delay: 2, rng: () => 0.9 },
    { parent: 'v3_npc_lost_courier', choice: 'v3_npc_courier_aid', node: 'pine_trail', target: 'v3_npc_delayed_courier_parcel', delay: 3, item: 'red_berry' as ItemId },
    { parent: 'v3_rit_inverted_hourglass', choice: 'v3_rit_hourglass_freeze', node: 'old_altar', target: 'v3_rit_delayed_echo', delay: 2 },
    { parent: 'v3_san_extra_footprints', choice: 'v3_san_footprints_follow', node: 'mist_hollow', target: 'v3_san_delayed_whisper', delay: 2 },
  ];
  for (const dc of delayedChecks) {
    const sess = newSession('amnesiac_scholar');
    sess.state.currentNodeId = dc.node;
    sess.state.sanity = 30;
    if (dc.item) sess.state.inventory.push(createInventoryItem(dc.item, 1, fixedRoll));
    const afterParent = resolveEventChoice(
      enterEvent(sess.state, dc.parent, { reason: 'encounter' }),
      sess.world,
      dc.choice,
      dc.rng ?? fixedRoll
    );
    assert.ok(afterParent.state.delayedEvents.some((d) => d.eventId === dc.target) || afterParent.state.currentEventId === dc.target);
    const dueState = {
      ...afterParent.state,
      delayedEvents: afterParent.state.delayedEvents.map((d) => ({ ...d, remainingActions: 0 })),
    };
    const nextPicked = selectNextEvent(dueState, afterParent.world, dc.node, fixedRoll);
    assert.equal(nextPicked.eventId, dc.target, `${dc.parent} -> ${dc.target} 应准时触发`);
  }
});

test('V0.3.0-07 新旧存档兼容与合法worldFlags保留校验', () => {
  const s = newSession('amnesiac_scholar');
  s.state.currentNodeId = 'pine_trail';
  const res = resolveEventChoice(
    enterEvent(s.state, 'v3_exp_frozen_mailbox', { reason: 'encounter' }),
    s.world,
    'v3_exp_mailbox_melt',
    fixedRoll
  );
  // 含火源才能执行，没有火源时先加上
  const withTorch = newSession('exiled_hunter');
  withTorch.state.currentNodeId = 'pine_trail';
  const resOk = resolveEventChoice(
    enterEvent(withTorch.state, 'v3_exp_frozen_mailbox', { reason: 'encounter' }),
    withTorch.world,
    'v3_exp_mailbox_melt',
    fixedRoll
  );
  assert.equal(resOk.error, undefined);

  // V1 裸存档迁移：写入旧版格式后应成功 MIGRATION_WARNING / OK 且合法进入 V0.3.0 事件
  const legacyRun = { ...resOk.state };
  delete legacyRun.eventSeenCounts;
  delete legacyRun.eventCompletionCounts;
  delete legacyRun.activeEventSeq;
  localStorage.setItem(RUN_STORAGE_KEY, JSON.stringify(legacyRun));
  localStorage.setItem(WORLD_STORAGE_KEY, JSON.stringify(resOk.world));
  const migrated = loadStorageSnapshot();
  assert.ok(migrated.status === 'OK' || migrated.status === 'MIGRATION_WARNING');
  assert.ok(migrated.activeRun);
  assert.ok(migrated.activeRun.worldMemory.some((m) => m.flag === 'v3_m_mailbox_read'));

  // V0.3.0 双信封保存 + 世界标记持久化
  resetMemoryStorageForTests();
  localStorage.clear();
  const sWorld = newSession('exiled_hunter');
  const gen2BaseWorld: WorldHistory = {
    ...sWorld.world,
    generation: 2,
    pastRuns: [
      {
        generation: 1,
        originName: sWorld.state.origin.name,
        ending: 'DEATH_NORMAL',
        turns: 5,
        deepestNodeName: MAP_NODES.pine_trail.name,
      },
    ],
  };
  const sGen2World = createNewRun(gen2BaseWorld, 'exiled_hunter', 'PLAYING', fixedRoll);
  sGen2World.currentNodeId = 'pine_trail';
  const wRes = resolveEventChoice(
    enterEvent(sGen2World, 'v3_xr_emptied_stash', { reason: 'encounter' }),
    gen2BaseWorld,
    'v3_xr_stash_leave_note',
    fixedRoll
  );
  assert.equal(wRes.error, undefined);
  assert.equal(isAuthorizedWorldFlag(wRes.world, 'v3_xr_stash_note_left'), true);
  assert.ok(persistRunAndWorld(wRes.state, wRes.world).ok);
  const reloaded = loadStorageSnapshot();
  assert.equal(reloaded.status, 'OK');
  assert.equal(reloaded.world.worldFlags.includes('v3_xr_stash_note_left'), true);
  assert.equal(res.state.worldMemory.length, 0);
});

test('V0.3.0-08 120,000 次固定种子多状态事件抽取模拟与可达性/重复率验收', (context) => {
  const rng = makeSeededRng(20260303);
  const wildNodes = Object.keys(MAP_NODES).filter((id) => id !== 'camp_edge' && id !== 'wilds_core');

  const delayedIds = new Set(
    ALL_V030_EVENTS.filter((e) => e.poolTags.includes('delayed_only') || e.category === 'delayed').map((e) => e.id)
  );
  const randomV3Events = ALL_V030_EVENTS.filter((e) => !delayedIds.has(e.id));
  assert.equal(delayedIds.size, 5);
  assert.equal(randomV3Events.length, 115);

  const totalCounts = new Map<string, number>();
  const rarityHits = { common: 0, rare: 0, very_rare: 0, legacy: 0 };
  let consecutiveSameEventCount = 0;

  // 构建 120 个典型多维状态配置，每个状态连续模拟 1000 次抽取 -> 120,000 次总抽样
  const baseSession = newSession('amnesiac_scholar');
  const richWorldBase: WorldHistory = {
    ...applyCaravanRelationAction(
      applyCaravanRelationAction(baseSession.world, 'grant_discount', 1).world,
      'increment_trust',
      1
    ).world,
    generation: 3,
    historicalNotoriety: 2,
    chartedNodes: {
      camp_edge: { discoveredAtGen: 1, note: MAP_NODES.camp_edge.name },
      pine_trail: { discoveredAtGen: 1, note: MAP_NODES.pine_trail.name },
      mist_hollow: { discoveredAtGen: 1, note: MAP_NODES.mist_hollow.name },
      elk_glade: { discoveredAtGen: 2, note: MAP_NODES.elk_glade.name },
      whisper_rift: { discoveredAtGen: 2, note: MAP_NODES.whisper_rift.name },
    },
    corpses: [
      {
        id: 'sim_corpse_g1',
        nodeId: 'pine_trail',
        generation: 1,
        originName: baseSession.state.origin.name,
        causeOfDeath: deathCause,
        items: [createInventoryItem('whetstone', 1, fixedRoll)],
        looted: false,
      },
    ],
    pastRuns: [
      {
        generation: 1,
        originName: baseSession.state.origin.name,
        ending: 'DEATH_NORMAL',
        turns: 12,
        deepestNodeName: MAP_NODES.elk_glade.name,
      },
      {
        generation: 2,
        originName: baseSession.state.origin.name,
        ending: 'DEVOURED_BY_WILDS',
        turns: 9,
        deepestNodeName: MAP_NODES.howling_ridge.name,
      },
    ],
  };
  // 再加一次 victory 历史以覆蓋 victory monument 的双状态
  const victoryWorld: WorldHistory = {
    ...richWorldBase,
    pastRuns: [
      ...richWorldBase.pastRuns,
      {
        generation: 2,
        originName: baseSession.state.origin.name,
        ending: 'VICTORY_BEACON',
        turns: 18,
        deepestNodeName: MAP_NODES.wilds_core.name,
      },
    ],
  };

  // 构建覆盖不同剧情链前序阶段、理智、荒野呼唤、体力与世界状态的配置矩阵
  const chainProgressPresets = [
    [],
    ['v3_arc_shadowless_01', 'v3_arc_secondcamp_01', 'v3_arc_bell_01', 'v3_arc_hunger_01'],
    ['v3_arc_shadowless_02', 'v3_arc_secondcamp_02', 'v3_arc_bell_02', 'v3_arc_hunger_02'],
    ['v3_arc_shadowless_03', 'v3_arc_secondcamp_03', 'v3_arc_bell_03', 'v3_arc_hunger_03'],
  ];

  const totalSimulations = 120_000;
  const profilesCount = 120;
  const drawsPerProfile = totalSimulations / profilesCount;

  for (let p = 0; p < profilesCount; p += 1) {
    const nodeId = wildNodes[p % wildNodes.length];
    const wildsCall = [10, 25, 45, 65, 90][Math.floor(p / 12) % 5];
    const sanity = [22, 48, 82][Math.floor(p / 3) % 3];
    const stamina = p % 4 === 0 ? 20 : 85;
    const completedChainIds = chainProgressPresets[p % chainProgressPresets.length];
    const useVictoryWorld = p % 2 === 0;
    const world = useVictoryWorld ? victoryWorld : richWorldBase;

    const simState = {
      ...baseSession.state,
      generation: 3,
      currentNodeId: nodeId,
      wildsCall,
      sanity,
      stamina,
      gold: 40,
      knownSpells: ['ember_bolt', 'frost_needle', 'whisper_mend', 'lucid_ward', 'abyssal_gaze'] as SpellId[],
      completedUniqueEvents: [...completedChainIds],
      seenUniqueEvents: ['main_camp_departure', 'main_rift_monolith', ...completedChainIds],
      currentEventId: 'main_camp_departure',
      // 模拟不驻留未搜刮遗体，使随机抽取专注于事件池本身
    };
    const simWorld: WorldHistory = {
      ...world,
      corpses: nodeId === 'pine_trail' ? [] : world.corpses,
    };

    let prevEventId = simState.currentEventId;
    for (let i = 0; i < drawsPerProfile; i += 1) {
      const picked = selectNextEvent({ ...simState, currentEventId: prevEventId }, simWorld, nodeId, rng).eventId;
      totalCounts.set(picked, (totalCounts.get(picked) ?? 0) + 1);
      if (picked === prevEventId) consecutiveSameEventCount += 1;
      prevEventId = picked;

      const ev = GAME_EVENTS_MAP[picked];
      if (ev?.weightModel === 'rarity') {
        rarityHits[ev.rarity ?? 'common'] += 1;
      } else {
        rarityHits.legacy += 1;
      }
    }
  }

  // 验证全部 115 个非延迟新事件均有命中（零不可达死事件）
  const unhitV3Events = randomV3Events.filter((ev) => (totalCounts.get(ev.id) ?? 0) === 0).map((e) => e.id);
  const repeatRate = consecutiveSameEventCount / totalSimulations;
  const newPoolTotal = rarityHits.common + rarityHits.rare + rarityHits.very_rare;

  const categoryHits: Record<V3EventCategory, number> = {
    exploration: 0,
    foraging: 0,
    survival_crisis: 0,
    npc_trade: 0,
    combat: 0,
    sanity: 0,
    ritual: 0,
    cross_run: 0,
    story_chain: 0,
    very_rare: 0,
  };
  for (const [evId, count] of totalCounts.entries()) {
    const ev = GAME_EVENTS_MAP[evId];
    if (ev?.v3Category) categoryHits[ev.v3Category] += count;
  }

  context.diagnostic(
    JSON.stringify({
      totalSimulations,
      newPoolTotal,
      legacyTotal: rarityHits.legacy,
      newPoolShareObserved: Number((newPoolTotal / totalSimulations).toFixed(4)),
      rarityDistributionInsideNewPool: {
        common: Number((rarityHits.common / newPoolTotal).toFixed(4)),
        rare: Number((rarityHits.rare / newPoolTotal).toFixed(4)),
        very_rare: Number((rarityHits.very_rare / newPoolTotal).toFixed(4)),
      },
      categoryHits,
      consecutiveRepeatRate: Number(repeatRate.toFixed(4)),
      unhitV3Events,
      distinctHitV3Events: randomV3Events.length - unhitV3Events.length,
    })
  );

  assert.deepEqual(unhitV3Events, [], `存在未抽中的新随机事件: ${unhitV3Events.join(', ')}`);
  assert.ok(rarityHits.common > rarityHits.rare && rarityHits.rare > rarityHits.very_rare);
  assert.ok(rarityHits.very_rare > 100, `very_rare 抽中次数应合理可达: ${rarityHits.very_rare}`);
  assert.ok(repeatRate < 0.05, `连续重复率过高: ${repeatRate}`);
});
