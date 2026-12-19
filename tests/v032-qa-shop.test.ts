import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buyFromTradeSessionWithWorld as buy, closeTradeSession as close, finalizeDeathCheck, moveToMapNode,
  resolveEventChoice as choose, sellItemToTradeSession as sell,
} from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import { evaluateChoiceAvailability, getVisibleEventChoices } from '../src/game/events/conditions.ts';
import { GAME_EVENTS_MAP } from '../src/game/events/registry.ts';
import { applyCaravanRelationAction, getWorldRelations } from '../src/game/events/worldRelations.ts';
import {
  commitRunAndWorld as save, loadStorageSnapshot, resetMemoryStorageForTests,
} from '../src/game/storage.ts';
import { deathCause, fixedRoll, newSession } from './v011-fixtures.ts';
import type { GameState, WorldHistory } from '../src/game/types.ts';

const shops = [
  ['npc_marrow_encounter', 'open_marrow_trade', 'marrow'],
  ['npc_lin_encounter', 'trade_with_lin', 'lin'],
  ['npc_kael_encounter', 'trade_kael', 'kael'],
  ['npc_nyx_low_sanity', 'trade_nyx', 'nyx'],
  ['npc_wanderer_peddler', 'trade_wanderer', 'wanderer_peddler'],
  ['npc_frost_scout', 'trade_frost_scout', 'frost_scout'],
  ['npc_fungoid_forager', 'trade_fungoid', 'fungoid_forager'],
  ['npc_darkkin_drifter', 'trade_darkkin_drifter', 'darkkin_drifter'],
  ['event_b2_caged_caravan', 'e06_normal_supply_trade', 'wanderer_peddler'],
  ['v3_npc_lin_triage_tent', 'v3_npc_lin_open_trade', 'lin'],
  ['v3_npc_kael_bone_fire', 'v3_npc_kael_trade', 'kael'],
  ['v3_npc_marrow_midnight_ledger', 'v3_npc_marrow_open_shop', 'marrow'],
  ['v3_npc_nyx_mirror_bargain', 'v3_npc_nyx_trade', 'nyx'],
  ['v3_npc_frost_toll_bridge', 'v3_npc_frost_trade', 'frost_scout'],
  ['v3_npc_fungoid_spore_barter', 'v3_npc_fungoid_open_trade', 'fungoid_forager'],
  ['v3_npc_darkkin_whisper_auction', 'v3_npc_darkkin_open_trade', 'darkkin_drifter'],
] as const;
const marrow = 'open_marrow_trade';
const noRoll = () => assert.fail('重新打开交易不应抽取随机数');

function open([eventId, choiceId, npcId]: typeof shops[number] = shops[0], base?: WorldHistory) {
  const { state, world } = newSession('exiled_hunter', base);
  const currentNodeId = GAME_EVENTS_MAP[eventId].trigger?.allowedNodeIds?.[0] ?? 'pine_trail';
  const start = enterEvent({ ...state, currentNodeId, gold: 1000 }, eventId);
  const result = choose(start, world, choiceId, fixedRoll);
  assert.equal(result.error, undefined);
  assert.equal(result.state.trade?.npcId, npcId);
  assert.ok(result.state.trade.offers.length);
  return result;
}

