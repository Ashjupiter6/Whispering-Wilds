import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildNpcTradeSession } from '../src/game/data/npcs.ts';
import {
  closeTradeSession, finalizeDeathCheck, moveToMapNode, performCombatAttack,
  persistRunAndWorldAsync, resolveEventChoice,
} from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import { evaluateChoiceAvailability, getVisibleEventChoices } from '../src/game/events/conditions.ts';
import { GAME_EVENTS_MAP, getChoiceById, validateEventRegistry } from '../src/game/events/registry.ts';
import {
  applyCaravanRelationAction, getConsumableCaravanDiscountGen, getWorldRelations, isCaravanWanted,
} from '../src/game/events/worldRelations.ts';
import { loadStorageSnapshotAsync, resetMemoryStorageForTests } from '../src/game/storage.ts';
import { deathCause, fixedRoll, newSession, type Session } from './v011-fixtures.ts';

const peddler = 'npc_wanderer_peddler';
const proxy = 'wanderer_clear_wanted';
const ledger = 'v3_npc_marrow_midnight_ledger';
const direct = 'v3_npc_marrow_clear_wanted';

function encounter({ state, world }: Session, eventId: string, gold: number) {
  return enterEvent({ ...state, gold, currentNodeId: eventId === ledger ? 'bone_cairn' : 'pine_trail' },
    eventId, { reason: 'encounter' });
}

function wanted(dead = true): Session {
  const { state, world } = newSession();
  const marked = applyCaravanRelationAction(world, 'trigger_wanted', 1).world;
  return { state, world: dead ? { ...marked, slainUniqueNpcIds: ['marrow'] } : marked };
}

// 从同一初态枚举固定掷点，走真实移动、筛选和权重抽取，不替换候选池。
function findEncounter({ state, world }: Session, node: string, eventId: string): Session {
  for (let i = 0; i < 100; i++) {
    const result = moveToMapNode(state, world, node, () => i / 100);
    assert.equal(result.error, undefined);
    if (result.state.currentEventId === eventId) return result;
  }
  assert.fail(node + ' 不可达 ' + eventId);
}

function killMarrow() {
  const met = findEncounter(newSession(), 'pine_trail', 'npc_marrow_encounter');
  const fight = resolveEventChoice(met.state, met.world, 'extort_marrow', fixedRoll);
  const combat = fight.state.combat;
  assert.ok(combat?.initiatedByPlayerAssault);
  const won = performCombatAttack({ ...fight.state, combat: { ...combat, enemyHp: 1 } }, fight.world, fixedRoll);
  assert.ok(won.world.slainUniqueNpcIds.includes('marrow'));
  assert.ok(isCaravanWanted(won.world));
  return won;
}

function assertBlocked({ state, world }: Session, choiceId: string) {
  const result = resolveEventChoice(state, world, choiceId, () => assert.fail('无效提交不应抽取随机数'));
  assert.equal(result.state, state);
  assert.equal(result.world, world);
  return result.error;
}

test('马罗生死与通缉四态决定销账入口，过期账本、无世界或仅有本局记录均不可绕过', () => {
  for (const dead of [false, true]) for (const active of [false, true]) {
    const session = wanted(dead);
    const world = active ? session.world : applyCaravanRelationAction(session.world, 'clear_wanted', 1).world;
    for (const [eventId, choiceId] of [[ledger, direct], [peddler, proxy]]) {
      const state = encounter(session, eventId, 100);
      const show = active && (dead === (eventId === peddler));
      const visible = getVisibleEventChoices(GAME_EVENTS_MAP[eventId], state, world);
      assert.equal(visible.some(c => c.choice.id === choiceId), show);
      if (!show) assertBlocked({ state, world }, choiceId);
      const choice = getChoiceById(eventId, choiceId);
      assert.ok(choice);
      assert.equal(evaluateChoiceAvailability(choice, state).visible, false);
    }
  }
  const session = wanted(false);
  for (const [eventId, choiceId] of [[ledger, direct], [peddler, proxy]]) {
    const state = { ...encounter(session, eventId, 100), slainNpcIdsThisRun: ['marrow'] };
    assertBlocked({ state, world: session.world }, choiceId);
  }
});

