import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import {
  REPUTATION_DELTA_TIERS,
  WILDS_CALL_TIERS,
  getWildsCallTier,
} from '../src/game/config.ts';
import { GAME_EVENTS, GAME_EVENTS_MAP } from '../src/game/data/events.ts';
import { ITEMS_CATALOG } from '../src/game/data/items.ts';
import { MAP_NODES } from '../src/game/data/map.ts';
import { buildNpcTradeSession } from '../src/game/data/npcs.ts';
import {
  buyFromTradeSessionWithWorld,
  createInventoryItem,
  evaluateChoiceAvailability,
  finalizeDeathCheck,
  grantItemToState,
  persistRunAndWorld,
  resolveEventChoice,
} from '../src/game/engine.ts';
import { enterEvent, isAuthorizedWorldFlag } from '../src/game/eventProgress.ts';
import { evaluateEventEligibility } from '../src/game/events/conditions.ts';
import { ARC_MYCELIUM_EVENTS } from '../src/game/events/packs/arcMycelium.ts';
import { ARC_RAVEN_TRADE_EVENTS } from '../src/game/events/packs/arcRavenTrade.ts';
import { LEGACY_GAME_EVENTS } from '../src/game/events/packs/legacyEvents.ts';
import { registerTemporaryEvents, validateEventRegistry } from '../src/game/events/registry.ts';
import {
  applyCaravanRelationAction,
  applyOrchardRelationAction,
  applyRavenRelationAction,
  getAvailableCorpseItems,
  getClaimableEarlyCheckoutGen,
  getConsumableCaravanDiscountGen,
  getConsumableGentleOrchardGen,
  isCaravanWanted,
  isRavenGrudgeActive,
} from '../src/game/events/worldRelations.ts';
import {
  loadStorageSnapshot,
  resetMemoryStorageForTests,
  RUN_STORAGE_KEY,
  WORLD_STORAGE_KEY,
} from '../src/game/storage.ts';
import type { GameEvent } from '../src/game/types.ts';
import { countItem, deathCause, fixedRoll, newSession } from './v011-fixtures.ts';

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

test('V0.2.2-B2 注册表包含32个事件、配置常量精确对齐且营地零侵入', () => {
  assert.equal(LEGACY_GAME_EVENTS.length + ARC_MYCELIUM_EVENTS.length + ARC_RAVEN_TRADE_EVENTS.length, 32);
  assert.ok(GAME_EVENTS.length >= 32);
  assert.equal(ARC_MYCELIUM_EVENTS.length, 4);
  assert.equal(ARC_RAVEN_TRADE_EVENTS.length, 4);
  assert.deepEqual(validateEventRegistry(), []);

  assert.deepEqual(WILDS_CALL_TIERS.calm, { min: 0, max: 19, labelZh: '平静', labelEn: 'Calm' });
  assert.deepEqual(WILDS_CALL_TIERS.alert, { min: 20, max: 39, labelZh: '警觉', labelEn: 'Alert' });
  assert.deepEqual(WILDS_CALL_TIERS.danger, { min: 40, max: 59, labelZh: '危险', labelEn: 'Danger' });
  assert.deepEqual(WILDS_CALL_TIERS.warped, { min: 60, max: 79, labelZh: '异化', labelEn: 'Warped' });
  assert.deepEqual(WILDS_CALL_TIERS.core, { min: 80, max: 100, labelZh: '核心', labelEn: 'Core' });
  assert.equal(getWildsCallTier(19), 'calm');
  assert.equal(getWildsCallTier(20), 'alert');
  assert.equal(getWildsCallTier(40), 'danger');
  assert.equal(getWildsCallTier(60), 'warped');
  assert.equal(getWildsCallTier(80), 'core');
  assert.deepEqual(REPUTATION_DELTA_TIERS, { small: 3, medium: 6, large: 12 });

  const { state, world } = newSession();
  const campNode = MAP_NODES.camp_edge;
  const expectedEligibleNodeByEventId: Record<string, string> = {
    event_b2_inverted_resin_grove: 'elk_glade',
    event_b2_profane_mushroom_ring: 'mist_hollow',
    event_b2_vine_bound_hunter: 'fungal_bog',
    event_b2_crimson_thorn_orchard: 'old_altar',
    event_b2_raven_lost_pawnshop: 'bone_cairn',
    event_b2_caged_caravan: 'hunter_cabin',
    event_b2_sealed_wax_crate: 'mist_hollow',
    event_b2_raven_treetop_obituary: 'bone_cairn',
  };
  const highCallState = { ...state, wildsCall: WILDS_CALL_TIERS.alert.min };
  for (const ev of [...ARC_MYCELIUM_EVENTS, ...ARC_RAVEN_TRADE_EVENTS]) {
    assert.equal(evaluateEventEligibility(ev, state, world, campNode), false);
    const targetNode = MAP_NODES[expectedEligibleNodeByEventId[ev.id]];
    assert.equal(
      evaluateEventEligibility(ev, highCallState, world, targetNode),
      true,
      `${ev.id} 应当在 ${targetNode.id} 可正常进入抽取池`
    );
    const hasSafeChoice = ev.choices.some((ch) => {
      const av = evaluateChoiceAvailability(ch, { ...state, currentEventId: ev.id }, world);
      return av.visible && !av.disabledReason;
    });
    assert.equal(hasSafeChoice, true, `${ev.id} 必须至少保留一个可执行安全选项`);
  }
});

