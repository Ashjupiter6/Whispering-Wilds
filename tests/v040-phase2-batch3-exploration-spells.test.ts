import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeEffectiveStaminaCost } from '../src/game/actionRules.ts';
import { createCombatState } from '../src/game/combat.ts';
import { EXPLORATION_SPELL_CONFIG } from '../src/game/config.ts';
import { CRAFT_RECIPES, ITEMS_CATALOG } from '../src/game/data/items.ts';
import { MAP_NODE_LIST } from '../src/game/data/map.ts';
import { buildNpcTradeSession } from '../src/game/data/npcs.ts';
import { SPELLS_CATALOG } from '../src/game/data/spells.ts';
import {
  attemptCraftRecipe,
  buyFromTradeSessionWithWorld,
  castExplorationSpell,
  explorationSpellAvailability,
  grantItemToState,
  investigateCurrentNode,
  moveToMapNode,
  persistRunAndWorldAsync,
  recruitCompanion,
  resolveEventChoice,
  useSupplyItem,
} from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import { applyCaravanRelationAction } from '../src/game/events/worldRelations.ts';
import {
  loadStorageSnapshotAsync,
  resetMemoryStorageForTests,
  RUN_STORAGE_KEY,
  WORLD_STORAGE_KEY,
} from '../src/game/storage.ts';
import type { GameState, ItemId } from '../src/game/types.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

test('Phase2 Batch 3: 4 个探索/经济法术及对应法卷数值核对与重复法卷不消耗', () => {
  assert.deepEqual([SPELLS_CATALOG.wilds_blessing.manaCost, SPELLS_CATALOG.wilds_blessing.sanityDeltaOnCast, SPELLS_CATALOG.wilds_blessing.usableInCombat, SPELLS_CATALOG.wilds_blessing.usableOutOfCombat], [12, -3, false, true]);
  assert.deepEqual([SPELLS_CATALOG.abundance.manaCost, SPELLS_CATALOG.abundance.sanityDeltaOnCast, SPELLS_CATALOG.abundance.usableInCombat, SPELLS_CATALOG.abundance.usableOutOfCombat], [10, -2, false, true]);
  assert.deepEqual([SPELLS_CATALOG.alchemy.manaCost, SPELLS_CATALOG.alchemy.sanityDeltaOnCast, SPELLS_CATALOG.alchemy.usableInCombat, SPELLS_CATALOG.alchemy.usableOutOfCombat], [8, -2, false, true]);
  assert.deepEqual([SPELLS_CATALOG.charm.manaCost, SPELLS_CATALOG.charm.sanityDeltaOnCast, SPELLS_CATALOG.charm.usableInCombat, SPELLS_CATALOG.charm.usableOutOfCombat], [10, -3, false, true]);

  const { state: base, world } = newSession('exiled_hunter');
  for (const [tomeId, spellId] of [
    ['tome_wilds_blessing', 'wilds_blessing'],
    ['tome_abundance', 'abundance'],
    ['tome_alchemy', 'alchemy'],
    ['tome_charm', 'charm'],
  ] as const) {
    assert.equal(ITEMS_CATALOG[tomeId].grantsSpell, spellId);
    let s = grantItemToState(base, tomeId, 1, fixedRoll).state;
    s = grantItemToState(s, tomeId, 1, fixedRoll).state;
    const tomes = s.inventory.filter((i) => i.itemId === tomeId);
    const r1 = useSupplyItem(s, world, tomes[0].instanceId, fixedRoll);
    assert.equal(r1.error, undefined);
    assert.ok(r1.state.knownSpells.includes(spellId));
    const r2 = useSupplyItem(r1.state, r1.world, tomes[1].instanceId, fixedRoll);
    assert.ok(r2.error, `${tomeId} 重复研读必须被拒绝且不消耗`);
    assert.equal(r2.state.inventory.filter((i) => i.itemId === tomeId).length, 1);
  }
});

