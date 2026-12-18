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
  performCombatSpell,
  persistRunAndWorldAsync,
  recruitCompanion,
} from '../src/game/engine.ts';
import { isLegacyEventEligible } from '../src/game/events/conditions.ts';
import { LEGACY_GAME_EVENTS } from '../src/game/events/packs/legacyEvents.ts';
import {
  loadStorageSnapshotAsync,
  resetMemoryStorageForTests,
  RUN_STORAGE_KEY,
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
  delete rawRun.current.state.combat.shadowMeldFreeSpellUsed;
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
