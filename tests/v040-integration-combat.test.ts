import assert from 'node:assert/strict';
import { test } from 'node:test';
import { combatSpellText } from '../src/components/combatSpellText.ts';
import { createCombatState } from '../src/game/combat.ts';
import { SPELLS_CATALOG } from '../src/game/data/spells.ts';
import {
  applyCoatingToWeapon, attemptCombatRetreat, attemptCraftRecipe, canPerformAnyStaminaAction, checkCombatContinuation, createInventoryItem, equipWeapon,
  finalizeDeathCheck, performCombatAttack, performCombatSpell, repairWeaponWithWhetstone, resolveEventChoice, useSupplyItem,
} from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import { commitRunAndWorld as save, loadStorageSnapshot as load, resetMemoryStorageForTests as reset } from '../src/game/storage.ts';
import type { GameState, InventoryItem, TimedModifier } from '../src/game/types.ts';
import { deathCause, fixedRoll, newSession } from './v011-fixtures.ts';

const buffs: TimedModifier[] = [
  { id: 'potion_quietwood', kind: 'potion', durationUnit: 'exploration_action', remainingActions: 3 },
  { id: 'potion_moon_dew', kind: 'potion', durationUnit: 'combat_round', remainingActions: 3 },
  { id: 'potion_bloodhound', kind: 'potion', durationUnit: 'combat_encounter', remainingActions: 2 },
];

function battle() {
  const {state, world} = newSession();
  const blade = { ...createInventoryItem('hunter_spear'), coatingAtkBonus: 2, coatingCombatsLeft: 3 };
  const s = createCombatState('wild_boar', { ...state, inventory: [blade], equippedWeaponInstanceId: blade.instanceId,
    currentNodeId: 'pine_trail', modifiers: structuredClone(buffs), mana: 25, sanity: 40, knownSpells: ['ember_bolt'],
  }).nextState;
  s.combat!.enemyHp = 150;
  s.combat!.enemyMaxHp = 150;
  s.combat!.enemyFrozenTurns = 4;
  return { state: s, world, blade };
}

test('月露战时费用在付费、暗影首施与宁神保护下与两种语言、战斗日志一致', () => {
  for (const free of [true, false]) for (const guarded of [false, true]) {
    const {state, world} = battle();
    if (free) state.flowerLanguage.permanent.push('shadow_meld');
    if (guarded) state.statuses.invigoratedSanityGuardActions = 2;
    const delta = guarded ? 0 : -3;
    for (const lang of ['zh', 'en'] as const) {
      const text = combatSpellText(state, SPELLS_CATALOG.ember_bolt, lang);
      assert.ok(text.description.includes((lang === 'zh' ? '理智 ' : 'Sanity ') + delta));
      assert.ok(text.cost.startsWith(free ? '0 ' : '8 '));
      assert.equal(text.cost.includes(lang === 'zh' ? '融入暗影' : 'Shadow Meld'), free);
    }
    const cast = performCombatSpell(state, world, 'ember_bolt', fixedRoll).state;
    assert.equal(cast.sanity - state.sanity, delta);
    assert.equal(cast.mana, free ? 25 : 17);
    assert.ok(cast.combat?.logs.some(m => m.zh.includes('理智' + delta) && m.en.includes('Sanity ' + delta)));
    assert.equal(cast.statuses.invigoratedSanityGuardActions, guarded ? 2 : 0);
    assert.deepEqual(cast.modifiers.map(m => m.remainingActions), [3, 2, 2]);
  }
});