test('Phase2 Batch 3: 荒野祝福（3次有效移动-4最低0、禁止刷新、与艾琳/静林露/轻盈/独行融入暗影组合）', () => {
  const { state: base, world } = newSession('exiled_hunter');
  let s: GameState = { ...base, mana: 30, sanity: 70, stamina: 100, knownSpells: ['wilds_blessing'] };

  // 战斗中禁止施放探索法术
  const inCombat = createCombatState('snow_wolf', s).nextState;
  assert.equal(explorationSpellAvailability(inCombat, 'wilds_blessing').canCast, false);

  // 正常施放：12 法力、-3 理智
  const cast1 = castExplorationSpell(s, world, 'wilds_blessing', fixedRoll);
  assert.equal(cast1.error, undefined);
  assert.equal(cast1.state.mana, 18);
  assert.equal(cast1.state.sanity, 67);
  assert.equal(cast1.state.explorationSpellEffects!.wildsBlessingMovesLeft, 3);

  // 禁止重复施放刷新（即使法力充足）
  const repeat = castExplorationSpell(cast1.state, cast1.world, 'wilds_blessing', fixedRoll);
  assert.ok(repeat.error);
  assert.equal(repeat.state.mana, 18);

  // 常规移动耗体 12 - 4 = 8；失败移动（未相连节点）不消耗次数
  assert.equal(computeEffectiveStaminaCost(cast1.state, 12, true), 8);
  const badMove = moveToMapNode(cast1.state, cast1.world, 'wilds_core', fixedRoll);
  assert.ok(badMove.error);
  assert.equal(badMove.state.explorationSpellEffects!.wildsBlessingMovesLeft, 3);

  // 组合测试：艾琳(-3) + 静林露(-3) + 轻盈(×0.7 -> 4) + 荒野祝福(-4) => 最低 0！
  let combo = recruitCompanion(cast1.state, 'erin');
  combo = {
    ...combo,
    stamina: 80,
    modifiers: [
      { id: 'potion_quietwood', kind: 'potion', remainingActions: 3, durationUnit: 'exploration_action' },
      { id: 'nimble', kind: 'blessing', remainingActions: 4, durationUnit: 'exploration_action' },
    ],
  };
  assert.equal(computeEffectiveStaminaCost(combo, 12, true), 0);
  const m1 = moveToMapNode(combo, cast1.world, 'pine_trail', fixedRoll);
  assert.equal(m1.error, undefined);
  assert.equal(m1.state.stamina, 80, '组合减免后最低 0 体力，不扣体力');
  assert.equal(m1.state.explorationSpellEffects!.wildsBlessingMovesLeft, 2);

  // 独行融入暗影移动原本就 0 体：不浪费荒野祝福次数！
  const soloShadow: GameState = {
    ...m1.state,
    companion: null,
    flowerLanguage: { ...m1.state.flowerLanguage, permanent: ['shadow_meld'] },
  };
  const mSolo = moveToMapNode(soloShadow, m1.world, 'hunter_cabin', fixedRoll);
  assert.equal(mSolo.state.explorationSpellEffects!.wildsBlessingMovesLeft, 2, '独行融入暗影免体移动不得白耗荒野祝福');

  // 解除融入暗影后继续 2 次常规移动耗尽荒野祝福，之后恢复 12 体力并允许再次施放
  const plain: GameState = {
    ...cast1.state,
    explorationSpellEffects: { ...cast1.state.explorationSpellEffects!, wildsBlessingMovesLeft: 2 },
    stamina: 100,
    mana: 20,
  };
  const mvA = moveToMapNode(plain, world, 'pine_trail', fixedRoll);
  assert.equal(mvA.state.stamina, 92); // 100 - 8
  assert.equal(mvA.state.explorationSpellEffects!.wildsBlessingMovesLeft, 1);
  const mvB = moveToMapNode(mvA.state, mvA.world, 'hunter_cabin', fixedRoll);
  assert.equal(mvB.state.stamina, 84); // 92 - 8
  assert.equal(mvB.state.explorationSpellEffects!.wildsBlessingMovesLeft, 0);
  assert.equal(computeEffectiveStaminaCost(mvB.state, 12, true), 12);
  assert.equal(explorationSpellAvailability(mvB.state, 'wilds_blessing').canCast, true);
});

