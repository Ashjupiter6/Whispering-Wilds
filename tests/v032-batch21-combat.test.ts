import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  combatSpellAvailability, computePhysicalDamagePreview, createCombatState,
  getEffectiveCombatSpellManaCost,
} from '../src/game/combat.ts';
import { SPELLS_CATALOG } from '../src/game/data/spells.ts';
import {
  canPerformAnyStaminaAction, checkCombatContinuation, createInventoryItem, dismissCompanion,
  hasAnyStaminaRecoveryOption, performCombatAttack, performCombatSpell, recruitCompanion, useSupplyItem,
} from '../src/game/engine.ts';
import { selectNextEvent } from '../src/game/events/selector.ts';
import type { GameState, SpellId } from '../src/game/types.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

function battle(spells: SpellId[] = ['frost_needle'], mana = 0) {
  const { state, world } = newSession('amnesiac_scholar');
  const start = createCombatState('snow_wolf', {
    ...state, mana, sanity: 40, stamina: 0, inventory: [], equippedWeaponInstanceId: null,
    knownSpells: spells, flowerLanguage: { ...state.flowerLanguage, permanent: ['shadow_meld'] },
  });
  return {
    state: { ...start.nextState, combat: { ...start.combat, enemyHp: 80, enemyMaxHp: 80, escapeAllowed: false } },
    world,
  };
}

for (const durability of [1, 2]) {
  for (const source of ['法术', '法术后毒伤', '普攻后毒伤', '甘蔗', '凯德']) {
    test('B2.1 咒刃耐久 ' + durability + '，' + source + ' 致死不奖励理智', () => {
      const { state, world } = newSession('exiled_hunter');
      const blade = { ...createInventoryItem('cursed_blade', 1, fixedRoll), durability };
      const magic = source.startsWith('法术');
      const prepared: GameState = {
        ...(source === '凯德' ? recruitCompanion(state, 'kael') : state),
        sanity: 40, maxSanity: 65, mana: 10, knownSpells: ['frost_needle'],
        inventory: source === '甘蔗' ? [blade, createInventoryItem('sugarcane', 1, fixedRoll)] : [blade],
        equippedWeaponInstanceId: blade.instanceId, hasToxicSpore: source === '普攻后毒伤',
      };
      const { nextState, combat } = createCombatState('snow_wolf', prepared);
      const hit = magic ? SPELLS_CATALOG.frost_needle.baseDamage! : computePhysicalDamagePreview(nextState).finalDamage;
      const hp = hit + (source === '法术' ? 0 : 1);
      const input = { ...nextState, combat: {
        ...combat, enemyHp: hp, enemyMaxHp: hp, enemyPoisonTurns: source === '法术后毒伤' ? 1 : 0,
      } };
      const result = magic
        ? performCombatSpell(input, world, 'frost_needle', fixedRoll)
        : performCombatAttack(input, world, fixedRoll);
      assert.equal(result.state.combat, null);
      assert.equal(result.state.phase, 'PLAYING');
      assert.ok(result.state.gold > prepared.gold);
      assert.equal(result.state.sanity, magic ? 34 : 40);
      const remaining = durability - (magic ? 0 : 1);
      const kept = result.state.inventory.find(i => i.instanceId === blade.instanceId);
      assert.equal(kept?.durability, remaining);
      assert.equal(kept?.uses, magic ? 0 : 1);
      assert.equal(result.state.equippedWeaponInstanceId, remaining ? blade.instanceId : null);
    });
  }
}

test('B2.1 五种法术首施保留正法力，换法术后差一点拦截、足额扣费', () => {
  // 覆盖 V0.3.2 原 5 种基础战斗法术；Phase 2 新增的条件限制/每战限一次法术另由 Phase 2 回归覆盖
  const ids: SpellId[] = ['ember_bolt', 'frost_needle', 'whisper_mend', 'lucid_ward', 'abyssal_gaze'];
  for (const first of ids) {
    const { state, world } = battle(ids, 20);
    assert.equal(state.combat.hasCastSpell, false);
    assert.equal(state.combat.shadowMeldFreeSpellUsed, false);
    const cast = performCombatSpell(state, world, first, fixedRoll);
    assert.equal(cast.state.mana, 20);
    assert.equal(cast.state.turn, state.turn + 1);
    assert.equal(cast.state.combat?.hasCastSpell, true);
    assert.equal(cast.state.combat?.shadowMeldFreeSpellUsed, true);
    for (const second of ids) {
      const cost = SPELLS_CATALOG[second].manaCost;
      const short = { ...cast.state, mana: cost - 1 };
      const before = structuredClone(short);
      assert.equal(combatSpellAvailability(short, second).canCast, false);
      assert.deepEqual(performCombatSpell(short, cast.world, second, fixedRoll).state, before);
      const exact = { ...short, mana: cost };
      assert.equal(combatSpellAvailability(exact, second).canCast, true);
      const paid = performCombatSpell(exact, cast.world, second, fixedRoll);
      assert.equal(paid.state.turn, exact.turn + 1);
      assert.equal(paid.state.mana, 0);
      assert.equal(paid.state.combat?.logs.filter(l => l.en.includes('[Shadow Meld]')).length, 1);
    }
  }
});