for (const entry of shops) {
  const [eventId, choiceId] = entry;
  test('同次遭遇重复开关不补货、不推进事件或重发奖励 ' + eventId, () => {
    const opened = open(entry);
    const offer = opened.state.trade!.offers[0];
    const bought = buy(opened.state, opened.world, offer.itemId, fixedRoll);
    const world = bought.world!;
    const expected = bought.state.trade!;
    assert.equal(expected.offers[0].stock, offer.stock - 1);
    const before = structuredClone(world);
    let state = bought.state;
    for (let i = 0; i < 3; i++) {
      const old = state.trade!;
      const closed = close(state);
      assert.equal(closed.trade, null);
      const stale = { ...closed, trade: old };
      assert.equal(buy(stale, world, offer.itemId, fixedRoll).state, stale);
      const option = GAME_EVENTS_MAP[eventId].choices.find(c => c.id === choiceId)!;
      assert.deepEqual(evaluateChoiceAvailability(option, closed, world), { visible: true });
      const again = choose(closed, world, choiceId, noRoll);
      assert.equal(again.error, undefined);
      assert.ok(again.state.trade);
      assert.deepEqual(again.state.trade.offers, expected.offers);
      assert.equal(again.state.trade.revision, closed.tradeRevision);
      assert.deepEqual({ ...again.state, trade: null }, closed);
      assert.deepEqual(again.world, before);
      state = again.state;
    }
  });
}

function persist(state: GameState, world: WorldHistory) {
  const result = save(state, world);
  assert.ok(result.ok, result.reason);
  const snapshot = loadStorageSnapshot();
  assert.equal(snapshot.status, 'OK');
  assert.ok(snapshot.activeRun);
  return { state: snapshot.activeRun, world: snapshot.world };
}

test('双信封在开店、关店和售罄时读回，不接受旧标签页及同版本补货', t => {
  resetMemoryStorageForTests();
  t.after(resetMemoryStorageForTests);
  const opened = open();
  const item = opened.state.trade!.offers.find(o => o.stock === 2)!;
  const first = buy(opened.state, opened.world, item.itemId, fixedRoll);
  const a = persist(first.state, first.world!);
  const stock = (state: GameState) => state.trade?.offers.find(o => o.itemId === item.itemId)?.stock;
  assert.equal(stock(a.state), 1);
  const b = persist(close(a.state), a.world);
  assert.equal(b.state.trade, null);
  const stale = buy(a.state, a.world, item.itemId, fixedRoll);
  assert.equal(save(stale.state, stale.world!).reason, 'VERSION_CONFLICT');
  const reopened = choose(b.state, b.world, marrow, noRoll);
  assert.equal(stock(reopened.state), 1);
  const last = buy(reopened.state, reopened.world, item.itemId, fixedRoll);
  const c = persist(close(last.state), last.world!);
  const exhausted = choose(c.state, c.world, marrow, noRoll);
  assert.equal(stock(exhausted.state), 0);
  assert.equal(buy(exhausted.state, c.world, item.itemId, noRoll).state, exhausted.state);
  const replay = { ...c.state, trade: { ...opened.state.trade!, revision: c.state.tradeRevision! } };
  assert.equal(buy(replay, c.world, item.itemId, noRoll).state, replay);
  assert.equal(save(replay, c.world).ok, false);
  const saved = persist(exhausted.state, c.world);
  assert.equal(stock(saved.state), 0);
  const fresh = enterEvent(saved.state, saved.state.currentEventId);
  assert.equal(fresh.trade, null);
  assert.equal(fresh.encounterShop, undefined);
  const injected = { ...fresh, trade: saved.state.trade };
  assert.equal(sell(injected, injected.inventory[0].instanceId, saved.world), injected);
  const next = choose(fresh, saved.world, marrow, fixedRoll);
  assert.equal(stock(next.state), 2);
  assert.equal(next.state.turn, saved.state.turn + 1);
  assert.equal(stock(persist(next.state, next.world).state), 2);
});

test('旧档只有打开的报价时，关店存读后恢复全部 16 个交易入口的余量与选择资格', t => {
  t.after(resetMemoryStorageForTests);
  for (const entry of shops) {
    resetMemoryStorageForTests();
    const a = open(entry);
    const offer = a.state.trade!.offers[0];
    const bought = buy(a.state, a.world, offer.itemId, fixedRoll);
    const legacy = { ...bought.state };
    delete legacy.encounterShop;
    const restored = persist(legacy, bought.world!);
    assert.equal(restored.state.trade?.offers[0].stock, offer.stock - 1);
    const closed = persist(close(restored.state), restored.world);
    const ready = { ...closed.state, statuses: { ...closed.state.statuses, randomizeNextChoice: true } };
    const reopened = choose(ready, closed.world, entry[1], noRoll);
    assert.equal(reopened.state.trade?.offers[0].stock, offer.stock - 1, entry[0]);
    assert.deepEqual({ ...reopened.state, trade: null }, ready);
    assert.equal(reopened.world, closed.world);
  }
});

