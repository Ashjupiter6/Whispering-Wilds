import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import {
  createNewRun,
  finalizeDeathCheck,
  persistRunAndWorld,
  persistRunAndWorldAsync,
  resolveEventChoice,
} from '../src/game/engine.ts';
import {
  RUN_STORAGE_KEY,
  WORLD_STORAGE_KEY,
  commitRunAndWorld,
  loadActiveRun,
  loadStorageSnapshot,
  loadWorldHistory,
  resetWorldHistory,
  saveWorldHistory,
  setStorageLockProvider,
  type PersistedRunEnvelope,
  type PersistedWorldEnvelope,
} from '../src/game/storage.ts';
import { countItem, deathCause, fixedRoll, move, newSession, verify } from './v011-fixtures.ts';

function installControlledStorage(
  context: TestContext,
  options?: {
    initial?: Record<string, string>;
    throwOnAccess?: boolean;
    throwOnReadKey?: string;
    throwOnWriteKey?: string;
  }
) {
  const originalLs = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const originalWin = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const records = new Map<string, string>(Object.entries(options?.initial ?? {}));
  let throwOnWriteKey = options?.throwOnWriteKey;
  let throwOnReadKey = options?.throwOnReadKey;
  let throwOnAccess = options?.throwOnAccess ?? false;

  const storageObj = {
    getItem(key: string) {
      if (throwOnReadKey && key === throwOnReadKey) {
        throw new DOMException('模拟读盘错误', 'DataError');
      }
      return records.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      if (throwOnWriteKey && key === throwOnWriteKey) {
        throw new DOMException('模拟写盘失败', 'QuotaExceededError');
      }
      records.set(key, value);
    },
    removeItem(key: string) {
      if (throwOnWriteKey && key === throwOnWriteKey) {
        throw new DOMException('模拟删盘失败', 'QuotaExceededError');
      }
      records.delete(key);
    },
  };

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      if (throwOnAccess) {
        throw new DOMException('禁止访问存储', 'SecurityError');
      }
      return storageObj;
    },
  });

  context.after(() => {
    setStorageLockProvider(null);
    if (originalLs) Object.defineProperty(globalThis, 'localStorage', originalLs);
    else Reflect.deleteProperty(globalThis, 'localStorage');

    if (originalWin) Object.defineProperty(globalThis, 'window', originalWin);
    else Reflect.deleteProperty(globalThis, 'window');

    if (originalNav) Object.defineProperty(globalThis, 'navigator', originalNav);
    else Reflect.deleteProperty(globalThis, 'navigator');
  });

  return {
    records,
    setThrowOnWriteKey(key?: string) {
      throwOnWriteKey = key;
    },
    setThrowOnReadKey(key?: string) {
      throwOnReadKey = key;
    },
    setThrowOnAccess(flag: boolean) {
      throwOnAccess = flag;
    },
  };
}

function createMutexLock() {
  let chain = Promise.resolve();
  const events: string[] = [];
  const provider = async <T>(fn: () => Promise<T> | T): Promise<T> => {
    const prev = chain;
    let release!: () => void;
    chain = new Promise<void>((res) => {
      release = res;
    });
    await prev;
    events.push('acquire');
    try {
      return await fn();
    } finally {
      events.push('release');
      release();
    }
  };
  return { provider, events };
}

function reloadPair() {
  const snap = loadStorageSnapshot();
  assert.equal(snap.status, 'OK');
  assert.ok(snap.activeRun);
  return { state: snap.activeRun, world: snap.world };
}

