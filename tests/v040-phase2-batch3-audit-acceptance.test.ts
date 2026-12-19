import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  combatSpellAvailability,
  computeIncomingEnemyDamage,
  createCombatState,
} from '../src/game/combat.ts';
import { getItemSellPrice } from '../src/game/data/items.ts';
import { MAP_NODES } from '../src/game/data/map.ts';
import { ENEMIES_CATALOG } from '../src/game/data/npcs.ts';
import { SPELLS_CATALOG } from '../src/game/data/spells.ts';
import {
  attemptCombatRetreat,
  equipWeapon,
  grantItemToState,
  performCombatSpell,
  resolveEventChoice,
  useSupplyItem,
} from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import { evaluateChoiceAvailability, evaluateEventEligibility } from '../src/game/events/conditions.ts';
import { V040_PHASE2_BATCH3_EVENTS } from '../src/game/events/packs/v040Phase2Batch3.ts';
import { GAME_EVENTS, GAME_EVENTS_MAP, validateEventRegistry } from '../src/game/events/registry.ts';
import type { GameState, SpellId } from '../src/game/types.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

test('Phase2 Batch 3 入口验收: 4 个探索/经济法术学习入口可达、零套利、营地/核心零侵入且 27 项隔离完整保留', () => {
  assert.equal(V040_PHASE2_BATCH3_EVENTS.length, 4);
  assert.deepEqual(validateEventRegistry(), []);
  assert.equal(
    GAME_EVENTS.flatMap((e) =>
      e.choices.filter((c) => e.pendingFeatureTag || c.pendingFeatureTag || c.condition?.pendingFeatureTag)
    ).length,
    27
  );

  const { state: base, world } = newSession('exiled_hunter');
  const cases = [
    { evId: 'p2_b3_spell_wilds_blessing', node: 'elk_glade', direct: 'p2_b3_learn_wilds_blessing_direct', tomeChoice: 'p2_b3_copy_tome_wilds_blessing', spell: 'wilds_blessing' as const, tome: 'tome_wilds_blessing' as const, goldPaid: 18 },
    { evId: 'p2_b3_spell_abundance', node: 'elk_glade', direct: 'p2_b3_learn_abundance_direct', tomeChoice: 'p2_b3_copy_tome_abundance', spell: 'abundance' as const, tome: 'tome_abundance' as const, goldPaid: 16 },
    { evId: 'p2_b3_spell_alchemy', node: 'hunter_cabin', direct: 'p2_b3_learn_alchemy_direct', tomeChoice: 'p2_b3_buy_tome_alchemy', spell: 'alchemy' as const, tome: 'tome_alchemy' as const, goldPaid: 16 },
    { evId: 'p2_b3_spell_charm', node: 'pine_trail', direct: 'p2_b3_learn_charm_direct', tomeChoice: 'p2_b3_buy_tome_charm', spell: 'charm' as const, tome: 'tome_charm' as const, goldPaid: 18 },
  ];

  for (const c of cases) {
    const ev = GAME_EVENTS_MAP[c.evId];
    assert.ok(!ev.trigger?.allowedNodeIds?.includes('camp_edge'));
    assert.ok(!ev.trigger?.allowedNodeIds?.includes('wilds_core'));
    let prep = grantItemToState({ ...base, currentNodeId: c.node, gold: 40, stamina: 90 }, 'pine_resin', 1, fixedRoll).state;
    assert.equal(evaluateEventEligibility(ev, prep, world, MAP_NODES[c.node]), true);

    const directRes = resolveEventChoice(enterEvent(prep, c.evId, { reason: 'encounter' }), world, c.direct, fixedRoll);
    assert.equal(directRes.error, undefined);
    assert.ok(directRes.state.knownSpells.includes(c.spell));

    const tomeRes = resolveEventChoice(enterEvent(prep, c.evId, { reason: 'encounter' }), world, c.tomeChoice, fixedRoll);
    const tomeItem = tomeRes.state.inventory.find((i) => i.itemId === c.tome)!;
    assert.ok(tomeItem);
    assert.ok(getItemSellPrice(tomeItem) < c.goldPaid, `${c.tome} 卖价必须严格低于购价`);
    const read = useSupplyItem(tomeRes.state, tomeRes.world, tomeItem.instanceId, fixedRoll);
    assert.ok(read.state.knownSpells.includes(c.spell));
  }
});

