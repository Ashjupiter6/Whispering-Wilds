import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { WILDS_HEART_SLAIN_WORLD_FLAG } from '../src/game/config.ts';
import {
  equipWeapon,
  finalizeDeathCheck,
  grantItemToState,
  performCombatAttack,
  performCombatSpell,
  resolveEventChoice,
} from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import {
  loadStorageSnapshotAsync,
  commitRunAndWorldAsync,
  resetMemoryStorageForTests,
} from '../src/game/storage.ts';
import type { EndingType, GameState, WorldHistory } from '../src/game/types.ts';
import { deathCause, fixedRoll, newSession } from './v011-fixtures.ts';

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
}

async function commitStep(state: GameState, world: WorldHistory): Promise<{ state: GameState; world: WorldHistory }> {
  const res = await commitRunAndWorldAsync(state, world);
  assert.equal(res.ok, true, `预期存档提交成功，实际失败原因: ${res.ok ? 'OK' : res.reason}`);
  const committedSnap = res.latestSnapshot ?? (await loadStorageSnapshotAsync());
  return {
    state: {
      ...state,
      runId: committedSnap.activeRunId ?? state.runId,
      storageVersion: res.version,
      storageCommitId: res.commitId ?? undefined,
    },
    world: {
      ...world,
      storageVersion: res.version,
      storageCommitId: res.commitId ?? undefined,
    },
  };
}

function prepareWildsCoreHero(setup?: (s: GameState) => GameState): { state: GameState; world: WorldHistory } {
  const { state: base, world } = newSession('exiled_hunter');
  let st: GameState = {
    ...base,
    currentNodeId: 'wilds_core',
    hp: 90,
    maxHp: 90,
    stamina: 140,
    maxStamina: 140,
    satiety: 100,
    sanity: 90,
    maxSanity: 90,
    mana: 80,
    maxMana: 80,
    knownSpells: Array.from(new Set([...base.knownSpells, 'dragon_roar', 'shadow'])),
  };
  st = grantItemToState(st, 'life_blade', 1, fixedRoll).state;
  const blade = st.inventory.find((i) => i.itemId === 'life_blade');
  assert.ok(blade, '应持有终局武器生命圣刃');
  st = equipWeapon(st, blade.instanceId);
  st = enterEvent({ ...st, currentEventId: 'main_wilds_core_finale' }, 'main_wilds_core_finale', {
    reason: 'encounter',
  });
  if (setup) st = setup(st);
  return { state: st, world };
}

