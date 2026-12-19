import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCombatState } from '../src/game/combat.ts';
import { ENEMIES_CATALOG } from '../src/game/data/npcs.ts';
import { finalizeDeathCheck, performCombatAttack, performCombatSpell, resolveEventChoice } from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import { deathCause, fixedRoll, newSession } from './v011-fixtures.ts';

const cases = [
  // 敌人、必掉、9c7bce5 原池、原触发率、a89a75e 新物品相对权重、新槽绝对命中率
  ['snow_wolf', [], ['raw_meat'], .70, ['bone_material'], .35],
  ['wild_boar', ['boar_meat'], [], .70, ['boar_hide'], .70],
  ['hunting_yeti', ['yeti_meat'], ['enhance_stone'], .85, ['frost_core', 'bone_material'], 1.7 / 3],
  ['enemy_frost_scout', [], ['whetstone', 'frost_axe'], .85, ['frost_core', 'frost_core', 'frostmarrow_elixir'], .425],
  ['enemy_fungoid_forager', [], ['milk_mushroom', 'antidote'], .70, ['life_essence', 'tough_vine'], .35],
  ['enemy_darkkin_drifter', [], ['tome_abyssal_gaze', 'mana_elixir'], .85, ['shadow_shard', 'shadow_shard', 'moon_dew'], .425],
  ['enemy_npc_lin', ['antidote'], ['field_bandage'], 1, ['purifying_draught'], .5],
  ['enemy_npc_marrow', ['enhance_stone'], ['whetstone', 'field_bandage'], 1, ['reinforced_coating'], 1 / 3],
] as const;

for (const [enemy, guaranteed, old, chance, extra, rate] of cases) {
  test('独立掉落保留原池边界、额外槽概率及条件权重 ' + enemy, () => {
    const def = ENEMIES_CATALOG[enemy];
    assert.deepEqual(def.lootItems ?? [], old);
    assert.deepEqual(def.supplementalLoot?.items, extra);
    const { state, world } = newSession();
    const fight = createCombatState(enemy, { ...state, inventory: [], equippedWeaponInstanceId: null }).nextState;
    fight.combat!.enemyHp = 1;
    function drops(rolls: number[]) {
      const result = performCombatAttack(fight, world, () => rolls.shift() ?? fixedRoll());
      assert.equal(result.state.combat, null);
      return result.state.inventory.map(i => i.itemId);
    }
    const firstRolls = !old.length ? [[]] : old.map((_, i) =>
      [...(chance < 1 ? [chance - Number.EPSILON] : []), i / old.length]);
    if (old.length && chance < 1) firstRolls.push([chance]);
    for (const [i, prefix] of firstRolls.entries()) {
      const expected = [...guaranteed, ...old.slice(i, i + 1)];
      assert.deepEqual(drops([...prefix, rate]), expected);
      for (const [j, id] of extra.entries()) {
        assert.deepEqual(drops([...prefix, rate - Number.EPSILON, j / extra.length]), [...expected, id]);
      }
    }
  });
}

test('巨鹿法术首杀保留双必掉和原随机池，后代无法再次挑战', () => {
  const {state, world} = newSession();
  const event = enterEvent({ ...state, currentNodeId: 'elk_glade', knownSpells: ['ember_bolt'],
    mana: 20, inventory: [], equippedWeaponInstanceId: null }, 'boss_giant_elk_encounter');
  const challenge = resolveEventChoice(event, world, 'challenge_giant_elk', fixedRoll);
  assert.equal(challenge.state.combat?.enemyId, 'boss_giant_elk');
  challenge.state.combat!.enemyHp = 1;
  const won = performCombatSpell(challenge.state, challenge.world, 'ember_bolt', () => 0.99);
  assert.deepEqual(won.state.inventory.map(i => i.itemId), ['elk_meat', 'giant_elk_antler', 'enhance_stone']);
  assert.deepEqual(won.world.slainUniqueNpcIds, ['giant_elk']);
  const dead = finalizeDeathCheck({ ...won.state, hp: 0 }, won.world, deathCause, fixedRoll);
  const next = newSession('exiled_hunter', dead.world);
  const again = enterEvent({ ...next.state, currentNodeId: 'elk_glade' }, 'boss_giant_elk_encounter');
  const blocked = resolveEventChoice(again, next.world, 'challenge_giant_elk', fixedRoll);
  assert.equal(blocked.state, again);
  assert.equal(blocked.world, next.world);
  assert.equal(blocked.world.worldFlags.filter(f => f === 'boss_giant_elk_first_antler_claimed').length, 1);
});

test('巨鹿已永久死亡的旧世界无首掉标记时，过期选项和战斗不能再发巨鹿角', () => {
  const session = newSession();
  const world = { ...session.world, slainUniqueNpcIds: ['giant_elk'] };
  const state = enterEvent({ ...session.state, currentNodeId: 'elk_glade' }, 'boss_giant_elk_encounter');
  const stale = resolveEventChoice(state, world, 'challenge_giant_elk', fixedRoll);
  assert.equal(stale.state, state);
  const fight = createCombatState('boss_giant_elk', { ...state, knownSpells: ['ember_bolt'], mana: 30 }).nextState;
  fight.combat!.enemyHp = 1;
  for (const result of [performCombatAttack(fight, world, fixedRoll), performCombatSpell(fight, world, 'ember_bolt', fixedRoll)]) {
    assert.equal(result.state, fight);
    assert.equal(result.world, world);
    assert.equal(result.state.inventory.some(i => i.itemId === 'giant_elk_antler'), false);
    assert.deepEqual(result.world.worldFlags, world.worldFlags);
  }
});
