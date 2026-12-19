import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { createCombatState } from '../src/game/combat.ts';
import { GIANT_ELK_FIRST_ANTLER_WORLD_FLAG } from '../src/game/config.ts';
import {
  applyCoatingToWeapon,
  attemptCraftRecipe,
  buyFromTradeSessionWithWorld,
  closeTradeSession,
  finalizeDeathCheck,
  grantItemToState,
  performCombatAttack,
  persistRunAndWorldAsync,
  resolveEventChoice,
  useSupplyItem,
} from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import {
  loadStorageSnapshotAsync,
  resetMemoryStorageForTests,
  RUN_STORAGE_KEY,
  WORLD_STORAGE_KEY,
} from '../src/game/storage.ts';
import type { GameState, InventoryItem } from '../src/game/types.ts';
import { deathCause, fixedRoll, newSession } from './v011-fixtures.ts';

function isolateStorage(t: TestContext) {
  const prev = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const records = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => records.get(key) ?? null,
      setItem: (key: string, value: string) => {
        records.set(key, value);
      },
      removeItem: (key: string) => {
        records.delete(key);
      },
    },
  });
  resetMemoryStorageForTests();
  t.after(() => {
    resetMemoryStorageForTests();
    if (prev) Object.defineProperty(globalThis, 'localStorage', prev);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  return records;
}

test('V0.4.0 Batch 6: 旧V0.1裸JSON存档缺失战斗回合字段与durationUnit时无损升级初始化', async (t) => {
  const records = isolateStorage(t);
  const { state: base, world } = newSession('exiled_hunter');
  let legacyRun = createCombatState('snow_wolf', base).nextState;
  // 模拟 V0.3.2 / V0.1 旧战斗档：删除新增战斗回合字段、删除 modifier.durationUnit
  const legacyCombat = { ...legacyRun.combat! } as Record<string, unknown>;
  delete legacyCombat.medicineUsedThisRound;
  delete legacyCombat.bloodhoundHealTriggeredThisRound;
  delete legacyCombat.usedCoatedWeaponThisCombat;
  delete legacyCombat.coatedWeaponInstanceIdsThisCombat;
  legacyRun = {
    ...legacyRun,
    modifiers: [{ id: 'ward', kind: 'blessing', remainingActions: 3 }],
    combat: legacyCombat as unknown as GameState['combat'],
  };

  records.set(WORLD_STORAGE_KEY, JSON.stringify(world));
  records.set(RUN_STORAGE_KEY, JSON.stringify(legacyRun));

  const loaded = await loadStorageSnapshotAsync();
  assert.equal(loaded.status, 'OK');
  assert.equal(loaded.isLegacyV1, true);
  assert.ok(loaded.activeRun);
  assert.equal(loaded.activeRun.modifiers[0].durationUnit, 'exploration_action');
  assert.equal(loaded.activeRun.combat?.medicineUsedThisRound, false);
  assert.equal(loaded.activeRun.combat?.bloodhoundHealTriggeredThisRound, false);
  assert.equal(loaded.activeRun.combat?.usedCoatedWeaponThisCombat, false);
  assert.deepEqual(loaded.activeRun.combat?.coatedWeaponInstanceIdsThisCombat, []);

  // 非战斗旧档读回后不注入任何战斗字段
  records.set(RUN_STORAGE_KEY, JSON.stringify({ ...legacyRun, combat: null }));
  const loadedNonCombat = await loadStorageSnapshotAsync();
  assert.equal(loadedNonCombat.status, 'OK');
  assert.equal(loadedNonCombat.activeRun?.combat, null);
  assert.equal('medicineUsedThisRound' in (loadedNonCombat.activeRun as unknown as Record<string, unknown>), false);
});

test('V0.4.0 Batch 6: 新材料、药水、三计时域修饰符、涂层实例与跨代遗体V2双信封往返一致', async (t) => {
  isolateStorage(t);
  const { state: base, world } = newSession('exiled_hunter');
  let s = grantItemToState(base, 'pine_resin', 2, fixedRoll).state;
  s = grantItemToState(s, 'enhance_stone', 1, fixedRoll).state;
  s = grantItemToState(s, 'frost_core', 1, fixedRoll).state;
  s = grantItemToState(s, 'bone_material', 1, fixedRoll).state;
  s = { ...s, currentNodeId: 'camp_edge' };

  // 制作强化涂层与霜髓药剂
  const craftedCoat = attemptCraftRecipe(s, world, 'craft_reinforced_coating', fixedRoll);
  assert.equal(craftedCoat.error, undefined);
  const craftedFrost = attemptCraftRecipe(craftedCoat.state, craftedCoat.world, 'brew_frostmarrow_elixir', fixedRoll);
  assert.equal(craftedFrost.error, undefined);

  // 给猎骨长矛涂抹强化涂层并饮用霜髓药剂
  const spear = craftedFrost.state.inventory.find((i) => i.itemId === 'hunter_spear')!;
  const coated = applyCoatingToWeapon(craftedFrost.state, spear.instanceId);
  assert.equal(coated.error, undefined);
  const elixir = coated.state.inventory.find((i) => i.itemId === 'frostmarrow_elixir')!;
  const drunk = useSupplyItem(coated.state, craftedFrost.world, elixir.instanceId, fixedRoll);
  assert.equal(drunk.error, undefined);

  // V2 提交并读回
  const saved1 = await persistRunAndWorldAsync(drunk.state, drunk.world);
  assert.equal(saved1.ok, true);
  const loaded1 = await loadStorageSnapshotAsync();
  assert.equal(loaded1.status, 'OK');
  assert.ok(loaded1.activeRun);
  const loadedSpear = loaded1.activeRun.inventory.find((i) => i.instanceId === spear.instanceId)!;
  assert.equal(loadedSpear.coatingAtkBonus, 2);
  assert.equal(loadedSpear.coatingCombatsLeft, 3);
  const loadedMod = loaded1.activeRun.modifiers.find((m) => m.id === 'potion_frostmarrow')!;
  assert.equal(loadedMod.durationUnit, 'combat_round');
  assert.equal(loadedMod.remainingActions, 4);

  // 普通死亡 -> 带涂层长矛原样冻结至遗体 -> 第 2 代读回并完整继承涂层
  const onlySpear: GameState = { ...loaded1.activeRun, hp: 0, inventory: [loadedSpear] };
  const dead = finalizeDeathCheck(onlySpear, loaded1.world, deathCause, fixedRoll);
  assert.equal((await persistRunAndWorldAsync(dead.state, dead.world)).ok, true);
  const loadedAfterDeath = await loadStorageSnapshotAsync();
  assert.equal(loadedAfterDeath.status, 'OK');
  assert.equal(loadedAfterDeath.activeRun, null);
  assert.equal(loadedAfterDeath.world.generation, 2);
  const corpseWeapon = loadedAfterDeath.world.corpses[0].items[0] as InventoryItem;
  assert.equal(corpseWeapon.instanceId, spear.instanceId);
  assert.equal(corpseWeapon.coatingAtkBonus, 2);
  assert.equal(corpseWeapon.coatingCombatsLeft, 3);
});

test('V0.4.0 Batch 6: 巨鹿首掉世界标记、同回合药水标记、同遭遇限购防回退与多标签页冲突保护', async (t) => {
  isolateStorage(t);
  const { state: base, world } = newSession('exiled_hunter');

  // 1. 巨鹿首次击杀后，世界标记不得被旧提交回退清除
  let elkFight = createCombatState('boss_giant_elk', { ...base, inventory: [], equippedWeaponInstanceId: null }).nextState;
  elkFight = { ...elkFight, combat: { ...elkFight.combat!, enemyHp: 1, enemyMaxHp: 1 } };
  const wonElk = performCombatAttack(elkFight, world, () => 0.1);
  assert.ok((await persistRunAndWorldAsync(wonElk.state, wonElk.world)).ok);
  const snapAfterElk = await loadStorageSnapshotAsync();
  assert.ok(snapAfterElk.world.worldFlags.includes(GIANT_ELK_FIRST_ANTLER_WORLD_FLAG));

  // 试图抹掉 boss_giant_elk_first_antler_claimed 提交应被语义防回退拒绝
  const regressedWorld = {
    ...snapAfterElk.world,
    worldFlags: snapAfterElk.world.worldFlags.filter((f) => f !== GIANT_ELK_FIRST_ANTLER_WORLD_FLAG),
  };
  const rejectedFlag = await persistRunAndWorldAsync(snapAfterElk.activeRun!, regressedWorld);
  assert.equal(rejectedFlag.ok, false);

  // 2. 同遭遇马罗买货后保存，读回重开货箱不刷新库存，且旧快照（未购前）并发提交触发 VERSION_CONFLICT
  const atMarrow = enterEvent({ ...snapAfterElk.activeRun!, gold: 200 }, 'npc_marrow_encounter', {
    reason: 'encounter',
  });
  const open1 = resolveEventChoice(atMarrow, snapAfterElk.world, 'open_marrow_trade', fixedRoll);
  assert.ok((await persistRunAndWorldAsync(open1.state, open1.world)).ok);
  const tabA = await loadStorageSnapshotAsync(); // 旧标签页快照

  const bought = buyFromTradeSessionWithWorld(tabA.activeRun!, tabA.world, 'whetstone', fixedRoll);
  const closed = closeTradeSession(bought.state);
  assert.ok((await persistRunAndWorldAsync(closed, bought.world!)).ok);

  // 旧标签页提交（版本冲突）被阻止
  const staleCommit = await persistRunAndWorldAsync(tabA.activeRun!, tabA.world);
  assert.equal(staleCommit.ok, false);
  assert.equal(staleCommit.reason, 'VERSION_CONFLICT');

  // 读回最新快照后再次在同遭遇打开马罗货箱 -> 磨刀石库存仍为 1
  const reloaded = await loadStorageSnapshotAsync();
  const reopen = resolveEventChoice(reloaded.activeRun!, reloaded.world, 'open_marrow_trade', fixedRoll);
  assert.equal(reopen.state.trade?.offers.find((o) => o.itemId === 'whetstone')?.stock, 1);
});
