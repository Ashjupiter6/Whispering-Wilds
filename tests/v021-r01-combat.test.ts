import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  computePhysicalDamagePreview, computeRetreatPreview, createCombatState,
  executeCombatPhysicalAttack, executeCombatSpell, getEquippedWeapon,
} from '../src/game/combat.ts';
import { COMBAT_CONFIG } from '../src/game/config.ts';
import {
  attemptCombatRetreat, canPerformAnyStaminaAction, checkCombatContinuation, createInventoryItem,
  discardInventoryItem, dismissCompanion, equipWeapon, finalizeDeathCheck, grantItemToState,
  hasAnyStaminaRecoveryOption, performCombatAttack, performCombatSpell, persistRunAndWorld,
  persistRunAndWorldAsync, recordWorldKill, recruitCompanion, repairWeaponWithWhetstone,
  resolveEventChoice, useSupplyItem,
} from '../src/game/engine.ts';
import { loadStorageSnapshot, loadStorageSnapshotAsync, resetMemoryStorageForTests } from '../src/game/storage.ts';
import type { ItemId } from '../src/game/types.ts';
import { countItem, deathCause, fixedRoll, newSession, type Session } from './v011-fixtures.ts';

const forbidden = (): never => assert.fail('不得在检查、拒绝行动或终局重放时抽取随机数');

function fight(stamina = 0, ...items: ItemId[]): Session {
  const { state, world } = newSession();
  state.inventory = items.map(id => createInventoryItem(id, 1, fixedRoll));
  state.equippedWeaponInstanceId = null;
  state.stamina = stamina;
  state.mana = 0;
  state.knownSpells = [];
  return { state: createCombatState('wild_boar', state).nextState, world };
}

function check({ state, world }: Session) {
  return finalizeDeathCheck(state, world, deathCause, forbidden);
}

function assertDevoured({ state, world }: Session) {
  assert.equal(state.ending, 'DEVOURED_BY_WILDS');
  assert.equal(state.phase, 'GAME_OVER');
  assert.ok(state.hp > 0);
  assert.equal(state.combat, null);
  assert.equal(state.trade, null);
  assert.equal(state.generatedCorpse, null);
  assert.equal(world.corpses.length, 0);
  assert.equal(world.generation, state.generation + 1);
  assert.deepEqual(world.pastRuns.map(r => [r.generation, r.ending, r.turns]),
    [[state.generation, state.ending, state.turn]]);
}

for (const stamina of [0, 2]) {
  test(`R-01 剩余 ${stamina} 体力，战斗中不能借用休息、地图或免费事件选项`, () => {
    const battle = fight(stamina, 'field_bandage', 'ward_charm');
    battle.state.currentEventId = 'npc_marrow_encounter';
    assert.ok(battle.state.sanity > 35);
    assert.equal(canPerformAnyStaminaAction(battle.state), false);
    assert.equal(hasAnyStaminaRecoveryOption(battle.state), false);
    assertDevoured(check(battle));
  });
}

test('R-01 事件耗尽体力后进入战斗，立即结算一次，不击杀 NPC 或发奖', () => {
  const { state, world } = newSession();
  state.currentEventId = 'npc_marrow_encounter';
  state.inventory = [];
  state.stamina = 4;
  const result = resolveEventChoice(state, world, 'extort_marrow', forbidden);
  assertDevoured(result);
  assert.equal(result.state.turn, state.turn + 1);
  assert.equal(result.state.gold, state.gold);
  assert.deepEqual(result.world.slainUniqueNpcIds, []);
});

test('R-01 零体力可用精力药剂，反胃不妨碍服药，空瓶不算恢复', () => {
  const { state, world } = fight(0, 'stamina_tonic');
  state.statuses.nauseaActions = 1;
  assert.equal(check({ state, world }).state, state);
  const used = useSupplyItem(state, world, state.inventory[0].instanceId, forbidden);
  assert.equal(used.state.stamina, 45);
  assert.equal(countItem(used.state, 'stamina_tonic'), 0);
  assert.equal(computePhysicalDamagePreview(used.state).canAttack, true);
  state.inventory[0].quantity = 0;
  assertDevoured(check({ state, world }));
});

test('R-01 食物受反胃、理智和实际效果限制，最后一颗浆果恢复不足时重新检查', () => {
  const meal = fight(0, 'own_flesh');
  meal.state.sanity = 20;
  assertDevoured(check(meal));
  meal.state.sanity = 19;
  assert.equal(check(meal).state, meal.state);
  meal.state.statuses.nauseaActions = 1;
  assertDevoured(check(meal));
  assertDevoured(check(fight(0, 'yellow_berry')));
  const { state, world } = fight(0, 'red_berry');
  assert.equal(check({ state, world }).state, state);
  const eaten = useSupplyItem(state, world, state.inventory[0].instanceId, forbidden);
  assert.equal(eaten.state.stamina, 3);
  assertDevoured(eaten);
});

