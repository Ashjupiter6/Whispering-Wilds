import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { RESOURCE_CONFIG, WILDS_CALL_CONFIG } from '../src/game/config.ts';
import { GAME_EVENTS, GAME_EVENTS_MAP } from '../src/game/data/events.ts';
import { MAP_NODES } from '../src/game/data/map.ts';
import { NPCS_CATALOG } from '../src/game/data/npcs.ts';
import { SPELLS_CATALOG } from '../src/game/data/spells.ts';
import {
  applyAiImproviseOutcome,
  createNewRun,
  evaluateChoiceAvailability,
  finalizeDeathCheck,
  persistRunAndWorld,
  resolveEventChoice,
  selectNextEventForNode,
} from '../src/game/engine.ts';
import {
  enterEvent,
  getEventRepeatScope,
  isAuthorizedCompletedWorldEvent,
  isAuthorizedMemoryFlag,
  isAuthorizedWorldFlag,
  restoreEventProgress,
  uniqueEventClosed,
} from '../src/game/eventProgress.ts';
import { isLegacyEventEligible } from '../src/game/events/conditions.ts';
import { LEGACY_GAME_EVENTS } from '../src/game/events/packs/legacyEvents.ts';
import { registerTemporaryEvents, validateEventRegistry } from '../src/game/events/registry.ts';
import {
  computeNewPoolShare,
  computeRarityShares,
  selectNextEvent,
} from '../src/game/events/selector.ts';
import { fallbackImproviseNarrative } from '../src/game/sharedCatalog.ts';
import {
  loadStorageSnapshot,
  resetMemoryStorageForTests,
  RUN_STORAGE_KEY,
  WORLD_STORAGE_KEY,
} from '../src/game/storage.ts';
import type { GameEvent, GameState, PendingFeatureTag, WorldHistory } from '../src/game/types.ts';
import { countItem, deathCause, fixedRoll, newSession, type Session } from './v011-fixtures.ts';

// 隔离存储与内存回退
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
    },
  });
  context.after(() => {
    if (prior) Object.defineProperty(globalThis, 'localStorage', prior);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
});

/** 线性同余伪随机数生成器（确定性） */
function makeSeededRng(seed = 1337): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

/** 原 V0.2.1 参照抽取逻辑，用于逐项核验兼容适配器等价性 */
function referenceLegacySelect(
  state: GameState,
  world: WorldHistory,
  nodeId: string,
  rng: () => number
): string {
  const node = MAP_NODES[nodeId];
  const eligible = LEGACY_GAME_EVENTS.filter((ev) => {
    if (ev.poolTags.includes('delayed_only') || ev.category === 'history') return false;
    if (ev.id === 'main_camp_departure' || ev.id === 'main_wilds_core_finale') return false;
    if (ev.unique && (state.seenUniqueEvents.includes(ev.id) || uniqueEventClosed(state, ev.id))) {
      return false;
    }
    if (ev.minWildsCall !== undefined && state.wildsCall < ev.minWildsCall) return false;
    if (ev.maxWildsCall !== undefined && state.wildsCall > ev.maxWildsCall) return false;
    if (ev.minSanity !== undefined && state.sanity < ev.minSanity) return false;
    if (ev.maxSanity !== undefined && state.sanity > ev.maxSanity) return false;
    if (ev.npcId) {
      const npcDef = NPCS_CATALOG[ev.npcId];
      if (
        npcDef?.isUnique &&
        (world.slainUniqueNpcIds.includes(ev.npcId) || state.slainNpcIdsThisRun.includes(ev.npcId))
      ) {
        return false;
      }
    }
    if (ev.condition && !ev.condition(state)) return false;
    const tagMatch = node ? ev.poolTags.some((tag) => node.eventPoolTags.includes(tag)) : true;
    return tagMatch || ev.id === 'growth_talking_mushroom' || ev.id === 'growth_cursed_blade';
  });
  if (eligible.length === 0) return 'event_forgotten_supply_cache';
  const weighted = eligible.map((ev) => {
    let w = ev.priority;
    if (state.wildsCall >= WILDS_CALL_CONFIG.highTierCallThreshold) {
      const delta = state.wildsCall - WILDS_CALL_CONFIG.highTierCallThreshold;
      if (ev.priority >= 70) {
        w *= 1 + delta * WILDS_CALL_CONFIG.highTierWeightBonusPerPoint;
      } else {
        w *= Math.max(
          WILDS_CALL_CONFIG.minLowTierWeightFactor,
          1 - delta * WILDS_CALL_CONFIG.lowTierWeightPenaltyPerPoint
        );
      }
    }
    if (ev.id === 'growth_cursed_blade') {
      w *= 0.6 + (state.sanity / 100) * 1.4;
    }
    if (
      state.flowerLanguage.permanent.includes('shadow_meld') &&
      (ev.npcId === 'nyx' || ev.npcId === 'darkkin_drifter')
    ) {
      w *= 2.4;
    }
    if (state.stamina <= RESOURCE_CONFIG.antiSoftlockStaminaThreshold && ev.providesStaminaRecovery) {
      w *= RESOURCE_CONFIG.antiSoftlockWeightMultiplier;
    }
    if (ev.id === state.currentEventId && eligible.length > 1) {
      w *= 0.15;
    }
    return { ev, w };
  });
  const totalW = weighted.reduce((acc, item) => acc + item.w, 0);
  let roll = rng() * totalW;
  for (const entry of weighted) {
    roll -= entry.w;
    if (roll <= 0) return entry.ev.id;
  }
  return weighted[0].ev.id;
}

