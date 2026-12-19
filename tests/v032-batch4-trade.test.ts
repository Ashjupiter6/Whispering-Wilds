import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { ITEMS_CATALOG } from '../src/game/data/items.ts';
import { buildNpcTradeSession, tradeBelongsToRun } from '../src/game/data/npcs.ts';
import {
  buyFromTradeSession, buyFromTradeSessionWithWorld, createInventoryItem, eatFoodItem, finalizeDeathCheck,
  hasAnyStaminaRecoveryOption, recordWorldKill, repairWeaponWithWhetstone, resolveEventChoice,
  sellItemToTradeSession as sell,
} from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import { getVisibleEventChoices } from '../src/game/events/conditions.ts';
import { GAME_EVENTS_MAP, registerTemporaryEvents } from '../src/game/events/registry.ts';
import { applyCaravanRelationAction, getConsumableCaravanDiscountGen } from '../src/game/events/worldRelations.ts';
import { commitRunAndWorldAsync, loadStorageSnapshot, resetMemoryStorageForTests } from '../src/game/storage.ts';
import type { InventoryItem, ItemId } from '../src/game/types.ts';
import { deathCause, fixedRoll, newSession } from './v011-fixtures.ts';

function item(id: ItemId, changes: Partial<InventoryItem> = {}) {
  return { ...createInventoryItem(id, 1, fixedRoll), ...changes };
}

function market(...inventory: InventoryItem[]) {
  const { state, world } = newSession();
  state.inventory = inventory;
  state.equippedWeaponInstanceId = null;
  state.gold = 100;
  state.trade = buildNpcTradeSession('marrow', state, world);
  return { state, world };
}

function expectSale(target: InventoryItem, price: number) {
  const { state, world } = market(target);
  const before = structuredClone(state);
  const sold = sell(state, target.instanceId, world);
  assert.equal(sold.gold - state.gold, price, target.itemId);
  assert.deepEqual(state, before);
  assert.equal(sold.inventory.length, 0);
  assert.equal(sold.tradeRevision, state.trade!.revision + 1);
  assert.equal(sell(sold, target.instanceId, world), sold);
  assert.equal(sold.lastOutcome?.badges[0].label.zh, '+' + price + ' 金币');
  assert.match(sold.lastOutcome?.narrative.en ?? '', new RegExp('for ' + price + ' Gold'));
}

test('B4 武器按实例耐久折价，20% 残值保底，强化与使用次数不重复计价', () => {
  for (const [durability, price] of [[24, 44], [12, 26], [6, 17], [1, 10], [0, 8]]) {
    expectSale(item('cursed_blade', { durability, enhanceLevel: 2, uses: 12 }), price);
  }
  expectSale(item('rusty_dagger', { durability: 0 }), 1);
  expectSale(item('hunter_spear', { durability: 7 }), 9);
  expectSale(item('ember_blade', { durability: 8 }), 13);
  expectSale(item('frost_axe', { durability: 0 }), 5);
});

test('B4 火把、不同初始长度的甘蔗按剩余比例计价，无消耗属性的非堆叠物保留原价', () => {
  expectSale(item('pine_torch', { durability: 2 }), 2);
  expectSale(item('pine_torch', { durability: 0 }), 1);
  expectSale(item('sugarcane', { charges: 5, maxCharges: 5 }), 14);
  expectSale(item('sugarcane', { charges: 2, maxCharges: 5 }), 5);
  expectSale(item('sugarcane', { charges: 2, maxCharges: 8 }), 3);
  expectSale(item('sugarcane', { charges: 0 }), 1);
  expectSale(item('ward_charm'), 16);
  expectSale(item('tome_ember_bolt'), 12);
});

test('B4 异常耐久和充能不能抬价或产生非整数金币，零数量不可卖', () => {
  expectSale(item('hunter_spear', { durability: 7, maxDurability: undefined }), 9);
  expectSale(item('hunter_spear', { durability: 70 }), 15);
  expectSale(item('hunter_spear', { durability: -1 }), 3);
  expectSale(item('pine_torch', { durability: NaN }), 1);
  expectSale(item('sugarcane', { maxCharges: 0 }), 1);
  expectSale(item('sugarcane', { charges: 100 }), 14);
  const empty = item('rusty_dagger', { quantity: 0 });
  const { state, world } = market(empty);
  assert.equal(sell(state, empty.instanceId, world), state);
});