test('R-01 低语缝合须已学会且法力足够，施法恢复和敌人反击先完成', () => {
  const { state, world } = fight();
  state.mana = 10;
  assertDevoured(check({ state, world }));
  state.knownSpells = ['whisper_mend'];
  assert.equal(hasAnyStaminaRecoveryOption(state), true);
  assert.equal(check({ state, world }).state, state);
  const healed = performCombatSpell(state, world, 'whisper_mend', forbidden);
  assert.equal(healed.state.stamina, 15);
  assert.equal(healed.state.mana, 0);
  assert.equal(healed.state.combat?.round, 2);
  state.mana = 9;
  assertDevoured(check({ state, world }));
});

test('R-01 法术理智门槛与执行一致，无效施法不推进回合，最后一发伤害法术后重新检查', () => {
  const { state, world } = fight();
  state.knownSpells = ['abyssal_gaze'];
  state.mana = 14;
  state.sanity = 55;
  assert.equal(performCombatSpell(state, world, 'abyssal_gaze', forbidden).state, state);
  assertDevoured(check({ state, world }));
  state.sanity = 54;
  assert.equal(check({ state, world }).state, state);
  const cast = performCombatSpell(state, world, 'abyssal_gaze', forbidden);
  assert.equal(cast.state.turn, state.turn + 1);
  assert.equal(cast.state.mana, 0);
  assert.ok(cast.state.hp < state.hp);
  assertDevoured(cast);
});

test('R-01 零体力咒刃可用，最后一点耐久耗尽后再检查，损坏武器不提供免费攻击', () => {
  const { state, world } = fight(0, 'cursed_blade');
  state.equippedWeaponInstanceId = state.inventory[0].instanceId;
  state.inventory[0].durability = 1;
  assert.equal(check({ state, world }).state, state);
  const hit = performCombatAttack(state, world, forbidden);
  assert.equal(hit.state.inventory[0].durability, 0);
  assert.equal(hit.state.satiety, state.satiety);
  assert.ok(hit.state.hp < state.hp);
  assertDevoured(hit);
  state.inventory[0].durability = 0;
  assertDevoured(check({ state, world }));
});

test('R-01 独行暗影、颠倒、轻盈与乏力按实际消耗判定，检查本身不消耗效果', () => {
  const { state, world } = fight();
  state.flowerLanguage.permanent.push('shadow_meld');
  assert.equal(check({ state, world }).state, state);
  assert.equal(performCombatAttack(state, world, forbidden).state.combat?.round, 2);
  state.flowerLanguage.permanent = [];
  state.flowerLanguage.inversionActionsLeft = 1;
  state.modifiers = [{ id: 'nimble', kind: 'blessing', remainingActions: 2 }];
  assert.equal(check({ state, world }).state, state);
  assert.equal(state.flowerLanguage.inversionActionsLeft, 1);
  const inverted = performCombatAttack(state, world, forbidden);
  assert.equal(inverted.state.stamina, 6);
  assert.equal(inverted.state.flowerLanguage.inversionActionsLeft, 0);
  assert.equal(inverted.state.phase, 'PLAYING');
  assertDevoured(performCombatAttack(inverted.state, world, forbidden));
  state.flowerLanguage.inversionActionsLeft = 0;
  state.modifiers = [{ id: 'lethargy', kind: 'curse', remainingActions: 2 }];
  state.stamina = 9;
  assertDevoured(check({ state, world }));
});

test('R-01 只能撤退时仍可继续，禁止撤退时不可执行或计作出路', () => {
  // 正式配置中撤退比攻击更贵。只在此同步用例内隔离验证撤退分支。
  const original = COMBAT_CONFIG.retreatStaminaCost;
  try {
    Object.assign(COMBAT_CONFIG, { retreatStaminaCost: 3 });
    const { state, world } = fight(3);
    assert.equal(computePhysicalDamagePreview(state).canAttack, false);
    assert.equal(check({ state, world }).state, state);
    const retreated = attemptCombatRetreat(state, world, fixedRoll);
    assert.equal(retreated.state.phase, 'PLAYING');
    assert.equal(retreated.state.combat, null);
    assert.equal(retreated.state.stamina, 0);
    state.combat!.escapeAllowed = false;
    const blocked = attemptCombatRetreat(state, world, forbidden);
    assert.equal(blocked.state, state);
    assert.ok(blocked.error);
    assertDevoured(check({ state, world }));
    state.combat!.escapeAllowed = true;
    state.stamina = 2;
    assertDevoured(check({ state, world }));
  } finally {
    Object.assign(COMBAT_CONFIG, { retreatStaminaCost: original });
  }
});