test('V0.2.2-B1 生产注册表精确保留原有24个事件、静态校验通过且未接入10个未实装法术', () => {
  assert.equal(LEGACY_GAME_EVENTS.length, 24);
  for (const legacyEv of LEGACY_GAME_EVENTS) {
    const matched = GAME_EVENTS_MAP[legacyEv.id];
    assert.ok(matched, `Missing legacy event ${legacyEv.id}`);
    assert.equal(matched.weightModel, 'legacy');
    assert.equal(getEventRepeatScope(matched), matched.unique ? 'once_per_run' : 'repeatable');
  }
  const errors = validateEventRegistry();
  assert.deepEqual(errors, []);

  // 确认剩余 9 个未实装法术均未进入正式法术目录（fireblast 已在 V0.4.0 Phase 2 Batch 1 接入，但 E01 对应选项仍保留隔离）
  for (const unintegrated of [
    'blizzard',
    'wilds_blessing',
    'abundance',
    'alchemy',
    'blade_dance',
    'you_are_pig',
    'charm',
    'reverse_technique',
    'shadow',
  ]) {
    assert.equal(Object.hasOwn(SPELLS_CATALOG, unintegrated), false);
  }
});

test('V0.2.2-B1 Legacy Compatibility Adapter 跨全地图与状态矩阵 100% 等价原算法', () => {
  const scenarios = [
    { sanity: 90, wildsCall: 0, stamina: 95, shadowMeld: false, slain: [] as string[] },
    { sanity: 25, wildsCall: 45, stamina: 15, shadowMeld: true, slain: ['erin', 'marrow'] },
    { sanity: 65, wildsCall: 85, stamina: 60, shadowMeld: false, slain: ['giant_elk'] },
  ];
  const fixedRolls = [0.001, 0.15, 0.37, 0.62, 0.84, 0.999];

  for (const nodeId of Object.keys(MAP_NODES)) {
    if (nodeId === 'camp_edge' || nodeId === 'whisper_rift' || nodeId === 'wilds_core') continue;
    for (const sc of scenarios) {
      const { state, world } = newSession();
      state.currentNodeId = nodeId;
      state.sanity = sc.sanity;
      state.wildsCall = sc.wildsCall;
      state.stamina = sc.stamina;
      state.currentEventId = 'combat_snow_wolf';
      if (sc.shadowMeld) state.flowerLanguage.permanent.push('shadow_meld');
      world.slainUniqueNpcIds = [...sc.slain];

      const node = MAP_NODES[nodeId];
      for (const ev of LEGACY_GAME_EVENTS) {
        const expectedElig =
          !ev.poolTags.includes('delayed_only') &&
          ev.category !== 'history' &&
          ev.id !== 'main_camp_departure' &&
          ev.id !== 'main_wilds_core_finale' &&
          !(ev.unique && (state.seenUniqueEvents.includes(ev.id) || uniqueEventClosed(state, ev.id))) &&
          (ev.minWildsCall === undefined || state.wildsCall >= ev.minWildsCall) &&
          (ev.maxWildsCall === undefined || state.wildsCall <= ev.maxWildsCall) &&
          (ev.minSanity === undefined || state.sanity >= ev.minSanity) &&
          (ev.maxSanity === undefined || state.sanity <= ev.maxSanity) &&
          !(ev.npcId && NPCS_CATALOG[ev.npcId]?.isUnique && world.slainUniqueNpcIds.includes(ev.npcId)) &&
          (!ev.condition || ev.condition(state)) &&
          ((node ? ev.poolTags.some((t) => node.eventPoolTags.includes(t)) : true) ||
            ev.id === 'growth_talking_mushroom' ||
            ev.id === 'growth_cursed_blade');
        assert.equal(isLegacyEventEligible(ev, state, world, node), expectedElig);
      }

      for (const r of fixedRolls) {
        const expected = referenceLegacySelect(state, world, nodeId, () => r);
        const actual = selectNextEvent(state, world, nodeId, () => r, {
          eventsOverride: LEGACY_GAME_EVENTS,
        }).eventId;
        assert.equal(actual, expected);
      }
    }
  }
});

