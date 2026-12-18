import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import {
  combatSpellAvailability,
  createCombatState,
  getEffectiveCombatSpellManaCost,
} from '../src/game/combat.ts';
import { MAP_NODES } from '../src/game/data/map.ts';
import { SPELLS_CATALOG } from '../src/game/data/spells.ts';
import {
  attemptCombatRetreat,
  performCombatAttack,
  performCombatSpell,
  persistRunAndWorldAsync,
  recruitCompanion,
} from '../src/game/engine.ts';
import { isLegacyEventEligible } from '../src/game/events/conditions.ts';
import { LEGACY_GAME_EVENTS } from '../src/game/events/packs/legacyEvents.ts';
import type { GameState } from '../src/game/types.ts';
import {
  loadStorageSnapshotAsync,
  resetMemoryStorageForTests,
  RUN_STORAGE_KEY,
  validateGameState,
  WORLD_STORAGE_KEY,
} from '../src/game/storage.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

function installIsolatedStorage(t: TestContext) {
  resetMemoryStorageForTests();
  const prev = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
    },
  });
  t.after(() => {
    resetMemoryStorageForTests();
    if (prev) Object.defineProperty(globalThis, 'localStorage', prev);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  return store;
}

function setupSoloShadowBattle(mana: number, enemyHp = 60) {
  const { state, world } = newSession('amnesiac_scholar');
  const prepared = {
    ...state,
    mana,
    companion: null,
    knownSpells: Array.from(new Set([...state.knownSpells, 'frost_needle' as const])),
    flowerLanguage: {
      ...state.flowerLanguage,
      permanent: Array.from(new Set([...state.flowerLanguage.permanent, 'shadow_meld' as const])),
    },
  };
  const fight = createCombatState('snow_wolf', prepared);
  return {
    state: {
      ...fight.nextState,
      combat: { ...fight.combat, enemyHp, enemyMaxHp: enemyHp },
    },
    world,
  };
}

test('V0.3.2-B1-T1 独行 shadow_meld 每场战斗首次施法免蓝，0 蓝可用且置位标记', () => {
  const { state, world } = setupSoloShadowBattle(0);
  const spell = SPELLS_CATALOG.frost_needle;

  assert.equal(getEffectiveCombatSpellManaCost(state, spell), 0);
  assert.deepEqual(combatSpellAvailability(state, 'frost_needle'), {
    canCast: true,
    sanityBlocked: false,
  });

  const firstCast = performCombatSpell(state, world, 'frost_needle', fixedRoll);
  assert.equal(firstCast.state.mana, 0);
  assert.equal(firstCast.state.combat?.shadowMeldFreeSpellUsed, true);
  assert.ok(
    firstCast.state.combat?.logs.some((l) => l.zh.includes('融入暗影')),
    '首施免蓝应在纯文字战报中留下说明'
  );
});

test('V0.3.2-B1-T2 同场战斗第 2 次施法恢复正常法力消耗与 0 蓝拦截', () => {
  const { state, world } = setupSoloShadowBattle(0);
  const firstCast = performCombatSpell(state, world, 'frost_needle', fixedRoll);
  assert.equal(firstCast.state.combat?.shadowMeldFreeSpellUsed, true);

  // 第 2 次施法时 0 蓝必须被拦截且无副作用
  assert.equal(
    getEffectiveCombatSpellManaCost(firstCast.state, SPELLS_CATALOG.frost_needle),
    SPELLS_CATALOG.frost_needle.manaCost
  );
  assert.deepEqual(combatSpellAvailability(firstCast.state, 'frost_needle'), {
    canCast: false,
    sanityBlocked: false,
  });
  const blocked = performCombatSpell(firstCast.state, firstCast.world, 'frost_needle', fixedRoll);
  assert.equal(blocked.state, firstCast.state);

  // 补充 10 蓝后第 2 次施法成功并正常扣减至 0
  const refilled = { ...firstCast.state, mana: SPELLS_CATALOG.frost_needle.manaCost };
  assert.equal(combatSpellAvailability(refilled, 'frost_needle').canCast, true);
  const secondCast = performCombatSpell(refilled, firstCast.world, 'frost_needle', fixedRoll);
  assert.equal(secondCast.state.mana, 0);
  assert.equal(secondCast.state.combat?.shadowMeldFreeSpellUsed, true);
});

test('V0.3.2-B1-T3 战斗撤退或胜利结束后进入新战斗，shadow_meld 重新获得首次免蓝', () => {
  // 1) 撤退重置
  const { state, world } = setupSoloShadowBattle(0);
  const afterFirst = performCombatSpell(state, world, 'frost_needle', fixedRoll);
  assert.equal(afterFirst.state.combat?.shadowMeldFreeSpellUsed, true);

  const retreated = attemptCombatRetreat(afterFirst.state, afterFirst.world, fixedRoll);
  assert.equal(retreated.state.combat, null);

  const fight2 = createCombatState('snow_wolf', retreated.state);
  assert.equal(getEffectiveCombatSpellManaCost(fight2.nextState, SPELLS_CATALOG.frost_needle), 0);
  assert.equal(combatSpellAvailability(fight2.nextState, 'frost_needle').canCast, true);

  // 2) 胜利重置
  const lowHpBattle = setupSoloShadowBattle(0, 5);
  const won = performCombatSpell(lowHpBattle.state, lowHpBattle.world, 'frost_needle', fixedRoll);
  assert.equal(won.state.combat, null);
  const fight3 = createCombatState('snow_wolf', won.state);
  assert.equal(getEffectiveCombatSpellManaCost(fight3.nextState, SPELLS_CATALOG.frost_needle), 0);
  assert.equal(combatSpellAvailability(fight3.nextState, 'frost_needle').canCast, true);
});

test('V0.3.2-B1-T4 携带同行者时不触发 shadow_meld 免费施法', () => {
  const { state, world } = setupSoloShadowBattle(0);
  const withCompanion = recruitCompanion(state, 'erin');

  assert.equal(
    getEffectiveCombatSpellManaCost(withCompanion, SPELLS_CATALOG.frost_needle),
    SPELLS_CATALOG.frost_needle.manaCost
  );
  assert.equal(combatSpellAvailability(withCompanion, 'frost_needle').canCast, false);
  const res = performCombatSpell(withCompanion, world, 'frost_needle', fixedRoll);
  assert.equal(res.state, withCompanion);
});

test('V0.3.2-B1-T5 旧存档缺失 shadowMeldFreeSpellUsed 字段时读档兼容且首施正常免蓝', async (t) => {
  const store = installIsolatedStorage(t);
  const { state, world } = setupSoloShadowBattle(0);

  assert.ok((await persistRunAndWorldAsync(state, world)).ok);
  const rawRun = JSON.parse(store.get(RUN_STORAGE_KEY)!);
  assert.equal(rawRun.current.state.combat.shadowMeldFreeSpellUsed, false);
  assert.equal(rawRun.current.state.combat.hasCastSpell, false);
  delete rawRun.current.state.combat.shadowMeldFreeSpellUsed;
  delete rawRun.current.state.combat.hasCastSpell;
  store.set(RUN_STORAGE_KEY, JSON.stringify(rawRun));

  const snap = await loadStorageSnapshotAsync();
  assert.equal(snap.status, 'OK');
  assert.ok(snap.activeRun?.combat);
  assert.equal(snap.activeRun.combat.shadowMeldFreeSpellUsed, undefined);
  assert.equal(getEffectiveCombatSpellManaCost(snap.activeRun, SPELLS_CATALOG.frost_needle), 0);
  assert.equal(combatSpellAvailability(snap.activeRun, 'frost_needle').canCast, true);

  const castRes = performCombatSpell(snap.activeRun, snap.world, 'frost_needle', fixedRoll);
  assert.equal(castRes.state.mana, 0);
  assert.equal(castRes.state.combat?.shadowMeldFreeSpellUsed, true);
});

for (const free of [true, false]) {
  test('B2.1 ' + (free ? '免费' : '付费') + '首施存读、同场防回退和同敌新战斗', async t => {
    const store = installIsolatedStorage(t);
    const { state, world } = setupSoloShadowBattle(free ? 0 : 10);
    const input = free ? state : recruitCompanion(state, 'erin');
    const cast = performCombatSpell(input, world, 'frost_needle', fixedRoll);
    assert.ok((await persistRunAndWorldAsync(cast.state, cast.world)).ok);
    const snap = await loadStorageSnapshotAsync();
    assert.equal(snap.status, 'OK');
    const saved = snap.activeRun;
    assert.ok(saved?.combat);
    assert.equal(saved.combat.hasCastSpell, true);
    assert.equal(saved.combat.shadowMeldFreeSpellUsed, free);
    const solo = { ...saved, companion: null };
    assert.equal(combatSpellAvailability(solo, 'frost_needle').canCast, false);
    assert.equal(performCombatSpell(solo, snap.world, 'frost_needle', fixedRoll).state, solo);
    const before = new Map(store);
    for (const value of [false, undefined]) {
      const reset = { ...saved.combat, hasCastSpell: value, shadowMeldFreeSpellUsed: value };
      const result = await persistRunAndWorldAsync({ ...saved, combat: reset }, snap.world);
      assert.equal(result.reason, 'VERSION_CONFLICT');
      assert.deepEqual(store, before);
    }
    const retreated = attemptCombatRetreat(solo, snap.world, fixedRoll);
    assert.equal(retreated.state.combat, null);
    assert.ok(retreated.state.activeEventSeq! > saved.activeEventSeq!);
    const next = createCombatState(saved.combat.enemyId, retreated.state).nextState;
    assert.equal(combatSpellAvailability(next, 'frost_needle').canCast, true);
    assert.ok((await persistRunAndWorldAsync(next, retreated.world)).ok);
    assert.equal((await loadStorageSnapshotAsync()).activeRun?.combat?.hasCastSpell, false);
  });
}

test('B2.1 同场普攻推进回合不能回退首施记录，过期快照也不能重新提交', async t => {
  const store = installIsolatedStorage(t);
  const { state, world } = setupSoloShadowBattle(0);
  assert.ok((await persistRunAndWorldAsync(state, world)).ok);
  const start = await loadStorageSnapshotAsync();
  const cast = performCombatSpell(start.activeRun!, start.world, 'frost_needle', fixedRoll);
  assert.ok((await persistRunAndWorldAsync(cast.state, cast.world)).ok);
  const used = await loadStorageSnapshotAsync();
  const hit = performCombatAttack(used.activeRun!, used.world, fixedRoll);
  assert.ok(hit.state.combat);
  assert.equal(hit.state.turn, used.activeRun!.turn + 1);
  assert.equal(hit.state.activeEventSeq, used.activeRun!.activeEventSeq);
  const before = new Map(store);
  const reset = { ...hit.state.combat, hasCastSpell: false, shadowMeldFreeSpellUsed: false };
  for (const combat of [reset, { ...reset, enemyId: 'wild_boar' },
    { ...hit.state.combat, shadowMeldFreeSpellUsed: false }]) {
    assert.equal((await persistRunAndWorldAsync({ ...hit.state, combat }, hit.world)).reason, 'VERSION_CONFLICT');
  }
  assert.equal((await persistRunAndWorldAsync(start.activeRun!, start.world)).reason, 'VERSION_CONFLICT');
  assert.deepEqual(store, before);
  assert.ok((await persistRunAndWorldAsync(hit.state, hit.world)).ok);
  const final = await loadStorageSnapshotAsync();
  assert.equal(final.activeRun?.combat?.hasCastSpell, true);
  assert.equal(combatSpellAvailability(final.activeRun!, 'frost_needle').canCast, false);
});

test('B2.1 旧裸档和 V2 仅保留原免蓝标记时不重新获得资格', async t => {
  const store = installIsolatedStorage(t);
  const { state, world } = setupSoloShadowBattle(0);
  const cast = performCombatSpell(state, world, 'frost_needle', fixedRoll);
  const old = structuredClone(cast.state);
  delete old.combat!.hasCastSpell;
  assert.equal(old.combat?.shadowMeldFreeSpellUsed, true);
  assert.ok((await persistRunAndWorldAsync(old, cast.world)).ok);
  for (const legacy of [false, true]) {
    if (legacy) {
      store.set(RUN_STORAGE_KEY, JSON.stringify(old));
      store.set(WORLD_STORAGE_KEY, JSON.stringify(cast.world));
    }
    const snap = await loadStorageSnapshotAsync();
    assert.equal(snap.status, 'OK');
    assert.equal(snap.isLegacyV1, legacy);
    assert.ok(snap.activeRun?.combat);
    assert.equal(combatSpellAvailability(snap.activeRun, 'frost_needle').canCast, false);
    const reset = { ...snap.activeRun.combat, shadowMeldFreeSpellUsed: false };
    assert.equal((await persistRunAndWorldAsync({ ...snap.activeRun, combat: reset }, snap.world)).reason,
      'VERSION_CONFLICT');
  }
});

test('B2.1 非法施法标记在写入前被拦截，损坏的当前槽不能绕过读取校验', async t => {
  const store = installIsolatedStorage(t);
  const { state, world } = setupSoloShadowBattle(0);
  assert.ok((await persistRunAndWorldAsync(state, world)).ok);
  const snap = await loadStorageSnapshotAsync();
  const saved = snap.activeRun;
  assert.ok(saved?.combat);
  const before = new Map(store);
  for (const key of ['hasCastSpell', 'shadowMeldFreeSpellUsed']) {
    for (const value of [0, 1, '', 'false', null, {}, []]) {
      const invalid: GameState = { ...saved, combat: { ...saved.combat, [key]: value } };
      assert.equal(validateGameState(structuredClone(invalid)), false);
      assert.equal(combatSpellAvailability(invalid, 'frost_needle').canCast, false);
      assert.equal((await persistRunAndWorldAsync(invalid, snap.world)).reason, 'INVALID_STATE');
      assert.deepEqual(store, before);
      const envelope = JSON.parse(before.get(RUN_STORAGE_KEY)!);
      envelope.current.state.combat[key] = value;
      store.set(RUN_STORAGE_KEY, JSON.stringify(envelope));
      const corrupt = await loadStorageSnapshotAsync();
      assert.equal(corrupt.status, 'CORRUPTED');
      assert.equal(corrupt.activeRun, null);
      store.set(RUN_STORAGE_KEY, before.get(RUN_STORAGE_KEY)!);
    }
  }
  const inconsistent = { ...saved, combat: { ...saved.combat, hasCastSpell: false, shadowMeldFreeSpellUsed: true } };
  assert.equal((await persistRunAndWorldAsync(inconsistent, snap.world)).reason, 'INVALID_STATE');
  assert.deepEqual(store, before);
});

test('B2.1 当前槽异常时匹配 WORLD 的 previous 槽仍保留首施记录', async t => {
  const store = installIsolatedStorage(t);
  const { state, world } = setupSoloShadowBattle(0);
  const cast = performCombatSpell(state, world, 'frost_needle', fixedRoll);
  assert.ok((await persistRunAndWorldAsync(cast.state, cast.world)).ok);
  const snap = await loadStorageSnapshotAsync();
  const committedWorld = store.get(WORLD_STORAGE_KEY)!;
  assert.ok((await persistRunAndWorldAsync(snap.activeRun!, snap.world)).ok);
  const prepared = JSON.parse(store.get(RUN_STORAGE_KEY)!);
  prepared.current.state.combat.hasCastSpell = null;
  store.set(RUN_STORAGE_KEY, JSON.stringify(prepared));
  store.set(WORLD_STORAGE_KEY, committedWorld);
  const restored = await loadStorageSnapshotAsync();
  assert.equal(restored.status, 'OK');
  assert.equal(restored.commitId, snap.commitId);
  assert.equal(restored.activeRun?.combat?.hasCastSpell, true);
  assert.equal(combatSpellAvailability(restored.activeRun!, 'frost_needle').canCast, false);
});

test('V0.3.2-B1-T6 npc_nyx_low_sanity 条件矩阵不再被顶层 maxSanity 短路', () => {
  const nyxEvent = LEGACY_GAME_EVENTS.find((ev) => ev.id === 'npc_nyx_low_sanity');
  assert.ok(nyxEvent, '必须存在 npc_nyx_low_sanity 事件');
  assert.equal(nyxEvent.maxSanity, undefined, '顶层 maxSanity 必须已移除以免短路 shadow_meld');

  const fogNode = Object.values(MAP_NODES).find((n) =>
    n.eventPoolTags.some((tag) => nyxEvent.poolTags.includes(tag))
  );
  assert.ok(fogNode, '应存在匹配尼克斯事件池标签的地图节点');

  const { state, world } = newSession('exiled_hunter');

  const highSanityNoShadow = {
    ...state,
    sanity: 80,
    flowerLanguage: { ...state.flowerLanguage, permanent: [] },
  };
  assert.equal(isLegacyEventEligible(nyxEvent, highSanityNoShadow, world, fogNode), false);

  const highSanityWithShadow = {
    ...state,
    sanity: 80,
    flowerLanguage: { ...state.flowerLanguage, permanent: ['shadow_meld' as const] },
  };
  assert.equal(isLegacyEventEligible(nyxEvent, highSanityWithShadow, world, fogNode), true);

  const lowSanityNoShadow = {
    ...state,
    sanity: 48,
    flowerLanguage: { ...state.flowerLanguage, permanent: [] },
  };
  assert.equal(isLegacyEventEligible(nyxEvent, lowSanityNoShadow, world, fogNode), true);
});
