import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getItemSellPrice, ITEMS_CATALOG } from '../src/game/data/items.ts';
import { MAP_NODES } from '../src/game/data/map.ts';
import {
  equipWeapon,
  grantItemToState,
  performCombatAttack,
  performCombatSpell,
  resolveEventChoice,
  useSupplyItem,
} from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import { evaluateEventEligibility } from '../src/game/events/conditions.ts';
import { V040_PHASE2_BATCH2_EVENTS } from '../src/game/events/packs/v040Phase2Batch2.ts';
import { GAME_EVENTS, GAME_EVENTS_MAP, validateEventRegistry } from '../src/game/events/registry.ts';
import { selectNextEvent } from '../src/game/events/selector.ts';
import type { GameState } from '../src/game/types.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('Phase2 Batch 2 入口校验: 18 个事件零错误、营地/核心零侵入、27 项隔离一项未解封', () => {
  assert.equal(V040_PHASE2_BATCH2_EVENTS.length, 18);
  assert.deepEqual(validateEventRegistry(), []);

  for (const ev of V040_PHASE2_BATCH2_EVENTS) {
    assert.ok(!ev.trigger?.allowedNodeIds?.includes('camp_edge'), `${ev.id} 不得侵入 camp_edge`);
    assert.ok(!ev.trigger?.allowedNodeIds?.includes('wilds_core'), `${ev.id} 不得侵入 wilds_core`);
    assert.ok(ev.choices.length >= 2, `${ev.id} 至少具备交互与收束路径`);
  }

  const pendingCount = GAME_EVENTS.flatMap((e) =>
    e.choices.filter((c) => e.pendingFeatureTag || c.pendingFeatureTag || c.condition?.pendingFeatureTag)
  ).length;
  assert.equal(pendingCount, 27, '27 项既有隔离暂不得擅自解封');
});

test('Phase2 Batch 2 呼唤门槛与地点断言: 低于门槛不可遭遇，达标可自然抽中全部 6 敌人', () => {
  const { state: base, world } = newSession('exiled_hunter');
  const specs = [
    { eventId: 'p2_b2_cmb_monkey_edge', nodeId: 'pine_trail', wrongNodeId: 'dark_cloister', minCall: 5 },
    { eventId: 'p2_b2_cmb_darkkin_imp_rift', nodeId: 'whisper_rift', wrongNodeId: 'pine_trail', minCall: 20 },
    { eventId: 'p2_b2_cmb_darkkin_blade_fiend_cloister', nodeId: 'dark_cloister', wrongNodeId: 'pine_trail', minCall: 45 },
    { eventId: 'p2_b2_cmb_pillbug_bog', nodeId: 'fungal_bog', wrongNodeId: 'frost_gorge', minCall: 15 },
    { eventId: 'p2_b2_cmb_boar_king_forest', nodeId: 'pine_trail', wrongNodeId: 'dark_cloister', minCall: 30 },
    { eventId: 'p2_b2_cmb_snow_king_ridge', nodeId: 'howling_ridge', wrongNodeId: 'pine_trail', minCall: 55 },
  ] as const;

  for (const spec of specs) {
    const ev = GAME_EVENTS_MAP[spec.eventId];
    assert.ok(ev);
    assert.equal(
      evaluateEventEligibility(ev, { ...base, currentNodeId: spec.wrongNodeId, wildsCall: 80 }, world, MAP_NODES[spec.wrongNodeId]),
      false
    );
    assert.equal(
      evaluateEventEligibility(ev, { ...base, currentNodeId: spec.nodeId, wildsCall: spec.minCall - 1 }, world, MAP_NODES[spec.nodeId]),
      false,
      `${spec.eventId} 低于呼唤 ${spec.minCall} 不可遭遇`
    );
    const okState: GameState = { ...base, currentNodeId: spec.nodeId, wildsCall: spec.minCall };
    assert.equal(evaluateEventEligibility(ev, okState, world, MAP_NODES[spec.nodeId]), true);

    // 确认自然选择器可抽中（whisper_rift 设主线已完成以便进入随机事件池）
    const poolState: GameState =
      spec.nodeId === 'whisper_rift'
        ? { ...okState, seenUniqueEvents: [...okState.seenUniqueEvents, 'main_rift_monolith'] }
        : okState;
    const rng = makeSeededRng(20261220 + spec.minCall);
    let hit = false;
    for (let i = 0; i < 600; i += 1) {
      if (selectNextEvent(poolState, world, spec.nodeId, rng).eventId === spec.eventId) {
        hit = true;
        break;
      }
    }
    assert.ok(hit, `${spec.eventId} 应在合法节点与呼唤门槛下被自然抽中`);
  }
});