test('V0.2.2-B2 未核实法术/Kael隔离/待平衡分支全部 Fail-Closed 且黑浆果无法抽中', () => {
  const { state, world } = newSession();
  state.companion = {
    npcId: 'kael',
    name: { zh: '凯德', en: 'Kael' },
    race: 'human',
    ability: 'combat_assist',
    abilityDesc: { zh: '辅助', en: 'Assist' },
  };
  state.sanity = 15;
  state.wildsCall = 85;
  state.statuses.randomizeNextChoice = true;
  state.inventory.push(createInventoryItem('pine_torch', 1, fixedRoll));

  const batch2Events = [...ARC_MYCELIUM_EVENTS, ...ARC_RAVEN_TRADE_EVENTS];
  for (const ev of batch2Events) {
    for (const ch of ev.choices) {
      if (!ch.pendingFeatureTag) continue;
      const st = enterEvent({ ...state, currentEventId: ev.id }, ev.id, { reason: 'restore' });
      const av = evaluateChoiceAvailability(ch, st, world);
      if (av.visible) {
        assert.ok(av.disabledReason, `${ev.id}.${ch.id} 必须锁定`);
      }
      const res = resolveEventChoice(st, world, ch.id, fixedRoll);
      assert.equal(res.state, st, `${ev.id}.${ch.id} 不得绕过 Fail-Closed 执行`);
    }
  }

  // 无凯德同行时，e07_kael_companion_assist 仍被严格拦截；且黑浆果随机重抽在合法选项间正常收敛
  const noKaelState = enterEvent({ ...state, companion: null }, 'event_b2_vine_bound_hunter', { reason: 'encounter' });
  const kaelRes = resolveEventChoice(noKaelState, world, 'e07_kael_companion_assist', () => 0);
  assert.equal(kaelRes.state, noKaelState);

  const randomizedLeave = resolveEventChoice(noKaelState, world, 'e07_leave', () => 0);
  assert.equal(randomizedLeave.state.statuses.randomizeNextChoice, false);
  assert.equal(randomizedLeave.state.turn, noKaelState.turn + 1);
});

