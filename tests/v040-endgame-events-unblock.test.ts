import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAP_NODES } from '../src/game/data/map.ts';
import { CRAFT_RECIPES } from '../src/game/data/items.ts';
import { ENEMIES_CATALOG } from '../src/game/data/npcs.ts';
import { computeItemSellPrice, grantItemToState, resolveEventChoice } from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import { evaluateChoiceAvailability, evaluateEventEligibility } from '../src/game/events/conditions.ts';
import { V040_ENDGAME_EVENTS } from '../src/game/events/packs/v040EndgameContent.ts';
import { GAME_EVENTS, GAME_EVENTS_MAP, validateEventRegistry } from '../src/game/events/registry.ts';
import { isCaravanWanted, isRavenGrudgeActive } from '../src/game/events/worldRelations.ts';
import type { GameState, ItemId, SpellId } from '../src/game/types.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

function prepState(base: GameState, opts: {
  items?: ItemId[];
  spells?: SpellId[];
  gold?: number;
  sanity?: number;
  mana?: number;
  stamina?: number;
  wildsCall?: number;
  companionNpcId?: string;
}): GameState {
  let next: GameState = {
    ...base,
    gold: opts.gold ?? 100,
    sanity: opts.sanity ?? 80,
    mana: opts.mana ?? 40,
    stamina: opts.stamina ?? 90,
    wildsCall: opts.wildsCall ?? 50,
    knownSpells: [...new Set([...base.knownSpells, ...(opts.spells ?? [])])],
  };
  for (const id of opts.items ?? []) {
    next = grantItemToState(next, id, 1, fixedRoll).state;
  }
  if (opts.companionNpcId === 'kael') {
    next = {
      ...next,
      companion: {
        npcId: 'kael',
        name: { zh: '凯尔', en: 'Kael' },
        race: 'human',
        ability: 'combat_assist',
        abilityDesc: { zh: '辅助', en: 'Assist' },
      },
    };
  }
  return next;
}

test('V0.4.0 全量事件注册表：零隔离残留、零静态校验错误、终局事件零侵入营地与核心', () => {
  assert.deepEqual(validateEventRegistry(), []);
  const pending = GAME_EVENTS.flatMap((ev) =>
    ev.choices.filter((ch) => Boolean(ev.pendingFeatureTag || ch.pendingFeatureTag || ch.condition?.pendingFeatureTag))
  );
  assert.equal(pending.length, 0, 'V0.4.0 完成后不应存在任何未解封的 pendingFeatureTag');

  assert.equal(V040_ENDGAME_EVENTS.length, 7);
  for (const ev of V040_ENDGAME_EVENTS) {
    assert.ok(!ev.trigger?.allowedNodeIds?.includes('camp_edge'), `${ev.id} 不得侵入 camp_edge`);
    assert.ok(!ev.trigger?.allowedNodeIds?.includes('wilds_core'), `${ev.id} 不得侵入 wilds_core`);
    assert.ok(ev.choices.length >= 2, `${ev.id} 必须包含离开/避让选项`);
    const last = ev.choices[ev.choices.length - 1];
    assert.equal(last.goldCost ?? 0, 0, `${ev.id}.${last.id} 退出选项不应收费`);
    assert.equal(last.staminaCost ?? 0, 0, `${ev.id}.${last.id} 退出选项不应耗体`);
  }
});

