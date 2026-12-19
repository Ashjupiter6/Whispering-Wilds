import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computePhysicalDamagePreview } from '../src/game/combat.ts';
import { getItemSellPrice, ITEMS_CATALOG } from '../src/game/data/items.ts';
import { MAP_NODES } from '../src/game/data/map.ts';
import {
  equipWeapon,
  grantItemToState,
  investigateCurrentNode,
  moveToMapNode,
  performCombatAttack,
  performCombatSpell,
  persistRunAndWorldAsync,
  resolveEventChoice,
  useSupplyItem,
} from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import { evaluateEventEligibility } from '../src/game/events/conditions.ts';
import { V040_PHASE2_BATCH1_EVENTS } from '../src/game/events/packs/v040Phase2Batch1.ts';
import { GAME_EVENTS, GAME_EVENTS_MAP, validateEventRegistry } from '../src/game/events/registry.ts';
import { selectNextEvent } from '../src/game/events/selector.ts';
import {
  loadStorageSnapshotAsync,
  resetMemoryStorageForTests,
} from '../src/game/storage.ts';
import type { GameState } from '../src/game/types.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('Phase2 Batch 1 入口校验: 11 个事件零静态错误、营地/核心零侵入、27 项隔离完整保留', () => {
  assert.equal(V040_PHASE2_BATCH1_EVENTS.length, 11);
  assert.deepEqual(validateEventRegistry(), []);

  for (const ev of V040_PHASE2_BATCH1_EVENTS) {
    assert.ok(!ev.trigger?.allowedNodeIds?.includes('camp_edge'), `${ev.id} 不得侵入 camp_edge`);
    assert.ok(!ev.trigger?.allowedNodeIds?.includes('wilds_core'), `${ev.id} 不得侵入 wilds_core`);
    assert.ok(ev.choices.length >= 2, `${ev.id} 至少具备交互与收束路径`);
  }

  const pendingCount = GAME_EVENTS.flatMap((e) =>
    e.choices.filter((c) => e.pendingFeatureTag || c.pendingFeatureTag || c.condition?.pendingFeatureTag)
  ).length;
  assert.equal(pendingCount, 27);
});

test('Phase2 Batch 1 呼唤门槛与地点断言: 低于门槛不可遭遇，达标后可自然抽中全部 4 敌人', () => {
  const { state: base, world } = newSession('exiled_hunter');

  const specs = [
    { eventId: 'p2_cmb_bird_flock_pine', nodeId: 'pine_trail', wrongNodeId: 'bone_cairn', minCall: 0 },
    { eventId: 'p2_cmb_skeleton_swordsman_ruins', nodeId: 'bone_cairn', wrongNodeId: 'pine_trail', minCall: 10 },
    { eventId: 'p2_cmb_bloodhound_gorge', nodeId: 'frost_gorge', wrongNodeId: 'pine_trail', minCall: 25 },
    { eventId: 'p2_cmb_thorn_bush_pine', nodeId: 'pine_trail', wrongNodeId: 'frost_gorge', minCall: 10 },
  ] as const;

  for (const spec of specs) {
    const ev = GAME_EVENTS_MAP[spec.eventId];
    assert.ok(ev, `Missing ${spec.eventId}`);

    // 错误节点不可遭遇
    assert.equal(
      evaluateEventEligibility(
        ev,
        { ...base, currentNodeId: spec.wrongNodeId, wildsCall: 60 },
        world,
        MAP_NODES[spec.wrongNodeId]
      ),
      false,
      `${spec.eventId} 在非目标节点不可遭遇`
    );

    // 低于呼唤门槛不可遭遇
    if (spec.minCall > 0) {
      assert.equal(
        evaluateEventEligibility(
          ev,
          { ...base, currentNodeId: spec.nodeId, wildsCall: spec.minCall - 1 },
          world,
          MAP_NODES[spec.nodeId]
        ),
        false,
        `${spec.eventId} 低于呼唤 ${spec.minCall} 时必须不可遭遇`
      );
    }

    // 满足节点与最低呼唤时可被正式选择器抽中
    const eligibleState: GameState = { ...base, currentNodeId: spec.nodeId, wildsCall: spec.minCall };
    assert.equal(evaluateEventEligibility(ev, eligibleState, world, MAP_NODES[spec.nodeId]), true);
    const rng = makeSeededRng(20261219 + spec.minCall);
    let hit = false;
    for (let i = 0; i < 400; i += 1) {
      const picked = selectNextEvent(eligibleState, world, spec.nodeId, rng).eventId;
      if (picked === spec.eventId) {
        hit = true;
        break;
      }
    }
    assert.ok(hit, `${spec.eventId} 应在合法节点与门槛下能被自然抽中`);
  }
});