test('读档不能清除当回合用药与吸血记录，也不能用倒退回合或伪造类型绕过', t => {
  reset();
  t.after(reset);
  const {state, world} = battle();
  const tonic = createInventoryItem('minor_health_potion', 2);
  state.inventory.push(tonic);
  state.hp = 8;
  state.combat!.round = 3;
  state.combat!.bloodhoundHealTriggeredThisRound = true;
  const first = useSupplyItem(state, world, tonic.instanceId, fixedRoll);
  assert.equal(first.state.hp, 18);
  assert.ok(save(first.state, world).ok);
  const a = load();
  const run = a.activeRun!;
  assert.equal(run.combat!.medicineUsedThisRound, true);
  assert.equal(run.combat!.bloodhoundHealTriggeredThisRound, true);
  assert.equal(useSupplyItem(run, a.world, tonic.instanceId, fixedRoll).state, run);
  for (const patch of [{ medicineUsedThisRound: false }, { bloodhoundHealTriggeredThisRound: false },
    { round: 2, medicineUsedThisRound: false }, { round: 4, medicineUsedThisRound: false },
    { medicineUsedThisRound: 'true' }, { bloodhoundHealTriggeredThisRound: 1 }, { round: 3.5 },
    { coatedWeaponInstanceIdsThisCombat: {} }]) {
    assert.equal(save({ ...run, combat: { ...run.combat!, ...patch } } as GameState, a.world).ok, false, JSON.stringify(patch));
  }
  const advanced = performCombatAttack(run, a.world, fixedRoll);
  assert.equal(advanced.state.hp, run.hp);
  assert.equal(advanced.state.combat!.round, 4);
  assert.equal(advanced.state.combat!.medicineUsedThisRound, false);
  assert.equal(advanced.state.combat!.bloodhoundHealTriggeredThisRound, false);
  assert.ok(save(advanced.state, advanced.world).ok);
});

test('同型武器换装与存读只扣实际普攻过的实例，每件至多一次', t => {
  reset();
  t.after(reset);
  const {state, world, blade} = battle();
  const spare = { ...createInventoryItem('hunter_spear'), coatingAtkBonus: 2, coatingCombatsLeft: 1 };
  const unused = { ...createInventoryItem('hunter_spear'), coatingAtkBonus: 2, coatingCombatsLeft: 2 };
  state.inventory.push(spare, unused);
  let active = performCombatAttack(state, world, fixedRoll).state;
  active = performCombatAttack(active, world, fixedRoll).state;
  active = performCombatAttack(equipWeapon(active, spare.instanceId), world, fixedRoll).state;
  assert.deepEqual(active.combat!.coatedWeaponInstanceIdsThisCombat, [blade.instanceId, spare.instanceId]);
  assert.ok(save(equipWeapon(active, unused.instanceId), world).ok);
  const a = load();
  const run = a.activeRun!;
  const regressed = { ...run, combat: { ...run.combat!, coatedWeaponInstanceIdsThisCombat: [spare.instanceId] } };
  assert.equal(save(regressed, a.world).ok, false);
  const result = attemptCombatRetreat(run, a.world, fixedRoll);
  assert.equal(result.state.combat, null);
  assert.deepEqual(result.state.inventory.map(i => [i.coatingCombatsLeft, i.coatingAtkBonus]), [[2, 2], [0, 0], [2, 2]]);
  assert.deepEqual(result.state.modifiers.map(m => m.remainingActions), [2, 1]);
  assert.ok(save(result.state, result.world).ok);
  assert.deepEqual(load().activeRun!.inventory, result.state.inventory);
});

for (const action of ['attack', 'spell', 'retreat']) {
  test('战斗出口后首次探索中毒致死，涂层只扣一次并跨代原样领取 ' + action, t => {
    reset();
    t.after(reset);
    const {state, world, blade} = battle();
    state.modifiers = state.modifiers.filter(m => m.id !== 'potion_bloodhound');
    const hit = performCombatAttack(state, world, fixedRoll).state;
    hit.hp = 1;
    hit.statuses.poisoned = true;
    hit.combat!.enemyHp = 1;
    const result = action === 'attack' ? performCombatAttack(hit, world, fixedRoll)
      : action === 'spell' ? performCombatSpell(hit, world, 'ember_bolt', fixedRoll)
      : attemptCombatRetreat(hit, world, fixedRoll);
    assert.equal(result.state.ending, 'DEATH_NORMAL');
    assert.equal(result.state.combat, null);
    assert.equal(result.world.corpses.length, 1);
    const relic = result.world.corpses[0].items.find(i => typeof i !== 'string' && i.instanceId === blade.instanceId) as InventoryItem;
    assert.equal(relic.coatingCombatsLeft, 2);
    assert.equal(relic.coatingAtkBonus, 2);
    const retry = finalizeDeathCheck(result.state, result.world, deathCause, fixedRoll);
    assert.equal(retry.world.corpses.length, 1);
    assert.ok(save(result.state, result.world).ok);
    const second = newSession('exiled_hunter', load().world);
    const encounter = enterEvent({ ...second.state, currentNodeId: 'pine_trail' }, 'history_unknown_corpse');
    assert.deepEqual(encounter.modifiers, []);
    const taken = resolveEventChoice(encounter, second.world, 'loot_corpse_pack', fixedRoll);
    assert.deepEqual(taken.state.inventory.find(i => i.instanceId === relic.instanceId), relic);
    assert.equal(taken.world.corpses[0].looted, true);
    assert.ok(save(taken.state, taken.world).ok);
    assert.deepEqual(load().activeRun!.inventory.find(i => i.instanceId === relic.instanceId), relic);
  });
}