test('V0.2.2-B1 双轨池占比公式、空桶重分配与多条件 10000 次蒙特卡洛分布验证', () => {
  assert.equal(computeNewPoolShare(10, 0), 0);
  assert.equal(computeNewPoolShare(0, 5), 1);
  assert.equal(computeNewPoolShare(4, 4), 0.5);
  assert.ok(Math.abs(computeNewPoolShare(999, 1) - 0.2505) < 1e-6);
  assert.equal(computeNewPoolShare(1, 100), 0.7); // 触及上限 0.70

  // 空桶重分配：只有 common + very_rare 时（wildsCall=0）按 80:2 重分配
  const partialShares = computeRarityShares(0, ['common', 'very_rare']);
  assert.equal(partialShares.rare, 0);
  assert.ok(Math.abs(partialShares.common - 80 / 82) < 1e-9);
  assert.ok(Math.abs(partialShares.very_rare - 2 / 82) < 1e-9);

  const mockNewEvents: GameEvent[] = [
    {
      id: 'sim_common_stamina',
      weightModel: 'rarity',
      rarity: 'common',
      providesStaminaRecovery: true,
      title: { zh: '模拟普通', en: 'Sim Common' },
      description: { zh: '描述', en: 'Desc' },
      category: 'random',
      selectionMode: 'single',
      artKey: 'clear',
      poolTags: ['forest'],
      priority: 1,
      choices: [{ id: 'ok', label: { zh: '跳过', en: 'Pass' }, effect: { narrative: { zh: '无', en: 'None' } } }],
    },
    {
      id: 'sim_rare_test',
      weightModel: 'rarity',
      rarity: 'rare',
      title: { zh: '模拟稀有', en: 'Sim Rare' },
      description: { zh: '描述', en: 'Desc' },
      category: 'random',
      selectionMode: 'single',
      artKey: 'fog',
      poolTags: ['forest'],
      priority: 1,
      choices: [{ id: 'ok', label: { zh: '跳过', en: 'Pass' }, effect: { narrative: { zh: '无', en: 'None' } } }],
    },
    {
      id: 'sim_very_rare_test',
      weightModel: 'rarity',
      rarity: 'very_rare',
      title: { zh: '模拟极稀有', en: 'Sim Very Rare' },
      description: { zh: '描述', en: 'Desc' },
      category: 'conditional',
      selectionMode: 'single',
      artKey: 'blizzard',
      poolTags: ['forest'],
      priority: 1,
      choices: [{ id: 'ok', label: { zh: '跳过', en: 'Pass' }, effect: { narrative: { zh: '无', en: 'None' } } }],
    },
  ];

  const isolatedEvents = [...LEGACY_GAME_EVENTS, ...mockNewEvents];
  const dispose = registerTemporaryEvents(mockNewEvents);
  try {
    assert.deepEqual(validateEventRegistry(), []);

    const sampleCounts = (wildsCall: number, stamina: number, iterations = 10000) => {
      const { state, world } = newSession();
      state.currentNodeId = 'pine_trail';
      state.wildsCall = wildsCall;
      state.stamina = stamina;
      state.currentEventId = 'main_camp_departure';
      const rng = makeSeededRng(2026 + wildsCall + stamina);
      const counts = new Map<string, number>();
      for (let i = 0; i < iterations; i += 1) {
        const picked = selectNextEvent(state, world, 'pine_trail', rng, {
          eventsOverride: isolatedEvents,
        }).eventId;
        counts.set(picked, (counts.get(picked) ?? 0) + 1);
      }
      return counts;
    };

    // 1. 低荒野呼唤 & 高体力：新事件池内严格近似 80 / 18 / 2
    const cLow = sampleCounts(0, 90);
    const simCommon0 = cLow.get('sim_common_stamina') ?? 0;
    const simRare0 = cLow.get('sim_rare_test') ?? 0;
    const simVR0 = cLow.get('sim_very_rare_test') ?? 0;
    const simTotal0 = simCommon0 + simRare0 + simVR0;
    assert.ok(simTotal0 > 2500 && simTotal0 < 4000, `新池总抽中应符合计算占比: ${simTotal0}`);
    assert.ok(Math.abs(simCommon0 / simTotal0 - 0.8) < 0.03);
    assert.ok(Math.abs(simRare0 / simTotal0 - 0.18) < 0.025);
    assert.ok(Math.abs(simVR0 / simTotal0 - 0.02) < 0.015);

    // 2. 高荒野呼唤 (95) & 高体力：稀有与非常稀有占比显著高于低呼唤
    const cHigh = sampleCounts(95, 90);
    const simTotal95 =
      (cHigh.get('sim_common_stamina') ?? 0) +
      (cHigh.get('sim_rare_test') ?? 0) +
      (cHigh.get('sim_very_rare_test') ?? 0);
    const rareRatio0 = simRare0 / simTotal0;
    const rareRatio95 = (cHigh.get('sim_rare_test') ?? 0) / simTotal95;
    const vrRatio0 = simVR0 / simTotal0;
    const vrRatio95 = (cHigh.get('sim_very_rare_test') ?? 0) / simTotal95;
    assert.ok(rareRatio95 > rareRatio0 + 0.08, `高呼唤 rare 应上升: ${rareRatio0} -> ${rareRatio95}`);
    assert.ok(vrRatio95 > vrRatio0 + 0.04, `高呼唤 very_rare 应上升: ${vrRatio0} -> ${vrRatio95}`);

    // 3. 低体力 (15)：防卡档事件总体命中率相比高体力 (90) 显著抬升
    const cLowStam = sampleCounts(0, 15);
    const recoveryIds = new Set(
      GAME_EVENTS.filter((e) => e.providesStaminaRecovery).map((e) => e.id)
    );
    const countRecovery = (m: Map<string, number>) =>
      Array.from(m.entries()).reduce((acc, [id, n]) => acc + (recoveryIds.has(id) ? n : 0), 0);
    assert.ok(
      countRecovery(cLowStam) > countRecovery(cLow) * 1.4,
      `低体力防卡档事件命中应显著抬升: ${countRecovery(cLow)} -> ${countRecovery(cLowStam)}`
    );
  } finally {
    dispose();
  }
});

