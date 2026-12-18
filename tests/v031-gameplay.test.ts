import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buyFromTradeSessionWithWorld as buy, canPerformAnyStaminaAction, checkCombatContinuation,
  closeTradeSession, createInventoryItem, dismissCompanion, finalizeDeathCheck, hasAnyStaminaRecoveryOption,
  craftFieldRecipe, repairWeaponWithWhetstone,
  moveToMapNode, performCombatSpell, recruitCompanion, resolveEventChoice, restAtCurrentNode,
  sellItemToTradeSession as sell, useSupplyItem,
} from '../src/game/engine.ts';
import { buildNpcTradeSession } from '../src/game/data/npcs.ts';
import { applyCaravanRelationAction, getConsumableCaravanDiscountGen } from '../src/game/events/worldRelations.ts';
import { commitRunAndWorldAsync as save, loadStorageSnapshot as read, resetMemoryStorageForTests } from '../src/game/storage.ts';
import type { GameState, ItemId } from '../src/game/types.ts';
import { deathCause, fixedRoll, newSession } from './v011-fixtures.ts';

function exhausted(...items: ItemId[]) {
  const { state, world } = newSession();
  const trapped: GameState = {
    ...state, currentNodeId: 'wilds_core', currentEventId: 'main_wilds_core_finale',
    stamina: 0, sanity: 5, mana: 10, knownSpells: ['whisper_mend'],
    inventory: items.map(id => createInventoryItem(id, 1, fixedRoll)),
  };
  return { state: trapped, world };
}

test('P1-01 非战斗无法主动低语缝合，不能阻止吞噬，终局重放无遗体、无重复历史', () => {
  const { state, world } = exhausted('scrap_metal');
  assert.equal(performCombatSpell(state, world, 'whisper_mend', fixedRoll).state, state);
  assert.equal(canPerformAnyStaminaAction(state), false);
  assert.equal(hasAnyStaminaRecoveryOption(state), false);
  const end = finalizeDeathCheck(state, world, deathCause, fixedRoll);
  assert.equal(end.state.ending, 'DEVOURED_BY_WILDS');
  assert.equal(end.state.generatedCorpse, null);
  assert.deepEqual(end.world.corpses, []);
  assert.equal(end.world.pastRuns.length, 1);
  assert.equal(finalizeDeathCheck(state, end.world, deathCause, fixedRoll).world, end.world);
});

test('P1-01 读档与行囊操作重新检查非战斗困局，不额外推进回合', async () => {
  resetMemoryStorageForTests();
  const { state, world } = exhausted();
  assert.ok((await save(state, world)).ok);
  const snap = read();
  const result = checkCombatContinuation(snap.activeRun!, snap.world);
  assert.equal(result.state.ending, 'DEVOURED_BY_WILDS');
  assert.equal(result.state.turn, state.turn);
  assert.ok((await save(result.state, result.world)).ok);
  assert.equal(read().activeRun, null);
  assert.equal(read().world.corpses.length, 0);
});

for (const id of ['stamina_tonic', 'cooked_meat', 'purple_berry', 'cooked_elk_meat', 'altar_relic',
  'violet', 'fake_flower', 'darkkin_relic_flower'] as const) {
  test('P1-01 零体力仍可实际使用 ' + id, () => {
    const { state, world } = exhausted(id);
    state.knownSpells = [];
    assert.ok(hasAnyStaminaRecoveryOption(state));
    const res = useSupplyItem(state, world, state.inventory[0].instanceId, fixedRoll);
    assert.equal(res.error, undefined);
    assert.equal(res.state.phase, 'PLAYING');
    assert.ok(canPerformAnyStaminaAction(res.state));
  });
}

test('P1-01 合法事件仍可用低语缝合，法卷与灵泉药剂可逐步解锁该选项', () => {
  const { state, world } = exhausted('tome_whisper_mend', 'mana_elixir');
  state.currentEventId = 'v3_cmb_fungoid_territory';
  state.knownSpells = [];
  state.mana = 0;
  assert.equal(finalizeDeathCheck(state, world, deathCause).state.phase, 'PLAYING');
  const learned = useSupplyItem(state, world, state.inventory[0].instanceId, fixedRoll);
  const ready = useSupplyItem(learned.state, world, state.inventory[1].instanceId, fixedRoll);
  assert.ok(canPerformAnyStaminaAction(ready.state));
  const result = resolveEventChoice(ready.state, world, 'v3_cmb_fungoid_mend_soothe', fixedRoll);
  assert.equal(result.error, undefined);
  assert.ok(result.state.turn > state.turn);
});

