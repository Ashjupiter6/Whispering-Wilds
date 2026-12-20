import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newSession, fixedRoll } from './v011-fixtures.ts';
import { previewSpend, previewChoice } from '../src/game/actionPreviews.ts';
import { computePhysicalDamagePreview, createCombatState, getCombatSpellDisabledReason } from '../src/game/combat.ts';
import { castExplorationSpell, createInventoryItem, grantItemToState, performCombatAttack, performCombatSpell, resolveEventChoice, useSupplyItem } from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import { GAME_EVENTS_MAP } from '../src/game/events/registry.ts';
import { SPELLS_CATALOG } from '../src/game/data/spells.ts';
import { combatSpellText } from '../src/components/combatSpellText.ts';

test('V0.5 渡鸦分别减半、半根甘蔗及主击致死时的预计总伤害', () => {
  const { state, world } = newSession();
  const cane = createInventoryItem('sugarcane', 1, fixedRoll);
  state.inventory.push(cane);
  const combat = createCombatState('boss_raven', state).combat;
  Object.assign(combat, { ravenDodgeNextPhysical: true, round: 3, enemyCounterCount: 2 });
  state.combat = combat;
  const p = computePhysicalDamagePreview(state);
  assert.deepEqual([p.baseScaledDamage, p.caneScaledDamage, p.finalDamage, p.sugarcaneExtraDamage, p.totalDamage], [12,13,6,7,13]);
  const next = performCombatAttack(state, world, fixedRoll).state;
  assert.equal(combat.enemyHp - next.combat!.enemyHp, p.totalDamage);
  combat.enemyHp = p.finalDamage;
  assert.equal(computePhysicalDamagePreview(state).totalDamage, p.finalDamage);
  Object.assign(cane, { charges: 4, maxCharges: 8 });
  assert.equal(computePhysicalDamagePreview(state).sugarcaneExtraDamage, 0);
});

test('V0.5 四种探索法术在月露下预览与真实结算一致，战斗内提供双语原因', () => {
  const { state, world } = newSession();
  state.sanity = 65;
  state.mana = 60;
  state.maxMana = 80;
  const withDew = grantItemToState(state, 'moon_dew', 1, fixedRoll).state;
  const active = useSupplyItem(withDew, world, withDew.inventory.find(i => i.itemId === 'moon_dew')!.instanceId, fixedRoll).state;
  assert.ok(active.modifiers.some(m => m.id === 'potion_moon_dew'));
  const spells = Object.values(SPELLS_CATALOG).filter(s => s.explorationEffect);
  assert.equal(spells.length, 4);
  for (const spell of spells) {
    const s = { ...active, knownSpells: [spell.id] };
    const result = castExplorationSpell(s, world, spell.id, fixedRoll);
    assert.equal(result.error, undefined);
    const combat = createCombatState('snow_wolf', s).combat;
    for (const lang of ['zh','en'] as const) {
      const text = combatSpellText(s, spell, lang);
      assert.equal(text.delta, result.state.sanity - s.sanity);
      assert.equal(parseInt(text.cost), s.mana - result.state.mana);
      assert.ok(text.description.includes(spell.description[lang]));
      assert.ok(getCombatSpellDisabledReason({ ...s, combat }, spell.id)?.[lang]);
    }
  }
});

test('V0.5 体力不足、移动折扣、颠倒上限与独行免耗共用体力预览', () => {
  const { state } = newSession();
  state.stamina = 1;
  assert.ok(previewSpend(state, 10).error);
  state.flowerLanguage.inversionActionsLeft = 2;
  assert.equal(previewSpend(state, 10).delta, 10);
  state.explorationSpellEffects!.wildsBlessingMovesLeft = 3;
  assert.equal(previewSpend(state, 10, true).delta, 6);
  state.stamina = state.maxStamina - 1;
  assert.equal(previewSpend(state, 10).delta, 1);
  state.flowerLanguage.permanent.push('shadow_meld');
  assert.equal(previewSpend(state, 10).delta, 0);
  assert.equal(state.flowerLanguage.inversionActionsLeft, 2);
});

test('V0.5 所有终局预览与结算相符，声誉不足仍可尝试，预览不写入记录', () => {
  const { state, world } = newSession();
  const event = GAME_EVENTS_MAP.main_wilds_core_finale;
  state.currentNodeId = 'wilds_core';
  state.worldMemory = [{flag:'defeated_wilds_heart_boss', label:{zh:'击败',en:'Defeated'}, turn:1}];
  world.worldFlags = ['world_wilds_heart_slain'];
  const s = enterEvent(state,event.id,{reason:'encounter'});
  const before = structuredClone([s,world]);
  const choices = event.choices.filter(c => c.declaredEndingMemoryFlags?.length);
  assert.equal(choices.length, 6);
  for (const choice of choices) {
    const p = previewChoice(s, world, event, choice);
    assert.deepEqual([s,world],before);
    const after = resolveEventChoice(s,world,choice.id,fixedRoll).state;
    assert.equal(p.unmet, !after.ending, choice.id);
    if (choice.id === 'ending_dawn_warden') {
      assert.ok(p.unmet);
      assert.equal(p.delta, -6);
      assert.equal(after.stamina - s.stamina, p.delta);
      assert.equal(after.turn, s.turn + 1);
    }
  }
});

test('V0.5 暗蚀展示与结算都使用施法前理智判定加伤', () => {
  const { state, world } = newSession();
  state.knownSpells = ['dark_erosion'];
  state.mana = 40;
  for (const sanity of [34, 35]) {
    const s = createCombatState('boss_raven', { ...state, sanity }).nextState;
    const after = performCombatSpell(s, world, 'dark_erosion', fixedRoll).state;
    const damage = s.combat!.enemyHp - after.combat!.enemyHp;
    assert.equal(damage, sanity < 35 ? 22 : 18);
    for (const lang of ['zh','en'] as const) {
      const text = combatSpellText(s, SPELLS_CATALOG.dark_erosion, lang);
      assert.ok(text.description.includes(String(damage)));
    }
  }
});