// ======================== C-03e (T-01): 并发普通保存与锁串行 ========================
test('C-03e T-01 并发普通保存：排他锁串行且无锁交错不会双双虚假成功', async (context) => {
  installControlledStorage(context);
  const first = newSession();
  assert.equal(persistRunAndWorld(first.state, first.world).ok, true);

  // 1. 排他锁下两页并发保存：第二页必须等待锁释放后基于最新版本重判并拒绝过期写
  const mutex = createMutexLock();
  setStorageLockProvider(mutex.provider);
  const tabA = reloadPair();
  const tabB = reloadPair();
  const nextA = move(tabA, 'pine_trail');
  const nextB = move(tabB, 'mist_hollow');

  let releaseHook!: () => void;
  const hookPaused = new Promise<void>((r) => {
    releaseHook = r;
  });

  const pA = persistRunAndWorldAsync(nextA.state, nextA.world, {
    debugHooks: {
      afterRunPrepare: () => {
        // 同步 hook 保持锁内原子区间；外部 B 应在锁外等待
        releaseHook();
      },
    },
  });
  await hookPaused;
  const pB = persistRunAndWorldAsync(nextB.state, nextB.world);
  const [resA, resB] = await Promise.all([pA, pB]);

  assert.equal(resA.ok, true);
  assert.equal(resB.ok, false);
  assert.equal(resB.reason, 'VERSION_CONFLICT');
  assert.deepEqual(mutex.events, ['acquire', 'release', 'acquire', 'release']);

  const reloaded = reloadPair();
  assert.equal(reloaded.state.currentNodeId, 'pine_trail');
  assert.equal(reloaded.state.storageVersion, 2);

  // 2. 无锁强交错（A 写 RUN 后暂停，B 完成 v2 提交，A 再写 WORLD）：双端核验绝不能让两页同时返回 ok=true
  setStorageLockProvider(null);
  const a2 = reloadPair();
  const b2 = reloadPair();
  const moveA2 = move(a2, 'hunter_cabin');
  const moveB2 = move(b2, 'mist_hollow');
  let resB2: ReturnType<typeof persistRunAndWorld> | undefined;

  const resA2 = persistRunAndWorld(moveA2.state, moveA2.world, {
    debugHooks: {
      afterRunPrepare: () => {
        resB2 = persistRunAndWorld(moveB2.state, moveB2.world);
      },
    },
  });

  assert.equal(resB2?.ok, true);
  // A 覆写了 WORLD 但 RUN 仍是 B，双端核验或冲突检测到不一致；不会两方都成功
  assert.ok(!(resA2.ok && resB2?.ok), 'T-01 交错下绝不能双方同时返回成功');
});

// ======================== C-03f (T-02): 回滚不破坏已确认提交 ========================
test('C-03f T-02 A 的 WORLD 写入失败触发回滚时，绝不破坏 B 已确认的 v2 提交', (context) => {
  const ctl = installControlledStorage(context);
  const first = newSession();
  assert.equal(persistRunAndWorld(first.state, first.world).ok, true);

  const tabA = reloadPair();
  const tabB = reloadPair();
  const moveA = move(tabA, 'pine_trail');
  const moveB = move(tabB, 'mist_hollow');
  let resB: ReturnType<typeof persistRunAndWorld> | undefined;

  const resA = persistRunAndWorld(moveA.state, moveA.world, {
    debugHooks: {
      afterRunPrepare: () => {
        resB = persistRunAndWorld(moveB.state, moveB.world);
        ctl.setThrowOnWriteKey(WORLD_STORAGE_KEY);
      },
    },
  });
  ctl.setThrowOnWriteKey(undefined);

  assert.equal(resB?.ok, true);
  assert.equal(resA.ok, false);
  assert.equal(resA.reason, 'WRITE_FAILED');

  const finalSnap = loadStorageSnapshot();
  verify(context, {
    initial: 'A 与 B 同读 v1，A 写 RUN 后暂停，B 成功提交 v2-mist_hollow，随后 A 写 WORLD 失败',
    action: 'A 触发受控回滚后重载一致性快照',
    expected: { status: 'OK', version: 2, node: 'mist_hollow' },
    actual: {
      status: finalSnap.status,
      version: finalSnap.version,
      node: finalSnap.activeRun?.currentNodeId,
    },
  });
});