test('主动袭杀马罗后同代仍能遇见行商，拒绝交易后可独立代办销账', () => {
  const met = findEncounter(killMarrow(), 'hunter_cabin', peddler);
  assert.ok(met.state.gold >= 42);
  const refused = resolveEventChoice(met.state, met.world, 'trade_wanderer', fixedRoll);
  assert.match(refused.state.trade?.refusedReason?.zh ?? '', /杀戮气息/);
  const state = closeTradeSession(refused.state);
  const option = getVisibleEventChoices(GAME_EVENTS_MAP[peddler], state, refused.world)
    .find(entry => entry.choice.id === proxy);
  assert.ok(option);
  assert.equal(option.availability.disabledReason, undefined);
  for (const lang of ['zh', 'en'] as const) {
    assert.match(option.choice.label[lang], /42/);
    assert.match(option.choice.hint?.[lang] ?? '', /42/);
  }
  const paid = resolveEventChoice(state, refused.world, proxy, fixedRoll);
  assert.equal(paid.error, undefined);
  assert.equal(paid.state.gold, state.gold - 42);
  assert.match(paid.state.lastOutcome?.narrative.zh ?? '', /通缉/);
  assert.match(paid.state.lastOutcome?.narrative.en ?? '', /Caravan Wanted/);
  assert.equal(isCaravanWanted(paid.world), false);
  assert.deepEqual(paid.world.slainUniqueNpcIds, ['marrow']);
  assert.deepEqual(paid.state.killingAuraRaces, state.killingAuraRaces);
  assert.deepEqual(paid.state.factionReputations, state.factionReputations);
});

for (const [eventId, choiceId, cost] of [[ledger, direct, 28], [peddler, proxy, 42]] as const) {
  test('销账费用边界 ' + cost + ' 金币，差一时无副作用，足额仅扣一次', () => {
    const session = wanted(eventId === peddler);
    const short = encounter(session, eventId, cost - 1);
    const error = assertBlocked({ state: short, world: session.world }, choiceId);
    assert.deepEqual(error, { zh: '需要 ' + cost + ' 金币', en: 'Need ' + cost + ' Gold' });
    const state = { ...short, gold: cost };
    const paid = resolveEventChoice(state, session.world, choiceId, fixedRoll);
    assert.equal(paid.error, undefined);
    assert.equal(paid.state.gold, 0);
    assert.equal(getWorldRelations(paid.world).caravan.clearedWantedSeq, 1);
    assert.equal(paid.state.factionReputations.wanderers, state.factionReputations.wanderers + (cost === 28 ? 6 : 0));
    if (cost === 28) assert.ok(paid.state.worldMemory.some(m => m.flag === 'v3_m_cleared_caravan_wanted'));
    assertBlocked({ state: { ...state, gold: 150 }, world: paid.world }, choiceId);
  });
}

test('商队双倍价、友好折扣、戒备加价和跨代首件折扣不影响 42 金币代办费', () => {
  const first = wanted();
  const discount = applyCaravanRelationAction(first.world, 'grant_discount', 1).world;
  const { world } = finalizeDeathCheck({ ...first.state, hp: 0 }, discount, deathCause, fixedRoll);
  const session = newSession('exiled_hunter', world);
  assert.equal(session.state.generation, 2);
  const prices = new Set<number>();
  for (const rep of [-5, 0, 30]) {
    const base = encounter(session, peddler, 120);
    const state = { ...base, factionReputations: { ...base.factionReputations, wanderers: rep } };
    const trade = buildNpcTradeSession('wanderer_peddler', state, world);
    assert.equal(trade.caravanWantedSurcharge, true);
    prices.add(trade.offers[0].price);
    const result = resolveEventChoice(state, world, proxy, fixedRoll);
    assert.equal(result.state.gold, 78);
    assert.equal(getConsumableCaravanDiscountGen(result.world, 2), 1);
    assert.equal(buildNpcTradeSession('wanderer_peddler', result.state, result.world).firstItemDiscountActive, true);
  }
  assert.equal(prices.size, 3);
});

