import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test, type TestContext } from 'node:test';
import { finalizeDeathCheck } from '../src/game/engine.ts';
import {
  commitRunAndWorldAsync as save, loadStorageSnapshot as read, saveWorldHistory,
  canRecoverIntoWorld, clearActiveRun, resetWorldHistoryAsync,
  subscribeStorageSnapshots, setStorageLockProvider,
  RUN_STORAGE_KEY as RUN, WORLD_STORAGE_KEY as WORLD, type StorageSnapshot,
} from '../src/game/storage.ts';
import { newSession, deathCause, fixedRoll } from './v011-fixtures.ts';

function memory(t: TestContext) {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const records = new Map<string, string>();
  const faults = new Set<string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => records.get(key) ?? null,
    setItem(key: string, value: string) {
      if (faults.has(key)) throw Error('quota');
      records.set(key, value);
    },
    removeItem: (key: string) => records.delete(key),
  } });
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'localStorage', old);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  return { records, faults };
}

async function start(t: TestContext) {
  const db = memory(t);
  const { state, world } = newSession();
  assert.equal(read().status, 'EMPTY');
  assert.ok((await save(state, world)).ok);
  return { ...db, snap: read() };
}

for (const [label, runId, worldId] of [
  ['双缺', undefined, undefined], ['仅角色缺失', undefined, 'valid'], ['仅世界缺失', 'valid', undefined],
  ['双伪造', 'fake', 'fake'], ['单端伪造', 'fake', 'valid'], ['伪造旧档身份', 'legacy_v1', 'legacy_v1'],
  ['空字符串', '', ''],
] as const) {
  test('P0-01 V2 同版本拒绝' + label, async t => {
    const { snap, records } = await start(t);
    const before = new Map(records);
    const id = (v?: string) => v === 'valid' ? snap.commitId! : v;
    const rejected = await save({ ...snap.activeRun!, storageCommitId: id(runId) },
      { ...snap.world, storageCommitId: id(worldId) });
    assert.equal(rejected.reason, 'VERSION_CONFLICT');
    assert.deepEqual(records, before);
  });
}

test('P0-01 同版本异源、过期、仅刷新版本号均失败，重读重算后成功', async t => {
  const { snap } = await start(t);
  const first = await save({ ...snap.activeRun!, gold: 47 }, snap.world);
  assert.ok(first.ok);
  const conflict = await save(snap.activeRun!, snap.world);
  assert.equal(conflict.reason, 'VERSION_CONFLICT');
  assert.equal((await save({ ...snap.activeRun!, storageVersion: first.version },
    { ...snap.world, storageVersion: first.version })).reason, 'VERSION_CONFLICT');
  const latest = conflict.latestSnapshot!;
  assert.equal(latest.activeRun?.gold, 47);
  assert.ok((await save({ ...latest.activeRun!, gold: latest.activeRun!.gold - 1 }, latest.world)).ok);
  assert.equal(read().activeRun?.gold, 46);
});

test('P0-01 另一页写入中先收到单键信号，监听器应等待锁释放并只发布最后一对快照', async t => {
  const { records, snap } = await start(t);
  const oldRun = records.get(RUN)!;
  assert.ok((await save({ ...snap.activeRun!, turn: 4 }, snap.world)).ok);
  const latestRun = records.get(RUN)!;
  const events = new EventTarget();
  const seen: StorageSnapshot[] = [];
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  setStorageLockProvider(async fn => { await held; return fn(); });
  const stop = subscribeStorageSnapshots(s => seen.push(s), events);
  t.after(() => { release(); stop(); setStorageLockProvider(null); });
  records.set(RUN, oldRun);
  events.dispatchEvent(Object.assign(new Event('storage'), { key: WORLD }));
  await Promise.resolve();
  assert.equal(seen.length, 0);
  records.set(RUN, latestRun);
  events.dispatchEvent(Object.assign(new Event('storage'), { key: RUN }));
  release();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(seen.map(s => [s.status, s.activeRun?.turn]), [['OK', 4]]);
  events.dispatchEvent(Object.assign(new Event('storage'), { key: RUN }));
  stop();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(seen.length, 1);
});

test('P0-01 首次初始化不能携带其他提交的身份，V1 裸档经读取正常升级', async t => {
  const { records } = memory(t);
  const { state, world } = newSession();
  assert.equal((await save({ ...state, storageCommitId: 'fake' },
    { ...world, storageCommitId: 'fake' })).reason, 'VERSION_CONFLICT');
  assert.equal(records.size, 0);
  records.set(WORLD, JSON.stringify(world));
  records.set(RUN, JSON.stringify(state));
  const legacy = read();
  assert.equal(legacy.isLegacyV1, true);
  assert.ok((await save(legacy.activeRun!, legacy.world)).ok);
  assert.equal(read().isLegacyV1, false);
  assert.equal(read().activeRunId, state.runId);
});