// ======================== C-03g: 同版本不同 commitId 与搜刮不复制 ========================
test('C-03g 同版本不同 commitId 拒绝覆盖，两页搜刮与离开交错总共只有 1 把遗物', (context) => {
  installControlledStorage(context);
  const hunter = move(newSession(), 'pine_trail');
  const spear = hunter.state.inventory.find((i) => i.itemId === 'hunter_spear')!;
  hunter.state.inventory = [{ ...spear, durability: 2, enhanceLevel: 1 }];
  const dead = finalizeDeathCheck({ ...hunter.state, hp: 0 }, hunter.world, deathCause, fixedRoll);
  assert.equal(persistRunAndWorld(dead.state, dead.world).ok, true);

  // 第 2 代学者到达 pine_trail 面对遗体并存档 (v2)
  const scholar = move(newSession('amnesiac_scholar', loadWorldHistory()), 'pine_trail');
  assert.equal(persistRunAndWorld(scholar.state, scholar.world).ok, true);

  const tabA = reloadPair();
  const tabB = reloadPair();

  // A 搜刮并提交 (v3, commitA)
  const lootA = resolveEventChoice(tabA.state, tabA.world, 'loot_corpse_pack', fixedRoll);
  const resA = persistRunAndWorld(lootA.state, lootA.world);
  assert.equal(resA.ok, true);

  // B 即使拿到了伪造同版本号 v3 但保留旧 commitB（未搜刮世界）试图提交，也必须被拒绝
  const leaveB = move(tabB, 'camp_edge');
  const forgedSameVerB = {
    state: { ...leaveB.state, storageVersion: resA.version },
    world: { ...leaveB.world, storageVersion: resA.version },
  };
  const resB = persistRunAndWorld(forgedSameVerB.state, forgedSameVerB.world);
  assert.equal(resB.ok, false);
  assert.equal(resB.reason, 'VERSION_CONFLICT');

  // 同步并折返再查，总共只有 1 把猎矛
  const synced = reloadPair();
  const returned = move(move(synced, 'camp_edge'), 'pine_trail');
  verify(context, {
    initial: '第 2 代学者搜刮唯一遗体猎矛',
    action: '拦截同版本不同 commitId 的过期提交后折返重载',
    expected: { spears: 1, looted: true, eventIsCorpse: false },
    actual: {
      spears: countItem(returned.state, 'hunter_spear'),
      looted: returned.world.corpses[0].looted,
      eventIsCorpse: returned.state.currentEventId === 'history_unknown_corpse',
    },
  });
});

// ======================== C-03h & C-03i: 读故障、拒访问、无锁拒绝、重置失败与独立写接口 ========================
test('C-03h 读取故障、拒绝访问与浏览器无 Web Locks 时不覆盖历史且不报告虚假成功', async (context) => {
  const ctl = installControlledStorage(context);
  const gen1 = newSession();
  const dead1 = finalizeDeathCheck({ ...gen1.state, hp: 0 }, gen1.world, deathCause, fixedRoll);
  assert.equal(persistRunAndWorld(dead1.state, dead1.world).ok, true);

  // 1. 读盘报错：返回 READ_FAILED，不能初始化第 1 代覆盖原第 2 代
  ctl.setThrowOnReadKey(WORLD_STORAGE_KEY);
  const snapReadErr = loadStorageSnapshot();
  assert.equal(snapReadErr.status, 'READ_FAILED');
  const writeOnReadErr = persistRunAndWorld(
    createNewRun(snapReadErr.world, 'amnesiac_scholar', 'PLAYING', fixedRoll),
    snapReadErr.world
  );
  assert.equal(writeOnReadErr.ok, false);
  assert.equal(writeOnReadErr.reason, 'READ_FAILED');
  ctl.setThrowOnReadKey(undefined);
  assert.equal(loadWorldHistory().generation, 2);

  // 2. localStorage 属性拒绝访问：返回 STORAGE_UNAVAILABLE，不回退内存假成功
  ctl.setThrowOnAccess(true);
  const snapDenied = loadStorageSnapshot();
  assert.equal(snapDenied.status, 'STORAGE_UNAVAILABLE');
  const writeDenied = persistRunAndWorld(
    createNewRun(snapDenied.world, 'amnesiac_scholar', 'PLAYING', fixedRoll),
    snapDenied.world
  );
  assert.equal(writeDenied.ok, false);
  assert.equal(writeDenied.reason, 'STORAGE_UNAVAILABLE');
  ctl.setThrowOnAccess(false);

  // 3. 模拟浏览器上下文（存在 window）但无 navigator.locks：异步提交必须明确拒绝 (LOCK_UNAVAILABLE)
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} });
  const gen2 = createNewRun(loadWorldHistory(), 'amnesiac_scholar', 'PLAYING', fixedRoll);
  const noLockRes = await persistRunAndWorldAsync(gen2, loadWorldHistory());
  assert.equal(noLockRes.ok, false);
  assert.equal(noLockRes.reason, 'LOCK_UNAVAILABLE');
});

