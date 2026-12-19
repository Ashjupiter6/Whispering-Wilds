import assert from 'node:assert/strict';
import { test } from 'node:test';
import { enterEvent } from '../src/game/eventProgress.ts';
import { buyFromTradeSessionWithWorld as buy, closeTradeSession as close, resolveEventChoice as choose } from '../src/game/engine.ts';
import { commitRunAndWorld as save, loadStorageSnapshot as load, resetMemoryStorageForTests as reset } from '../src/game/storage.ts';
import type { GameState, ItemId } from '../src/game/types.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

const entry = 'open_marrow_trade';
const item = 'reinforced_coating';
const stock = (s: GameState, id: ItemId = item) => s.trade?.offers.find(o => o.itemId === id)?.stock;
const noRoll = () => assert.fail('Reopening must not draw RNG');

function visit() {
  const {state, world} = newSession();
  const s = enterEvent({ ...state, gold: 500, wildsCall: 30 }, 'npc_marrow_encounter');
  const opened = choose(s, world, entry, fixedRoll);
  assert.equal(stock(opened.state), 2);
  return opened;
}

for (const mode of ['open', 'closed', 'both', 'other encounter']) {
  test('a89a75e 库存迁移只折算一次 / ' + mode, t => {
    reset();
    t.after(reset);
    const a = visit();
    const b = buy(a.state, a.world, item, fixedRoll);
    const source = mode === 'open' ? b.state : close(b.state);
    const candidate = {
      ...source, encounterShop: mode === 'both' ? source.encounterShop : undefined,
      encounterTradePurchases: {
        eventSeq: source.activeEventSeq! - Number(mode === 'other encounter'),
        npcId: 'marrow', purchased: { reinforced_coating: 1 },
      },
    };
    assert.ok(save(candidate, b.world!).ok);
    const {activeRun: restored, world} = load();
    assert.ok(restored);
    assert.ok(!Object.hasOwn(restored, 'encounterTradePurchases'));
    if (mode === 'other encounter') {
      assert.equal(restored.encounterShop, undefined);
      assert.equal(stock(choose(restored, world, entry, fixedRoll).state), 2);
      return;
    }
    assert.equal(restored.encounterShop?.remaining[item], 1);
    const opened = restored.trade ? restored : choose(restored, world, entry, noRoll).state;
    assert.equal(stock(opened), 1);
    assert.equal(opened.turn, source.turn);
    assert.equal(opened.gold, source.gold);
    assert.ok(save(close(opened), world).ok);
    const after = load();
    const second = choose(after.activeRun!, after.world, entry, noRoll);
    assert.equal(stock(second.state), 1);
    const exhausted = buy(second.state, after.world, item, fixedRoll);
    assert.equal(stock(exhausted.state), 0);
    assert.equal(exhausted.state.encounterShop?.remaining[item], 0);
    assert.ok(!Object.hasOwn(exhausted.state, 'encounterTradePurchases'));
    assert.equal(save(exhausted.state, exhausted.world!).ok, true);
    assert.equal(stock(load().activeRun!), 0);
  });
}

test('同一遭遇新旧库存记录不一致时，任一已售罄都不会补回，报价与存读保持一致', t => {
  t.after(reset);
  for (const oldSold of [1, 2]) {
    reset();
    const opened = visit();
    let bought = buy(opened.state, opened.world, item, fixedRoll);
    if (oldSold === 1) bought = buy(bought.state, bought.world!, item, fixedRoll);
    const mixed = { ...bought.state, encounterTradePurchases: {
      eventSeq: bought.state.activeEventSeq, npcId: 'marrow', purchased: { [item]: oldSold },
    } };
    assert.ok(save(mixed, bought.world!).ok);
    const first = load();
    assert.equal(stock(first.activeRun!), 0);
    assert.equal(first.activeRun!.encounterShop?.remaining[item], 0);
    assert.ok(save(close(first.activeRun!), first.world).ok);
    const second = load();
    const reopened = choose(second.activeRun!, second.world, entry, noRoll);
    assert.equal(stock(reopened.state), 0);
    assert.equal(buy(reopened.state, reopened.world, item, noRoll).state, reopened.state);
  }
});

test('同场门控重新生效时保留售罄，材料和药水分别扣减，下一次遭遇恢复', t => {
  reset();
  t.after(reset);
  const a = visit();
  const b = buy(a.state, a.world, item, fixedRoll);
  const c = buy(b.state, b.world, item, fixedRoll);
  const d = buy(c.state, c.world, 'minor_health_potion', fixedRoll);
  const low = choose({ ...close(d.state), wildsCall: 29 }, d.world!, entry, noRoll);
  assert.equal(stock(low.state), undefined);
  assert.equal(stock(low.state, 'minor_health_potion'), 1);
  assert.ok(save(close(low.state), low.world).ok);
  const read = load();
  const high = choose({ ...read.activeRun!, wildsCall: 30 }, read.world, entry, noRoll);
  assert.equal(stock(high.state), 0);
  assert.equal(high.state.turn, a.state.turn);
  assert.equal(high.state.gold, d.state.gold);
  const next = enterEvent(close(high.state), high.state.currentEventId);
  assert.equal(stock(choose(next, high.world, entry, fixedRoll).state), 2);
});