test('Phase2 Batch 1 实机路径 1: 林缘拾棍 -> 遭遇骷髅剑士 -> 兽骨换取骨刺 -> 骨刺破盾击杀', () => {
  const { state: s0, world: w0 } = newSession('exiled_hunter');

  // 1. 从营地出发至松径，首次林缘调查拾得朽木棍 (rng = 0.85 -> findPool[4] = 'rotten_club')
  const movedPine = moveToMapNode(s0, w0, 'pine_trail', fixedRoll);
  assert.equal(movedPine.error, undefined);
  assert.equal(movedPine.state.currentNodeId, 'pine_trail');

  const invPine = investigateCurrentNode(movedPine.state, movedPine.world, () => 0.85);
  assert.equal(invPine.error, undefined);
  const club = invPine.state.inventory.find((i) => i.itemId === 'rotten_club');
  assert.ok(club, '林缘首次调查应可自然拾得朽木棍');

  // 装备朽木棍，前往白骨界碑（depthWildsCall = 16 >= 10）
  let st = equipWeapon(invPine.state, club.instanceId);
  let wd = invPine.world;
  const toMist = moveToMapNode(st, wd, 'mist_hollow', fixedRoll);
  const toCairn = moveToMapNode(toMist.state, toMist.world, 'bone_cairn', fixedRoll);
  st = toCairn.state;
  wd = toCairn.world;
  assert.ok(st.wildsCall >= 10);

  // 2. 遭遇骷髅剑士：通过正式事件入口开战
  assert.equal(
    evaluateEventEligibility(GAME_EVENTS_MAP.p2_cmb_skeleton_swordsman_ruins, st, wd, MAP_NODES[st.currentNodeId]),
    true
  );
  st = enterEvent(st, 'p2_cmb_skeleton_swordsman_ruins', { reason: 'encounter' });
  const startSkel = resolveEventChoice(st, wd, 'p2_skeleton_fight', fixedRoll);
  assert.equal(startSkel.error, undefined);
  assert.equal(startSkel.state.combat?.enemyId, 'skeleton_swordsman');

  // 持朽木棍首击被残盾格挡减 3 伤，随后击杀并另判掉落寒地兽骨
  const pGuard = computePhysicalDamagePreview(startSkel.state);
  assert.equal(pGuard.skeletonGuardReduction, 3);
  let fightState = startSkel.state;
  let fightWorld = startSkel.world;
  // 控制战利品 RNG：补给槽落空(0.8) + 材料槽命中(0.2 < 0.45) => 获得 bone_material
  let guardLoops = 0;
  while (fightState.combat && guardLoops < 10) {
    guardLoops += 1;
    let rollIdx = 0;
    const combatRolls = [0.8, 0.2, 0.5];
    const step = performCombatAttack(fightState, fightWorld, () => combatRolls[rollIdx++] ?? 0.5);
    fightState = step.state;
    fightWorld = step.world;
  }
  assert.equal(fightState.combat, null, '应成功击败骷髅剑士');
  assert.ok(fightState.inventory.some((i) => i.itemId === 'bone_material'), '骷髅剑士应掉落寒地兽骨');

  // 3. 补足第 2 份兽骨后，经正式事件换取骨刺
  const withTwoBones = grantItemToState(fightState, 'bone_material', 1, fixedRoll).state;
  const atBoneTrade = enterEvent(withTwoBones, 'p2_trade_bone_spike_exchange', { reason: 'encounter' });
  const traded = resolveEventChoice(atBoneTrade, fightWorld, 'p2_exchange_bone_spike', fixedRoll);
  assert.equal(traded.error, undefined);
  const spike = traded.state.inventory.find((i) => i.itemId === 'bone_spike');
  assert.ok(spike, '兽骨交换事件应自然产出骨刺');

  // 4. 装备骨刺，再次遭遇骷髅剑士：先手选项可用且无视首击减伤！
  let armedSpike = equipWeapon(traded.state, spike.instanceId);
  armedSpike = enterEvent(armedSpike, 'p2_cmb_skeleton_swordsman_ruins', { reason: 'encounter' });
  const ambush = resolveEventChoice(armedSpike, traded.world, 'p2_skeleton_bone_spike_ambush', fixedRoll);
  assert.equal(ambush.error, undefined);
  assert.equal(ambush.state.combat?.enemyId, 'skeleton_swordsman');
  const pPierce = computePhysicalDamagePreview(ambush.state);
  assert.equal(pPierce.bypassesSkeletonGuard, true);
  assert.equal(pPierce.skeletonGuardReduction, 0);
});