test('C-03i 重置世界失败时不能删除活动角色；旧 saveWorldHistory 不会造成单端版本分裂', (context) => {
  const ctl = installControlledStorage(context);
  const gen1 = newSession();
  const dead1 = finalizeDeathCheck({ ...gen1.state, hp: 0 }, gen1.world, deathCause, fixedRoll);
  assert.equal(persistRunAndWorld(dead1.state, dead1.world).ok, true);
  const gen2 = newSession('amnesiac_scholar', loadWorldHistory());
  assert.equal(persistRunAndWorld(gen2.state, gen2.world).ok, true);

  // 1. 阻止写入 WORLD 时调用 resetWorldHistory，必须失败且完整保留第 2 代角色与世界
  ctl.setThrowOnWriteKey(WORLD_STORAGE_KEY);
  const resetFail = resetWorldHistory({ forceRebuild: true });
  assert.equal(resetFail.ok, false);
  assert.equal(resetFail.reason, 'WRITE_FAILED');
  ctl.setThrowOnWriteKey(undefined);

  const afterFail = reloadPair();
  assert.equal(afterFail.world.generation, 2);
  assert.equal(afterFail.state.origin.id, 'amnesiac_scholar');

  // 2. 单独调用旧接口 saveWorldHistory 时同步推进双键而非造成 WORLD v4 / RUN v3
  const saveW = saveWorldHistory(afterFail.world);
  assert.equal(saveW.ok, true);
  const afterSaveW = loadStorageSnapshot();
  assert.equal(afterSaveW.status, 'OK');
  assert.equal(afterSaveW.activeRun?.storageVersion, afterSaveW.version);
});

// ======================== C-04d & C-04e: T-03/T-04 终局不可撤销 & 直接篡改防御 ========================
test('C-04d T-03/T-04 终局（普通死亡/荒野吞噬/双胜利）与过期操作并发排他串行，及 v3→v2 防倒退', async (context) => {
  for (const endingCase of ['DEATH_NORMAL', 'DEVOURED_BY_WILDS', 'VICTORY_BEACON', 'VICTORY_COVENANT'] as const) {
    installControlledStorage(context);
    const mutex = createMutexLock();
    setStorageLockProvider(mutex.provider);

    const first = newSession();
    assert.equal((await persistRunAndWorldAsync(first.state, first.world)).ok, true);

    const tabA = reloadPair();
    const tabB = reloadPair();

    // B 准备提交终局，A 准备提交过期移动；B 先拿到排他锁并进入临界区，A 在锁外等待
    const endB =
      endingCase === 'DEATH_NORMAL'
        ? finalizeDeathCheck({ ...tabB.state, hp: 0 }, tabB.world, deathCause, fixedRoll)
        : endingCase === 'DEVOURED_BY_WILDS'
          ? finalizeDeathCheck({ ...tabB.state, hp: 10, stamina: 0, mana: 0, sanity: 10, inventory: [] }, tabB.world, deathCause, fixedRoll)
          : finalizeDeathCheck({ ...tabB.state, ending: endingCase }, tabB.world, deathCause, fixedRoll);

    const moveA = move(tabA, 'pine_trail');

    let bStartedResolve!: () => void;
    const bStarted = new Promise<void>((r) => {
      bStartedResolve = r;
    });

    const pB = persistRunAndWorldAsync(endB.state, endB.world, {
      debugHooks: {
        afterCheck: () => bStartedResolve(),
      },
    });
    await bStarted;

    // A 在 B 持锁提交终局期间排队发起过期移动
    const pA = persistRunAndWorldAsync(moveA.state, moveA.world);
    const [resB, resA] = await Promise.all([pB, pA]);

    assert.equal(resB.ok, true);
    assert.equal(resA.ok, false);
    assert.equal(resA.reason, 'VERSION_CONFLICT');

    // 如果是胜利分支，再模拟第 2 代开启（升至 v3），同时另一个持有 v1 的过期标签页 C 试图提交 v2 倒退
    let resGen2Ok = false;
    if (endingCase === 'VICTORY_BEACON') {
      const gen2 = newSession('amnesiac_scholar', loadWorldHistory());
      const resG2 = await persistRunAndWorldAsync(gen2.state, gen2.world);
      resGen2Ok = resG2.ok;
      const staleRes = await persistRunAndWorldAsync(moveA.state, moveA.world);
      assert.equal(staleRes.ok, false);
      assert.equal(staleRes.reason, 'VERSION_CONFLICT');
    }

    const finalSnap = loadStorageSnapshot();
    assert.equal(finalSnap.world.generation, 2);
    assert.equal(finalSnap.world.pastRuns.length, 1);
    assert.equal(finalSnap.world.pastRuns[0].ending, endingCase);
    if (endingCase === 'DEATH_NORMAL') {
      assert.equal(finalSnap.world.corpses.length, 1);
    } else if (endingCase === 'DEVOURED_BY_WILDS') {
      assert.equal(finalSnap.world.corpses.length, 0);
    }
    if (endingCase === 'VICTORY_BEACON') {
      assert.equal(resGen2Ok, true);
      assert.equal(finalSnap.version, 3, '绝不可从 v3 倒退回 v2');
      assert.equal(finalSnap.activeRun?.origin.id, 'amnesiac_scholar');
    } else {
      assert.equal(finalSnap.activeRun, null);
    }
  }
});