test('Phase2 Batch 3: 丰饶（下次有效调查+1普通浆果、重复/失败不消耗、全图查完禁施、与尼克斯组合）', () => {
  const { state: base, world } = newSession('exiled_hunter');
  let s: GameState = { ...base, mana: 30, sanity: 70, stamina: 100, knownSpells: ['abundance'] };

  // 全图已调查完毕时无收益，禁止施放
  const allInvestigated: GameState = { ...s, investigatedNodeIds: MAP_NODE_LIST.map((n) => n.id) };
  assert.equal(explorationSpellAvailability(allInvestigated, 'abundance').canCast, false);

  const cast = castExplorationSpell(s, world, 'abundance', fixedRoll);
  assert.equal(cast.error, undefined);
  assert.equal(cast.state.mana, 20);
  assert.equal(cast.state.sanity, 68);
  assert.equal(cast.state.explorationSpellEffects!.abundanceActive, true);
  // 禁止重复施放
  assert.ok(castExplorationSpell(cast.state, cast.world, 'abundance', fixedRoll).error);

  // 体力不足调查失败不消耗丰饶
  const lowSta = investigateCurrentNode({ ...cast.state, stamina: 5 }, cast.world, () => 0);
  assert.ok(lowSta.error);
  assert.equal(lowSta.state.explorationSpellEffects!.abundanceActive, true);

  // 与尼克斯低理智调查加成组合：获得不知名块根 + 尼克斯奖励 + 丰饶普通浆果，且消耗丰饶
  const withNyx: GameState = {
    ...cast.state,
    currentNodeId: 'mist_hollow',
    sanity: 25,
    stamina: 80,
    inventory: [],
    companion: {
      npcId: 'nyx',
      name: { zh: '尼克斯', en: 'Nyx' },
      race: 'darkkin',
      ability: 'darkkin_insight',
      abilityDesc: { zh: '低理智洞察', en: 'Insight' },
    },
  };
  const inv1 = investigateCurrentNode(withNyx, cast.world, () => 0);
  assert.equal(inv1.error, undefined);
  assert.equal(inv1.state.explorationSpellEffects!.abundanceActive, false);
  const gainedIds = inv1.state.inventory.map((i) => i.itemId);
  assert.ok(gainedIds.includes('unknown_tuber'));
  assert.ok(
    EXPLORATION_SPELL_CONFIG.abundanceCommonBerryPool.some((b) => gainedIds.includes(b)),
    '丰饶应额外发放 1 份普通浆果（红/黄/蓝）'
  );

  // 再次施放丰饶后对已调查节点重复调查失败：不消耗丰饶！
  const cast2 = castExplorationSpell({ ...inv1.state, mana: 20 }, inv1.world, 'abundance', fixedRoll);
  assert.equal(cast2.error, undefined);
  const dupInv = investigateCurrentNode(cast2.state, cast2.world, () => 0);
  assert.ok(dupInv.error);
  assert.equal(dupInv.state.explorationSpellEffects!.abundanceActive, true, '重复调查失败不得消耗丰饶');
});