test('V0.2.2-B2 E01 真实遗体实例转移保留全属性、标记取走且无遗体绝不凭空生成', () => {
  // 1. 第 1 代在 pine_trail 携带强化的 hunter_spear 死亡
  const gen1 = newSession('exiled_hunter');
  const spear = {
    ...createInventoryItem('hunter_spear', 1, fixedRoll),
    durability: 3,
    enhanceLevel: 2,
    uses: 9,
    affixes: [{ source: 'batch2_test', value: 7 }],
  };
  gen1.state.currentNodeId = 'pine_trail';
  gen1.state.inventory = [structuredClone(spear)];
  const dead = finalizeDeathCheck({ ...gen1.state, hp: 0 }, gen1.world, deathCause, fixedRoll);
  assert.ok(persistRunAndWorld(dead.state, dead.world).ok);

  // 2. 第 2 代在低理智下于 pine_trail 触发 E01 倾听树脂
  const gen2 = newSession('grave_scavenger', loadStorageSnapshot().world);
  gen2.state.currentNodeId = 'pine_trail';
  gen2.state.sanity = 20;
  const inE01 = enterEvent(gen2.state, 'event_b2_inverted_resin_grove', { reason: 'encounter' });
  const heard = resolveEventChoice(inE01, gen2.world, 'e01_listen_forest_echo', () => 0);

  assert.equal(heard.error, undefined);
  assert.equal(heard.world.worldFlags.includes('b2_forest_echo'), true);
  assert.equal(isAuthorizedWorldFlag(heard.world, 'b2_forest_echo'), true);
  assert.deepEqual(
    heard.state.inventory.filter((i) => i.instanceId === spear.instanceId),
    [spear]
  );
  assert.equal(heard.world.corpses[0].takenItemKeys?.includes(`inst:${spear.instanceId}`), true);
  assert.equal(getAvailableCorpseItems(heard.world.corpses[0]).length, 0);
  assert.equal(heard.world.corpses[0].looted, true);

  // 3. 持久化后，再去搜刮同一具遗体不得复制同一把武器；旧快照回退 takenItemKeys 必遭版本冲突
  assert.ok(persistRunAndWorld(heard.state, heard.world).ok);
  const reloaded = loadStorageSnapshot();
  assert.equal(reloaded.status, 'OK');
  assert.equal(getAvailableCorpseItems(reloaded.world.corpses[0]).length, 0);

  const staleWorld = structuredClone(reloaded.world);
  staleWorld.corpses[0].takenItemKeys = [];
  staleWorld.corpses[0].looted = false;
  assert.equal(persistRunAndWorld(reloaded.activeRun!, staleWorld).reason, 'VERSION_CONFLICT');

  // 4. 若森林无符合条件的遗体，E01 倾听仅激活林间回声，绝不凭空生成任何材料
  const cleanWorldSession = newSession('grave_scavenger');
  cleanWorldSession.state.currentNodeId = 'pine_trail';
  cleanWorldSession.state.sanity = 20;
  const cleanE01 = enterEvent(cleanWorldSession.state, 'event_b2_inverted_resin_grove', {
    reason: 'encounter',
  });
  const emptyInvCount = cleanE01.inventory.length;
  const noCorpseHeard = resolveEventChoice(cleanE01, cleanWorldSession.world, 'e01_listen_forest_echo', () => 0);
  assert.equal(noCorpseHeard.state.inventory.length, emptyInvCount);
  assert.equal(noCorpseHeard.world.worldFlags.includes('b2_forest_echo'), true);
});

test('V0.2.2-B2 E01→E03 林间回声联动与多浆果原子扣减（零部分扣费）', () => {
  const s1 = newSession('grave_scavenger');
  s1.state.currentNodeId = 'pine_trail';
  s1.state.sanity = 20;
  const e01 = enterEvent(s1.state, 'event_b2_inverted_resin_grove', { reason: 'encounter' });
  const echoRes = resolveEventChoice(e01, s1.world, 'e01_listen_forest_echo', fixedRoll);

  // 动态描述感知「林间回声」与前任死亡历史
  const deadWorld = finalizeDeathCheck({ ...echoRes.state, hp: 0 }, echoRes.world, deathCause, fixedRoll).world;
  const s2 = newSession('amnesiac_scholar', deadWorld);
  s2.state.currentNodeId = 'mist_hollow';
  const e03Ev = GAME_EVENTS_MAP.event_b2_profane_mushroom_ring;
  const desc = e03Ev.renderDescription!(s2.state, s2.world);
  assert.ok(desc.zh.includes('林间回声'));
  assert.ok(desc.zh.includes(`第 ${s1.state.generation} 代`));

  // 仅有 1 份浆果时不可喂养且不扣除那 1 份
  s2.state.inventory = [createInventoryItem('red_berry', 1, fixedRoll)];
  const inE03 = enterEvent(s2.state, e03Ev.id, { reason: 'encounter' });
  const notEnough = resolveEventChoice(inE03, s2.world, 'e03_feed_berries', fixedRoll);
  assert.equal(notEnough.state, inE03);
  assert.equal(countItem(notEnough.state, 'red_berry'), 1);

  // 凑齐跨品种 1 red + 1 blue 浆果 -> 原子全扣并授予 mycelium +3 与 b2_mycelium_whisper
  inE03.inventory.push(createInventoryItem('blue_berry', 1, fixedRoll));
  const fed = resolveEventChoice(inE03, s2.world, 'e03_feed_berries', fixedRoll);
  assert.equal(countItem(fed.state, 'red_berry'), 0);
  assert.equal(countItem(fed.state, 'blue_berry'), 0);
  assert.equal(fed.state.factionReputations.mycelium, REPUTATION_DELTA_TIERS.small);
  assert.equal(fed.world.worldFlags.includes('b2_mycelium_whisper'), true);
  assert.equal(isAuthorizedWorldFlag(fed.world, 'b2_mycelium_whisper'), true);
});

