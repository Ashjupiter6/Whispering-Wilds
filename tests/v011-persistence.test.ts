import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { createCombatState } from '../src/game/combat.ts';
import {
  finalizeDeathCheck,
  grantItemToState,
  performCombatAttack,
  persistRunAndWorld,
  resolveEventChoice,
  selectNextEventForNode,
  useFlowerItem,
} from '../src/game/engine.ts';
import { loadActiveRun, loadWorldHistory } from '../src/game/storage.ts';
import { countItem, deathCause, fixedRoll, move, newSession, verify, type Session } from './v011-fixtures.ts';

function installMemoryStorage(context: TestContext) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const records = new Map<string, string>();
  let blockedKey: string | undefined;
  let failures = 0;
  function guard(key: string) {
    if (key === blockedKey) {
      failures++;
      throw new DOMException('模拟存档失败', 'QuotaExceededError');
    }
  }
  const storage = {
    getItem: (key: string) => records.get(key) ?? null,
    setItem(key: string, value: string) {
      guard(key);
      records.set(key, value);
    },
    removeItem(key: string) {
      guard(key);
      records.delete(key);
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  context.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  return function saveWithFailure(session: Session, target: 'world' | 'run') {
    blockedKey = `whispering_wilds_${target}_v01`;
    try {
      persistRunAndWorld(session.state, session.world);
    } finally {
      blockedKey = undefined;
    }
    assert.ok(failures > 0, '必须实际命中存档故障，不能跳过故障路径');
  };
}

function reload(): Session {
  const state = loadActiveRun();
  assert.ok(state, '应能读回活动角色');
  return { state, world: loadWorldHistory() };
}

function die({ state, world }: Session): Session {
  const result = finalizeDeathCheck({ ...state, hp: 0 }, world, deathCause, fixedRoll);
  assert.equal(result.state.ending, 'DEATH_NORMAL');
  return result;
}

function findHunterCorpse(): Session {
  const hunter = move(newSession(), 'pine_trail');
  const spear = hunter.state.inventory.find((item) => item.itemId === 'hunter_spear');
  assert.ok(spear);
  hunter.state.inventory = [{ ...spear, durability: 1, enhanceLevel: 2 }];
  const dead = die(hunter);
  persistRunAndWorld(dead.state, dead.world);
  assert.equal(loadActiveRun(), null);
  const found = move(newSession('amnesiac_scholar', loadWorldHistory()), 'pine_trail');
  assert.equal(found.state.generation, 2);
  assert.equal(found.state.currentEventId, 'history_unknown_corpse');
  assert.equal(countItem(found.state, 'hunter_spear'), 0);
  assert.equal(found.world.corpses[0].looted, false);
  return found;
}

function loot({ state, world }: Session): Session {
  const result = resolveEventChoice(state, world, 'loot_corpse_pack', fixedRoll);
  assert.equal(result.error, undefined);
  assert.equal(result.world.corpses[0].looted, true);
  return result;
}

for (const target of ['world', 'run'] as const) {
  const scenario = target === 'world' ? 'C-03a 世界写入失败不能复制遗物' : 'C-03b 角色写入失败不能丢失遗物';
  test(scenario, (context) => {
    const saveWithFailure = installMemoryStorage(context);
    const found = findHunterCorpse();
    persistRunAndWorld(found.state, found.world);
    const first = loot(reload());
    assert.equal(countItem(first.state, 'hunter_spear'), 1);
    saveWithFailure(first, target);

    const loaded = reload();
    const copies = countItem(loaded.state, 'hunter_spear');
    const looted = loaded.world.corpses[0].looted;
    context.diagnostic(`故障后重载：猎矛 ${copies} 件，已搜刮=${looted}`);
    const returned = move(move(loaded, 'camp_edge'), 'pine_trail');
    const retried = returned.state.currentEventId === 'history_unknown_corpse' ? loot(returned) : returned;
    persistRunAndWorld(retried.state, retried.world);
    const final = reload();
    verify(context, {
      initial: '第 2 代学者已在遗体前存档，唯一遗物是 1 件猎矛',
      action: `搜刮时阻止 ${target} 写入，重载并折返，若可搜刮则重试，再存读一次`,
      expected: { consistent: true, copiesAfterRetry: 1, looted: true, sameCorpse: true },
      actual: {
        consistent: copies === Number(looted),
        copiesAfterRetry: countItem(final.state, 'hunter_spear'),
        looted: final.world.corpses[0].looted,
        sameCorpse: final.world.corpses[0].id === found.world.corpses[0].id,
      },
    });
  });
}

test('C-03c 死亡时删除旧存档失败，不能恢复上一代角色', (context) => {
  const saveWithFailure = installMemoryStorage(context);
  const first = newSession();
  persistRunAndWorld(first.state, first.world);
  saveWithFailure(die(reload()), 'run');
  const world = loadWorldHistory();
  verify(context, {
    initial: '第一代猎手有可继续的活动存档',
    action: '死亡时模拟删除角色存档失败，再加载世界及活动角色',
    expected: { generation: 2, corpses: 1, resumableGeneration: null },
    actual: {
      generation: world.generation, corpses: world.corpses.length,
      resumableGeneration: loadActiveRun()?.generation ?? null,
    },
  });
});

for (const startedNext of [false, true]) {
  const scenario = startedNext ? 'C-04b 旧标签页不能覆盖新角色' : 'C-04a 旧标签页不能复活死者';
  test(scenario, (context) => {
    installMemoryStorage(context);
    const first = newSession();
    persistRunAndWorld(first.state, first.world);
    const tabA = reload();
    const tabB = reload();
    const dead = die(tabA);
    persistRunAndWorld(dead.state, dead.world);
    assert.equal(loadActiveRun(), null);
    if (startedNext) {
      const scholar = newSession('amnesiac_scholar', loadWorldHistory());
      persistRunAndWorld(scholar.state, scholar.world);
      assert.equal(reload().state.generation, 2);
    }
    const stale = move(tabB, 'pine_trail');
    persistRunAndWorld(stale.state, stale.world);
    const world = loadWorldHistory();
    const active = loadActiveRun();
    verify(context, {
      initial: '两个标签页各自读取第一代猎手的存档快照',
      action: `A 完成死亡结算${startedNext ? '并开始第二代学者' : ''}，B 继续移动并自动保存`,
      expected: {
        generation: 2, runs: 1, corpsePreserved: true,
        active: startedNext ? [2, 'amnesiac_scholar', 'camp_edge'] : null,
      },
      actual: {
        generation: world.generation, runs: world.pastRuns.length,
        corpsePreserved: world.corpses.length === 1 && world.corpses[0].id === dead.world.corpses[0].id,
        active: active ? [active.generation, active.origin.id, active.currentNodeId] : null,
      },
    });
  });
}

test('C-03d 正常保存后继承已搜刮状态，折返不复制遗物', (context) => {
  installMemoryStorage(context);
  const found = findHunterCorpse();
  const claimed = loot(found);
  persistRunAndWorld(claimed.state, claimed.world);
  const returned = move(move(reload(), 'camp_edge'), 'pine_trail');
  verify(context, {
    initial: '第一代猎手遗留 1 件猎矛，第二代学者未持有猎矛',
    action: '搜刮后正常保存、重载并折返到同一节点',
    expected: { sameCorpse: true, looted: true, copies: 1, repeated: false },
    actual: {
      sameCorpse: returned.world.corpses[0].id === found.world.corpses[0].id,
      looted: returned.world.corpses[0].looted,
      copies: countItem(returned.state, 'hunter_spear'),
      repeated: returned.state.currentEventId === 'history_unknown_corpse',
    },
  });
});

test('H-08 遗体中的装备应保留原耐久和强化等级', (context) => {
  installMemoryStorage(context);
  const claimed = loot(findHunterCorpse());
  const spear = claimed.state.inventory.find((item) => item.itemId === 'hunter_spear');
  assert.ok(spear);
  verify(context, {
    initial: '猎手死亡时仅有耐久 1、强化 2 的猎矛',
    action: '学者加载下一代世界并取走遗物',
    expected: { durability: 1, enhanceLevel: 2 },
    actual: { durability: spear.durability, enhanceLevel: spear.enhanceLevel },
  });
});

test('C-04c 唯一 NPC 死亡跨代保留，普通和玫瑰遭遇都不能复活', (context) => {
  installMemoryStorage(context);
  const { state, world } = move(newSession(), 'pine_trail');
  const fight = createCombatState('enemy_npc_marrow', state);
  const won = performCombatAttack({
    ...fight.nextState, combat: { ...fight.combat, enemyHp: 1 },
  }, world, fixedRoll);
  assert.equal(won.state.combat, null);
  assert.ok(won.world.slainUniqueNpcIds.includes('marrow'));
  const dead = die(won);
  persistRunAndWorld(dead.state, dead.world);
  const heir = newSession('amnesiac_scholar', loadWorldHistory());
  const supplied = grantItemToState(heir.state, 'rose', 1, fixedRoll).state;
  const rose = useFlowerItem(supplied, heir.world, 'rose', fixedRoll);
  assert.ok(rose.state.flowerLanguage.oneShot.replaceNextActionWithFriendlyNpc);
  const encounters = (history: Session['world']) => [
    selectNextEventForNode(heir.state, history, 'camp_edge', () => 0.55).eventId,
    selectNextEventForNode(rose.state, history, 'camp_edge', fixedRoll).eventId,
  ];
  const merchant = 'npc_marrow_encounter';
  assert.deepEqual(encounters({ ...heir.world, slainUniqueNpcIds: [] }), [merchant, merchant]);
  verify(context, {
    initial: '第一代猎手击杀唯一 NPC 马罗后死亡；对照组两种遭遇均命中马罗',
    action: '重载世界，第二代学者分别抽取普通事件和玫瑰事件',
    expected: { generation: 2, slain: ['marrow'], reappeared: [false, false], personalAura: [] },
    actual: {
      generation: heir.state.generation, slain: heir.world.slainUniqueNpcIds,
      reappeared: encounters(heir.world).map((eventId) => eventId === merchant),
      personalAura: heir.state.killingAuraRaces,
    },
  });
});