test('Phase2 补充战斗验收-1: 暗裔穿透规则一致性（暗裔新怪全防穿透一致，且鬼魅/影子/乏力/屏障/脆弱边界一致）', () => {
  const { state: base } = newSession('exiled_hunter');
  let fullDefState: GameState = {
    ...base,
    weather: 'Blizzard',
    modifiers: [
      { id: 'ward', kind: 'blessing', remainingActions: 5, durationUnit: 'exploration_action' },
      { id: 'potion_ironskin', kind: 'potion', remainingActions: 4, durationUnit: 'combat_round' },
      { id: 'potion_frostmarrow', kind: 'potion', remainingActions: 4, durationUnit: 'combat_round' },
    ],
    inventory: [],
    equippedWeaponInstanceId: null,
  };
  fullDefState = grantItemToState(fullDefState, 'ward_charm', 1, fixedRoll).state;
  fullDefState = grantItemToState(fullDefState, 'rotten_club', 1, fixedRoll).state;
  fullDefState = equipWeapon(fullDefState, fullDefState.inventory.find((i) => i.itemId === 'rotten_club')!.instanceId);

  for (const enemyId of ['darkkin_imp', 'darkkin_blade_fiend'] as const) {
    assert.equal(ENEMIES_CATALOG[enemyId].ignoresDefense, true);
    const atk = ENEMIES_CATALOG[enemyId].baseAtk;
    const combatState = createCombatState(enemyId, fullDefState).nextState;
    // 1. 常规防御全部穿透 -> 全额等于基础攻
    assert.equal(computeIncomingEnemyDamage(atk, combatState, combatState.combat!), atk);
    // 2. 脆弱诅咒（易伤）仍放大伤害
    const fragileState: GameState = {
      ...combatState,
      modifiers: [...combatState.modifiers, { id: 'fragile', kind: 'curse', remainingActions: 4 }],
    };
    assert.equal(computeIncomingEnemyDamage(atk, fragileState, fragileState.combat!), Math.round(atk * 1.25));
    // 3. 乏力仍削弱敌方攻击 -3（最低 1）
    const weakenedCombat = { ...combatState.combat!, enemyWeakenedCountersLeft: 2 };
    assert.equal(computeIncomingEnemyDamage(atk, combatState, weakenedCombat), Math.max(1, atk - 3));
    // 4. 鬼魅完全免疫始终 0 伤，绝不穿透
    const phantomCombat = { ...combatState.combat!, immuneAllDamageThisCombat: true };
    assert.equal(computeIncomingEnemyDamage(atk, combatState, phantomCombat), 0);
  }
});

test('Phase2 补充战斗验收-2: 全部 6 个 Phase 2 深层精英均具备零前置避战脱离与合法撤退路径', () => {
  const { state: base, world } = newSession('exiled_hunter');
  const elites = [
    { enemyId: 'bloodhound', eventId: 'p2_cmb_bloodhound_gorge', evadeChoiceId: 'p2_bloodhound_retreat_ledge', nodeId: 'frost_gorge' },
    { enemyId: 'thorn_bush', eventId: 'p2_cmb_thorn_bush_pine', evadeChoiceId: 'p2_thorn_bush_detour', nodeId: 'pine_trail' },
    { enemyId: 'darkkin_blade_fiend', eventId: 'p2_b2_cmb_darkkin_blade_fiend_cloister', evadeChoiceId: 'p2_b2_blade_fiend_evade', nodeId: 'dark_cloister' },
    { enemyId: 'pillbug', eventId: 'p2_b2_cmb_pillbug_bog', evadeChoiceId: 'p2_b2_pillbug_detour', nodeId: 'fungal_bog' },
    { enemyId: 'boar_king', eventId: 'p2_b2_cmb_boar_king_forest', evadeChoiceId: 'p2_b2_boar_king_climb_away', nodeId: 'pine_trail' },
    { enemyId: 'snow_king', eventId: 'p2_b2_cmb_snow_king_ridge', evadeChoiceId: 'p2_b2_snow_king_shelter', nodeId: 'howling_ridge' },
  ] as const;

  for (const el of elites) {
    assert.equal(ENEMIES_CATALOG[el.enemyId].escapeAllowed, true, `${el.enemyId} 必须允许撤退`);
    // 空背包零特殊道具下，避战选项依然可见且可执行
    const emptyState = enterEvent(
      { ...base, currentNodeId: el.nodeId, wildsCall: 60, stamina: 50, inventory: [], equippedWeaponInstanceId: null },
      el.eventId,
      { reason: 'encounter' }
    );
    const evadeChoice = GAME_EVENTS_MAP[el.eventId].choices.find((c) => c.id === el.evadeChoiceId)!;
    const avail = evaluateChoiceAvailability(evadeChoice, emptyState, world);
    assert.equal(avail.visible, true);
    assert.equal(avail.disabledReason, undefined);
    const evaded = resolveEventChoice(emptyState, world, el.evadeChoiceId, fixedRoll);
    assert.equal(evaded.error, undefined);
    assert.equal(evaded.state.combat, null, `${el.eventId} 避战应不进入战斗`);

    // 战斗中低血撤退成功清空战斗态且 combat_encounter 修饰符恰好 -1
    let inFight: GameState = {
      ...base,
      hp: 6,
      stamina: 30,
      modifiers: [{ id: 'potion_bloodhound', kind: 'potion', remainingActions: 2, durationUnit: 'combat_encounter' }],
    };
    inFight = createCombatState(el.enemyId, inFight).nextState;
    const ret = attemptCombatRetreat(inFight, world, fixedRoll);
    assert.equal(ret.error, undefined);
    assert.equal(ret.state.combat, null);
    assert.equal(ret.state.modifiers.find((m) => m.id === 'potion_bloodhound')!.remainingActions, 1);
  }
});