test('DEF-001 永久回归：荒野之心一形态转二形态 -> 刷新读档 -> 二形态续战击杀（逐回合双信封持久化）', async (t) => {
  installIsolatedStorage(t);

  // 1. 开局落盘并经真实事件选项进入双形态最终 BOSS 战
  const init = prepareWildsCoreHero();
  let cur = await commitStep(init.state, init.world);

  const enterBoss = resolveEventChoice(cur.state, cur.world, 'confront_wilds_heart', fixedRoll);
  assert.equal(enterBoss.error, undefined);
  assert.equal(enterBoss.state.combat?.enemyId, 'boss_wilds_heart_form1');
  cur = await commitStep(enterBoss.state, enterBoss.world);

  // 2. 在一形态施放一次每战限一次法术（dragon_roar），随后多回合普攻直至承受反击并击破一形态转二形态
  const castRoar = performCombatSpell(cur.state, cur.world, 'dragon_roar', fixedRoll);
  assert.ok(castRoar.state.combat?.usedOncePerCombatSpellIds?.includes('dragon_roar'));
  cur = await commitStep(castRoar.state, castRoar.world);

  let sawForm1Counter = false;
  let transitioned = false;
  for (let i = 0; i < 30; i += 1) {
    const atk = performCombatAttack(cur.state, cur.world, fixedRoll);
    assert.equal(atk.error, undefined);
    cur = await commitStep(atk.state, atk.world);
    assert.ok(cur.state.combat, '一形态击破应原地转入二形态而非直接脱战');
    if (cur.state.combat.enemyId === 'boss_wilds_heart_form1') {
      if ((cur.state.combat.enemyCounterCount ?? 0) >= 1) {
        sawForm1Counter = true;
      }
    } else if (cur.state.combat.enemyId === 'boss_wilds_heart_form2') {
      transitioned = true;
      break;
    }
  }
  assert.equal(sawForm1Counter, true, '转阶段前必须真实经历过一形态反击（enemyCounterCount >= 1）');
  assert.equal(transitioned, true, '击破一形态后必须通过双信封持久化成功转入 boss_wilds_heart_form2');
  assert.equal(cur.state.combat?.enemyCounterCount, 0);
  assert.equal(cur.state.combat?.enemySpecialTriggered, false);
  assert.ok(
    cur.state.combat?.usedOncePerCombatSpellIds?.includes('dragon_roar'),
    '转阶段后跨阶段每战限一次法术记录不得丢失'
  );

  // 3. 转阶段后模拟浏览器刷新与读档恢复
  const reloaded = await loadStorageSnapshotAsync();
  assert.equal(reloaded.status, 'OK');
  assert.equal(reloaded.hasActiveRunFlag, true);
  assert.ok(reloaded.activeRun?.combat);
  assert.equal(reloaded.activeRun.combat.enemyId, 'boss_wilds_heart_form2');
  assert.equal(reloaded.activeRun.combat.enemyCounterCount, 0);
  assert.ok(reloaded.activeRun.combat.usedOncePerCombatSpellIds?.includes('dragon_roar'));
  assert.equal(reloaded.version, cur.world.storageVersion);
  assert.equal(reloaded.commitId, cur.world.storageCommitId);

  // 4. 基于读档快照继续二形态战斗直至真实击杀
  let resumed: { state: GameState; world: WorldHistory } = {
    state: reloaded.activeRun,
    world: reloaded.world,
  };
  let defeated = false;
  let sawForm2Counter = false;
  for (let i = 0; i < 40; i += 1) {
    const atk = performCombatAttack(resumed.state, resumed.world, fixedRoll);
    assert.equal(atk.error, undefined);
    resumed = await commitStep(atk.state, atk.world);
    if (!resumed.state.combat) {
      defeated = true;
      break;
    }
    assert.equal(resumed.state.combat.enemyId, 'boss_wilds_heart_form2');
    if ((resumed.state.combat.enemyCounterCount ?? 0) >= 1) {
      sawForm2Counter = true;
    }
  }
  assert.equal(sawForm2Counter, true, '二形态应真实经历多回合反击并逐回合落盘');
  assert.equal(defeated, true, '读档后应可顺利击破二形态荒野之心');
  assert.ok(
    resumed.world.worldFlags.includes(WILDS_HEART_SLAIN_WORLD_FLAG),
    '击破二形态后应写入荒野之心陨落世界记忆旗标'
  );
});