test('马罗永久死亡与通缉跨代读回，重复提交和重复保存不扣款，新通缉可再次独立销账', async t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Reflect.deleteProperty(globalThis, 'localStorage');
  resetMemoryStorageForTests();
  t.after(() => {
    resetMemoryStorageForTests();
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
  });
  const met = findEncounter(killMarrow(), 'hunter_cabin', peddler);
  const dead = finalizeDeathCheck({ ...met.state, hp: 0 }, met.world, deathCause, fixedRoll);
  assert.ok((await persistRunAndWorldAsync(dead.state, dead.world)).ok);
  const next = newSession('exiled_hunter', (await loadStorageSnapshotAsync()).world);
  assert.equal(next.state.generation, 2);
  const again = findEncounter(next, 'pine_trail', peddler);
  assert.ok((await persistRunAndWorldAsync({ ...again.state, gold: 150 }, again.world)).ok);
  const before = await loadStorageSnapshotAsync();
  assert.equal(before.status, 'OK');
  assert.ok(before.activeRun && isCaravanWanted(before.world));
  assert.equal(before.activeRun.currentEventId, peddler);
  const paid = resolveEventChoice(before.activeRun, before.world, proxy, fixedRoll);
  assert.equal(paid.state.gold, 108);
  assertBlocked(paid, proxy);
  let current: Session = paid;
  for (let i = 0; i < 2; i++) {
    assert.ok((await persistRunAndWorldAsync(current.state, current.world)).ok);
    const stale = await persistRunAndWorldAsync(before.activeRun, before.world);
    assert.equal(stale.ok, false);
    assert.equal(stale.reason, 'VERSION_CONFLICT');
    const saved = await loadStorageSnapshotAsync();
    assert.equal(saved.status, 'OK');
    assert.ok(saved.activeRun);
    assert.equal(saved.activeRun.gold, 108);
    current = { state: saved.activeRun, world: saved.world };
    assert.deepEqual(saved.world.slainUniqueNpcIds, ['marrow']);
    assert.equal(isCaravanWanted(saved.world), false);
    assertBlocked({ state: encounter(current, peddler, 108), world: saved.world }, proxy);
  }
  const renewed = applyCaravanRelationAction(current.world, 'trigger_wanted', 2).world;
  const settled = resolveEventChoice(encounter(current, peddler, 108), renewed, proxy, fixedRoll);
  assert.equal(settled.state.gold, 66);
  assert.equal(getWorldRelations(settled.world).caravan.clearedWantedSeq, 2);
  assert.equal(isCaravanWanted(settled.world), false);
});

test('黑浆果只在合法选项中抽取代办，销账后过期请求不能再次扣款或消耗随机状态', () => {
  const session = wanted();
  const base = encounter(session, peddler, 100);
  const state = { ...base, statuses: { ...base.statuses, randomizeNextChoice: true } };
  const legal = getVisibleEventChoices(GAME_EVENTS_MAP[peddler], state, session.world)
    .filter(entry => !entry.availability.disabledReason);
  const index = legal.findIndex(entry => entry.choice.id === proxy);
  assert.ok(index >= 0);
  const paid = resolveEventChoice(state, session.world, 'pass_wanderer', () => (index + 0.5) / legal.length);
  assert.equal(paid.state.gold, 58);
  assert.equal(isCaravanWanted(paid.world), false);
  assert.equal(paid.state.statuses.randomizeNextChoice, false);
  assertBlocked({ state, world: paid.world }, proxy);
  assert.equal(state.statuses.randomizeNextChoice, true);
});

test('注册器拒绝把未知或非唯一 NPC 用作选项的永久死亡条件', () => {
  const event = GAME_EVENTS_MAP[peddler];
  for (const [key, npcId] of [
    ['requiresSlainUniqueNpcIds', 'unknown_npc'],
    ['forbidSlainUniqueNpcIds', 'wanderer_peddler'],
  ] as const) {
    const choice = { ...event.choices[0], condition: { [key]: [npcId] } };
    const errors = validateEventRegistry([{ ...event, choices: [choice] }]);
    assert.ok(errors.some(error => error.includes(choice.id) && error.includes(npcId)));
  }
});
