import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { APP_VERSION, APP_VERSION_LABEL } from '../src/game/config.ts';
import { CRAFT_RECIPES, ITEMS_CATALOG } from '../src/game/data/items.ts';
import { ENEMIES_CATALOG } from '../src/game/data/npcs.ts';
import { CHARACTER_ORIGINS } from '../src/game/data/origins.ts';
import { SPELLS_CATALOG } from '../src/game/data/spells.ts';
import { createNewRun, resolveEventChoice } from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import { GAME_EVENTS, validateEventRegistry } from '../src/game/events/registry.ts';
import {
  commitRunAndWorldAsync,
  loadStorageSnapshotAsync,
  resetMemoryStorageForTests,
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
}

test('DEF-002：APP_VERSION 与双语版本标签已同步更新为 V0.5.1', () => {
  assert.equal(APP_VERSION, 'V0.5.1');
  assert.equal(APP_VERSION_LABEL.zh, 'V0.5.1 荒野手札');
  assert.equal(APP_VERSION_LABEL.en, 'V0.5.1 Edition');
});

test('V0.4.0 RC1 全目录与事件注册表完整性门禁', () => {
  assert.deepEqual(validateEventRegistry(), [], '事件注册表校验必须返回空数组');
  assert.equal(Object.keys(ITEMS_CATALOG).length, 106, '物品总数应为 106');
  assert.equal(CRAFT_RECIPES.length, 30, '统一制作配方总数应为 30');
  assert.equal(Object.keys(SPELLS_CATALOG).length, 20, '法术总数应为 20');
  assert.equal(Object.keys(ENEMIES_CATALOG).length, 31, '敌人与 BOSS 总数应为 31');
  assert.equal(GAME_EVENTS.length, 192, '事件总数应为 192');

  let totalChoices = 0;
  let pendingTags = 0;
  for (const ev of GAME_EVENTS) {
    totalChoices += ev.choices.length;
    for (const ch of ev.choices) {
      if (ch.pendingFeatureTag) pendingTags += 1;
    }
  }
  assert.equal(totalChoices, 560, '事件选项总数应为 560');
  assert.equal(pendingTags, 0, '剩余隔离 pendingFeatureTag 必须为 0');
});

test('DEF-004：结局后回到第 2 代 TITLE 自由切换出身并开启新周目，完整保留跨周目世界历史', async (t) => {
  installIsolatedStorage(t);

  const { state: base, world: w0 } = newSession('exiled_hunter');
  const prepared = enterEvent(
    {
      ...base,
      currentNodeId: 'wilds_core',
      stamina: 90,
      currentEventId: 'main_wilds_core_finale',
    },
    'main_wilds_core_finale',
    { reason: 'encounter' }
  );
  const wPrepared = {
    ...w0,
    chartedNodes: {
      ...w0.chartedNodes,
      pine_trail: { discoveredAtGen: 1, note: { zh: '松林古道已测绘', en: 'Pine Trail charted' } },
      wilds_core: { discoveredAtGen: 1, note: { zh: '荒野核心已测绘', en: 'Wilds Core charted' } },
    },
  };
  const c1 = await commitRunAndWorldAsync(prepared, wPrepared);
  assert.equal(c1.ok, true);

  // 触发 VICTORY_BEACON 结局并持久化
  const s1 = {
    ...prepared,
    runId: c1.latestSnapshot?.activeRunId ?? prepared.runId,
    storageVersion: c1.version,
    storageCommitId: c1.commitId ?? undefined,
  };
  const w1 = {
    ...wPrepared,
    storageVersion: c1.version,
    storageCommitId: c1.commitId ?? undefined,
  };
  const ended = resolveEventChoice(s1, w1, 'ignite_rescue_beacon', fixedRoll);
  assert.equal(ended.error, undefined);
  assert.equal(ended.state.phase, 'VICTORY');
  const cEnd = await commitRunAndWorldAsync(ended.state, ended.world);
  assert.equal(cEnd.ok, true);

  // 模拟结局页点击「继承世界历史·第 2 代启程」：读回最新世界快照并进入 TITLE 选出身态
  const afterEndSnap = await loadStorageSnapshotAsync();
  assert.equal(afterEndSnap.status, 'OK');
  assert.equal(afterEndSnap.hasActiveRunFlag, false);
  assert.equal(afterEndSnap.world.generation, 2);
  assert.ok(afterEndSnap.world.chartedNodes.wilds_core);
  assert.equal(afterEndSnap.world.pastRuns.length, 1);

  // 玩家在 TITLE 切换为任意其他出身（例如第 2 个出身），然后点击踏入荒野开启第 2 代
  const chosenOrigin = CHARACTER_ORIGINS[1];
  const titlePreview = createNewRun(afterEndSnap.world, chosenOrigin.id, 'TITLE', fixedRoll);
  assert.equal(titlePreview.phase, 'TITLE');
  assert.equal(titlePreview.generation, 2);
  assert.equal(titlePreview.origin.id, chosenOrigin.id);

  const gen2Run = createNewRun(afterEndSnap.world, chosenOrigin.id, 'PLAYING', fixedRoll);
  const cGen2 = await commitRunAndWorldAsync(gen2Run, afterEndSnap.world);
  assert.equal(cGen2.ok, true);

  const gen2Snap = await loadStorageSnapshotAsync();
  assert.equal(gen2Snap.status, 'OK');
  assert.equal(gen2Snap.hasActiveRunFlag, true);
  assert.equal(gen2Snap.activeRun?.generation, 2);
  assert.equal(gen2Snap.activeRun?.origin.id, chosenOrigin.id);
  assert.ok(gen2Snap.world.chartedNodes.wilds_core, '跨代已测绘节点必须保留');
  assert.equal(gen2Snap.world.pastRuns.length, 1, '前代编年史记录必须保留');
});