test('B4 同种武器只出售选中的实例，修复后立即重算，出售已装备武器解除装备', () => {
  const full = item('hunter_spear');
  const broken = item('hunter_spear', { durability: 0 });
  const { state, world } = market(full, broken, item('whetstone'));
  state.equippedWeaponInstanceId = full.instanceId;
  const repaired = repairWeaponWithWhetstone(state, broken.instanceId);
  assert.equal(repaired.error, undefined);
  const sold = sell(repaired.state, broken.instanceId, world);
  assert.equal(sold.gold - state.gold, 6);
  assert.deepEqual(sold.inventory, [full]);
  assert.equal(sold.equippedWeaponInstanceId, full.instanceId);
  const soldFull = sell(sold, full.instanceId, world);
  assert.equal(soldFull.gold - sold.gold, 15);
  assert.equal(soldFull.equippedWeaponInstanceId, null);
});

test('B4 堆叠物仍按单件原价，2 → 1 → 0 每次仅扣一件，不消耗首件折扣', () => {
  const first = newSession();
  const world = { ...applyCaravanRelationAction(first.world, 'grant_discount', 1).world, generation: 2 };
  const { state } = newSession('exiled_hunter', world);
  const stack = item('scrap_metal', { quantity: 2, durability: 0, charges: 0 });
  state.inventory = [stack];
  state.trade = buildNpcTradeSession('marrow', state, world);
  assert.equal(state.trade.firstItemDiscountActive, true);
  const one = sell(state, stack.instanceId, world);
  assert.equal(one.gold - state.gold, 4);
  assert.deepEqual(one.inventory, [{ ...stack, quantity: 1 }]);
  const two = sell(one, stack.instanceId, world);
  assert.equal(two.gold - state.gold, 8);
  assert.deepEqual(two.inventory, []);
  assert.deepEqual(two.trade?.offers, state.trade.offers);
  assert.equal(getConsumableCaravanDiscountGen(world, 2), 1);
});

const shops = [
  ['lin', 'npc_lin_encounter', 'trade_with_lin'],
  ['kael', 'npc_kael_encounter', 'trade_kael'],
  ['marrow', 'npc_marrow_encounter', 'open_marrow_trade'],
  ['nyx', 'npc_nyx_low_sanity', 'trade_nyx'],
  ['lin', 'v3_npc_lin_triage_tent', 'v3_npc_lin_open_trade'],
  ['kael', 'v3_npc_kael_bone_fire', 'v3_npc_kael_trade'],
  ['marrow', 'v3_npc_marrow_midnight_ledger', 'v3_npc_marrow_open_shop'],
  ['nyx', 'v3_npc_nyx_mirror_bargain', 'v3_npc_nyx_trade'],
] as const;

for (const source of ['world', 'run']) {
  test('B4 唯一 NPC 已死亡时，八个交易选项隐藏，直接提交和随机重抽均受阻，依据 ' + source, () => {
    for (const [npcId, eventId, choiceId] of shops) {
      const initial = newSession();
      const live = enterEvent(initial.state, eventId, { reason: 'encounter' });
      assert.equal(resolveEventChoice(live, initial.world, choiceId, fixedRoll).state.trade?.npcId, npcId);
      const state = { ...live, slainNpcIdsThisRun: source === 'run' ? [npcId] : [],
        statuses: { ...live.statuses, randomizeNextChoice: true } };
      const world = { ...initial.world, slainUniqueNpcIds: source === 'world' ? [npcId] : [] };
      const visible = getVisibleEventChoices(GAME_EVENTS_MAP[eventId], state, world);
      assert.ok(!visible.some(c => c.choice.id === choiceId), choiceId);
      const leave = visible.find(c => c.choice.id.startsWith('leave_') && !c.availability.disabledReason);
      assert.ok(leave);
      // 尝试所有可抽取的位置，避免只拦截直接点击却漏掉黑浆果重抽。
      const legal = visible.filter(c => !c.availability.disabledReason);
      for (let i = 0; i < legal.length; i++) {
        const random = resolveEventChoice(state, world, leave.choice.id, () => (i + 0.5) / legal.length);
        assert.equal(random.state.trade, null);
      }
      const blocked = resolveEventChoice(state, world, choiceId, () => assert.fail('过期请求不应抽取随机数'));
      assert.equal(blocked.state, state);
      assert.equal(blocked.world, world);
      const trade = buildNpcTradeSession(npcId, state, world);
      assert.ok(trade.refusedReason?.zh && trade.refusedReason.en);
      assert.deepEqual(trade.offers, []);
    }
  });

  test('B4 过期交易不允许买卖、核销折扣或读档复开，依据 ' + source, async t => {
    resetMemoryStorageForTests();
    t.after(resetMemoryStorageForTests);
    const first = newSession();
    const granted = applyCaravanRelationAction(first.world, 'grant_discount', 1).world;
    const dead = finalizeDeathCheck({ ...first.state, hp: 0 }, granted, deathCause, fixedRoll);
    const { state, world } = newSession('exiled_hunter', dead.world);
    state.gold = 200;
    state.trade = buildNpcTradeSession('marrow', state, world);
    assert.equal(state.trade.firstItemDiscountActive, true);
    if (source === 'run') state.slainNpcIdsThisRun = ['marrow'];
    else world.slainUniqueNpcIds = ['marrow'];
    const before = structuredClone({ state, world });
    const id = state.inventory[0].instanceId;
    assert.equal(sell(state, id, world), state);
    assert.equal(buyFromTradeSessionWithWorld(state, world, 'field_bandage', fixedRoll).state, state);
    assert.equal(tradeBelongsToRun(state, world), false);
    assert.deepEqual({ state, world }, before);
    assert.ok((await commitRunAndWorldAsync(state, world)).ok);
    const snap = loadStorageSnapshot();
    assert.equal(snap.status, 'OK');
    assert.equal(snap.activeRun?.trade, null);
    assert.equal(snap.activeRun?.gold, 200);
    assert.equal(getConsumableCaravanDiscountGen(snap.world, 2), 1);
  });
}