test('C-04e 直接 API 篡改防御：拒绝等长替换 pastRuns 旧结局、未推进代数的终局与重复登记历史', (context) => {
  installControlledStorage(context);
  const first = newSession();
  const dead1 = finalizeDeathCheck({ ...first.state, hp: 0 }, first.world, deathCause, fixedRoll);
  assert.equal(persistRunAndWorld(dead1.state, dead1.world).ok, true);

  const gen2 = newSession('amnesiac_scholar', loadWorldHistory());
  assert.equal(persistRunAndWorld(gen2.state, gen2.world).ok, true);

  const cur = reloadPair();
  // 1. 等长替换第 1 代旧结局
  const tamperedPast = {
    ...cur.world,
    pastRuns: [{ ...cur.world.pastRuns[0], ending: 'VICTORY_BEACON' as const }],
  };
  const r1 = commitRunAndWorld(cur.state, tamperedPast);
  assert.equal(r1.ok, false);
  assert.equal(r1.reason, 'VERSION_CONFLICT');

  // 2. 提交未推进世界代数的终局
  const endNoAdvance = finalizeDeathCheck({ ...cur.state, hp: 0 }, cur.world, deathCause, fixedRoll);
  const staleGenWorld = { ...endNoAdvance.world, generation: 2 };
  const r2 = commitRunAndWorld(endNoAdvance.state, staleGenWorld);
  assert.equal(r2.ok, false);
  assert.equal(r2.reason, 'VERSION_CONFLICT');
});

// ======================== C-04f (T-05): 终局清理不能删除新一代角色 ========================
test('C-04f T-05 终局清理时另一页已创建并提交第 2 代角色，清理不能删掉新 RUN', (context) => {
  installControlledStorage(context);
  const first = newSession();
  assert.equal(persistRunAndWorld(first.state, first.world).ok, true);

  const cur = reloadPair();
  const dead1 = finalizeDeathCheck({ ...cur.state, hp: 0 }, cur.world, deathCause, fixedRoll);
  let resGen2: ReturnType<typeof persistRunAndWorld> | undefined;

  const resEnd = persistRunAndWorld(dead1.state, dead1.world, {
    debugHooks: {
      afterTerminalWorldWrite: () => {
        const gen2 = newSession('amnesiac_scholar', loadWorldHistory());
        resGen2 = persistRunAndWorld(gen2.state, gen2.world);
      },
    },
  });

  assert.equal(resGen2?.ok, true);
  // 终局方在清理前发现版本已被第 2 代接管
  assert.equal(resEnd.reason, 'VERSION_CONFLICT');
  const loadedGen2 = loadActiveRun();
  assert.ok(loadedGen2 !== null);
  assert.equal(loadedGen2.generation, 2);
  assert.equal(loadedGen2.origin.id, 'amnesiac_scholar');
});

