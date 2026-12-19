import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildNpcTradeSession, NPCS_CATALOG } from '../src/game/data/npcs.ts';
import {
  buyFromTradeSessionWithWorld,
  closeTradeSession,
  resolveEventChoice,
} from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import { applyCaravanRelationAction } from '../src/game/events/worldRelations.ts';
import type { GameState } from '../src/game/types.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

test('V0.4.0 Batch 4: 商人基础/高级材料、药水、派系特产与荒野呼唤值门控(30/35)和限购', () => {
  const { state: base, world } = newSession('exiled_hunter');

  // 低呼唤 (wildsCall = 10)：可见基础材料与基础药水，不可见 >=30 高阶货与 >=35 派系露剂
  const lowMarrow = buildNpcTradeSession('marrow', { ...base, wildsCall: 10 }, world);
  const lowIds = new Set(lowMarrow.offers.map((o) => o.itemId));
  assert.ok(lowIds.has('pine_resin'));
  assert.ok(lowIds.has('charcoal'));
  assert.ok(lowIds.has('minor_health_potion'));
  assert.ok(lowIds.has('calming_potion'));
  assert.equal(lowIds.has('greater_health_potion'), false);
  assert.equal(lowIds.has('purifying_draught'), false);
  assert.equal(lowIds.has('ironskin_tonic'), false);
  assert.equal(lowIds.has('reinforced_coating'), false);

  // 堆叠物每会话限购 2 件，不可堆叠限购 1 件
  assert.equal(lowMarrow.offers.find((o) => o.itemId === 'pine_resin')?.stock, 2);
  assert.equal(lowMarrow.offers.find((o) => o.itemId === 'rusty_dagger')?.stock, 1);

  // 呼唤 30：解锁 >=30 高阶药剂/材料，但 >=35 派系露剂仍锁定
  const midMarrow = buildNpcTradeSession('marrow', { ...base, wildsCall: 30 }, world);
  const midIds = new Set(midMarrow.offers.map((o) => o.itemId));
  assert.ok(midIds.has('greater_health_potion'));
  assert.ok(midIds.has('purifying_draught'));
  assert.ok(midIds.has('ironskin_tonic'));
  assert.ok(midIds.has('reinforced_coating'));

  const midFrost = buildNpcTradeSession('frost_scout', { ...base, wildsCall: 30 }, world);
  assert.ok(midFrost.offers.some((o) => o.itemId === 'frost_core'));
  assert.equal(midFrost.offers.some((o) => o.itemId === 'frostmarrow_elixir'), false);

  // 呼唤 35：解锁派系专属露剂/药剂
  const highFrost = buildNpcTradeSession('frost_scout', { ...base, wildsCall: 35 }, world);
  assert.ok(highFrost.offers.some((o) => o.itemId === 'frostmarrow_elixir'));

  const highFungoid = buildNpcTradeSession('fungoid_forager', { ...base, wildsCall: 35 }, world);
  assert.ok(highFungoid.offers.some((o) => o.itemId === 'life_essence'));
  assert.ok(highFungoid.offers.some((o) => o.itemId === 'quietwood_dew'));

  const highNyx = buildNpcTradeSession('nyx', { ...base, wildsCall: 35 }, world);
  assert.ok(highNyx.offers.some((o) => o.itemId === 'shadow_shard'));
  assert.ok(highNyx.offers.some((o) => o.itemId === 'greater_mana_elixir'));
  assert.ok(highNyx.offers.some((o) => o.itemId === 'moon_dew'));

  // 再次守卫：任何商人均不出售不可购买生肉
  for (const npc of Object.values(NPCS_CATALOG)) {
    for (const id of npc.baseStockIds ?? []) {
      assert.notEqual(id, 'raw_meat');
      assert.notEqual(id, 'boar_meat');
      assert.notEqual(id, 'elk_meat');
    }
  }
});

test('V0.4.0 Batch 4: 商队通缉2倍物价与新商品协同生效', () => {
  const { state: base, world } = newSession('exiled_hunter');
  const wantedWorld = applyCaravanRelationAction(world, 'trigger_wanted', 1).world;
  const normal = buildNpcTradeSession('marrow', { ...base, wildsCall: 30 }, world);
  const wanted = buildNpcTradeSession('marrow', { ...base, wildsCall: 30 }, wantedWorld);
  assert.equal(wanted.caravanWantedSurcharge, true);
  for (const itemId of ['pine_resin', 'minor_health_potion', 'reinforced_coating'] as const) {
    const nPrice = normal.offers.find((o) => o.itemId === itemId)!.price;
    const wPrice = wanted.offers.find((o) => o.itemId === itemId)!.price;
    assert.equal(wPrice, nPrice * 2, `${itemId} should double under Caravan Wanted`);
  }
});

test('V0.4.0 Batch 4: 同一次遭遇关闭交易面板后重开绝不刷新已购限购库存', () => {
  const { state: base, world } = newSession('exiled_hunter');
  let s: GameState = enterEvent({ ...base, gold: 200, wildsCall: 30 }, 'npc_marrow_encounter', {
    reason: 'encounter',
  });

  // 第一次打开马罗货箱，磨刀石库存为 2
  const open1 = resolveEventChoice(s, world, 'open_marrow_trade', fixedRoll);
  assert.equal(open1.error, undefined);
  assert.equal(open1.state.trade?.offers.find((o) => o.itemId === 'whetstone')?.stock, 2);

  // 购买 1 块磨刀石（库存 2 -> 1）
  const bought1 = buyFromTradeSessionWithWorld(open1.state, open1.world, 'whetstone', fixedRoll);
  assert.equal(bought1.error, undefined);
  assert.equal(bought1.state.trade?.offers.find((o) => o.itemId === 'whetstone')?.stock, 1);

  // 关闭交易面板并仍在同一次遭遇中再次点击打开货箱 -> 库存必须保持为 1，严禁补回 2！
  const closed1 = closeTradeSession(bought1.state);
  assert.equal(closed1.trade, null);
  const open2 = resolveEventChoice(closed1, bought1.world!, 'open_marrow_trade', fixedRoll);
  assert.equal(open2.error, undefined);
  assert.equal(open2.state.trade?.offers.find((o) => o.itemId === 'whetstone')?.stock, 1);

  // 买完第 2 块磨刀石（库存 1 -> 0），再次关闭重开仍为 0，无法购买第 3 块
  const bought2 = buyFromTradeSessionWithWorld(open2.state, open2.world, 'whetstone', fixedRoll);
  assert.equal(bought2.state.trade?.offers.find((o) => o.itemId === 'whetstone')?.stock, 0);
  const open3 = resolveEventChoice(closeTradeSession(bought2.state), bought2.world!, 'open_marrow_trade', fixedRoll);
  assert.equal(open3.state.trade?.offers.find((o) => o.itemId === 'whetstone')?.stock, 0);
  const goldBefore = open3.state.gold;
  const blocked3 = buyFromTradeSessionWithWorld(open3.state, open3.world, 'whetstone', fixedRoll);
  assert.equal(blocked3.state.gold, goldBefore);

  // 进入一次全新遭遇（activeEventSeq 递增）后，新遭遇的马罗恢复正常初始库存 2
  const newEncounter = enterEvent(closeTradeSession(open3.state), 'npc_marrow_encounter', {
    reason: 'encounter',
  });
  const openFresh = resolveEventChoice(newEncounter, open3.world, 'open_marrow_trade', fixedRoll);
  assert.equal(openFresh.state.trade?.offers.find((o) => o.itemId === 'whetstone')?.stock, 2);
});