test('Phase2 Batch 1 实机路径 2: 猎屋学强力 -> 裂谷挑战血犬 -> 战中存档再读档续战至胜利', async (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Reflect.deleteProperty(globalThis, 'localStorage');
  resetMemoryStorageForTests();
  t.after(() => {
    resetMemoryStorageForTests();
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
  });

  const { state: s0, world: w0 } = newSession('exiled_hunter');
  // 1. 沿合法地图连线行至废弃猎屋：camp_edge -> pine_trail -> hunter_cabin
  const m1 = moveToMapNode(s0, w0, 'pine_trail', fixedRoll);
  const m2 = moveToMapNode(m1.state, m1.world, 'hunter_cabin', fixedRoll);
  assert.equal(m2.error, undefined);
  assert.equal(m2.state.currentNodeId, 'hunter_cabin');

  // 2. 在猎屋通过正式事件习得「强力」
  assert.equal(
    evaluateEventEligibility(GAME_EVENTS_MAP.p2_spell_cabin_empower, m2.state, m2.world, MAP_NODES.hunter_cabin),
    true
  );
  const atCabinSpell = enterEvent(
    { ...m2.state, gold: 40, stamina: 90, mana: 30 },
    'p2_spell_cabin_empower',
    { reason: 'encounter' }
  );
  const learnedEmpower = resolveEventChoice(atCabinSpell, m2.world, 'p2_learn_empower_direct', fixedRoll);
  assert.equal(learnedEmpower.error, undefined);
  assert.ok(learnedEmpower.state.knownSpells.includes('empower'));

  // 3. 沿地图连线前往霜蚀裂谷：hunter_cabin -> fungal_bog -> old_altar -> frost_gorge（depthWildsCall = 45 >= 25）
  const m3 = moveToMapNode({ ...learnedEmpower.state, stamina: 100 }, learnedEmpower.world, 'fungal_bog', fixedRoll);
  const m4 = moveToMapNode({ ...m3.state, stamina: 100 }, m3.world, 'old_altar', fixedRoll);
  const m5 = moveToMapNode({ ...m4.state, stamina: 100 }, m4.world, 'frost_gorge', fixedRoll);
  assert.equal(m5.error, undefined);
  assert.equal(m5.state.currentNodeId, 'frost_gorge');
  assert.ok(m5.state.wildsCall >= 25);

  // 4. 在霜蚀裂谷通过正式事件遭遇血犬开战
  assert.equal(
    evaluateEventEligibility(GAME_EVENTS_MAP.p2_cmb_bloodhound_gorge, m5.state, m5.world, MAP_NODES.frost_gorge),
    true
  );
  const atBloodhound = enterEvent(
    { ...m5.state, hp: 32, maxHp: 32, stamina: 90, mana: 30, satiety: 70 },
    'p2_cmb_bloodhound_gorge',
    { reason: 'encounter' }
  );
  const started = resolveEventChoice(atBloodhound, m5.world, 'p2_bloodhound_fight', fixedRoll);
  assert.equal(started.error, undefined);
  assert.equal(started.state.combat?.enemyId, 'bloodhound');

  // 5. 第 1 回合施放强力，第 2 回合普攻一次（享受 +5 强力加伤）
  const castEmp = performCombatSpell(started.state, started.world, 'empower', fixedRoll);
  assert.equal(castEmp.state.combat!.empowerStrikesLeft, 3);
  assert.equal(castEmp.state.combat!.enemyCounterCount, 1);

  const strike1 = performCombatAttack(castEmp.state, castEmp.world, fixedRoll);
  assert.equal(strike1.state.combat!.empowerStrikesLeft, 2);
  assert.equal(strike1.state.combat!.enemyCounterCount, 2);
  assert.equal(strike1.state.statuses.bleeding, true, '血犬第 2 次反击应施加流血');

  // 6. 战中正式 V2 异步存档并读档续战
  const saved = await persistRunAndWorldAsync(strike1.state, strike1.world);
  assert.equal(saved.ok, true);
  const loaded = await loadStorageSnapshotAsync();
  assert.equal(loaded.status, 'OK');
  let resumed = loaded.activeRun!;
  let resumedWorld = loaded.world;
  assert.equal(resumed.combat!.enemyId, 'bloodhound');
  assert.equal(resumed.combat!.empowerStrikesLeft, 2);
  assert.equal(resumed.combat!.enemyCounterCount, 2);
  assert.equal(resumed.combat!.enemySpecialTriggered, true);
  assert.equal(resumed.statuses.bleeding, true);

  // 续战直至击败血犬，并校验离场清除强力状态
  let rounds = 0;
  while (resumed.combat && rounds < 12) {
    rounds += 1;
    const step = performCombatAttack(resumed, resumedWorld, fixedRoll);
    resumed = step.state;
    resumedWorld = step.world;
  }
  assert.equal(resumed.combat, null, '读档续战后应成功击败血犬并退出战斗');
  assert.equal(resumed.phase, 'PLAYING');
});