test('零体力可用涂层修复火源、净化药剂解除反胃，耗掉战斗药品资格后不再误判', () => {
  const {state, world} = newSession();
  const sword = { ...createInventoryItem('ember_blade'), durability: 0 };
  const trapped = enterEvent({ ...state, currentNodeId: 'fungal_bog', stamina: 0, sanity: 5,
    inventory: [sword, createInventoryItem('reinforced_coating')], equippedWeaponInstanceId: null }, 'v3_cri_spore_vent');
  assert.equal(checkCombatContinuation(trapped, world, fixedRoll).state.phase, 'PLAYING');
  const fixed = applyCoatingToWeapon(trapped, sword.instanceId);
  assert.ok(resolveEventChoice(fixed.state, world, 'v3_cri_spore_burn', fixedRoll).state.turn > trapped.turn);
  const purify = createInventoryItem('purifying_draught');
  const ill = { ...trapped, inventory: [purify, createInventoryItem('cooked_meat')], knownSpells: [],
    statuses: { ...trapped.statuses, nauseaActions: 1 } };
  const combat = createCombatState('snow_wolf', ill).nextState;
  for (const current of [ill, combat]) {
    assert.equal(checkCombatContinuation(current, world, fixedRoll).state.phase, 'PLAYING');
    const clean = useSupplyItem(current, world, purify.instanceId, fixedRoll);
    assert.equal(clean.state.statuses.nauseaActions, 0);
    assert.equal(clean.state.phase, 'PLAYING');
  }
  const spent = { ...combat, combat: { ...combat.combat!, medicineUsedThisRound: true } };
  const lost = checkCombatContinuation(spent, world, fixedRoll);
  assert.equal(lost.state.ending, 'DEVOURED_BY_WILDS');
  assert.equal(lost.state.combat, null);
  assert.deepEqual(lost.world.corpses, []);
});

test('菌沼毒孢喷口允许用最后体力绑扎火把或制作磨刀石，少一点不能脱困', () => {
  const {state, world} = newSession();
  const sword = { ...createInventoryItem('ember_blade'), durability: 0 };
  for (const [id, stamina, ingredients] of [
    ['craft_pine_torch', 4, [createInventoryItem('pine_resin', 2), createInventoryItem('charcoal')]],
    ['craft_whetstone', 6, [createInventoryItem('scrap_metal'), createInventoryItem('bone_material'), sword]],
  ] as const) {
    const s = enterEvent({ ...state, currentNodeId: 'fungal_bog', investigatedNodeIds: ['fungal_bog'],
      stamina, sanity: 5, inventory: [...ingredients], equippedWeaponInstanceId: null }, 'v3_cri_spore_vent');
    assert.equal(checkCombatContinuation({ ...s, stamina: stamina - 1 }, world, fixedRoll).state.ending, 'DEVOURED_BY_WILDS');
    assert.equal(checkCombatContinuation(s, world, fixedRoll).state.phase, 'PLAYING');
    const crafted = attemptCraftRecipe(s, world, id, fixedRoll);
    assert.equal(crafted.state.stamina, 0);
    assert.equal(checkCombatContinuation(crafted.state, world, fixedRoll).state.phase, 'PLAYING');
    const ready = id === 'craft_pine_torch' ? crafted.state : repairWeaponWithWhetstone(crafted.state, sword.instanceId).state;
    assert.equal(resolveEventChoice(ready, world, 'v3_cri_spore_burn', fixedRoll).state.turn, s.turn + 1);
  }
});