test('P0-01 V2 无活动角色的兼容写入口同样要求身份', t => {
  memory(t);
  assert.ok(saveWorldHistory(newSession().world).ok);
  const snap = read();
  assert.equal(saveWorldHistory({ ...snap.world, storageCommitId: undefined }).reason, 'VERSION_CONFLICT');
  assert.equal(read().commitId, snap.commitId);
});

test('P0-01 已有活动角色不得省略 runId 更换身份或通过重开绕过提交 ID', async t => {
  const { snap, records } = await start(t);
  const before = new Map(records);
  assert.equal((await save({ ...snap.activeRun!, runId: undefined }, snap.world)).reason, 'VERSION_CONFLICT');
  assert.equal((await save({ ...snap.activeRun!, storageCommitId: undefined },
    { ...snap.world, storageCommitId: undefined }, { mode: 'RESTART' })).reason, 'VERSION_CONFLICT');
  assert.deepEqual(records, before);
});

function legacy(t: TestContext) {
  const db = memory(t);
  const { state, world } = newSession();
  const dead = finalizeDeathCheck({ ...state, hp: 0 }, world, deathCause, fixedRoll);
  db.records.set(WORLD, JSON.stringify({ ...dead.world, historicalNotoriety: 13 }));
  db.records.set(RUN, '{incomplete');
  return { ...db, dead };
}

function recover(snap: StorageSnapshot) {
  return save(newSession('exiled_hunter', snap.world).state, snap.world, { mode: 'RECOVER_NEW_RUN' });
}

function title(snapshot: StorageSnapshot) {
  const source = `
    import React from 'react';
    import { renderToStaticMarkup } from 'react-dom/server';
    import { TitleCard } from './src/components/TitleCard.tsx';
    const snapshot = ${JSON.stringify(snapshot)};
    console.log(renderToStaticMarkup(React.createElement(TitleCard, {
      snapshot, world: snapshot.world, lang: 'zh', previewOrigin: ${JSON.stringify(newSession().state.origin)}
    })));
  `;
  return execFileSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', source], { encoding: 'utf8' });
}

test('P0-02 损坏的旧角色须显式恢复，保留历史、遗体、测绘、恶名，升级后不可二次恢复', async t => {
  const { records } = legacy(t);
  const snap = read();
  assert.equal(snap.status, 'MIGRATION_WARNING');
  assert.equal(snap.integrityIssue, 'CORRUPTED_RUN');
  assert.match(title(snap), /保留世界历史·重建角色/);
  const before = new Map(records);
  assert.equal((await save(newSession(undefined, snap.world).state, snap.world)).reason, 'CORRUPTED_STORAGE');
  assert.equal(saveWorldHistory(snap.world).ok, false);
  assert.deepEqual(records, before);
  assert.ok((await recover(snap)).ok);
  const restored = read();
  assert.equal(restored.status, 'OK');
  assert.equal(restored.isLegacyV1, false);
  assert.equal(restored.activeRun?.generation, 2);
  assert.deepEqual(restored.world, { ...snap.world, storageVersion: 1, storageCommitId: restored.commitId });
  assert.equal((await recover(snap)).ok, false);
  assert.equal((await recover(restored)).ok, false);
  assert.equal(read().commitId, restored.commitId);
});

test('P0-02 已登记终局的前代残留角色可显式替换，绝不复活前代', async t => {
  const { records, dead } = legacy(t);
  records.set(RUN, JSON.stringify(dead.state));
  const snap = read();
  assert.equal(snap.integrityIssue, 'INCONSISTENT_LEGACY');
  assert.ok((await recover(snap)).ok);
  assert.equal(read().activeRun?.generation, 2);
  assert.equal(read().world.pastRuns.length, 1);
});

test('P0-02 无法判定先后的旧档不提供恢复，保留原始记录', async t => {
  const { records } = legacy(t);
  records.set(RUN, JSON.stringify({ ...newSession().state, generation: 3 }));
  const snap = read();
  assert.equal(snap.integrityIssue, 'INCONSISTENT_LEGACY');
  const html = title(snap);
  assert.doesNotMatch(html, /保留世界历史·重建角色/);
  assert.match(html, /保留原始数据/);
  const before = new Map(records);
  assert.equal((await recover(snap)).ok, false);
  assert.deepEqual(records, before);
});

test('P0-02 正常 V2 禁止借恢复模式覆盖角色', async t => {
  const { records, snap } = await start(t);
  const before = new Map(records);
  assert.equal((await recover(snap)).ok, false);
  assert.deepEqual(records, before);
});

