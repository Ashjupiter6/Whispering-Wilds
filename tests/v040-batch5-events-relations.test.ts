import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCombatState } from '../src/game/combat.ts';
import { GIANT_ELK_FIRST_ANTLER_WORLD_FLAG } from '../src/game/config.ts';
import { buildCrossRunRelationSummary } from '../src/game/crossRunSummary.ts';
import {
  applyCoatingToWeapon,
  finalizeDeathCheck,
  grantItemToState,
  performCombatAttack,
  resolveEventChoice,
} from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import { GAME_EVENTS, validateEventRegistry } from '../src/game/events/registry.ts';
import type { GameState, InventoryItem } from '../src/game/types.ts';
import { deathCause, fixedRoll, newSession } from './v011-fixtures.ts';

test('V0.4.0 Batch 5: 181事件(152+Phase2两批29)注册零错误且27项未批准隔离继续严格Fail-Closed', () => {
  assert.equal(GAME_EVENTS.length, 181);
  assert.equal(GAME_EVENTS.flatMap((e) => e.choices).length, 523);
  assert.deepEqual(validateEventRegistry(), []);

  const pending = GAME_EVENTS.flatMap((e) =>
    e.choices.filter((c) => e.pendingFeatureTag || c.pendingFeatureTag || c.condition?.pendingFeatureTag)
  );
  assert.equal(pending.length, 27);
});

test('V0.4.0 Batch 5: E01林间回声跨代转移带V0.4.0涂层的遗体武器并保留实例与世界印记联动E03', () => {
  const { state: gen1Base, world: w0 } = newSession('exiled_hunter');
  let gen1: GameState = { ...gen1Base, currentNodeId: 'fungal_bog' };
  gen1 = grantItemToState(gen1, 'reinforced_coating', 1, fixedRoll).state;
  const spear = gen1.inventory.find((i) => i.itemId === 'hunter_spear')!;
  const coated = applyCoatingToWeapon(gen1, spear.instanceId);
  assert.equal(coated.error, undefined);
  // 仅留这把带涂层长矛在背包，确保普通死亡遗体必定冻结它
  const onlySpear: GameState = {
    ...coated.state,
    hp: 0,
    inventory: [coated.state.inventory.find((i) => i.instanceId === spear.instanceId)!],
  };
  const dead = finalizeDeathCheck(onlySpear, w0, deathCause, fixedRoll);
  assert.equal(dead.world.corpses.length, 1);

  // 第 2 代在 E01 低理智倾听林间回声，真实转移该带涂层长矛实例且不复制
  const gen2Session = newSession('amnesiac_scholar', dead.world);
  const atE01 = enterEvent(
    { ...gen2Session.state, currentNodeId: 'fungal_bog', sanity: 30 },
    'event_b2_inverted_resin_grove',
    { reason: 'encounter' }
  );
  const heard = resolveEventChoice(atE01, gen2Session.world, 'e01_listen_forest_echo', fixedRoll);
  assert.equal(heard.error, undefined);
  assert.ok(heard.world.worldFlags.includes('b2_forest_echo'));

  const transferred = heard.state.inventory.find((i) => i.instanceId === spear.instanceId) as InventoryItem;
  assert.ok(transferred, 'E01 应转移原始遗体武器实例');
  assert.equal(transferred.coatingAtkBonus, 2);
  assert.equal(transferred.coatingCombatsLeft, 3);
  assert.equal(heard.world.corpses[0].looted, true);

  // E03 描述读取跨代世界标记 b2_forest_echo 与前代死因
  const e03 = GAME_EVENTS.find((e) => e.id === 'event_b2_profane_mushroom_ring')!;
  const desc = e03.renderDescription!(heard.state, heard.world);
  assert.match(desc.zh, /林间回声/);
  assert.match(desc.zh, /第 1 代/);
});

test('V0.4.0 Batch 5: 巨鹿永久死亡与首掉世界标记在跨代摘要中可见且持久生效', () => {
  const { state: base, world } = newSession('exiled_hunter');
  let s: GameState = { ...base, inventory: [], equippedWeaponInstanceId: null };
  s = createCombatState('boss_giant_elk', s).nextState;
  s = { ...s, combat: { ...s.combat!, enemyHp: 1, enemyMaxHp: 1 } };

  const won = performCombatAttack(s, world, () => 0.1);
  assert.ok(won.world.slainUniqueNpcIds.includes('giant_elk'));
  assert.ok(won.world.worldFlags.includes(GIANT_ELK_FIRST_ANTLER_WORLD_FLAG));

  const dead = finalizeDeathCheck({ ...won.state, hp: 0 }, won.world, deathCause, fixedRoll);
  const summary = buildCrossRunRelationSummary(dead.world, 2);
  assert.ok(
    summary.worldMarks.some((m) => m.flag === GIANT_ELK_FIRST_ANTLER_WORLD_FLAG),
    '巨鹿首掉标记应在跨代世界印记中可见'
  );
});