test('P1-01 本地有效交易可售物购买精力药，失效会话不能阻止吞噬', () => {
  const { state, world } = exhausted('hunter_spear');
  state.knownSpells = [];
  state.gold = 15;
  state.trade = buildNpcTradeSession('marrow', state, world);
  assert.equal(finalizeDeathCheck(state, world, deathCause).state.phase, 'PLAYING');
  const sold = sell(state, state.inventory[0].instanceId);
  const bought = buy(sold, world, 'stamina_tonic', fixedRoll);
  assert.ok(bought.state.inventory.some(i => i.itemId === 'stamina_tonic'));
  assert.equal(finalizeDeathCheck({ ...state, runId: 'stale' }, world, deathCause).state.ending, 'DEVOURED_BY_WILDS');
});

test('P1-01 修复或合成余烬之刃能解锁零体力火源选项', () => {
  for (const craft of [false, true]) {
    const { state, world } = craft ? exhausted('rusty_dagger', 'enhance_stone') : exhausted('ember_blade', 'whetstone');
    state.currentEventId = 'v3_cri_spore_vent';
    state.inventory[0].durability = 0;
    assert.equal(finalizeDeathCheck(state, world, deathCause).state.phase, 'PLAYING');
    const ready = craft ? craftFieldRecipe(state, 'craft_ember_blade', fixedRoll) :
      repairWeaponWithWhetstone(state, state.inventory[0].instanceId).state;
    assert.ok(canPerformAnyStaminaAction(ready));
    const acted = resolveEventChoice(ready, world, 'v3_cri_spore_burn', fixedRoll);
    assert.equal(acted.error, undefined);
    assert.ok(acted.state.turn > state.turn);
  }
});

test('P1-01 不计反胃、理智不足以解锁睡眠、已用花卉和必死消耗品', () => {
  const { state } = exhausted('own_flesh', 'violet', 'rose', 'blue_berry', 'milk_mushroom');
  state.hp = 3;
  state.sanity = 20;
  state.flowerLanguage.usedFlowersThisRun = ['violet'];
  assert.equal(hasAnyStaminaRecoveryOption(state), false);
  const nauseated = exhausted('cooked_meat').state;
  nauseated.statuses.nauseaActions = 1;
  assert.equal(hasAnyStaminaRecoveryOption(nauseated), false);
});

test('P1-01 蓝莓叠加恢复理智可解锁睡眠，解散同行者后可暗影独行', () => {
  const { state, world } = exhausted('blue_berry');
  state.knownSpells = [];
  state.sanity = 15;
  state.inventory[0].quantity = 2;
  assert.equal(hasAnyStaminaRecoveryOption(state), true);
  const once = useSupplyItem(state, world, state.inventory[0].instanceId, fixedRoll);
  const twice = useSupplyItem(once.state, world, state.inventory[0].instanceId, fixedRoll);
  assert.ok(restAtCurrentNode(twice.state, world, fixedRoll).state.stamina > 0);
  const shadow = recruitCompanion({ ...state, inventory: [] }, 'kael');
  shadow.flowerLanguage.permanent = ['shadow_meld'];
  assert.ok(shadow.companion);
  assert.equal(finalizeDeathCheck(shadow, world, deathCause).state.phase, 'PLAYING');
  assert.equal(moveToMapNode(dismissCompanion(shadow), world, 'howling_ridge', fixedRoll).state.currentNodeId, 'howling_ridge');
});

test('P1-01 背包顺序不能让尚未食用的蓝莓提前封锁自己的肉', () => {
  const { state, world } = exhausted('blue_berry', 'own_flesh');
  state.sanity = 15;
  for (const inventory of [state.inventory, [...state.inventory].reverse()]) {
    assert.ok(hasAnyStaminaRecoveryOption({ ...state, inventory }, world));
  }
  const result = useSupplyItem(state, world, state.inventory[1].instanceId, fixedRoll);
  assert.equal(result.state.phase, 'PLAYING');
  assert.equal(result.state.stamina, 15);
  assert.equal(state.sanity, 15);
});

function encounter() {
  const { state, world } = newSession();
  const trail = moveToMapNode(state, world, 'pine_trail', () => 0.214);
  const result = resolveEventChoice(trail.state, trail.world, 'open_marrow_trade', fixedRoll);
  assert.equal(result.state.trade?.npcId, 'marrow');
  result.state.gold = 200;
  return result;
}