test('R-01 普攻耗尽最后体力，先扣耐久和饱食、结算反击，随后吞噬', () => {
  const { state, world } = fight(COMBAT_CONFIG.attackStaminaCost, 'hunter_spear');
  state.equippedWeaponInstanceId = state.inventory[0].instanceId;
  const hit = performCombatAttack(state, world, forbidden);
  assert.equal(hit.state.stamina, 0);
  assert.equal(hit.state.turn, state.turn + 1);
  assert.equal(hit.state.satiety, state.satiety - COMBAT_CONFIG.attackSatietyCost);
  assert.equal(getEquippedWeapon(hit.state)?.durability, getEquippedWeapon(state)!.durability! - 1);
  assert.ok(hit.state.hp < state.hp);
  assert.equal(hit.state.gold, state.gold);
  assertDevoured(hit);
});

test('R-01 最后体力击杀或毒伤补刀时，先正常结算胜利和战利品', () => {
  for (const poison of [false, true]) {
    const { state, world } = fight(COMBAT_CONFIG.attackStaminaCost);
    state.combat!.enemyHp = computePhysicalDamagePreview(state).finalDamage + Number(poison);
    state.hasToxicSpore = poison;
    const result = performCombatAttack(state, world, fixedRoll);
    assert.equal(result.state.stamina, 0);
    assert.equal(result.state.phase, 'PLAYING');
    assert.equal(result.state.combat, null);
    assert.equal(result.state.hp, state.hp);
    assert.equal(countItem(result.state, 'boar_meat'), 1);
    assert.equal(result.state.gold, state.gold + 10);
    assert.equal(result.world.pastRuns.length, 0);
  }
});

test('R-01 反击或流血致死优先普通死亡，保留一具遗体，不结算击杀奖励', () => {
  for (const bleeding of [false, true]) {
    const { state, world } = fight(COMBAT_CONFIG.attackStaminaCost, 'ward_charm');
    state.hp = 1;
    state.statuses.bleeding = bleeding;
    const dead = performCombatAttack(state, world, fixedRoll);
    assert.equal(dead.state.ending, 'DEATH_NORMAL');
    assert.equal(dead.state.stamina, 0);
    assert.equal(dead.state.hp, 0);
    assert.equal(dead.state.gold, state.gold);
    assert.equal(dead.state.combat, null);
    assert.equal(dead.world.corpses.length, 1);
    assert.deepEqual(dead.world.corpses[0].items, state.inventory);
    assert.deepEqual(check(dead), dead);
  }
});

test('R-01 正式费用下轻盈和颠倒的撤退预览与执行一致', () => {
  const { state, world } = fight(7);
  state.modifiers = [{ id: 'nimble', kind: 'blessing', remainingActions: 2 }];
  assert.equal(computeRetreatPreview(state).staminaDelta, -7);
  assert.equal(attemptCombatRetreat(state, world, fixedRoll).state.stamina, 0);
  state.stamina = 0;
  assert.equal(computeRetreatPreview(state).canRetreat, false);
  state.flowerLanguage.inversionActionsLeft = 1;
  assert.equal(computeRetreatPreview(state).staminaDelta, 7);
  const escaped = attemptCombatRetreat(state, world, fixedRoll);
  assert.equal(escaped.state.stamina, 7);
  assert.equal(escaped.state.flowerLanguage.inversionActionsLeft, 0);
  assert.equal(escaped.state.combat, null);
});

test('R-01 行囊可换装或修复咒刃，丢弃最后的可用咒刃后立即吞噬', () => {
  const { state, world } = fight(0, 'cursed_blade', 'whetstone');
  const blade = state.inventory[0];
  blade.durability = 0;
  assert.equal(check({ state, world }).state, state);
  assert.equal(computePhysicalDamagePreview(state).canAttack, false);
  const repaired = repairWeaponWithWhetstone(state, blade.instanceId).state;
  assert.equal(checkCombatContinuation(repaired, world, forbidden).state, repaired);
  const equipped = equipWeapon(repaired, blade.instanceId);
  assert.equal(computePhysicalDamagePreview(equipped).canAttack, true);
  const discarded = discardInventoryItem(equipped, blade.instanceId);
  assertDevoured(checkCombatContinuation(discarded, world, forbidden));
});