test('V0.4.0 原 27 项隔离选项全部具备真实依赖与可执行结算（无死路、无套利）', () => {
  const cases: Array<{
    eventId: string;
    choiceId: string;
    prep: Parameters<typeof prepState>[1];
    verify: (res: ReturnType<typeof resolveEventChoice>) => void;
  }> = [
    // E01
    {
      eventId: 'event_b2_inverted_resin_grove',
      choiceId: 'e01_scrape_resin',
      prep: { items: ['rusty_dagger'] },
      verify: (r) => assert.ok(r.state.inventory.some((i) => i.itemId === 'pine_resin')),
    },
    {
      eventId: 'event_b2_inverted_resin_grove',
      choiceId: 'e01_melt_with_torch',
      prep: { items: ['pine_torch'] },
      verify: (r) => assert.ok(r.state.inventory.some((i) => i.itemId === 'pine_resin')),
    },
    {
      eventId: 'event_b2_inverted_resin_grove',
      choiceId: 'e01_melt_with_fireblast',
      prep: { spells: ['fireblast'] },
      verify: (r) => assert.ok(r.state.inventory.some((i) => i.itemId === 'pine_resin')),
    },
    {
      eventId: 'event_b2_inverted_resin_grove',
      choiceId: 'e01_extract_life_essence',
      prep: { items: ['ritual_dagger'], sanity: 70 },
      verify: (r) => assert.ok(r.state.inventory.some((i) => i.itemId === 'life_essence')),
    },
    // E03
    {
      eventId: 'event_b2_profane_mushroom_ring',
      choiceId: 'e03_cast_you_are_pig',
      prep: { spells: ['you_are_pig'], mana: 30 },
      verify: (r) => assert.ok(r.state.inventory.some((i) => i.itemId === 'milk_mushroom')),
    },
    {
      eventId: 'event_b2_profane_mushroom_ring',
      choiceId: 'e03_scold_back_low_sanity',
      prep: { sanity: 25 },
      verify: (r) => assert.equal(r.error, undefined),
    },
    {
      eventId: 'event_b2_profane_mushroom_ring',
      choiceId: 'e03_feed_life_essence',
      prep: { items: ['life_essence'] },
      verify: (r) => assert.ok((r.state.factionReputations.mycelium ?? 0) > 0),
    },
    // E05
    {
      eventId: 'event_b2_raven_lost_pawnshop',
      choiceId: 'e05_buy_rare_goods',
      prep: { gold: 40 },
      verify: (r) => assert.equal(r.state.gold, 16),
    },
    {
      eventId: 'event_b2_raven_lost_pawnshop',
      choiceId: 'e05_pawn_memory',
      prep: { sanity: 70 },
      verify: (r) => assert.ok(r.state.inventory.some((i) => i.itemId === 'soul_fragment')),
    },
    {
      eventId: 'event_b2_raven_lost_pawnshop',
      choiceId: 'e05_probe_with_charm',
      prep: { spells: ['charm'], mana: 20 },
      verify: (r) => assert.equal(r.error, undefined),
    },
    {
      eventId: 'event_b2_raven_lost_pawnshop',
      choiceId: 'e05_rob_pile',
      prep: { stamina: 80 },
      verify: (r) => {
        assert.equal(r.state.combat?.enemyId, 'boss_raven');
        assert.equal(isRavenGrudgeActive(r.world), true);
        assert.ok(r.state.combat?.combatVictoryRewards, '劫掠渡鸦必须改为战后发奖');
      },
    },
    // E06
    {
      eventId: 'event_b2_caged_caravan',
      choiceId: 'e06_buy_cage_pillbug',
      prep: { gold: 40, wildsCall: 40 },
      verify: (r) => assert.equal(r.error, undefined),
    },
    {
      eventId: 'event_b2_caged_caravan',
      choiceId: 'e06_buy_cage_imp',
      prep: { gold: 40, wildsCall: 65 },
      verify: (r) => assert.equal(r.error, undefined),
    },
    {
      eventId: 'event_b2_caged_caravan',
      choiceId: 'e06_raid_caravan',
      prep: { stamina: 80 },
      verify: (r) => {
        assert.equal(r.state.combat?.enemyId, 'bloodhound');
        assert.equal(isCaravanWanted(r.world), true);
        assert.ok(r.state.combat?.combatVictoryRewards, '突袭囚笼商队必须改为战后发奖');
      },
    },
    // E07
    {
      eventId: 'event_b2_vine_bound_hunter',
      choiceId: 'e07_cut_vines',
      prep: { stamina: 80 },
      verify: (r) => {
        assert.equal(r.state.combat?.enemyId, 'thorn_bush');
        assert.ok(r.state.combat?.combatVictoryRewards);
      },
    },
    {
      eventId: 'event_b2_vine_bound_hunter',
      choiceId: 'e07_betray_loot',
      prep: { stamina: 80 },
      verify: (r) => assert.equal(r.error, undefined),
    },
    {
      eventId: 'event_b2_vine_bound_hunter',
      choiceId: 'e07_purify_reverse_technique',
      prep: { spells: ['reverse_technique'], mana: 30 },
      verify: (r) => assert.equal(r.error, undefined),
    },
    {
      eventId: 'event_b2_vine_bound_hunter',
      choiceId: 'e07_purify_life_essence',
      prep: { items: ['life_essence'] },
      verify: (r) => assert.equal(r.error, undefined),
    },
    {
      eventId: 'event_b2_vine_bound_hunter',
      choiceId: 'e07_kael_companion_assist',
      prep: { companionNpcId: 'kael', stamina: 80 },
      verify: (r) => assert.equal(r.error, undefined),
    },
    // E11
    {
      eventId: 'event_b2_sealed_wax_crate',
      choiceId: 'e11_buy_wax_crate',
      prep: { gold: 40 },
      verify: (r) => assert.equal(r.state.gold, 18),
    },
    {
      eventId: 'event_b2_sealed_wax_crate',
      choiceId: 'e11_inspect_with_charm',
      prep: { spells: ['charm'], gold: 40, mana: 20 },
      verify: (r) => assert.equal(r.state.gold, 22),
    },
    // E12
    {
      eventId: 'event_b2_crimson_thorn_orchard',
      choiceId: 'e12_dig_demon_flower',
      prep: { stamina: 80 },
      verify: (r) => {
        assert.equal(r.state.combat?.enemyId, 'thorn_bush');
        assert.ok(r.state.combat?.combatVictoryRewards);
      },
    },
    {
      eventId: 'event_b2_crimson_thorn_orchard',
      choiceId: 'e12_soothe_thorn_whip',
      prep: { items: ['thorn_whip'] },
      verify: (r) => assert.equal(r.error, undefined),
    },
    // E13
    {
      eventId: 'event_b2_raven_treetop_obituary',
      choiceId: 'e13_grudge_ambush',
      prep: { stamina: 80 },
      verify: (r) => assert.equal(r.state.combat?.enemyId, 'bird_flock'),
    },
    {
      eventId: 'event_b2_raven_treetop_obituary',
      choiceId: 'e13_buy_obituary_slip',
      prep: { gold: 40 },
      verify: (r) => {
        assert.equal(r.state.gold, 12);
        assert.ok(r.state.inventory.some((i) => i.itemId === 'obituary_slip'));
        assert.ok(computeItemSellPrice(r.state.inventory.find((i) => i.itemId === 'obituary_slip')!) < 28);
      },
    },
    {
      eventId: 'event_b2_raven_treetop_obituary',
      choiceId: 'e13_sign_early_checkout_shadow',
      prep: { spells: ['shadow'], mana: 20, sanity: 70 },
      verify: (r) => assert.ok(r.world.worldRelations?.raven.earlyCheckoutSignedGens.includes(r.state.generation)),
    },
    {
      eventId: 'event_b2_raven_treetop_obituary',
      choiceId: 'e13_sign_early_checkout_low_sanity',
      prep: { sanity: 20 },
      verify: (r) => assert.ok(r.world.worldRelations?.raven.earlyCheckoutSignedGens.includes(r.state.generation)),
    },
  ];

  assert.equal(cases.length, 27, '必须覆盖全部 27 项原隔离选项');
  for (const tc of cases) {
    const { state: base, world } = newSession('exiled_hunter');
    let st = prepState(base, tc.prep);
    let w = world;
    if (tc.choiceId === 'e13_grudge_ambush') {
      w = {
        ...w,
        worldRelations: {
          ...w.worldRelations!,
          raven: { ...w.worldRelations!.raven, grudgeSeq: 1, appeasedSeq: 0 },
        },
      };
    }
    st = enterEvent({ ...st, currentEventId: tc.eventId }, tc.eventId, { reason: 'encounter' });
    const ev = GAME_EVENTS_MAP[tc.eventId];
    assert.ok(ev, `Missing event ${tc.eventId}`);
    const ch = ev.choices.find((c) => c.id === tc.choiceId)!;
    assert.ok(ch, `Missing choice ${tc.eventId}.${tc.choiceId}`);
    const avail = evaluateChoiceAvailability(ch, st, w);
    assert.equal(avail.visible, true, `${tc.eventId}.${tc.choiceId} 满足前置时必须可见`);
    assert.equal(avail.disabledReason, undefined, `${tc.eventId}.${tc.choiceId} 满足前置时不得被禁用: ${avail.disabledReason?.zh}`);
    const res = resolveEventChoice(st, w, tc.choiceId, fixedRoll);
    assert.equal(res.error, undefined, `${tc.eventId}.${tc.choiceId} 执行失败: ${res.error}`);
    tc.verify(res);
  }
});