test('DEF-001 永久回归：全部 6 条结局经真实逐回合战斗与双信封持久化完整达成（零跳过战斗）', async (t) => {
  const endingCases: Array<{
    choiceId: string;
    expectedEnding: EndingType;
    needsBoss: boolean;
    setup?: (s: GameState) => GameState;
  }> = [
    { choiceId: 'ignite_rescue_beacon', expectedEnding: 'VICTORY_BEACON', needsBoss: false },
    {
      choiceId: 'embrace_wilds_covenant',
      expectedEnding: 'VICTORY_COVENANT',
      needsBoss: false,
      setup: (s) => ({ ...s, wildsCall: 80 }),
    },
    {
      choiceId: 'ending_dawn_warden',
      expectedEnding: 'VICTORY_DAWN_WARDEN',
      needsBoss: true,
      setup: (s) => ({ ...s, factionReputations: { ...s.factionReputations, wanderers: 6 } }),
    },
    {
      choiceId: 'ending_verdant_cycle',
      expectedEnding: 'VICTORY_VERDANT_CYCLE',
      needsBoss: true,
      setup: (s) => ({ ...s, factionReputations: { ...s.factionReputations, wild_spirits: 6 } }),
    },
    {
      choiceId: 'ending_abyssal_sovereign',
      expectedEnding: 'VICTORY_ABYSSAL_SOVEREIGN',
      needsBoss: true,
      setup: (s) => ({ ...s, factionReputations: { ...s.factionReputations, darkkin_court: 6 } }),
    },
    { choiceId: 'ending_ashen_loner', expectedEnding: 'VICTORY_ASHEN_LONER', needsBoss: true },
  ];

  for (const tc of endingCases) {
    installIsolatedStorage(t);
    const init = prepareWildsCoreHero(tc.setup);
    let cur = await commitStep(init.state, init.world);

    if (tc.needsBoss) {
      const enterBoss = resolveEventChoice(cur.state, cur.world, 'confront_wilds_heart', fixedRoll);
      assert.equal(enterBoss.error, undefined);
      cur = await commitStep(enterBoss.state, enterBoss.world);

      let sawForm2 = false;
      for (let i = 0; i < 60; i += 1) {
        const atk = performCombatAttack(cur.state, cur.world, fixedRoll);
        assert.equal(atk.error, undefined);
        cur = await commitStep(atk.state, atk.world);
        if (cur.state.combat?.enemyId === 'boss_wilds_heart_form2') {
          sawForm2 = true;
        }
        if (!cur.state.combat) break;
      }
      assert.equal(sawForm2, true, `${tc.expectedEnding} 必须真实经历二形态`);
      assert.equal(cur.state.combat, null, `${tc.expectedEnding} 必须真实击败最终 BOSS`);
      if (cur.state.currentEventId !== 'main_wilds_core_finale') {
        const finaleState = enterEvent(
          { ...cur.state, currentEventId: 'main_wilds_core_finale' },
          'main_wilds_core_finale',
          { reason: 'encounter' }
        );
        cur = await commitStep(finaleState, cur.world);
      }
    }

    const endRes = resolveEventChoice(cur.state, cur.world, tc.choiceId, fixedRoll);
    assert.equal(endRes.error, undefined, `${tc.choiceId} 应可执行`);
    assert.equal(endRes.state.phase, 'VICTORY');
    assert.equal(endRes.state.ending, tc.expectedEnding);
    cur = await commitStep(endRes.state, endRes.world);

    const finalSnap = await loadStorageSnapshotAsync();
    assert.equal(finalSnap.status, 'OK');
    assert.equal(finalSnap.hasActiveRunFlag, false, `${tc.expectedEnding} 终局后不应残留活跃局`);
    assert.equal(finalSnap.world.generation, 2, `${tc.expectedEnding} 终局后应推进至第 2 代`);
    assert.equal(finalSnap.world.pastRuns.at(-1)?.ending, tc.expectedEnding);
  }
});