test('拒绝非法库存、同场撤回限购和擅换入口，显式重开不继承商店', t => {
  resetMemoryStorageForTests();
  t.after(resetMemoryStorageForTests);
  const a = open();
  const offer = a.state.trade!.offers.find(o => o.stock === 2)!;
  const bought = buy(a.state, a.world, offer.itemId, fixedRoll);
  const { state, world } = persist(close(bought.state), bought.world!);
  const shop = state.encounterShop!;
  const withStock = (count: number) => ({
    ...state, encounterShop: { ...shop, remaining: { ...shop.remaining, [offer.itemId]: count } },
  });
  for (const invalid of [-1, 0.5, 3]) assert.equal(save(withStock(invalid), world).reason, 'INVALID_STATE');
  assert.equal(save({ ...state, encounterShop: undefined }, world).reason, 'VERSION_CONFLICT');
  assert.equal(save(withStock(2), world).reason, 'VERSION_CONFLICT');
  assert.equal(save({ ...state, encounterShop: { ...shop, remaining: {} } }, world).reason, 'VERSION_CONFLICT');
  assert.equal(save({ ...state, encounterShop: { ...shop, choiceId: 'trade_with_lin' } }, world).reason, 'INVALID_STATE');
  assert.equal(loadStorageSnapshot().activeRun?.encounterShop?.remaining[offer.itemId], 1);
  const reopened = choose(state, world, marrow, noRoll);
  assert.ok(reopened.state.trade);
  assert.ok(save(reopened.state, world, { mode: 'RESTART', expectedReplacedRunId: state.runId }).ok);
  const restarted = loadStorageSnapshot().activeRun!;
  assert.notEqual(restarted.runId, state.runId);
  assert.equal(restarted.trade, null);
  assert.equal(restarted.encounterShop, undefined);
});

test('折扣只消费一次，出售、黑浆果和重新打开面板不会改变库存或消耗选择', () => {
  const granted = applyCaravanRelationAction(newSession().world, 'grant_discount', 1).world;
  const a = open(shops[0], { ...granted, generation: 2 });
  assert.equal(a.state.trade!.firstItemDiscountActive, true);
  const bought = buy(a.state, a.world, 'pine_torch', fixedRoll);
  const world = bought.world!;
  assert.deepEqual(getWorldRelations(world).caravan.discountConsumedGens, [1]);
  const sold = sell(bought.state, bought.state.inventory.find(i => i.itemId === 'pine_torch')!.instanceId, world);
  const closed = close(sold);
  const state = { ...closed, statuses: { ...closed.statuses, randomizeNextChoice: true } };
  const again = choose(state, world, marrow, noRoll);
  assert.equal(again.state.statuses.randomizeNextChoice, true);
  assert.deepEqual(again.state.trade?.offers, bought.state.trade?.offers);
  assert.ok(!again.state.trade?.firstItemDiscountActive);
  assert.equal(again.world, world);
});

test('失效会话不可复用，同一遭遇仍校验拒商、死亡和报价归属', () => {
  const a = open();
  const closed = close(a.state);
  const killed = { ...a.world, slainUniqueNpcIds: ['marrow'] };
  assert.equal(choose(closed, killed, marrow, noRoll).state, closed);
  const hostile: GameState = { ...closed, killingAuraRaces: ['human'] };
  const refused = choose(hostile, a.world, marrow, noRoll);
  assert.ok(refused.state.trade?.refusedReason);
  assert.deepEqual(refused.state.trade.offers, []);
  assert.equal(refused.state.turn, closed.turn);
  const moved = moveToMapNode(closed, a.world, 'hunter_cabin', fixedRoll);
  assert.equal(moved.state.currentNodeId, 'hunter_cabin');
  const old = { ...moved.state, trade: a.state.trade };
  assert.equal(buy(old, a.world, 'pine_torch', noRoll).state, old);
});