test('Phase2 Batch 3: 炼金术（野外成功炼金免体不免材料、营地免费/失败/锻造不消耗）', () => {
  const { state: base, world } = newSession('exiled_hunter');
  let s: GameState = {
    ...base,
    currentNodeId: 'camp_edge',
    mana: 30,
    sanity: 70,
    stamina: 80,
    knownSpells: ['alchemy'],
    inventory: [],
  };
  s = grantItemToState(s, 'pine_resin', 4, fixedRoll).state;
  s = grantItemToState(s, 'red_berry', 4, fixedRoll).state;
  s = grantItemToState(s, 'scrap_metal', 4, fixedRoll).state;
  s = grantItemToState(s, 'bone_material', 2, fixedRoll).state;
  s = grantItemToState(s, 'pine_torch', 1, fixedRoll).state;

  const cast = castExplorationSpell(s, world, 'alchemy', fixedRoll);
  assert.equal(cast.error, undefined);
  assert.equal(cast.state.mana, 22);
  assert.equal(cast.state.sanity, 68);
  assert.equal(cast.state.explorationSpellEffects!.alchemyFreeCraftActive, true);
  assert.ok(castExplorationSpell(cast.state, cast.world, 'alchemy', fixedRoll).error);

  // 1. 营地免费炼金不消耗炼金术
  const campBrew = attemptCraftRecipe(cast.state, cast.world, 'brew_minor_health', fixedRoll);
  assert.equal(campBrew.error, undefined);
  assert.equal(campBrew.state.stamina, 80);
  assert.equal(campBrew.state.explorationSpellEffects!.alchemyFreeCraftActive, true, '营地免费炼金不得消耗炼金术');

  // 2. 野外材料不足炼金失败不消耗炼金术
  const wildNoMat: GameState = { ...campBrew.state, currentNodeId: 'pine_trail', inventory: [] };
  const failBrew = attemptCraftRecipe(wildNoMat, campBrew.world, 'brew_minor_health', fixedRoll);
  assert.ok(failBrew.error);
  assert.equal(failBrew.state.explorationSpellEffects!.alchemyFreeCraftActive, true);

  // 3. 野外锻造（非炼金工站）不享受也不消耗炼金术
  const wildForge = attemptCraftRecipe(
    { ...campBrew.state, currentNodeId: 'pine_trail' },
    campBrew.world,
    'craft_whetstone',
    fixedRoll
  );
  assert.equal(wildForge.error, undefined);
  assert.ok(wildForge.state.stamina < 80);
  assert.equal(wildForge.state.explorationSpellEffects!.alchemyFreeCraftActive, true);

  // 4. 野外原本需耗体力的炼金成功：免体力、正常扣材料、消耗炼金术！
  const wildStaminaBefore = wildForge.state.stamina;
  const resinBefore = wildForge.state.inventory.find((i) => i.itemId === 'pine_resin')!.quantity;
  const wildBrew = attemptCraftRecipe(wildForge.state, wildForge.world, 'brew_minor_health', fixedRoll);
  assert.equal(wildBrew.error, undefined);
  assert.equal(wildBrew.state.stamina, wildStaminaBefore, '炼金术免除野外炼金体力消耗');
  assert.equal(wildBrew.state.inventory.find((i) => i.itemId === 'pine_resin')!.quantity, resinBefore - 1, '不免材料');
  assert.equal(wildBrew.state.explorationSpellEffects!.alchemyFreeCraftActive, false);
});