test('V0.2.2-B2 E05↔E13 渡鸦记仇跨周目阻断、恶魔花赔罪解除与预报原子扣费', () => {
  const s1 = newSession();
  const grudgedWorld = applyRavenRelationAction(s1.world, 'trigger_grudge', 1).world;
  assert.equal(isRavenGrudgeActive(grudgedWorld), true);

  // E13 与 E05 在记仇态下均拒绝和平交互（雪人肉与高唤值探测被锁定）
  s1.state.inventory = [
    createInventoryItem('yeti_meat', 1, fixedRoll),
    createInventoryItem('demon_flower', 1, fixedRoll),
    createInventoryItem('red_berry', 2, fixedRoll),
  ];
  s1.state.wildsCall = 65;

  const inE13 = enterEvent({ ...s1.state, currentNodeId: 'bone_cairn' }, 'event_b2_raven_treetop_obituary', {
    reason: 'encounter',
  });
  const blockedForecast = resolveEventChoice(inE13, grudgedWorld, 'e13_forecast_yeti_meat', fixedRoll);
  assert.equal(blockedForecast.state, inE13);
  assert.equal(countItem(blockedForecast.state, 'yeti_meat'), 1);

  const inE05 = enterEvent({ ...s1.state, currentNodeId: 'bone_cairn' }, 'event_b2_raven_lost_pawnshop', {
    reason: 'encounter',
  });
  const blockedProbe = resolveEventChoice(inE05, grudgedWorld, 'e05_probe_high_wilds_call', fixedRoll);
  assert.equal(blockedProbe.state, inE05);

  // 在 E05 献上恶魔花赔罪后，跨周目解除记仇并可通过 E13 雪人肉预报
  const appeased = resolveEventChoice(inE05, grudgedWorld, 'e05_appease_grudge_demon_flower', fixedRoll);
  assert.equal(countItem(appeased.state, 'demon_flower'), 0);
  assert.equal(isRavenGrudgeActive(appeased.world), false);
  assert.ok(persistRunAndWorld(appeased.state, appeased.world).ok);

  const backInE13 = enterEvent(appeased.state, 'event_b2_raven_treetop_obituary', { reason: 'encounter' });
  const forecastOk = resolveEventChoice(backInE13, appeased.world, 'e13_forecast_yeti_meat', fixedRoll);
  assert.equal(countItem(forecastOk.state, 'yeti_meat'), 0);
  assert.ok(forecastOk.state.worldMemory.some((m) => m.flag === 'b2_e13_raven_forecast'));
});