test('在营地和猎屋可免体炼金自救，缺料、野外和战斗不能借用此资格', () => {
  const {state, world} = newSession();
  for (const [id, result, ingredients] of [
    ['brew_stamina_tonic', 'stamina_tonic', [createInventoryItem('yellow_berry', 2), createInventoryItem('pine_resin')]],
    ['brew_quietwood_dew', 'quietwood_dew', [createInventoryItem('pine_resin', 2), createInventoryItem('tough_vine'), createInventoryItem('life_essence')]],
  ] as const) {
    // 用毒孢事件隔离精力药剂的自救路径，避免黄浆果直接引开野猪。
    const eventId = id === 'brew_stamina_tonic' ? 'v3_cri_spore_vent' : 'v3_cmb_boar_rut_path';
    const s = enterEvent({ ...state, stamina: 0, sanity: 5, currentNodeId: 'hunter_cabin', knownSpells: [],
      inventory: [...ingredients], equippedWeaponInstanceId: null, statuses: { ...state.statuses, nauseaActions: 2 } }, eventId);
    for (const currentNodeId of ['camp_edge', 'hunter_cabin'] as const) {
      const ready = { ...s, currentNodeId };
      const before = structuredClone(ready);
      assert.equal(canPerformAnyStaminaAction(ready, world), false);
      assert.equal(checkCombatContinuation(ready, world, fixedRoll).state.phase, 'PLAYING');
      assert.deepEqual(ready, before);
      const crafted = attemptCraftRecipe(ready, world, id, fixedRoll);
      assert.equal(crafted.error, undefined);
      const potion = crafted.state.inventory.find(i => i.itemId === result)!;
      assert.ok(useSupplyItem(crafted.state, world, potion.instanceId, fixedRoll).state.stamina > 0);
    }
    for (const blocked of [{ ...s, inventory: s.inventory.slice(1) }, { ...s, currentNodeId: 'pine_trail' },
      createCombatState('snow_wolf', s).nextState]) {
      assert.equal(checkCombatContinuation(blocked, world, fixedRoll).state.ending, 'DEVOURED_BY_WILDS');
    }
  }
});

test('霜髓冻结只在掷点低于 0.35 时阻止本回合反击', () => {
  for (const roll of [0.35 - Number.EPSILON, 0.35]) {
    const {state, world} = battle();
    state.modifiers = [{ id: 'potion_frostmarrow', kind: 'potion', remainingActions: 1, durationUnit: 'combat_round' }];
    state.combat!.enemyFrozenTurns = 0;
    const hit = performCombatAttack(state, world, () => roll).state;
    assert.equal(hit.hp === state.hp, roll < 0.35);
    assert.equal(hit.combat?.enemyFrozenTurns, 0);
    assert.deepEqual(hit.modifiers, []);
  }
});

test('读档以目录限制药效时长与计时域，异常涂层不得额外加攻或锁死重涂', t => {
  reset();
  t.after(reset);
  const {state, world, blade} = battle();
  state.modifiers = buffs.map(m => ({ ...m, remainingActions: 999, durationUnit: 'exploration_action' }));
  state.inventory = [{ ...blade, coatingAtkBonus: 900, coatingCombatsLeft: 400 },
    { ...createInventoryItem('hunter_spear'), coatingCombatsLeft: 3, coatingAtkBonus: 0 }];
  assert.ok(save(state, world).ok);
  const restored = load().activeRun!;
  assert.deepEqual(restored.modifiers, buffs);
  assert.deepEqual(restored.inventory.map(i => [i.coatingCombatsLeft, i.coatingAtkBonus]), [[3, 2], [0, 0]]);
  const hit = performCombatAttack(restored, world, fixedRoll).state;
  assert.deepEqual(hit.modifiers.map(m => m.remainingActions), [3, 2, 2]);
});