test('B4 击杀关闭该唯一 NPC 的旧会话，兼容入口阻止本局死者，非唯一行商后继仍可交易', () => {
  const { state, world } = market(item('scrap_metal'));
  const killed = recordWorldKill(state, world, { npcId: 'marrow', isUniqueNpc: true });
  assert.equal(killed.state.trade, null);
  const replay = { ...state, slainNpcIdsThisRun: killed.state.slainNpcIdsThisRun };
  assert.equal(sell(replay, state.inventory[0].instanceId), replay);
  assert.equal(buyFromTradeSession(replay, 'field_bandage', fixedRoll).state, replay);
  const next = recordWorldKill(killed.state, killed.world, { npcId: 'wanderer_peddler', isUniqueNpc: false });
  const merchant = buildNpcTradeSession('wanderer_peddler', next.state, next.world);
  assert.equal(merchant.refusedReason, undefined);
  const successor = { ...next.state, trade: merchant };
  assert.equal(sell(successor, state.inventory[0].instanceId, next.world).gold, state.gold + 4);
});

test('B4 脱困预判按实际折价筹款，差一金币或商人死亡时不能虚报可购药', () => {
  const spear = item('hunter_spear', { durability: 0 });
  const { state, world } = market(spear);
  const tonic = state.trade!.offers.find(o => o.itemId === 'stamina_tonic')!;
  const ready = { ...state, stamina: 0, sanity: 5, knownSpells: [], gold: tonic.price - 3,
    currentEventId: 'main_wilds_core_finale', currentNodeId: 'wilds_core',
    trade: { ...state.trade!, nodeId: 'wilds_core', offers: [tonic] } };
  const short = { ...ready, gold: ready.gold - 1 };
  assert.equal(hasAnyStaminaRecoveryOption(short, world), false);
  assert.equal(finalizeDeathCheck(short, world, deathCause, fixedRoll).state.ending, 'DEVOURED_BY_WILDS');
  assert.equal(hasAnyStaminaRecoveryOption(ready, world), true);
  assert.equal(hasAnyStaminaRecoveryOption(ready, { ...world, slainUniqueNpcIds: ['marrow'] }), false);
  const sold = sell(ready, spear.instanceId, world);
  assert.equal(sold.gold, tonic.price);
  const bought = buyFromTradeSessionWithWorld(sold, world, 'stamina_tonic', fixedRoll);
  assert.equal(bought.state.gold, 0);
  assert.ok(bought.state.inventory.some(i => i.itemId === 'stamina_tonic'));
});

test('B4 中英文面板逐件显示与真实成交相同的单价，失效交易仅能关闭', () => {
  const stock = [
    item('cursed_blade'), item('cursed_blade', { durability: 12 }), item('cursed_blade', { durability: 0 }),
    item('rusty_dagger', { durability: 6 }), item('pine_torch', { durability: 1 }),
    item('sugarcane', { charges: 2, maxCharges: 5 }), item('scrap_metal', { quantity: 2 }),
    item('ward_charm'), item('scrap_metal', { quantity: 0 }),
  ];
  const { state, world } = market(...stock);
  const source = `
    import React from 'react';
    import { renderToStaticMarkup } from 'react-dom/server';
    import { TradePanel } from './src/components/TradePanel.tsx';
    const state = ${JSON.stringify(state)};
    const world = ${JSON.stringify(world)};
    const render = (lang, current) => renderToStaticMarkup(React.createElement(TradePanel, {
      lang, state, world: current, onSell() {}, onBuy() {}, onClose() {},
    }));
    console.log(JSON.stringify(['zh','en'].map(lang => [
      render(lang, world), render(lang, { ...world, slainUniqueNpcIds: ['marrow'] })
    ])));
  `;
  const rows: [string, string][] = JSON.parse(execFileSync(process.execPath,
    ['--import', 'tsx', '--input-type=module'], { input: source, encoding: 'utf8' }));
  const actual = stock.slice(0, -1).map(it => sell(state, it.instanceId, world).gold - state.gold);
  assert.deepEqual(actual, [44, 26, 8, 5, 1, 5, 4, 16]);
  assert.equal(rows.length, 2);
  for (const [index, [live, stale]] of rows.entries()) {
    const labels = [...live.matchAll(/<button[^>]*>\+(\d+) (金币出售|Gold)<\/button>/g)];
    assert.deepEqual(labels.map(m => Number(m[1])), actual);
    assert.ok(labels.every(m => m[2] === (index === 0 ? '金币出售' : 'Gold')));
    assert.ok(live.includes(index === 0 ? '耐久 0/24' : 'Durability 0/24'));
    assert.ok(live.includes(index === 0 ? '剩余次数 2/5' : 'Charges 2/5'));
    assert.equal(stale.match(/<button\b/g)?.length, 1);
    assert.ok(stale.includes(index === 0 ? '交易已失效' : 'Trade is no longer available'));
    assert.ok(stale.includes(index === 0 ? '关闭交易面板' : 'Close trade panel'));
  }
});