test('Phase2 补充战斗验收-3: 补强全部 10 个 Phase 2 战斗法术独行融入暗影首施免蓝、换法术差一拦截与足额扣费', () => {
  // 补齐 v032-batch21-combat.test.ts 仅覆盖原 5 法术后的全法术矩阵覆盖，确认零削弱！
  const phase2CombatSpells: SpellId[] = [
    'weaken',
    'empower',
    'barrier',
    'fireblast',
    'reverse_technique',
    'dark_erosion',
    'shadow',
    'you_are_pig',
    'blizzard',
    'blade_dance',
  ];

  const { state: base, world } = newSession('amnesiac_scholar');
  for (const first of phase2CombatSpells) {
    let prep: GameState = {
      ...base,
      hp: 10,
      maxHp: 30,
      sanity: 30,
      mana: 20,
      maxMana: 30,
      companion: null,
      statuses: { ...base.statuses, bleeding: true },
      flowerLanguage: { ...base.flowerLanguage, permanent: ['shadow_meld'] },
      knownSpells: [...phase2CombatSpells],
      inventory: [],
      equippedWeaponInstanceId: null,
    };
    prep = grantItemToState(prep, 'rotten_club', 1, fixedRoll).state;
    prep = equipWeapon(prep, prep.inventory[0].instanceId);
    prep = createCombatState('boar_king', prep).nextState;
    prep = { ...prep, combat: { ...prep.combat!, enemyHp: 200, enemyMaxHp: 200 } };

    // 独行融入暗影首次施放必免蓝（剩余法力保持 20）
    assert.equal(combatSpellAvailability(prep, first).canCast, true, `${first} 首施应可用`);
    const cast1 = performCombatSpell(prep, world, first, fixedRoll);
    assert.equal(cast1.state.mana, 20, `${first} 独行融入暗影首施必须免蓝`);
    assert.equal(cast1.state.combat!.hasCastSpell, true);
    assert.equal(cast1.state.combat!.shadowMeldFreeSpellUsed, true);

    // 若为每战限一次法术，第二次施放自身必须被拒
    if (SPELLS_CATALOG[first].oncePerCombat) {
      assert.equal(combatSpellAvailability(cast1.state, first).canCast, false);
    }

    // 第二次换施其他合法法术（取 weaken，cost=6，无每战限次）差 1 法力必拦截，恰好足额必扣清归 0
    const second: SpellId = first === 'weaken' ? 'fireblast' : 'weaken';
    const secondCost = SPELLS_CATALOG[second].manaCost;
    const shortState: GameState = { ...cast1.state, mana: secondCost - 1 };
    assert.equal(combatSpellAvailability(shortState, second).canCast, false);
    const exactState: GameState = { ...cast1.state, mana: secondCost };
    assert.equal(combatSpellAvailability(exactState, second).canCast, true);
    const cast2 = performCombatSpell(exactState, cast1.world, second, fixedRoll);
    assert.equal(cast2.state.mana, 0, `${first} -> ${second} 二次施法必须足额扣蓝`);
  }
});