for (const path of ['解散同行者', '使用暗裔遗种']) {
  test('B2.1 付费首施后' + path + '不能获得第二次免费机会', () => {
    const { state, world } = battle(['frost_needle'], 10);
    const flower = createInventoryItem('darkkin_relic_flower', 1, fixedRoll);
    const prepared: GameState = path === '解散同行者'
      ? recruitCompanion(state, 'erin')
      : { ...state, inventory: [flower], flowerLanguage: { ...state.flowerLanguage, permanent: [] } };
    const paid = performCombatSpell(prepared, world, 'frost_needle', fixedRoll);
    assert.equal(paid.state.mana, 0);
    const solo = path === '解散同行者'
      ? dismissCompanion(paid.state)
      : useSupplyItem(paid.state, paid.world, flower.instanceId, fixedRoll).state;
    assert.equal(solo.companion, null);
    assert.ok(solo.flowerLanguage.permanent.includes('shadow_meld'));
    assert.equal(getEffectiveCombatSpellManaCost(solo, SPELLS_CATALOG.frost_needle), 10);
    assert.equal(solo.combat?.hasCastSpell, true);
    assert.equal(solo.combat.shadowMeldFreeSpellUsed, false);
    assert.equal(combatSpellAvailability(solo, 'frost_needle').canCast, false);
    assert.equal(performCombatSpell(solo, paid.world, 'frost_needle', fixedRoll).state, solo);
  });
}

test('B2.1 未掌握、理智过高、法力不足与普通攻击均保留首次资格', () => {
  const { state, world } = battle(['abyssal_gaze', 'frost_needle']);
  const blocked = { ...state, sanity: 55 };
  const together = recruitCompanion(state, 'erin');
  for (const [st, id] of [[blocked, 'ember_bolt'], [blocked, 'abyssal_gaze'], [together, 'frost_needle']] as const) {
    const before = structuredClone(st);
    assert.equal(combatSpellAvailability(st, id).canCast, false);
    const rejected = performCombatSpell(st, world, id, fixedRoll);
    assert.deepEqual(rejected.state, before);
    assert.equal(rejected.world, world);
  }
  const solo = dismissCompanion(together);
  const hit = performCombatAttack(solo, world, fixedRoll);
  assert.equal(hit.state.combat?.round, 2);
  assert.equal(hit.state.combat.hasCastSpell, false);
  const allowed = { ...hit.state, sanity: 54 };
  assert.equal(combatSpellAvailability(allowed, 'abyssal_gaze').canCast, true);
  const cast = performCombatSpell(allowed, hit.world, 'abyssal_gaze', fixedRoll);
  assert.equal(cast.state.combat?.shadowMeldFreeSpellUsed, true);
  assert.equal(cast.state.combat.round, 3);
  const switched = dismissCompanion(recruitCompanion(cast.state, 'erin'));
  assert.equal(combatSpellAvailability(switched, 'frost_needle').canCast, false);
});

test('B2.1 零体力零法力的低语缝合仅首施可恢复，续行检查不消费资格', () => {
  const { state, world } = battle(['whisper_mend']);
  const before = structuredClone(state);
  assert.equal(hasAnyStaminaRecoveryOption(state, world), true);
  assert.equal(checkCombatContinuation(state, world, fixedRoll).state, state);
  assert.deepEqual(state, before);
  const cast = performCombatSpell(state, world, 'whisper_mend', fixedRoll);
  assert.equal(cast.state.stamina, 15);
  const spent = { ...cast.state, stamina: 0 };
  assert.equal(hasAnyStaminaRecoveryOption(spent, cast.world), false);
  assert.equal(canPerformAnyStaminaAction(spent, cast.world), true, '独行仍可免费普攻');
  assert.equal(checkCombatContinuation(spent, cast.world, fixedRoll).state.phase, 'PLAYING');
  const normal = { ...spent, flowerLanguage: { ...spent.flowerLanguage, permanent: [] } };
  assert.equal(checkCombatContinuation(normal, cast.world, fixedRoll).state.ending, 'DEVOURED_BY_WILDS');
});

test('B2.1 尼克斯在正式选择器中遵守 48/49 边界、节点及唯一死亡约束', () => {
  const { state, world } = newSession();
  function selected(sanity: number, shadow: boolean, slain = '', node = 'mist_hollow') {
    const st: GameState = {
      ...state, currentNodeId: node, sanity, slainNpcIdsThisRun: slain === 'run' ? ['nyx'] : [],
      flowerLanguage: { ...state.flowerLanguage, permanent: shadow ? ['shadow_meld'] : [] },
    };
    const w = { ...world, slainUniqueNpcIds: slain === 'world' ? ['nyx'] : [] };
    for (let i = 0; i < 300; i++) {
      if (selectNextEvent(st, w, node, () => i / 300).eventId === 'npc_nyx_low_sanity') return true;
    }
    return false;
  }
  assert.equal(selected(48, false), true);
  assert.equal(selected(49, false), false);
  assert.equal(selected(80, true), true);
  assert.equal(selected(80, true, 'world'), false);
  assert.equal(selected(80, true, 'run'), false);
  assert.equal(selected(48, true, '', 'pine_trail'), false);
});