test('限次商队重开不重复增加信任，不解锁其他奖励', () => {
  const a = open(shops[8]);
  assert.equal(getWorldRelations(a.world).caravan.trustCount, 1);
  const closed = close(a.state);
  const option = getVisibleEventChoices(GAME_EVENTS_MAP[shops[8][0]], closed, a.world)
    .find(c => c.choice.id === shops[8][1])!;
  assert.match(option.choice.hint!.zh, /不补货/);
  assert.match(option.choice.hint!.en, /no restock/i);
  assert.doesNotMatch(option.choice.hint!.zh, /\+3/);
  const b = choose(closed, a.world, shops[8][1], noRoll);
  assert.ok(b.state.trade);
  assert.equal(getWorldRelations(b.world).caravan.trustCount, 1);
  assert.deepEqual(b.state.worldMemory, a.state.worldMemory);
  const once = open(shops[11]);
  const wanted = applyCaravanRelationAction(once.world, 'trigger_wanted', 1).world;
  const after = close(once.state);
  assert.equal(choose(after, wanted, 'v3_npc_marrow_clear_wanted', noRoll).state, after);
});

test('重开面板本身不能解困，关店后仍能买到的精力药或烟草才算出路', () => {
  const a = open(shops[11]);
  const price = a.state.trade!.offers.find(o => o.itemId === 'stamina_tonic')!.price;
  const exhausted = { ...a.state, inventory: [], sanity: 5, stamina: 0, gold: 3 * price };
  for (const state of [exhausted, close(exhausted)]) {
    assert.equal(finalizeDeathCheck(state, a.world, deathCause, noRoll).state.phase, 'PLAYING');
    const broke = { ...state, gold: 0 };
    assert.equal(finalizeDeathCheck(broke, a.world, deathCause, noRoll).state.ending, 'DEVOURED_BY_WILDS');
  }
  const first = buy(exhausted, a.world, 'stamina_tonic', fixedRoll);
  const last = buy(first.state, first.world, 'stamina_tonic', fixedRoll);
  assert.equal(last.state.trade!.offers.find(o => o.itemId === 'stamina_tonic')!.stock, 0);
  const spent = { ...close(last.state), inventory: [] };
  const tobacco = last.state.trade!.offers.find(o => o.itemId === 'tobacco')!;
  assert.equal(spent.gold, price);
  assert.ok(tobacco.stock > 0 && spent.gold < tobacco.price);
  assert.equal(finalizeDeathCheck(spent, a.world, deathCause, noRoll).state.ending, 'DEVOURED_BY_WILDS');
  assert.equal(finalizeDeathCheck({ ...spent, gold: tobacco.price }, a.world, deathCause, noRoll).state.phase, 'PLAYING');
});

test('黑浆果把告别改为重开商店时只消费随机选择，按已购数量恢复', () => {
  const a = open();
  const bought = buy(a.state, a.world, 'pine_torch', fixedRoll);
  const closed = close(bought.state);
  const state = { ...closed, statuses: { ...closed.statuses, randomizeNextChoice: true } };
  let rolls = 0;
  const result = choose(state, bought.world!, 'leave_marrow', () => { rolls++; return 0; });
  assert.equal(rolls, 1);
  assert.equal(result.state.trade?.offers.find(o => o.itemId === 'pine_torch')?.stock, 0);
  assert.deepEqual({ ...result.state, trade: null }, closed);
  assert.equal(result.world, bought.world);
});