test('DEF-001 安全防线回归：非法状态回退、逆向转阶段、跨标签页冲突与死亡复活全部严格拒绝', async (t) => {
  installIsolatedStorage(t);

  const init = prepareWildsCoreHero();
  let cur = await commitStep(init.state, init.world);
  const enterBoss = resolveEventChoice(cur.state, cur.world, 'confront_wilds_heart', fixedRoll);
  cur = await commitStep(enterBoss.state, enterBoss.world);

  // 先施放一次 dragon_roar 并攻击 1 次（使 enemyCounterCount >= 1、weaponHitCounts >= 1）
  const castRoar = performCombatSpell(cur.state, cur.world, 'dragon_roar', fixedRoll);
  cur = await commitStep(castRoar.state, castRoar.world);
  const hit1 = performCombatAttack(cur.state, cur.world, fixedRoll);
  cur = await commitStep(hit1.state, hit1.world);
  assert.ok((cur.state.combat?.enemyCounterCount ?? 0) >= 1);

  // (1) 同形态非法回退 enemyCounterCount -> 必须拒绝
  const illegalCounterReset = await commitRunAndWorldAsync(
    {
      ...cur.state,
      turn: cur.state.turn + 1,
      combat: {
        ...cur.state.combat!,
        round: cur.state.combat!.round + 1,
        enemyCounterCount: 0,
      },
    },
    cur.world
  );
  assert.equal(illegalCounterReset.ok, false);
  assert.equal(illegalCounterReset.reason, 'VERSION_CONFLICT');

  // (2) 同回合伪造转阶段（未推进 round）-> 必须拒绝
  const illegalSameRoundShift = await commitRunAndWorldAsync(
    {
      ...cur.state,
      combat: {
        ...cur.state.combat!,
        enemyId: 'boss_wilds_heart_form2',
        enemyCounterCount: 0,
        enemySpecialTriggered: false,
      },
    },
    cur.world
  );
  assert.equal(illegalSameRoundShift.ok, false);
  assert.equal(illegalSameRoundShift.reason, 'VERSION_CONFLICT');

  // (3) 合法转阶段同时趁机清空 usedOncePerCombatSpellIds -> 必须拒绝
  const illegalShiftClearSpells = await commitRunAndWorldAsync(
    {
      ...cur.state,
      turn: cur.state.turn + 1,
      combat: {
        ...cur.state.combat!,
        enemyId: 'boss_wilds_heart_form2',
        round: cur.state.combat!.round + 1,
        enemyCounterCount: 0,
        enemySpecialTriggered: false,
        usedOncePerCombatSpellIds: [],
      },
    },
    cur.world
  );
  assert.equal(illegalShiftClearSpells.ok, false);
  assert.equal(illegalShiftClearSpells.reason, 'VERSION_CONFLICT');

  // 真实打到二形态并落盘
  const staleTabBeforeForm2 = { state: structuredClone(cur.state), world: structuredClone(cur.world) };
  for (let i = 0; i < 30; i += 1) {
    const atk = performCombatAttack(cur.state, cur.world, fixedRoll);
    cur = await commitStep(atk.state, atk.world);
    if (cur.state.combat?.enemyId === 'boss_wilds_heart_form2') break;
  }
  assert.equal(cur.state.combat?.enemyId, 'boss_wilds_heart_form2');

  // (4) 二形态逆向回退至一形态（即使版本号最新、回合递增）-> 必须拒绝
  const illegalReverseShift = await commitRunAndWorldAsync(
    {
      ...cur.state,
      turn: cur.state.turn + 1,
      combat: {
        ...cur.state.combat!,
        enemyId: 'boss_wilds_heart_form1',
        round: cur.state.combat!.round + 1,
      },
    },
    cur.world
  );
  assert.equal(illegalReverseShift.ok, false);
  assert.equal(illegalReverseShift.reason, 'VERSION_CONFLICT');

  // (5) 跨标签页旧版本号写入冲突 -> 必须拒绝
  const staleTabWrite = await commitRunAndWorldAsync(
    {
      ...staleTabBeforeForm2.state,
      turn: staleTabBeforeForm2.state.turn + 1,
    },
    staleTabBeforeForm2.world
  );
  assert.equal(staleTabWrite.ok, false);
  assert.equal(staleTabWrite.reason, 'VERSION_CONFLICT');

  // (6) 死亡周目提交后，禁止以原 PLAYING 状态非法复活续关 -> 必须拒绝
  const preDeathSnapshot = { state: structuredClone(cur.state), world: structuredClone(cur.world) };
  const dead = finalizeDeathCheck({ ...cur.state, hp: 0 }, cur.world, deathCause, fixedRoll);
  assert.equal(dead.state.phase, 'GAME_OVER');
  const deadCommitted = await commitStep(dead.state, dead.world);
  const reviveAttempt = await commitRunAndWorldAsync(
    {
      ...preDeathSnapshot.state,
      storageVersion: deadCommitted.world.storageVersion,
      storageCommitId: deadCommitted.world.storageCommitId,
      turn: preDeathSnapshot.state.turn + 1,
    },
    {
      ...deadCommitted.world,
      generation: preDeathSnapshot.state.generation,
    }
  );
  assert.equal(reviveAttempt.ok, false);
  assert.equal(reviveAttempt.reason, 'VERSION_CONFLICT');
});