test('Phase2 Batch 3: 魅力（非敌对首件九折、择优不叠加、不绕通缉/销账、25配方零套利）', () => {
  const { state: base, world } = newSession('exiled_hunter');
  let s: GameState = { ...base, mana: 30, sanity: 70, gold: 200, knownSpells: ['charm'] };

  const cast = castExplorationSpell(s, world, 'charm', fixedRoll);
  assert.equal(cast.error, undefined);
  assert.equal(cast.state.mana, 20);
  assert.equal(cast.state.sanity, 67);
  assert.equal(cast.state.explorationSpellEffects!.charmTradeDiscountActive, true);
  assert.ok(castExplorationSpell(cast.state, cast.world, 'charm', fixedRoll).error);

  // 1. 商队通缉时不得绕过 2× 加价，且不消耗魅力
  const wantedWorld = applyCaravanRelationAction(world, 'trigger_wanted', 1).world;
  const wantedTrade = buildNpcTradeSession('marrow', cast.state, wantedWorld);
  assert.equal(wantedTrade.caravanWantedSurcharge, true);
  assert.equal(wantedTrade.charmDiscountActive, undefined);
  const bandageWantedPrice = wantedTrade.offers.find((o) => o.itemId === 'field_bandage')!.price;
  assert.equal(bandageWantedPrice, ITEMS_CATALOG.field_bandage.basePrice * 2);

  // 销账费用（马罗夜灯账本 28 金 & 荒原行商代办 42 金）完全不受魅力影响，也不消耗魅力
  const atMarrowClear = enterEvent(
    { ...cast.state, currentNodeId: 'bone_cairn', gold: 100 },
    'v3_npc_marrow_midnight_ledger',
    { reason: 'encounter' }
  );
  const cleared = resolveEventChoice(atMarrowClear, wantedWorld, 'v3_npc_marrow_clear_wanted', fixedRoll);
  assert.equal(cleared.error, undefined);
  assert.equal(cleared.state.gold, 72, '马罗销账费用必须严格保持 28 金币');
  assert.equal(cleared.state.explorationSpellEffects!.charmTradeDiscountActive, true);

  const deadMarrowWantedWorld = { ...wantedWorld, slainUniqueNpcIds: ['marrow'] };
  const atPeddlerClear = enterEvent(
    { ...cast.state, currentNodeId: 'hunter_cabin', gold: 100 },
    'npc_wanderer_peddler',
    { reason: 'encounter' }
  );
  const clearedProxy = resolveEventChoice(atPeddlerClear, deadMarrowWantedWorld, 'wanderer_clear_wanted', fixedRoll);
  assert.equal(clearedProxy.error, undefined);
  assert.equal(clearedProxy.state.gold, 58, '荒原行商代办销账费用必须严格保持 42 金币');
  assert.equal(clearedProxy.state.explorationSpellEffects!.charmTradeDiscountActive, true);

  // 2. 与现有更优折扣（商路首件八五折 0.85 或友好声誉 0.85）择优不叠加，且不白耗魅力
  const discountWorld = applyCaravanRelationAction(world, 'grant_discount', 1).world;
  const gen2Session = newSession('exiled_hunter', { ...discountWorld, generation: 2 });
  const gen2Charm: GameState = {
    ...gen2Session.state,
    gold: 200,
    explorationSpellEffects: {
      wildsBlessingMovesLeft: 0,
      abundanceActive: false,
      alchemyFreeCraftActive: false,
      charmTradeDiscountActive: true,
    },
  };
  const giftTrade = buildNpcTradeSession('marrow', gen2Charm, gen2Session.world);
  assert.equal(giftTrade.firstItemDiscountActive, true);
  assert.equal(giftTrade.charmDiscountActive, undefined, '已有更优 85 折时不得与魅力 9 折叠加');
  const buyWithGift = buyFromTradeSessionWithWorld(
    { ...gen2Charm, trade: giftTrade },
    gen2Session.world,
    'field_bandage',
    fixedRoll
  );
  assert.equal(buyWithGift.error, undefined);
  assert.equal(buyWithGift.state.explorationSpellEffects!.charmTradeDiscountActive, true, '走 85 折未消耗魅力');

  // 3. 中立非敌对交易首件享受九折，购买后核销魅力并还原第二件原价！
  const neutralTrade = buildNpcTradeSession('marrow', cast.state, world);
  assert.equal(neutralTrade.charmDiscountActive, true);
  const offer1 = neutralTrade.offers.find((o) => o.itemId === 'field_bandage')!;
  const expectedNine = Math.max(2, Math.round(ITEMS_CATALOG.field_bandage.basePrice * 0.9));
  assert.equal(offer1.price, expectedNine);
  const bought1 = buyFromTradeSessionWithWorld(
    { ...cast.state, trade: neutralTrade },
    world,
    'field_bandage',
    fixedRoll
  );
  assert.equal(bought1.error, undefined);
  assert.equal(bought1.state.explorationSpellEffects!.charmTradeDiscountActive, false);
  assert.equal(bought1.state.trade!.charmDiscountActive, false);
  const offerAfter = bought1.state.trade!.offers.find((o) => o.itemId === 'field_bandage')!;
  assert.equal(offerAfter.price, ITEMS_CATALOG.field_bandage.basePrice, '首件购入后后续商品恢复原价');

  // 4. 25 配方在魅力九折下的经济套利重算：魅力最低折扣系数 0.90 > 0.85，严禁任何成品卖价 >= 原料九折买价合计
  const nonBuyableRawMeats = new Set<ItemId>(['raw_meat', 'boar_meat', 'elk_meat']);
  for (const recipe of CRAFT_RECIPES) {
    if (recipe.station === 'cooking') continue;
    const outPrice = Math.max(1, Math.floor(ITEMS_CATALOG[recipe.result].basePrice * 0.55)) * (recipe.resultQuantity ?? 1);
    const buyableCostNine = recipe.ingredients
      .filter((ing) => !nonBuyableRawMeats.has(ing.itemId))
      .reduce((acc, ing) => acc + Math.max(2, Math.round(ITEMS_CATALOG[ing.itemId].basePrice * 0.9)) * ing.quantity, 0);
    assert.ok(outPrice < buyableCostNine, `配方 ${recipe.id} 在魅力九折下必须严格防套利 (${outPrice} < ${buyableCostNine})`);
  }
});