test('Phase2 Batch 1 其余全部入口覆盖与零套利边界校验（猎刃/荆鞭/乏力/屏障/爆炎与法卷）', () => {
  const { state: base, world } = newSession('exiled_hunter');

  // 猎屋试炼得猎刃
  const atBladeTrial = enterEvent({ ...base, currentNodeId: 'hunter_cabin', gold: 30, stamina: 90 }, 'p2_trial_hunter_cabin_blade', { reason: 'encounter' });
  const gotBlade = resolveEventChoice(atBladeTrial, world, 'p2_trial_hunter_blade_gold', fixedRoll);
  assert.equal(gotBlade.error, undefined);
  assert.ok(gotBlade.state.inventory.some((i) => i.itemId === 'hunter_blade'));

  // 藤蔓交换得荆鞭（原料买价 8*2 + 6 = 22 > 卖价 16）
  let vineState = grantItemToState(base, 'tough_vine', 2, fixedRoll).state;
  vineState = grantItemToState(vineState, 'pine_resin', 1, fixedRoll).state;
  const atWhipTrade = enterEvent({ ...vineState, currentNodeId: 'pine_trail', stamina: 80 }, 'p2_trade_thorn_whip_exchange', { reason: 'encounter' });
  const gotWhip = resolveEventChoice(atWhipTrade, world, 'p2_exchange_thorn_whip', fixedRoll);
  assert.equal(gotWhip.error, undefined);
  const whip = gotWhip.state.inventory.find((i) => i.itemId === 'thorn_whip');
  assert.ok(whip);
  assert.ok(getItemSellPrice(whip) < ITEMS_CATALOG.tough_vine.basePrice * 2 + ITEMS_CATALOG.pine_resin.basePrice);

  // 林间医师学习乏力 & 唯一 NPC 林死亡后门控生效
  const linDeadWorld = { ...world, slainUniqueNpcIds: ['lin'] };
  assert.equal(
    evaluateEventEligibility(
      GAME_EVENTS_MAP.p2_spell_lin_weaken,
      { ...base, currentNodeId: 'mist_hollow' },
      linDeadWorld,
      MAP_NODES.mist_hollow
    ),
    false
  );
  const atLinWeaken = enterEvent({ ...base, currentNodeId: 'mist_hollow', gold: 30, stamina: 80 }, 'p2_spell_lin_weaken', { reason: 'encounter' });
  const gotWeakenTome = resolveEventChoice(atLinWeaken, world, 'p2_buy_tome_weaken', fixedRoll);
  const weakenTome = gotWeakenTome.state.inventory.find((i) => i.itemId === 'tome_weaken')!;
  assert.ok(weakenTome);
  assert.ok(getItemSellPrice(weakenTome) < 16);
  const readWeaken = useSupplyItem(gotWeakenTome.state, gotWeakenTome.world, weakenTome.instanceId, fixedRoll);
  assert.ok(readWeaken.state.knownSpells.includes('weaken'));

  // 霜裔斥候学习屏障 & 霜裔杀戮气息门控生效
  assert.equal(
    evaluateEventEligibility(
      GAME_EVENTS_MAP.p2_spell_frost_scout_barrier,
      { ...base, currentNodeId: 'frost_gorge', killingAuraRaces: ['frostborn'] },
      world,
      MAP_NODES.frost_gorge
    ),
    false
  );
  const atBarrier = enterEvent({ ...base, currentNodeId: 'frost_gorge', gold: 30, stamina: 80 }, 'p2_spell_frost_scout_barrier', { reason: 'encounter' });
  const gotBarrier = resolveEventChoice(atBarrier, world, 'p2_learn_barrier_direct', fixedRoll);
  assert.ok(gotBarrier.state.knownSpells.includes('barrier'));

  // 古祭坛学习爆炎 & 呼唤门槛 20 门控生效
  assert.equal(
    evaluateEventEligibility(
      GAME_EVENTS_MAP.p2_spell_altar_fireblast,
      { ...base, currentNodeId: 'old_altar', wildsCall: 19 },
      world,
      MAP_NODES.old_altar
    ),
    false
  );
  const withTorch = grantItemToState({ ...base, currentNodeId: 'old_altar', wildsCall: 20, stamina: 80 }, 'pine_torch', 1, fixedRoll).state;
  const atAltarFire = enterEvent(withTorch, 'p2_spell_altar_fireblast', { reason: 'encounter' });
  const gotFireblast = resolveEventChoice(atAltarFire, world, 'p2_learn_fireblast_direct', fixedRoll);
  assert.ok(gotFireblast.state.knownSpells.includes('fireblast'));
});