test('P0-02 损坏世界、未锚定角色、混合信封与未登记终局保留原件', async t => {
  const { records } = legacy(t);
  const world = records.get(WORLD)!;
  for (const [w, r] of [
    ['{', '{}'], [null, '{}'], [world, '{"schemaVersion":2}'],
    [world, '{"phase":"GAME_OVER","generation":2}'],
    [JSON.stringify({ ...JSON.parse(world), worldFlags: ['unverified'] }), '{'],
  ] as const) {
    if (w === null) records.delete(WORLD);
    else records.set(WORLD, w);
    records.set(RUN, r);
    const before = new Map(records);
    const snap = read();
    assert.equal(canRecoverIntoWorld(snap), false);
    assert.equal((await recover(snap)).ok, false);
    assert.deepEqual(records, before);
  }
});

test('P0-02 V2 缺失角色须确认，兼容清除入口不能绕过，失败后可原样重试', async t => {
  const { records, faults } = await start(t);
  records.delete(RUN);
  const before = new Map(records);
  const broken = read();
  assert.ok(canRecoverIntoWorld(broken));
  assert.equal(clearActiveRun().ok, false);
  faults.add(WORLD);
  assert.equal((await recover(broken)).reason, 'WRITE_FAILED');
  assert.deepEqual(records, before);
  faults.clear();
  assert.ok((await recover(broken)).ok);
  assert.notEqual(read().activeRunId, broken.activeRunId);
});

test('P0-02 拒绝在恢复时夹带世界改动，重建确认也不能越过其他标签页', async t => {
  const { records } = legacy(t);
  const before = new Map(records);
  const snap = read();
  snap.world.historicalNotoriety = 0;
  assert.equal((await recover(snap)).reason, 'INVALID_STATE');
  assert.deepEqual(records, before);
  records.set(RUN, '{other-tab');
  const reset = await resetWorldHistoryAsync({ forceRebuild: true, confirmedSnapshot: snap });
  assert.equal(reset.reason, 'VERSION_CONFLICT');
  assert.equal(records.get(RUN), '{other-tab');
  assert.equal(records.get(WORLD), before.get(WORLD));
});

test('P0-02 准备后他页替换记录，不覆盖新世界也不回滚他页 RUN', async t => {
  const { records } = legacy(t);
  const snap = read();
  const other = newSession();
  const otherWorld = JSON.stringify(other.world);
  const otherRun = JSON.stringify(other.state);
  const result = await save(newSession(undefined, snap.world).state, snap.world, {
    mode: 'RECOVER_NEW_RUN',
    debugHooks: { afterRunPrepare() {
      records.set(WORLD, otherWorld);
      records.set(RUN, otherRun);
    } },
  });
  assert.equal(result.reason, 'VERSION_CONFLICT');
  assert.equal(records.get(WORLD), otherWorld);
  assert.equal(records.get(RUN), otherRun);
});

test('P0-02 WORLD 与回滚均失败时保留旧角色原文且不得启用准备槽', async t => {
  const { records, faults } = legacy(t);
  const snap = read();
  const before = new Map(records);
  const result = await save(newSession(undefined, snap.world).state, snap.world, {
    mode: 'RECOVER_NEW_RUN',
    debugHooks: { afterRunPrepare() { faults.add(WORLD); faults.add(RUN); } },
  });
  assert.equal(result.reason, 'VERIFY_UNCERTAIN');
  assert.equal(records.get(WORLD), before.get(WORLD));
  assert.equal(JSON.parse(records.get(RUN)!).legacyRunBackup, before.get(RUN));
  assert.equal(read().activeRun, null);
  assert.equal(canRecoverIntoWorld(read()), false);
});

for (const key of [WORLD, RUN]) {
  test('P0-02 确认期间同版本原文被替换时拒绝提交 ' + key, async t => {
    const { records } = legacy(t);
    const snap = read();
    records.set(key, records.get(key)! + ' ');
    const before = new Map(records);
    assert.equal((await recover(snap)).reason, 'VERSION_CONFLICT');
    assert.deepEqual(records, before);
  });

  test('P0-02 恢复写入失败逐字节回滚并允许重试 ' + key, async t => {
    const { records, faults } = legacy(t);
    const snap = read();
    const before = new Map(records);
    faults.add(key);
    const result = await recover(snap);
    assert.equal(result.reason, 'WRITE_FAILED');
    assert.equal(result.failedTarget, key === RUN ? 'run' : 'world');
    assert.deepEqual(records, before);
    faults.clear();
    assert.ok((await recover(read())).ok);
    assert.equal(read().activeRun?.generation, 2);
  });
}