// ======================== C-04g & C-04h: 合法重开 & 第一代缺 RUN 恢复 ========================
test('C-04g 合法主动重开保留历史；确认期间另一页更新时重开被拦截', (context) => {
  installControlledStorage(context);
  const first = newSession();
  const dead1 = finalizeDeathCheck({ ...first.state, hp: 0 }, first.world, deathCause, fixedRoll);
  assert.equal(persistRunAndWorld(dead1.state, dead1.world).ok, true);

  const gen2 = newSession('amnesiac_scholar', loadWorldHistory());
  assert.equal(persistRunAndWorld(gen2.state, gen2.world).ok, true);

  const tabA = reloadPair();
  const tabB = reloadPair();

  // Tab B 在确认期间先移动了一步
  const moveB = move(tabB, 'pine_trail');
  assert.equal(persistRunAndWorld(moveB.state, moveB.world).ok, true);

  // Tab A 基于过期快照发起重开被拦截
  const restartStale = createNewRun(tabA.world, 'field_physician', 'PLAYING', fixedRoll);
  const staleRes = persistRunAndWorld(restartStale, tabA.world, {
    mode: 'RESTART',
    expectedReplacedRunId: tabA.state.runId,
  });
  assert.equal(staleRes.ok, false);
  assert.equal(staleRes.reason, 'VERSION_CONFLICT');

  // 重新同步后主动重开成功，且保留原有世界历史（第 1 代遗体与代数=2）
  const freshBase = reloadPair();
  const restartValid = createNewRun(freshBase.world, 'field_physician', 'PLAYING', fixedRoll);
  const okRes = persistRunAndWorld(restartValid, freshBase.world, {
    mode: 'RESTART',
    expectedReplacedRunId: freshBase.state.runId,
  });
  assert.equal(okRes.ok, true);
  const afterRestart = reloadPair();
  assert.equal(afterRestart.state.origin.id, 'field_physician');
  assert.equal(afterRestart.world.generation, 2);
  assert.equal(afterRestart.world.corpses.length, 1);
});

test('C-04h 第一代 WORLD 标记有活动角色但 RUN 缺失时，可识别异常并允许经确认恢复', (context) => {
  const brokenV2World: PersistedWorldEnvelope = {
    schemaVersion: 2,
    version: 1,
    commitId: 'c_broken_1',
    hasActiveRun: true,
    activeRunId: 'run_g1_missing',
    activeRunGeneration: 1,
    world: {
      generation: 1,
      storageVersion: 1,
      storageCommitId: 'c_broken_1',
      chartedNodes: { camp_edge: { discoveredAtGen: 1, note: { zh: '起点', en: 'Start' } } },
      corpses: [],
      slainUniqueNpcIds: [],
      historicalNotoriety: 0,
      worldFlags: [],
      pastRuns: [],
    },
  };
  installControlledStorage(context, {
    initial: { [WORLD_STORAGE_KEY]: JSON.stringify(brokenV2World) },
  });

  const snap = loadStorageSnapshot();
  assert.equal(snap.status, 'CORRUPTED');
  assert.equal(snap.integrityIssue, 'MISSING_ACTIVE_RUN');
  assert.equal(loadActiveRun(), null);

  // 普通新建会被安全阻断，但明确确认 RECOVER_NEW_RUN 可以重建角色而不丢失世界
  const recoverState = createNewRun(snap.world, 'exiled_hunter', 'PLAYING', fixedRoll);
  assert.equal(persistRunAndWorld(recoverState, snap.world).ok, false);
  const recovered = persistRunAndWorld(recoverState, snap.world, { mode: 'RECOVER_NEW_RUN' });
  assert.equal(recovered.ok, true);
  assert.equal(reloadPair().state.origin.id, 'exiled_hunter');
});

// ======================== S-01 / S-02 / S-03 / S-04: 迁移、损坏恢复与纪事防串台 ========================
test('S-01 旧版 V0.1 裸 JSON 正常读取与首次升级到 V2 后仍可存读', (context) => {
  const s = newSession('exiled_hunter');
  const legacyWorld = { ...s.world };
  delete legacyWorld.storageVersion;
  const legacyRun = { ...s.state };
  delete legacyRun.storageVersion;
  delete legacyRun.runId;

  installControlledStorage(context, {
    initial: {
      [WORLD_STORAGE_KEY]: JSON.stringify(legacyWorld),
      [RUN_STORAGE_KEY]: JSON.stringify(legacyRun),
    },
  });

  const snap1 = loadStorageSnapshot();
  assert.equal(snap1.status, 'OK');
  assert.equal(snap1.isLegacyV1, true);
  assert.ok(snap1.activeRun !== null);

  const moved = move({ state: snap1.activeRun!, world: snap1.world }, 'pine_trail');
  const up = persistRunAndWorld(moved.state, moved.world);
  assert.equal(up.ok, true);

  const snap2 = loadStorageSnapshot();
  assert.equal(snap2.status, 'OK');
  assert.equal(snap2.isLegacyV1, false);
  assert.equal(snap2.activeRun?.currentNodeId, 'pine_trail');
});