test('V0.2.2-B1 跨周目 worldEventClaims 独立验证与 worldFlags 防伪/单调保护', () => {
  const simWorldEvent: GameEvent = {
    id: 'sim_world_monolith',
    weightModel: 'rarity',
    rarity: 'rare',
    repeatPolicy: { scope: 'once_per_world' },
    title: { zh: '跨周目试炼碑', en: 'World Stele' },
    description: { zh: '跨周目测试事件', en: 'Cross-gen test' },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['forest'],
    priority: 1,
    choices: [
      {
        id: 'engrave_world_mark',
        label: { zh: '刻下世界印记', en: 'Engrave World Mark' },
        staminaCost: 4,
        declaredWorldFlags: ['sim_world_flag_engraved'],
        declaredMemoryFlags: ['sim_run_memory_engraved'],
        effect: {
          narrative: { zh: '印记永久刻入世界。', en: 'Engraved forever.' },
          addWorldFlags: ['sim_world_flag_engraved', 'undeclared_rogue_flag'],
          addMemory: { flag: 'sim_run_memory_engraved', label: { zh: '刻碑', en: 'Engraved' } },
          addItems: ['red_berry'],
        },
      },
    ],
  };

  const dispose = registerTemporaryEvents([simWorldEvent]);
  try {
    // 第1代完成跨周目事件并死亡，进入第2代
    const s1 = newSession();
    s1.state.currentNodeId = 'pine_trail';
    s1.state = enterEvent(s1.state, 'sim_world_monolith');
    const resolved = resolveEventChoice(s1.state, s1.world, 'engrave_world_mark', fixedRoll);
    assert.equal(resolved.error, undefined);
    // 未声明的 worldFlag 必须被过滤
    assert.deepEqual(resolved.world.worldFlags, ['sim_world_flag_engraved']);
    assert.deepEqual(resolved.world.completedWorldEvents, ['sim_world_monolith']);
    assert.ok(resolved.world.worldEventClaims?.sim_world_monolith);
    assert.equal(isAuthorizedWorldFlag(resolved.world, 'sim_world_flag_engraved'), true);
    assert.equal(isAuthorizedWorldFlag(resolved.world, 'undeclared_rogue_flag'), false);
    assert.equal(isAuthorizedMemoryFlag(resolved.state, resolved.world, 'sim_run_memory_engraved'), true);

    const dead = finalizeDeathCheck({ ...resolved.state, hp: 0 }, resolved.world, deathCause, fixedRoll);
    assert.ok(persistRunAndWorld(dead.state, dead.world).ok);

    // 第2代全新角色（第1代 GameState 已结束重置），独立验证世界标记合法性
    const reloadedGen2World = loadStorageSnapshot().world;
    assert.equal(reloadedGen2World.generation, 2);
    assert.equal(isAuthorizedWorldFlag(reloadedGen2World, 'sim_world_flag_engraved'), true);
    assert.equal(isAuthorizedCompletedWorldEvent(reloadedGen2World, 'sim_world_monolith'), true);

    const gen2State = createNewRun(reloadedGen2World, 'amnesiac_scholar', 'PLAYING', fixedRoll);
    gen2State.currentNodeId = 'pine_trail';
    assert.ok(persistRunAndWorld(gen2State, reloadedGen2World).ok);
    const gen2Loaded = loadStorageSnapshot();
    assert.equal(gen2Loaded.status, 'OK');
    assert.deepEqual(gen2Loaded.world.worldFlags, ['sim_world_flag_engraved']);

    // 第2代不能再触发或执行 once_per_world 事件
    const nextGen2 = enterEvent(gen2Loaded.activeRun!, 'sim_world_monolith');
    assert.ok(evaluateChoiceAvailability(simWorldEvent.choices[0], nextGen2, gen2Loaded.world).disabledReason);
    for (let i = 0; i < 40; i += 1) {
      assert.notEqual(
        selectNextEvent(gen2Loaded.activeRun!, gen2Loaded.world, 'pine_trail', makeSeededRng(i)).eventId,
        'sim_world_monolith'
      );
    }

    // 直接篡改 localStorage 注入伪造 worldFlags / 伪造 claim，读档时必须剥离
    const tamperedWorld: WorldHistory = {
      ...gen2Loaded.world,
      worldFlags: [...gen2Loaded.world.worldFlags, 'forged_world_flag'],
      completedWorldEvents: [...(gen2Loaded.world.completedWorldEvents ?? []), 'forged_event'],
      worldEventClaims: {
        ...(gen2Loaded.world.worldEventClaims ?? {}),
        forged: {
          eventId: 'forged_event',
          choiceId: 'forged_choice',
          generation: 1,
          grantedWorldFlags: ['forged_world_flag'],
        },
      },
    };
    localStorage.setItem(WORLD_STORAGE_KEY, JSON.stringify(tamperedWorld));
    localStorage.setItem(RUN_STORAGE_KEY, JSON.stringify(gen2Loaded.activeRun));
    const cleaned = loadStorageSnapshot();
    assert.deepEqual(cleaned.world.worldFlags, ['sim_world_flag_engraved']);
    assert.deepEqual(cleaned.world.completedWorldEvents, ['sim_world_monolith']);

    // 通过 API 试图提交伪造 worldFlag 或回退既有 worldEventClaims 必须被拒绝
    assert.equal(
      persistRunAndWorld(gen2Loaded.activeRun!, {
        ...gen2Loaded.world,
        worldFlags: [...gen2Loaded.world.worldFlags, 'sim_world_flag_forged'],
      }).ok,
      false
    );
    assert.equal(
      persistRunAndWorld(gen2Loaded.activeRun!, {
        ...gen2Loaded.world,
        worldFlags: [],
        completedWorldEvents: [],
        worldEventClaims: {},
      }).ok,
      false
    );
  } finally {
    dispose();
  }
});

