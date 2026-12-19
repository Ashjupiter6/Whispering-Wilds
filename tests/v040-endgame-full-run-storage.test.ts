import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { createCombatState } from '../src/game/combat.ts';
import {
  PARCHMENT_RELAY_MAX_STACKS,
  RIFT_MAP_UNLOCKED_WORLD_FLAG,
  WILDS_HEART_SLAIN_WORLD_FLAG,
} from '../src/game/config.ts';
import { MAP_NODES } from '../src/game/data/map.ts';
import {
  finalizeDeathCheck,
  grantItemToState,
  performCombatAttack,
  resolveEventChoice,
} from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import { evaluateEventEligibility } from '../src/game/events/conditions.ts';
import { GAME_EVENTS_MAP } from '../src/game/events/registry.ts';
import { getClaimableEarlyCheckoutGen } from '../src/game/events/worldRelations.ts';
import {
  commitRunAndWorldAsync,
  loadStorageSnapshotAsync,
  resetMemoryStorageForTests,
  validateWorldHistory,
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
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
      clear: () => store.clear(),
    },
  });
  t.after(() => {
    resetMemoryStorageForTests();
    if (prev) Object.defineProperty(globalThis, 'localStorage', prev);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
}

function beatFinalBoss(state: GameState, world: WorldHistory): { state: GameState; world: WorldHistory } {
  const c1 = createCombatState('boss_wilds_heart_form1', { ...state, currentNodeId: 'wilds_core', hp: 80, stamina: 90 });
  const p2 = performCombatAttack(
    { ...c1.nextState, combat: { ...c1.combat, enemyHp: 1 } },
    world,
    fixedRoll
  );
  const done = performCombatAttack(
    { ...p2.state, combat: { ...p2.state.combat!, enemyHp: 1 } },
    p2.world,
    fixedRoll
  );
  assert.equal(done.state.combat, null);
  return { state: done.state, world: done.world };
}

test('V0.4.0 完整终局路径：覆盖全部 6 条胜利结局（含双形态 BOSS 战后的 4 条声誉归宿）', () => {
  const endingCases: Array<{
    choiceId: string;
    expectedEnding: EndingType;
    needsBoss: boolean;
    setup: (s: GameState) => GameState;
  }> = [
    {
      choiceId: 'ignite_rescue_beacon',
      expectedEnding: 'VICTORY_BEACON',
      needsBoss: false,
      setup: (s) => s,
    },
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
    {
      choiceId: 'ending_ashen_loner',
      expectedEnding: 'VICTORY_ASHEN_LONER',
      needsBoss: true,
      setup: (s) => s,
    },
  ];

  for (const tc of endingCases) {
    const { state: base, world: w0 } = newSession('exiled_hunter');
    let st = tc.setup({ ...base, currentNodeId: 'wilds_core', stamina: 90 });
    let w = w0;
    if (tc.needsBoss) {
      const won = beatFinalBoss(st, w);
      st = won.state;
      w = won.world;
    }
    st = enterEvent({ ...st, currentEventId: 'main_wilds_core_finale' }, 'main_wilds_core_finale', {
      reason: 'encounter',
    });
    const res = resolveEventChoice(st, w, tc.choiceId, fixedRoll);
    assert.equal(res.error, undefined, `${tc.choiceId} 执行失败`);
    assert.equal(res.state.ending, tc.expectedEnding, `${tc.choiceId} 应触发 ${tc.expectedEnding}`);
  }
});

test('V0.4.0 渡鸦「提前结账」跨周目闭环：前代签约死亡 -> 下代一次性领包 -> 不可重复领取', () => {
  const g1 = newSession('exiled_hunter');
  let s1: GameState = { ...g1.state, sanity: 20, currentEventId: 'event_b2_raven_treetop_obituary' };
  s1 = enterEvent(s1, 'event_b2_raven_treetop_obituary', { reason: 'encounter' });
  const signed = resolveEventChoice(s1, g1.world, 'e13_sign_early_checkout_low_sanity', fixedRoll);
  assert.equal(signed.error, undefined);

  // 第 1 代死亡
  const dead1 = finalizeDeathCheck({ ...signed.state, hp: 0 }, signed.world, deathCause, fixedRoll);
  const g2 = newSession('exiled_hunter', dead1.world);
  assert.equal(getClaimableEarlyCheckoutGen(g2.world, g2.state.generation), 1);

  const claimEv = GAME_EVENTS_MAP.v040_endgame_raven_early_checkout_claim;
  assert.ok(claimEv);
  assert.equal(
    evaluateEventEligibility(claimEv, { ...g2.state, currentNodeId: 'pine_trail' }, g2.world, MAP_NODES.pine_trail),
    true
  );

  // 第 2 代领取包裹
  const s2 = enterEvent({ ...g2.state, currentNodeId: 'pine_trail' }, claimEv.id, { reason: 'encounter' });
  const claimed = resolveEventChoice(s2, g2.world, 'v040_claim_early_checkout_parcel', fixedRoll);
  assert.equal(claimed.error, undefined);
  assert.equal(claimed.state.gold, g2.state.gold + 16);
  assert.ok(claimed.state.inventory.some((i) => i.itemId === 'pine_torch'));
  assert.ok(claimed.state.inventory.some((i) => i.itemId === 'cooked_meat'));
  assert.equal(getClaimableEarlyCheckoutGen(claimed.world, g2.state.generation), null, '领取后不可重复兑现');
});

test('V0.4.0 存档迁移与跨周目持久化：终局旗标、终局武器与羊皮卷叠层 V2 读写往返及越界拦截', async (t) => {
  installIsolatedStorage(t);

  const { state: base, world: w0 } = newSession('exiled_hunter');
  let st = grantItemToState({ ...base, currentNodeId: 'howling_ridge', hp: 80, gold: 40, stamina: 80 }, 'life_blade', 1, fixedRoll).state;
  st = grantItemToState(st, 'obituary_slip', 1, fixedRoll).state;

  // 真实通过风脊龙吼碑事件获取 RIFT_MAP_UNLOCKED_WORLD_FLAG（携带合法 worldEventClaims 凭据）
  const steleState = enterEvent(st, 'v040_endgame_dragon_roar_stele', { reason: 'encounter' });
  const steleRes = resolveEventChoice(steleState, w0, 'v040_learn_dragon_roar_direct', fixedRoll);
  assert.equal(steleRes.error, undefined);

  const fought = beatFinalBoss({ ...steleRes.state, currentNodeId: 'wilds_core' }, steleRes.world);
  const nextWorld: WorldHistory = {
    ...fought.world,
    parchmentRelayCount: 2,
  };

  const saved = await commitRunAndWorldAsync(fought.state, nextWorld);
  assert.equal(saved.ok, true);
  const loaded = await loadStorageSnapshotAsync();
  assert.equal(loaded.status, 'OK');
  assert.ok(loaded.world?.worldFlags.includes(WILDS_HEART_SLAIN_WORLD_FLAG));
  assert.ok(loaded.world?.worldFlags.includes(RIFT_MAP_UNLOCKED_WORLD_FLAG));
  assert.equal(loaded.world?.parchmentRelayCount, 2);
  assert.ok(loaded.activeRun?.inventory.some((i) => i.itemId === 'life_blade'));
  assert.ok(loaded.activeRun?.inventory.some((i) => i.itemId === 'obituary_slip'));

  // 异常非法字段校验（负数羊皮卷叠层应被拦截）
  assert.equal(
    validateWorldHistory({ ...nextWorld, parchmentRelayCount: -1 }),
    false
  );
  assert.ok(PARCHMENT_RELAY_MAX_STACKS >= 2);
  assert.equal(validateWorldHistory(nextWorld), true);
});