test('Phase2 Batch 3: 探索法术状态 V2 读写往返与旧 V0.1 存档兼容归一化', async (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Reflect.deleteProperty(globalThis, 'localStorage');
  resetMemoryStorageForTests();
  t.after(() => {
    resetMemoryStorageForTests();
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
  });

  const { state: base, world } = newSession('exiled_hunter');
  let s: GameState = { ...base, mana: 50, maxMana: 50, knownSpells: ['wilds_blessing', 'abundance', 'alchemy', 'charm'] };
  s = castExplorationSpell(s, world, 'wilds_blessing', fixedRoll).state;
  s = castExplorationSpell(s, world, 'abundance', fixedRoll).state;
  s = castExplorationSpell(s, world, 'alchemy', fixedRoll).state;
  s = castExplorationSpell(s, world, 'charm', fixedRoll).state;

  const saved = await persistRunAndWorldAsync(s, world);
  assert.equal(saved.ok, true);
  const loaded = await loadStorageSnapshotAsync();
  assert.equal(loaded.status, 'OK');
  assert.deepEqual(loaded.activeRun!.explorationSpellEffects, {
    wildsBlessingMovesLeft: 3,
    abundanceActive: true,
    alchemyFreeCraftActive: true,
    charmTradeDiscountActive: true,
  });

  // 旧 V0.1 裸 JSON 存档缺失 explorationSpellEffects 时无损归一化为全关/0
  resetMemoryStorageForTests();
  const rawLegacy = { ...base } as Record<string, unknown>;
  delete rawLegacy.explorationSpellEffects;
  const map = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => map.set(k, v),
      removeItem: (k: string) => map.delete(k),
      clear: () => map.clear(),
    },
  });
  map.set(WORLD_STORAGE_KEY, JSON.stringify(world));
  map.set(RUN_STORAGE_KEY, JSON.stringify(rawLegacy));
  const migrated = await loadStorageSnapshotAsync();
  assert.equal(migrated.status, 'OK');
  assert.deepEqual(migrated.activeRun!.explorationSpellEffects, {
    wildsBlessingMovesLeft: 0,
    abundanceActive: false,
    alchemyFreeCraftActive: false,
    charmTradeDiscountActive: false,
  });
});