test('V0.2.2-B2 E06↔E11 统一商路通缉、加价翻倍与跨周目首件折扣幂等消费', () => {
  // 1. 商路通缉态：E11 助推消耗 15 体力无收获；E06 交易会打开带 2x 加价的交易界面
  const s1 = newSession();
  const wantedWorld = applyCaravanRelationAction(s1.world, 'trigger_wanted', 1).world;
  assert.equal(isCaravanWanted(wantedWorld), true);

  const inE11 = enterEvent({ ...s1.state, currentNodeId: 'mist_hollow', stamina: 30 }, 'event_b2_sealed_wax_crate', {
    reason: 'encounter',
  });
  const fled = resolveEventChoice(inE11, wantedWorld, 'e11_help_cart_wanted', fixedRoll);
  assert.equal(fled.state.stamina, 15);
  assert.equal(fled.state.gold, s1.state.gold);

  const inE06 = enterEvent({ ...s1.state, currentNodeId: 'hunter_cabin', wildsCall: 30 }, 'event_b2_caged_caravan', {
    reason: 'encounter',
  });
  const wantedTrade = resolveEventChoice(inE06, wantedWorld, 'e06_normal_supply_trade', fixedRoll);
  assert.equal(wantedTrade.state.trade?.caravanWantedSurcharge, true);
  const normalTradeRef = buildNpcTradeSession('wanderer_peddler', s1.state, s1.world);
  assert.ok(wantedTrade.state.trade!.offers[0].price >= normalTradeRef.offers[0].price * 2);

  // 2. 非通缉且获得跨周目首件折扣：第 2 代首次购买享受折扣并立即消费凭据，第 2 件恢复原价
  let wDiscount = applyCaravanRelationAction(s1.world, 'grant_discount', 1).world;
  wDiscount = {
    ...wDiscount,
    generation: 2,
    pastRuns: [
      {
        generation: 1,
        originName: { zh: '流亡猎手', en: 'Exiled Hunter' },
        ending: 'DEATH_NORMAL',
        turns: 4,
        deepestNodeName: { zh: '霜松猎径', en: 'Frostpine Trail' },
      },
    ],
  };
  const s2 = newSession('amnesiac_scholar', wDiscount);
  s2.state.gold = 200;
  assert.equal(getConsumableCaravanDiscountGen(wDiscount, 2), 1);

  const discountedSession = buildNpcTradeSession('wanderer_peddler', s2.state, wDiscount);
  assert.equal(discountedSession.firstItemDiscountActive, true);
  s2.state.trade = discountedSession;

  const firstBuy = buyFromTradeSessionWithWorld(s2.state, wDiscount, 'field_bandage', fixedRoll);
  assert.equal(firstBuy.error, undefined);
  assert.equal(firstBuy.state.trade?.firstItemDiscountActive, false);
  assert.equal(getConsumableCaravanDiscountGen(firstBuy.world, 2), null);

  const normalPriceBandage = ITEMS_CATALOG.field_bandage.basePrice;
  const secondOffer = firstBuy.state.trade?.offers.find((o) => o.itemId === 'field_bandage');
  assert.equal(secondOffer?.price, normalPriceBandage);
});

test('V0.2.2-B2 E13 提前结账返利严格绑定真实死亡且仅领一次（胜利代不可领）', () => {
  const s1 = newSession();
  const signedWorld = applyRavenRelationAction(s1.world, 'sign_early_checkout', 1).world;

  // 若第 1 代胜利结局，第 2 代不得领取死亡返利
  const victoryWorld = {
    ...signedWorld,
    generation: 2,
    pastRuns: [
      {
        generation: 1,
        originName: s1.state.origin.name,
        ending: 'VICTORY_BEACON' as const,
        turns: 10,
        deepestNodeName: MAP_NODES.wilds_core.name,
      },
    ],
  };
  assert.equal(getClaimableEarlyCheckoutGen(victoryWorld, 2), null);

  // 若第 1 代真实死亡，第 2 代可定位并严格仅消费一次
  const deathWorld = {
    ...signedWorld,
    generation: 2,
    pastRuns: [
      {
        generation: 1,
        originName: s1.state.origin.name,
        ending: 'DEATH_NORMAL' as const,
        turns: 6,
        deepestNodeName: MAP_NODES.pine_trail.name,
      },
    ],
  };
  assert.equal(getClaimableEarlyCheckoutGen(deathWorld, 2), 1);
  const claimed = applyRavenRelationAction(deathWorld, 'claim_early_checkout', 2);
  assert.equal(claimed.changed, true);
  assert.equal(getClaimableEarlyCheckoutGen(claimed.world, 2), null);
});