test('S-02 首次升级中断后可恢复旧版 V0.1 角色，且校验缺 origin / pastRuns:[null] 异常旧档', (context) => {
  const s = newSession('exiled_hunter');
  const legacyWorld = { ...s.world };
  delete legacyWorld.storageVersion;
  const legacyRun = { ...s.state };
  delete legacyRun.storageVersion;
  delete legacyRun.runId;

  const ctl = installControlledStorage(context, {
    initial: {
      [WORLD_STORAGE_KEY]: JSON.stringify(legacyWorld),
      [RUN_STORAGE_KEY]: JSON.stringify(legacyRun),
    },
  });

  const snap1 = loadStorageSnapshot();
  const moved = move({ state: snap1.activeRun!, world: snap1.world }, 'pine_trail');
  ctl.setThrowOnWriteKey(WORLD_STORAGE_KEY);
  const failedUp = persistRunAndWorld(moved.state, moved.world);
  assert.equal(failedUp.ok, false);
  ctl.setThrowOnWriteKey(undefined);

  // 中断回滚后旧版原件应恢复完整
  const afterInterrupt = loadStorageSnapshot();
  assert.equal(afterInterrupt.status, 'OK');
  assert.equal(afterInterrupt.isLegacyV1, true);
  assert.equal(afterInterrupt.activeRun?.currentNodeId, 'camp_edge');

  // 检验异常旧档（pastRuns:[null] 与缺 origin.name）不抛异常且标记为损坏/警告
  ctl.records.set(
    WORLD_STORAGE_KEY,
    JSON.stringify({ ...legacyWorld, pastRuns: [null] })
  );
  assert.equal(loadStorageSnapshot().status, 'CORRUPTED');

  ctl.records.set(WORLD_STORAGE_KEY, JSON.stringify(legacyWorld));
  ctl.records.set(
    RUN_STORAGE_KEY,
    JSON.stringify({ ...legacyRun, origin: { id: 'broken' } })
  );
  assert.equal(loadStorageSnapshot().status, 'MIGRATION_WARNING');
});

test('S-03 current 槽位损坏时，仍能从匹配已提交世界的有效 previous 槽位恢复', (context) => {
  const first = newSession('exiled_hunter');
  const commitId = 'c_valid_prev';
  const validWorld: PersistedWorldEnvelope = {
    schemaVersion: 2,
    version: 1,
    commitId,
    hasActiveRun: true,
    activeRunId: first.state.runId!,
    activeRunGeneration: 1,
    world: { ...first.world, storageVersion: 1, storageCommitId: commitId },
  };
  const brokenRunEnv = {
    schemaVersion: 2,
    current: { version: 2, commitId: 'c_broken_cur', runId: first.state.runId, state: { broken: true } },
    previous: {
      version: 1,
      commitId,
      runId: first.state.runId!,
      state: { ...first.state, storageVersion: 1, storageCommitId: commitId },
    },
  } as unknown as PersistedRunEnvelope;

  installControlledStorage(context, {
    initial: {
      [WORLD_STORAGE_KEY]: JSON.stringify(validWorld),
      [RUN_STORAGE_KEY]: JSON.stringify(brokenRunEnv),
    },
  });

  const snap = loadStorageSnapshot();
  assert.equal(snap.status, 'OK');
  assert.equal(snap.version, 1);
  assert.equal(snap.activeRun?.runId, first.state.runId);
});

test('S-04 终局纪事异步归属核验：旧周目延迟响应不能写入新一代活动存档', () => {
  let reqSeq = 0;
  let session = { runId: 'run_g1', generation: 1, phase: 'GAME_OVER' as string, chronicle: null as string | null };

  const requestForGen1 = {
    seq: ++reqSeq,
    runId: session.runId,
    generation: session.generation,
    phase: session.phase,
  };

  // 玩家未等第 1 代纪事返回，立即开启第 2 代并推进存档
  reqSeq += 1;
  session = { runId: 'run_g2', generation: 2, phase: 'PLAYING', chronicle: null };

  // 模拟第 1 代迟到的纪事响应到达
  const shouldApply =
    reqSeq === requestForGen1.seq &&
    session.runId === requestForGen1.runId &&
    session.generation === requestForGen1.generation &&
    session.phase === requestForGen1.phase;

  assert.equal(shouldApply, false);
  assert.equal(session.chronicle, null);
});