test('P1-02 无效移动保留会话，真实遭遇离开后关闭，折返也不能重用旧报价', () => {
  const { state, world } = encounter();
  assert.equal(moveToMapNode(state, world, 'wilds_core', fixedRoll).state, state);
  const moved = moveToMapNode(state, world, 'hunter_cabin', fixedRoll);
  assert.equal(moved.state.currentNodeId, 'hunter_cabin');
  assert.equal(moved.state.trade, null);
  const back = moveToMapNode(moved.state, moved.world, 'pine_trail', fixedRoll);
  assert.equal(back.state.currentNodeId, 'pine_trail');
  const stale = { ...back.state, trade: state.trade };
  assert.equal(buy(stale, back.world, state.trade!.offers[0].itemId).state, stale);
  assert.equal(sell(stale, stale.inventory[0].instanceId), stale);
});

test('P1-02 跨节点、换角色、跨代、死亡的旧会话均不能买卖或核销折扣', () => {
  const world = { ...applyCaravanRelationAction(newSession().world, 'grant_discount', 1).world, generation: 2 };
  const { state } = newSession('exiled_hunter', world);
  state.gold = 200;
  state.trade = buildNpcTradeSession('marrow', state, world);
  assert.ok(state.trade.firstItemDiscountActive);
  const dead = finalizeDeathCheck({ ...state, hp: 0 }, world, deathCause, fixedRoll);
  assert.equal(dead.state.trade, null);
  const next = newSession('exiled_hunter', dead.world).state;
  assert.equal(next.trade, null);
  for (const stale of [
    { ...state, currentNodeId: 'pine_trail' }, { ...state, runId: 'different' },
    { ...state, generation: 3 }, { ...dead.state, trade: state.trade },
    { ...next, gold: 200, trade: state.trade },
  ]) {
    const result = buy(stale, world, state.trade.offers[0].itemId, fixedRoll);
    assert.equal(result.state, stale);
    assert.equal(result.world, world);
    assert.equal(sell(stale, stale.inventory[0].instanceId), stale);
  }
  assert.equal(getConsumableCaravanDiscountGen(world, 2), 1);
});

test('P1-02 交易读回不补库存，重复提交冲突，离开后读档不会复开', async () => {
  resetMemoryStorageForTests();
  const { state, world } = encounter();
  const offer = state.trade!.offers[0];
  const bought = buy(state, world, offer.itemId, fixedRoll);
  assert.ok((await save(bought.state, bought.world!)).ok);
  const snap = read();
  assert.equal(snap.activeRun?.trade?.offers[0].stock, offer.stock - 1);
  const moved = moveToMapNode(snap.activeRun!, snap.world, 'hunter_cabin', fixedRoll);
  assert.ok((await save(moved.state, moved.world)).ok);
  const delayed = buy(snap.activeRun!, snap.world, offer.itemId, fixedRoll);
  assert.equal((await save(delayed.state, delayed.world!)).reason, 'VERSION_CONFLICT');
  assert.equal(read().activeRun?.trade, null);
  assert.equal(read().activeRun?.gold, bought.state.gold);
});

test('P1-02 同节点成交或关闭后旧报价失效，正常新报价仍可用', () => {
  const { state, world } = encounter();
  const offer = state.trade!.offers[0];
  const bought = buy(state, world, offer.itemId, fixedRoll).state;
  const sold = sell(bought, bought.inventory[0].instanceId);
  assert.ok(sold.gold > bought.gold);
  for (const current of [bought, sold, closeTradeSession(state)]) {
    const replay = { ...current, trade: state.trade };
    assert.equal(buy(replay, world, offer.itemId).state, replay);
    assert.equal(sell(replay, replay.inventory[0].instanceId), replay);
  }
});

test('P1-02 旧存档缺归属或节点已变化时仅关闭会话', async () => {
  for (const legacy of [false, true]) {
    resetMemoryStorageForTests();
    const { state, world } = encounter();
    if (legacy) Reflect.deleteProperty(state.trade!, 'nodeId');
    else state.currentNodeId = 'hunter_cabin';
    assert.ok((await save(state, world)).ok);
    const snap = read();
    assert.equal(snap.status, 'OK');
    assert.equal(snap.activeRun?.trade, null);
    assert.equal(snap.activeRun?.gold, state.gold);
  }
});