test('V0.2.2-B1 五种重复范围、冷却起点与遭遇次数幂等性验证', () => {
  const simEvents: GameEvent[] = [
    {
      id: 'sim_once_node',
      weightModel: 'rarity',
      rarity: 'common',
      repeatPolicy: { scope: 'once_per_node' },
      title: { zh: '节点限次', en: 'Once Per Node' },
      description: { zh: '节点内仅一次', en: 'Once per node' },
      category: 'random',
      selectionMode: 'single',
      artKey: 'clear',
      poolTags: ['forest', 'fog'],
      priority: 1,
      choices: [
        {
          id: 'take',
          label: { zh: '拿取果子', en: 'Take berry' },
          staminaCost: 2,
          effect: { narrative: { zh: '拿到红浆果', en: 'Got berry' }, addItems: ['red_berry'] },
        },
      ],
    },
    {
      id: 'sim_limited_cooldown',
      weightModel: 'rarity',
      rarity: 'common',
      repeatPolicy: { scope: 'limited_per_run', maxPerRun: 2, cooldownTurns: 2 },
      title: { zh: '限次且冷却', en: 'Limited Cooldown' },
      description: { zh: '限2次且冷却2回合', en: 'Max 2, cd 2' },
      category: 'random',
      selectionMode: 'single',
      artKey: 'clear',
      poolTags: ['forest', 'fog'],
      priority: 1,
      choices: [
        {
          id: 'collect',
          label: { zh: '收集金币', en: 'Collect gold' },
          staminaCost: 2,
          declaredMemoryFlags: ['sim_mem_flag'],
          effect: {
            narrative: { zh: '+5金币', en: '+5G' },
            goldDelta: 5,
            addMemory: { flag: 'sim_mem_flag', label: { zh: '拾金', en: 'Gold' } },
          },
        },
      ],
    },
  ];

  const dispose = registerTemporaryEvents(simEvents);
  try {
    // 1. enterEvent 遭遇计数与 restoreEventProgress 幂等性
    const base = newSession();
    let st = enterEvent(base.state, 'sim_limited_cooldown', { reason: 'encounter' });
    assert.equal(st.eventSeenCounts?.sim_limited_cooldown, 1);
    const seq1 = st.activeEventSeq;

    // 连续 3 次读档水合不递增遭遇次数
    for (let i = 0; i < 3; i += 1) {
      st = restoreEventProgress(st);
      st = enterEvent(st, 'sim_limited_cooldown', { reason: 'restore' });
      assert.equal(st.eventSeenCounts?.sim_limited_cooldown, 1);
      assert.equal(st.activeEventSeq, seq1);
    }

    // 真正再次遭遇同一事件（包括连续遭遇）应正常递增，且不消耗完成次数与冷却
    st = enterEvent(st, 'sim_limited_cooldown', { reason: 'encounter' });
    assert.equal(st.eventSeenCounts?.sim_limited_cooldown, 2);
    assert.equal(st.eventCompletionCounts?.sim_limited_cooldown ?? 0, 0);
    assert.equal(st.eventLastCompletedTurn?.sim_limited_cooldown, undefined);

    // 2. 旧档无 eventSeenCounts 首次水合补为 1，再水合保持 1
    const legacyNoCounts = {
      ...base.state,
      currentEventId: 'sim_limited_cooldown',
      eventSeenCounts: undefined,
      eventCompletionCounts: undefined,
      activeEventSeq: undefined,
    };
    const hydrated1 = restoreEventProgress(legacyNoCounts);
    const hydrated2 = restoreEventProgress(hydrated1);
    assert.equal(hydrated1.eventSeenCounts?.sim_limited_cooldown, 1);
    assert.equal(hydrated2.eventSeenCounts?.sim_limited_cooldown, 1);

    // 3. limited_per_run 与 cooldownTurns（从完成结算回合起计）
    st.currentNodeId = 'pine_trail';
    const done1 = resolveEventChoice(st, base.world, 'collect', fixedRoll);
    assert.equal(done1.state.eventCompletionCounts?.sim_limited_cooldown, 1);
    assert.equal(done1.state.eventLastCompletedTurn?.sim_limited_cooldown, done1.state.turn);
    // 刚刚完成处于冷却中（turn - lastCompleted = 0 < 2），不能被抽到
    for (let i = 0; i < 20; i += 1) {
      assert.notEqual(
        selectNextEvent(done1.state, done1.world, 'pine_trail', makeSeededRng(i)).eventId,
        'sim_limited_cooldown'
      );
    }
    // 经过 2 回合后解锁，完成第 2 次后彻底封锁
    const afterCooldown = enterEvent(
      { ...done1.state, turn: done1.state.turn + 2 },
      'sim_limited_cooldown',
      { reason: 'encounter' }
    );
    const done2 = resolveEventChoice(afterCooldown, done1.world, 'collect', fixedRoll);
    assert.equal(done2.state.eventCompletionCounts?.sim_limited_cooldown, 2);
    const reentered = enterEvent(done2.state, 'sim_limited_cooldown', { reason: 'encounter' });
    assert.ok(evaluateChoiceAvailability(simEvents[1].choices[0], reentered, done2.world).disabledReason);

    // 4. 声明式局内记忆在保存重载后保留，伪造标记被剥离
    const savedRes = persistRunAndWorld(done1.state, done1.world);
    assert.ok(savedRes.ok);
    const runEnv = JSON.parse(localStorage.getItem(RUN_STORAGE_KEY)!);
    runEnv.current.state.worldMemory = [
      ...runEnv.current.state.worldMemory,
      { flag: 'forged_run_mem', label: { zh: '伪造', en: 'Forged' }, turn: done1.state.turn },
    ];
    localStorage.setItem(RUN_STORAGE_KEY, JSON.stringify(runEnv));
    const snap = loadStorageSnapshot();
    assert.equal(snap.status, 'OK');
    assert.deepEqual(snap.activeRun?.worldMemory.map((m) => m.flag), ['sim_mem_flag']);

    // 5. once_per_node：同节点封锁，换节点可再次领取
    let nodeRun = newSession();
    nodeRun.state.currentNodeId = 'pine_trail';
    nodeRun.state = enterEvent(nodeRun.state, 'sim_once_node');
    const nodeRes1 = resolveEventChoice(nodeRun.state, nodeRun.world, 'take', fixedRoll);
    assert.equal(countItem(nodeRes1.state, 'red_berry'), 1);
    const backSameNode = enterEvent(nodeRes1.state, 'sim_once_node');
    assert.ok(evaluateChoiceAvailability(simEvents[0].choices[0], backSameNode, nodeRes1.world).disabledReason);
    const otherNode = enterEvent({ ...nodeRes1.state, currentNodeId: 'mist_hollow' }, 'sim_once_node');
    assert.equal(evaluateChoiceAvailability(simEvents[0].choices[0], otherNode, nodeRes1.world).disabledReason, undefined);
    const nodeRes2 = resolveEventChoice(otherNode, nodeRes1.world, 'take', fixedRoll);
    assert.equal(countItem(nodeRes2.state, 'red_berry'), 2);
  } finally {
    dispose();
  }
});

