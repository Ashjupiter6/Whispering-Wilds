import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCombatState } from '../src/game/combat.ts';
import { GIANT_ELK_FIRST_ANTLER_WORLD_FLAG } from '../src/game/config.ts';
import { ENEMIES_CATALOG, NPCS_CATALOG } from '../src/game/data/npcs.ts';
import {
  investigateCurrentNode,
  performCombatAttack,
  persistRunAndWorldAsync,
} from '../src/game/engine.ts';
import { isAuthorizedWorldFlag } from '../src/game/eventProgress.ts';
import { loadStorageSnapshotAsync, resetMemoryStorageForTests } from '../src/game/storage.ts';
import type { GameState } from '../src/game/types.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

test('V0.4.0 Batch 3: 巨鹿方案A首次击败保底掉落巨鹿角、写入世界标记且跨代不重生', async (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Reflect.deleteProperty(globalThis, 'localStorage');
  resetMemoryStorageForTests();
  t.after(() => {
    resetMemoryStorageForTests();
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
  });

  assert.equal(NPCS_CATALOG.giant_elk.isUnique, true);
  assert.equal(ENEMIES_CATALOG.boss_giant_elk.isUniqueNpc, true);
  assert.equal(ENEMIES_CATALOG.boss_giant_elk.npcId, 'giant_elk');

  const { state: base, world } = newSession('exiled_hunter');
  // 未击杀巨鹿时伪造 worldFlag 不得被授权
  assert.equal(isAuthorizedWorldFlag(world, GIANT_ELK_FIRST_ANTLER_WORLD_FLAG), false);

  let s: GameState = { ...base, inventory: [], equippedWeaponInstanceId: null };
  s = createCombatState('boss_giant_elk', s).nextState;
  s = { ...s, combat: { ...s.combat!, enemyHp: 1, enemyMaxHp: 1 } };

  const won = performCombatAttack(s, world, () => 0.1);
  const dropped = won.state.inventory.map((it) => it.itemId);
  assert.ok(dropped.includes('elk_meat'), '必掉 elk_meat');
  assert.ok(dropped.includes('giant_elk_antler'), '首次必掉 giant_elk_antler');
  assert.ok(won.world.slainUniqueNpcIds.includes('giant_elk'));
  assert.ok(won.world.worldFlags.includes(GIANT_ELK_FIRST_ANTLER_WORLD_FLAG));
  assert.equal(isAuthorizedWorldFlag(won.world, GIANT_ELK_FIRST_ANTLER_WORLD_FLAG), true);

  // V2 持久化写回并读回，世界标记完整保留
  const saved = await persistRunAndWorldAsync(won.state, won.world);
  assert.equal(saved.ok, true);
  const loaded = await loadStorageSnapshotAsync();
  assert.equal(loaded.status, 'OK');
  assert.ok(loaded.world.worldFlags.includes(GIANT_ELK_FIRST_ANTLER_WORLD_FLAG));
  assert.ok(loaded.world.slainUniqueNpcIds.includes('giant_elk'));

  // 即使在已带标记的世界上再次强行结算巨鹿战斗，也不得二次发放巨鹿角
  let replay: GameState = { ...loaded.activeRun!, inventory: [], equippedWeaponInstanceId: null };
  replay = createCombatState('boss_giant_elk', replay).nextState;
  replay = { ...replay, combat: { ...replay.combat!, enemyHp: 1, enemyMaxHp: 1 } };
  const wonAgain = performCombatAttack(replay, loaded.world, () => 0.1);
  assert.equal(wonAgain.state.inventory.some((it) => it.itemId === 'giant_elk_antler'), false);
});

test('V0.4.0 Batch 3: 新增敌人材料与药水掉落池按分级概率与显式RNG工作', () => {
  const { state: base, world } = newSession('exiled_hunter');
  const winEnemy = (enemyId: string, rolls: number[]) => {
    let idx = 0;
    let s: GameState = { ...base, inventory: [], equippedWeaponInstanceId: null };
    s = createCombatState(enemyId, s).nextState;
    s = { ...s, combat: { ...s.combat!, enemyHp: 1, enemyMaxHp: 1 } };
    return performCombatAttack(s, world, () => rolls[idx++] ?? fixedRoll()).state.inventory.map((i) => i.itemId);
  };

  // 普通敌怪 70% 命中：野猪必掉 boar_meat + 随机 boar_hide；雪狼随机 bone_material
  assert.deepEqual(winEnemy('wild_boar', [0.5, 0]), ['boar_meat', 'boar_hide']);
  assert.deepEqual(winEnemy('wild_boar', [0.70]), ['boar_meat']);
  assert.deepEqual(winEnemy('snow_wolf', [0.7, 0.34, 0.9]), ['bone_material']);

  // 精英敌怪 85% 命中：雪人 frost_core / bone_material；霜裔斥候 frost_core / frostmarrow_elixir；暗裔影卫 shadow_shard / moon_dew
  assert.deepEqual(winEnemy('hunting_yeti', [0.85, 0.5, 0]), ['yeti_meat', 'frost_core']);
  assert.deepEqual(winEnemy('enemy_frost_scout', [0.85, 0.4, 0.99]), ['frostmarrow_elixir']);
  assert.deepEqual(winEnemy('enemy_darkkin_drifter', [0.85, 0.4, 0.99]), ['moon_dew']);

  // 唯一 NPC 100% 池：林 purifying_draught；马罗 reinforced_coating
  assert.deepEqual(winEnemy('enemy_npc_lin', [0.99, 0.49, 0.99]), ['antidote', 'field_bandage', 'purifying_draught']);
  assert.deepEqual(winEnemy('enemy_npc_marrow', [0.99, 0.3, 0.99]), ['enhance_stone', 'field_bandage', 'reinforced_coating']);
});

test('V0.4.0 Batch 3: 分层节点调查采集按L0-L1/L2/L3-L5投放材料且单节点每局限一次', () => {
  const { state: base, world } = newSession('exiled_hunter');

  // L0-L1 (pine_trail): 只出 pine_resin / charcoal / bone_material，绝不出深层稀有材料
  const early = investigateCurrentNode(
    { ...base, currentNodeId: 'pine_trail', sanity: 50, inventory: [] },
    world,
    () => 0
  );
  assert.equal(early.error, undefined);
  assert.deepEqual(early.state.inventory.map((i) => i.itemId), ['pine_resin']);
  // 再次调查同节点被拦
  assert.ok(investigateCurrentNode(early.state, early.world, () => 0).error);

  // L2 (hunter_cabin): tough_vine / boar_hide / shadow_shard
  const mid = investigateCurrentNode(
    { ...base, currentNodeId: 'hunter_cabin', sanity: 50, inventory: [] },
    world,
    () => 0.4
  );
  assert.deepEqual(mid.state.inventory.map((i) => i.itemId), ['boar_hide']);

  // L3-L5 (frost_gorge): frost_core / shadow_shard / life_essence（低权）
  const deepFrost = investigateCurrentNode(
    { ...base, currentNodeId: 'frost_gorge', sanity: 50, inventory: [] },
    world,
    () => 0.1
  );
  assert.deepEqual(deepFrost.state.inventory.map((i) => i.itemId), ['frost_core']);
  const deepLife = investigateCurrentNode(
    { ...base, currentNodeId: 'frost_gorge', sanity: 50, inventory: [] },
    world,
    () => 0.95
  );
  assert.deepEqual(deepLife.state.inventory.map((i) => i.itemId), ['life_essence']);
});