test('Phase2 Batch 2 全部 6 武器与 6 法术自然入口与零套利边界核验', () => {
  const { state: base, world } = newSession('exiled_hunter');

  // 1. 骇人骨棒（3 兽骨买价 24 > 卖价 20）
  let s1 = grantItemToState({ ...base, currentNodeId: 'bone_cairn', wildsCall: 20, stamina: 90 }, 'bone_material', 3, fixedRoll).state;
  s1 = enterEvent(s1, 'p2_b2_wpn_grim_bone_club', { reason: 'encounter' });
  const r1 = resolveEventChoice(s1, world, 'p2_b2_claim_grim_bone_club', fixedRoll);
  const grim = r1.state.inventory.find((i) => i.itemId === 'grim_bone_club')!;
  assert.ok(grim);
  assert.ok(getItemSellPrice(grim) < ITEMS_CATALOG.bone_material.basePrice * 3);

  // 2. 雪王肾结石（2 霜核买价 36 > 卖价 29）
  let s2 = grantItemToState({ ...base, currentNodeId: 'howling_ridge', wildsCall: 55, stamina: 90 }, 'frost_core', 2, fixedRoll).state;
  s2 = enterEvent(s2, 'p2_b2_wpn_snow_king_stone', { reason: 'encounter' });
  const r2 = resolveEventChoice(s2, world, 'p2_b2_extract_snow_king_stone', fixedRoll);
  const stone = r2.state.inventory.find((i) => i.itemId === 'snow_king_stone')!;
  assert.ok(stone);
  assert.ok(getItemSellPrice(stone) < ITEMS_CATALOG.frost_core.basePrice * 2);

  // 3. 仪式匕首（18 金 > 卖价 15，且低血 <6 被拒）
  const s3Low = enterEvent({ ...base, currentNodeId: 'old_altar', hp: 5, gold: 30 }, 'p2_b2_wpn_ritual_dagger', { reason: 'encounter' });
  assert.ok(resolveEventChoice(s3Low, world, 'p2_b2_exchange_ritual_dagger', fixedRoll).error);
  const s3Ok = enterEvent({ ...base, currentNodeId: 'old_altar', hp: 20, gold: 30 }, 'p2_b2_wpn_ritual_dagger', { reason: 'encounter' });
  const r3 = resolveEventChoice(s3Ok, world, 'p2_b2_exchange_ritual_dagger', fixedRoll);
  const rd = r3.state.inventory.find((i) => i.itemId === 'ritual_dagger')!;
  assert.ok(rd);
  assert.ok(getItemSellPrice(rd) < 18);

  // 4. 手术刀（20 金 > 卖价 17，且林死亡后不可触发）
  assert.equal(
    evaluateEventEligibility(GAME_EVENTS_MAP.p2_b2_wpn_scalpel, { ...base, currentNodeId: 'mist_hollow' }, { ...world, slainUniqueNpcIds: ['lin'] }, MAP_NODES.mist_hollow),
    false
  );
  const s4 = enterEvent({ ...base, currentNodeId: 'mist_hollow', gold: 30, stamina: 80 }, 'p2_b2_wpn_scalpel', { reason: 'encounter' });
  const r4 = resolveEventChoice(s4, world, 'p2_b2_acquire_scalpel', fixedRoll);
  const sc = r4.state.inventory.find((i) => i.itemId === 'scalpel')!;
  assert.ok(sc);
  assert.ok(getItemSellPrice(sc) < 20);

  // 5. 泣血（生命精华 22 + 14 金 = 36 > 卖价 30）
  let s5 = grantItemToState({ ...base, currentNodeId: 'frost_gorge', wildsCall: 30, gold: 30, stamina: 80 }, 'life_essence', 1, fixedRoll).state;
  s5 = enterEvent(s5, 'p2_b2_wpn_weeping_blood', { reason: 'encounter' });
  const r5 = resolveEventChoice(s5, world, 'p2_b2_claim_weeping_blood', fixedRoll);
  const wb = r5.state.inventory.find((i) => i.itemId === 'weeping_blood')!;
  assert.ok(wb);
  assert.ok(getItemSellPrice(wb) < ITEMS_CATALOG.life_essence.basePrice + 14);

  // 6. 暗仪刺刀（2 暗影碎片买价 28 > 卖价 26）
  let s6 = grantItemToState({ ...base, currentNodeId: 'dark_cloister', wildsCall: 40, stamina: 80 }, 'shadow_shard', 2, fixedRoll).state;
  s6 = enterEvent(s6, 'p2_b2_wpn_dark_ritual_bayonet', { reason: 'encounter' });
  const r6 = resolveEventChoice(s6, world, 'p2_b2_forge_dark_ritual_bayonet', fixedRoll);
  const bay = r6.state.inventory.find((i) => i.itemId === 'dark_ritual_bayonet')!;
  assert.ok(bay);
  assert.ok(getItemSellPrice(bay) < ITEMS_CATALOG.shadow_shard.basePrice * 2);

  // 6 个法术学习与法卷入口 + 唯一 NPC 死亡门控
  const spellCases = [
    { evId: 'p2_b2_spell_reverse_technique', node: 'mist_hollow', direct: 'p2_b2_learn_reverse_direct', tomeChoice: 'p2_b2_buy_tome_reverse', spell: 'reverse_technique' as const, tome: 'tome_reverse_technique' as const, goldPaid: 20 },
    { evId: 'p2_b2_spell_dark_erosion', node: 'dark_cloister', direct: 'p2_b2_learn_dark_erosion_direct', tomeChoice: 'p2_b2_take_tome_dark_erosion', spell: 'dark_erosion' as const, tome: 'tome_dark_erosion' as const, goldPaid: 22 },
    { evId: 'p2_b2_spell_shadow', node: 'old_altar', direct: 'p2_b2_learn_shadow_direct', tomeChoice: 'p2_b2_buy_tome_shadow', spell: 'shadow' as const, tome: 'tome_shadow' as const, goldPaid: 18 },
    { evId: 'p2_b2_spell_you_are_pig', node: 'fungal_bog', direct: 'p2_b2_learn_you_are_pig_direct', tomeChoice: 'p2_b2_buy_tome_you_are_pig', spell: 'you_are_pig' as const, tome: 'tome_you_are_pig' as const, goldPaid: 18 },
    { evId: 'p2_b2_spell_blizzard', node: 'howling_ridge', direct: 'p2_b2_learn_blizzard_direct', tomeChoice: 'p2_b2_buy_tome_blizzard', spell: 'blizzard' as const, tome: 'tome_blizzard' as const, goldPaid: 24 },
    { evId: 'p2_b2_spell_blade_dance', node: 'hunter_cabin', direct: 'p2_b2_learn_blade_dance_direct', tomeChoice: 'p2_b2_copy_tome_blade_dance', spell: 'blade_dance' as const, tome: 'tome_blade_dance' as const, goldPaid: 22 },
  ];

  // 尼克斯死亡后不可触发影子学习
  assert.equal(
    evaluateEventEligibility(GAME_EVENTS_MAP.p2_b2_spell_shadow, { ...base, currentNodeId: 'old_altar' }, { ...world, slainUniqueNpcIds: ['nyx'] }, MAP_NODES.old_altar),
    false
  );

  for (const sc of spellCases) {
    let prep = grantItemToState({ ...base, currentNodeId: sc.node, wildsCall: 55, gold: 40, stamina: 90 }, 'milk_mushroom', 1, fixedRoll).state;
    prep = grantItemToState(prep, 'frost_core', 1, fixedRoll).state;
    const directRes = resolveEventChoice(enterEvent(prep, sc.evId, { reason: 'encounter' }), world, sc.direct, fixedRoll);
    assert.ok(directRes.state.knownSpells.includes(sc.spell), `${sc.evId} 应可直接习得 ${sc.spell}`);

    const tomeRes = resolveEventChoice(enterEvent(prep, sc.evId, { reason: 'encounter' }), world, sc.tomeChoice, fixedRoll);
    const tomeItem = tomeRes.state.inventory.find((i) => i.itemId === sc.tome)!;
    assert.ok(tomeItem, `${sc.evId} 应可获得 ${sc.tome}`);
    assert.ok(getItemSellPrice(tomeItem) < sc.goldPaid, `${sc.tome} 卖价须严格低于购价`);
    const read = useSupplyItem(tomeRes.state, tomeRes.world, tomeItem.instanceId, fixedRoll);
    assert.ok(read.state.knownSpells.includes(sc.spell));
  }

  // 组合实操：在回廊以「影子 + 刀刃之舞 + 暗仪刺刀」迎战暗裔剑魔
  let combo = grantItemToState({ ...base, currentNodeId: 'dark_cloister', wildsCall: 45, sanity: 30, mana: 30, hp: 30, maxHp: 30, knownSpells: ['shadow', 'blade_dance'] }, 'dark_ritual_bayonet', 1, fixedRoll).state;
  combo = equipWeapon(combo, combo.inventory.find((i) => i.itemId === 'dark_ritual_bayonet')!.instanceId);
  combo = enterEvent(combo, 'p2_b2_cmb_darkkin_blade_fiend_cloister', { reason: 'encounter' });
  const fought = resolveEventChoice(combo, world, 'p2_b2_blade_fiend_fight', fixedRoll);
  assert.equal(fought.state.combat?.enemyId, 'darkkin_blade_fiend');
  const step1 = performCombatSpell(fought.state, fought.world, 'shadow', fixedRoll);
  assert.equal(step1.state.hp, 30, '影子完美闪避暗裔剑魔反击');
  const step2 = performCombatSpell(step1.state, step1.world, 'blade_dance', fixedRoll);
  assert.ok(step2.state.combat!.enemyHp < step1.state.combat!.enemyHp);
  const step3 = performCombatAttack(step2.state, step2.world, fixedRoll);
  assert.ok(step3.state.combat === null || step3.state.combat.enemyHp < step2.state.combat!.enemyHp);
});