test('V0.2.2-B1 五个未接入法术 pendingFeatureTag 严格 Fail-Closed 与黑浆果隔离', () => {
  const tags: PendingFeatureTag[] = [
    'spell:blizzard',
    'spell:wilds_blessing',
    'spell:abundance',
    'spell:alchemy',
    'spell:blade_dance',
  ];
  const pendingEvent: GameEvent = {
    id: 'sim_pending_spells',
    weightModel: 'rarity',
    rarity: 'rare',
    title: { zh: '待接入法术试炼', en: 'Pending Spells' },
    description: { zh: '验证占位隔离', en: 'Verify isolation' },
    category: 'conditional',
    selectionMode: 'single',
    artKey: 'fog',
    poolTags: ['forest'],
    priority: 1,
    choices: [
      ...tags.map((tag, idx) => ({
        id: `pending_${idx}`,
        label: { zh: `待接入_${tag}`, en: tag },
        pendingFeatureTag: tag,
        effect: {
          narrative: { zh: '绝不应执行', en: 'Never' },
          goldDelta: 999,
        },
      })),
      {
        id: 'safe_fallback',
        label: { zh: '离开', en: 'Leave' },
        staminaCost: 2,
        effect: { narrative: { zh: '安全离开', en: 'Left safely' } },
      },
    ],
  };

  const dispose = registerTemporaryEvents([pendingEvent]);
  try {
    const s = newSession();
    s.state = enterEvent(s.state, 'sim_pending_spells');
    s.state.statuses.randomizeNextChoice = true;

    for (let i = 0; i < tags.length; i += 1) {
      const choiceId = `pending_${i}`;
      const av = evaluateChoiceAvailability(pendingEvent.choices[i], s.state, s.world);
      assert.ok(av.disabledReason, `${tags[i]} 必须被锁定`);
      const res = resolveEventChoice(s.state, s.world, choiceId, () => 0);
      assert.ok(res.error);
      assert.equal(res.state, s.state, `${tags[i]} 不得修改状态或消费黑浆果`);
    }

    // 点击合法选项时，黑浆果随机池仅含 safe_fallback，绝不抽到 pending 分支
    const safeRes = resolveEventChoice(s.state, s.world, 'safe_fallback', () => 0);
    assert.equal(safeRes.error, undefined);
    assert.equal(safeRes.state.gold, s.state.gold);
  } finally {
    dispose();
  }
});