test('R-01 零体力可用假花或解散同行者启用暗影，已用过的假花无效', () => {
  const { state, world } = fight(0, 'fake_flower');
  assert.equal(check({ state, world }).state, state);
  const reversed = useSupplyItem(state, world, state.inventory[0].instanceId, forbidden);
  assert.equal(computePhysicalDamagePreview(reversed.state).canAttack, true);
  state.flowerLanguage.usedFlowersThisRun.push('fake_flower');
  assertDevoured(check({ state, world }));
  state.flowerLanguage.permanent.push('shadow_meld');
  const together = recruitCompanion(state, 'erin');
  assert.equal(computePhysicalDamagePreview(together).canAttack, false);
  assert.equal(check({ state: together, world }).state, together);
  assert.equal(computePhysicalDamagePreview(dismissCompanion(together)).canAttack, true);
});

test('R-01 法卷和灵泉药剂可以组合解锁法术，缺少可用法术时单有法力药不能续命', () => {
  assertDevoured(check(fight(0, 'mana_elixir')));
  assertDevoured(check(fight(0, 'tome_whisper_mend')));
  const { state, world } = fight(0, 'tome_whisper_mend', 'mana_elixir');
  const before = structuredClone(state);
  assert.equal(check({ state, world }).state, state);
  assert.deepEqual(state, before);
  const learned = useSupplyItem(state, world, state.inventory[0].instanceId, forbidden);
  const restored = useSupplyItem(learned.state, world, state.inventory[1].instanceId, forbidden);
  assert.equal(hasAnyStaminaRecoveryOption(restored.state), true);
  assert.equal(performCombatSpell(restored.state, world, 'whisper_mend', forbidden).state.stamina, 15);
});

test('R-01 可恢复的零体力存档读回后继续原回合，不消耗药剂或改写世界', async () => {
  resetMemoryStorageForTests();
  const battle = fight(0, 'stamina_tonic');
  assert.ok((await persistRunAndWorldAsync(battle.state, battle.world)).ok);
  const snap = await loadStorageSnapshotAsync();
  assert.ok(snap.activeRun);
  const restored = checkCombatContinuation(snap.activeRun, snap.world, forbidden);
  assert.equal(restored.state, snap.activeRun);
  assert.equal(countItem(restored.state, 'stamina_tonic'), 1);
  // JSON 存档会省略没有值的 NPC 和首领标记。
  assert.deepEqual(restored.state.combat, JSON.parse(JSON.stringify(battle.state.combat)));
  assert.equal(loadStorageSnapshot().version, snap.version);
});

test('R-01 旧战斗存档恢复后只结算一代，终局重放和过期行动不发奖、不复活', async () => {
  resetMemoryStorageForTests();
  const battle = fight(2, 'ward_charm');
  assert.ok(persistRunAndWorld(battle.state, battle.world).ok);
  const saved = await loadStorageSnapshotAsync();
  assert.ok(saved.activeRun?.combat);
  const dead = checkCombatContinuation(saved.activeRun, saved.world, forbidden);
  assertDevoured(dead);
  assert.deepEqual(check(dead), dead);
  assert.equal(check({ state: saved.activeRun, world: dead.world }).world, dead.world);
  assert.deepEqual(performCombatAttack(dead.state, dead.world, forbidden), dead);
  assert.deepEqual(performCombatSpell(dead.state, dead.world, 'whisper_mend', forbidden), dead);
  assert.deepEqual(attemptCombatRetreat(dead.state, dead.world, forbidden), dead);
  assert.equal(grantItemToState(dead.state, 'stamina_tonic', 1, forbidden).state, dead.state);
  assert.equal(recordWorldKill(dead.state, dead.world, { npcId: 'marrow', isUniqueNpc: true }).world, dead.world);
  const stale = { ...saved.activeRun, stamina: 100, mana: 20, knownSpells: ['ember_bolt' as const],
    combat: { ...saved.activeRun.combat, enemyHp: 1 } };
  const callbacks = { applyStaminaSpend: forbidden, applySanityChange: forbidden,
    grantItem: forbidden, recordWorldKill: forbidden };
  assert.equal(executeCombatPhysicalAttack(stale, dead.world, callbacks).state, stale);
  assert.equal(executeCombatSpell(stale, dead.world, 'ember_bolt', callbacks).state, stale);
  assert.equal(recordWorldKill(stale, dead.world, { npcId: 'marrow', isUniqueNpc: true }).world, dead.world);
  assert.ok((await persistRunAndWorldAsync(dead.state, dead.world)).ok);
  assert.equal(persistRunAndWorld(dead.state, dead.world).ok, false);
  assert.equal(persistRunAndWorld(saved.activeRun, saved.world).ok, false);
  const after = loadStorageSnapshot();
  assert.equal(after.status, 'OK');
  assert.equal(after.activeRun, null);
  assert.equal(after.world.pastRuns.length, 1);
  assert.deepEqual(after.world.corpses, []);
});