test('V0.2.2-B2 通用引擎扩展（精准多件扣费/火源耐久/合法异常状态/温和果园持久化与并发回退）', () => {
  // 1. 临时事件验证 removeItemsExact + consumeFireDurability + inflictStatuses（含奶白蘑菇免疫与致死短路）
  const testEvent: GameEvent = {
    id: 'sim_b2_engine_ext',
    weightModel: 'rarity',
    rarity: 'common',
    title: { zh: '测试扩展', en: 'Ext Test' },
    description: { zh: '测试', en: 'Test' },
    category: 'random',
    selectionMode: 'single',
    artKey: 'clear',
    poolTags: ['forest'],
    repeatPolicy: { scope: 'repeatable' },
    priority: 1,
    choices: [
      {
        id: 'exact_fire_poison',
        label: { zh: '精确测试', en: 'Exact Test' },
        condition: {
          requiredItemsAll: [{ itemId: 'scrap_metal', quantity: 2 }],
          requireFireSourceDurability: 2,
        },
        effect: {
          narrative: { zh: '完成', en: 'Done' },
          removeItemsExact: [{ itemId: 'scrap_metal', quantity: 2 }],
          consumeFireDurability: 2,
          inflictStatuses: ['poisoned', 'bleeding'],
        },
      },
    ],
  };

  const dispose = registerTemporaryEvents([testEvent]);
  try {
    assert.deepEqual(validateEventRegistry(), []);
    const s = newSession();
    s.state.currentEventId = testEvent.id;
    s.state.inventory = [
      createInventoryItem('scrap_metal', 2, fixedRoll),
      createInventoryItem('pine_torch', 1, fixedRoll),
    ];
    s.state.statuses.poisonImmuneActions = 3; // 免疫中毒但仍中流血

    const res = resolveEventChoice(s.state, s.world, 'exact_fire_poison', fixedRoll);
    assert.equal(countItem(res.state, 'scrap_metal'), 0);
    const torch = res.state.inventory.find((i) => i.itemId === 'pine_torch');
    assert.equal(torch?.durability, 3);
    assert.equal(res.state.statuses.poisoned, false);
    assert.equal(res.state.statuses.bleeding, true);
  } finally {
    dispose();
  }

  // 2. 温和果园与 worldRelations 跨标签页双读并发回退拦截 + 旧版存档无损迁移
  const base = newSession();
  const wWithOrchard = applyOrchardRelationAction(base.world, 'grant_gentle', 1).world;
  const wGen2 = {
    ...wWithOrchard,
    generation: 2,
    pastRuns: [
      {
        generation: 1,
        originName: base.state.origin.name,
        ending: 'DEATH_NORMAL' as const,
        turns: 5,
        deepestNodeName: MAP_NODES.elk_glade.name,
      },
    ],
  };
  const sGen2 = newSession('amnesiac_scholar', wGen2);
  assert.ok(persistRunAndWorld(sGen2.state, sGen2.world).ok);
  assert.equal(getConsumableGentleOrchardGen(loadStorageSnapshot().world, 2), 1);

  const consumedWorld = applyOrchardRelationAction(loadStorageSnapshot().world, 'consume_gentle', 2).world;
  const regressedWorld = {
    ...consumedWorld,
    worldRelations: wGen2.worldRelations, // 试图回退 gentleConsumedGens
  };
  assert.ok(persistRunAndWorld(loadStorageSnapshot().activeRun!, consumedWorld).ok);
  const currentAfterConsume = loadStorageSnapshot();
  assert.equal(getConsumableGentleOrchardGen(currentAfterConsume.world, 2), null);
  assert.equal(
    persistRunAndWorld(currentAfterConsume.activeRun!, {
      ...regressedWorld,
      storageVersion: currentAfterConsume.version,
      storageCommitId: currentAfterConsume.commitId ?? undefined,
    }).reason,
    'VERSION_CONFLICT'
  );

  // 3. 缺少 worldRelations 的旧 V1 存档自动迁移为合法空结构
  const legacyWorld = { ...base.world };
  delete (legacyWorld as Record<string, unknown>).worldRelations;
  localStorage.setItem(WORLD_STORAGE_KEY, JSON.stringify(legacyWorld));
  localStorage.setItem(RUN_STORAGE_KEY, JSON.stringify(base.state));
  const migratedSnap = loadStorageSnapshot();
  assert.equal(migratedSnap.status, 'OK');
  assert.equal(isRavenGrudgeActive(migratedSnap.world), false);
  assert.equal(isCaravanWanted(migratedSnap.world), false);

  // 4. grantItemToState 未被污染
  const granted = grantItemToState(base.state, 'red_berry', 1, fixedRoll);
  assert.equal(countItem(granted.state, 'red_berry'), 1);
});