test('V0.4.0 终局闭环审计：所有终局材料有产出且有配方用途，终局事件可达且零套利', () => {
  const { state: base, world } = newSession('exiled_hunter');
  const endgameEventSpecs = [
    { id: 'v040_endgame_boss_treant', node: 'fungal_bog', call: 40 },
    { id: 'v040_endgame_mantis_god_altar', node: 'whisper_rift', call: 50 },
    { id: 'v040_endgame_omniscience_skull', node: 'old_altar', call: 45 },
    { id: 'v040_endgame_boss_shadow_lord', node: 'dark_cloister', call: 65 },
    { id: 'v040_endgame_dragon_roar_stele', node: 'howling_ridge', call: 55 },
    { id: 'v040_endgame_fallen_forge_cache', node: 'old_altar', call: 40 },
  ];
  for (const spec of endgameEventSpecs) {
    const ev = GAME_EVENTS_MAP[spec.id];
    assert.ok(ev, `Missing endgame event ${spec.id}`);
    const eligible = evaluateEventEligibility(
      ev,
      { ...base, currentNodeId: spec.node, wildsCall: spec.call },
      world,
      MAP_NODES[spec.node]
    );
    assert.equal(eligible, true, `${spec.id} 在 ${spec.node} (call=${spec.call}) 必须可达`);
  }

  // 每种终局材料必须既有敌怪掉落/事件产出，又有至少 1 条锻造配方消耗
  const endgameMaterials: ItemId[] = [
    'tree_heart',
    'nightmare_matter',
    'soul_fragment',
    'mantis_left_arm',
    'mantis_right_arm',
  ];
  for (const mat of endgameMaterials) {
    const usedInRecipe = CRAFT_RECIPES.some((r) => r.ingredients.some((i) => i.itemId === mat));
    assert.equal(usedInRecipe, true, `终局材料 ${mat} 必须有实际合成用途`);
    const droppedByEnemy = Object.values(ENEMIES_CATALOG).some(
      (e) =>
        e.guaranteedDrop === mat ||
        e.lootItems?.includes(mat) ||
        e.supplementalLoot?.items.includes(mat) ||
        e.bonusMaterialDrop?.itemId === mat
    );
    assert.equal(droppedByEnemy, true, `终局材料 ${mat} 必须有实际获取途径`);
  }

  // 检查龙吟法卷、乌木大棒与噩梦物质事件购买价格严格高于卖价（零套利）
  const sellOf = (id: ItemId) => {
    const s = grantItemToState(base, id, 1, fixedRoll).state;
    return computeItemSellPrice(s.inventory.find((i) => i.itemId === id)!);
  };
  assert.ok(36 > sellOf('tome_dragon_roar'));
  assert.ok(44 > sellOf('ebony_club'));
  assert.ok(34 > sellOf('nightmare_matter'));
});