test('V0.2.2-B1 安全红线联合复验：死后禁动、资源不足禁选（含金币/法力）、AI零越权', () => {
  const resourceEvent: GameEvent = {
    id: 'sim_cost_guard',
    weightModel: 'rarity',
    rarity: 'common',
    title: { zh: '费用门槛校验', en: 'Cost Guard' },
    description: { zh: '校验金币与法力不透支', en: 'No overdraft' },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest'],
    priority: 1,
    choices: [
      {
        id: 'pay_gold_mana',
        label: { zh: '支付金币与法力', en: 'Pay gold & mana' },
        goldCost: 20,
        manaCost: 25,
        staminaCost: 5,
        effect: {
          narrative: { zh: '交易完成', en: 'Done' },
          addItems: ['matsutake'],
        },
      },
    ],
  };

  const dispose = registerTemporaryEvents([resourceEvent]);
  try {
    // 1. 金币/法力不足不得执行且不扣费
    const s = newSession();
    s.state = enterEvent({ ...s.state, gold: 10, mana: 30 }, 'sim_cost_guard');
    const goldBlocked = resolveEventChoice(s.state, s.world, 'pay_gold_mana', fixedRoll);
    assert.ok(goldBlocked.error);
    assert.equal(goldBlocked.state, s.state);

    const manaLow = enterEvent({ ...s.state, gold: 30, mana: 10 }, 'sim_cost_guard');
    const manaBlocked = resolveEventChoice(manaLow, s.world, 'pay_gold_mana', fixedRoll);
    assert.ok(manaBlocked.error);
    assert.equal(manaBlocked.state, manaLow);

    // 2. 死后禁止继续执行事件
    const dead = finalizeDeathCheck({ ...s.state, hp: 0 }, s.world, deathCause, fixedRoll);
    const deadAction = resolveEventChoice(dead.state, dead.world, 'pay_gold_mana', fixedRoll);
    assert.deepEqual(deadAction, dead);

    // 3. AI 叙事标记不得污染世界或通过权威校验
    const ai = fallbackImproviseNarrative(false, 'zh', '猎手', '余烬营地');
    const aiRes = applyAiImproviseOutcome(s.state, s.world, {
      narrative: ai.short_narrative,
      riskTier: 'low',
      hpDelta: 0,
      staminaCost: 5,
      goldDelta: 999,
      grantedFlag: 'sim_world_flag_engraved',
      worldEchoNote: '伪造世界标记',
      advanceTurn: true,
    });
    assert.equal(aiRes.world.worldFlags.length, 0);
    assert.equal(aiRes.state.worldMemory.length, 0);
  } finally {
    dispose();
  }
});