test('B4 全目录满状态卖价与原版一致，所有武器和火把损耗过程中卖价单调不升', () => {
  for (const def of Object.values(ITEMS_CATALOG)) {
    const full = item(def.id);
    const originalPrice = Math.max(1, Math.floor(def.basePrice * 0.55));
    expectSale(full, originalPrice);
    if (!def.maxDurability) continue;
    let previous = originalPrice;
    for (let durability = def.maxDurability - 1; durability >= 0; durability--) {
      const { state, world } = market({ ...full, durability });
      const price = sell(state, full.instanceId, world).gold - state.gold;
      // 用整数分数独立核对 55% × (20% + 80% × 剩余耐久比例)。
      const expected = Math.floor(def.basePrice * 11 * (def.maxDurability + 4 * durability) / (100 * def.maxDurability));
      assert.equal(price, Math.max(1, expected), def.id + ' ' + durability);
      assert.ok(Number.isInteger(price) && price >= 1 && price <= previous, def.id + ' ' + durability);
      previous = price;
    }
  }
});

test('B4 实际啃食甘蔗后存档，读回按剩余长度成交，旧快照不能重复出售', async t => {
  resetMemoryStorageForTests();
  t.after(resetMemoryStorageForTests);
  const cane = item('sugarcane');
  const { state, world } = market(cane);
  const eaten = eatFoodItem({ ...state, stamina: 20 }, world, cane.instanceId, fixedRoll);
  assert.equal(eaten.error, undefined);
  assert.equal(eaten.state.inventory[0].charges, 7);
  assert.ok((await commitRunAndWorldAsync(eaten.state, eaten.world)).ok);
  const before = loadStorageSnapshot();
  assert.ok(before.activeRun?.trade);
  assert.equal(before.activeRun.inventory[0].maxCharges, 8);
  const sold = sell(before.activeRun, cane.instanceId, before.world);
  assert.equal(sold.gold - before.activeRun.gold, 12);
  assert.ok((await commitRunAndWorldAsync(sold, before.world)).ok);
  assert.equal((await commitRunAndWorldAsync(sold, before.world)).reason, 'VERSION_CONFLICT');
  const after = loadStorageSnapshot();
  assert.equal(after.activeRun?.gold, sold.gold);
  assert.deepEqual(after.activeRun?.inventory, []);
});

test('B4 动态结算才得到已故交易对象时，退回原状态，不扣费或登记完成', t => {
  const eventId = 'test_dynamic_merchant';
  const cleanup = registerTemporaryEvents([{
    ...GAME_EVENTS_MAP.npc_marrow_encounter, id: eventId, npcId: undefined,
    choices: [{
      id: 'dynamic_shop', label: { zh: '询价', en: 'Ask for prices' }, staminaCost: 1, goldCost: 1,
      resolve: () => ({ narrative: { zh: '交易', en: 'Trade' }, openTradeNpcId: 'marrow' }),
    }],
  }]);
  t.after(cleanup);
  const initial = newSession();
  const state = enterEvent({ ...initial.state, gold: 100 }, eventId, { reason: 'encounter' });
  const world = { ...initial.world, slainUniqueNpcIds: ['marrow'] };
  const before = structuredClone(state);
  const live = resolveEventChoice(state, initial.world, 'dynamic_shop', fixedRoll);
  assert.equal(live.state.trade?.npcId, 'marrow');
  assert.equal(live.state.gold, 99);
  const blocked = resolveEventChoice(state, world, 'dynamic_shop', fixedRoll);
  assert.equal(blocked.state, state);
  assert.deepEqual(state, before);
  assert.equal(blocked.world, world);
});
