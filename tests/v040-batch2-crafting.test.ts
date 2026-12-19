import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { createCombatState } from '../src/game/combat.ts';
import {
  COOKING_RECIPES,
  CRAFT_RECIPES,
  FIELD_CRAFT_RECIPES,
  getItemSellPrice,
  ITEMS_CATALOG,
} from '../src/game/data/items.ts';
import { NPCS_CATALOG } from '../src/game/data/npcs.ts';
import {
  attemptCraftFieldRecipe,
  attemptCraftRecipe,
  cookFoodWithMethod,
  grantItemToState,
} from '../src/game/engine.ts';
import type { GameState, ItemId } from '../src/game/types.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

const UNPURCHASABLE_MEATS = new Set<ItemId>(['raw_meat', 'boar_meat', 'elk_meat']);

function minDiscountedBuyPrice(itemId: ItemId): number {
  const base = ITEMS_CATALOG[itemId].basePrice;
  return Math.max(2, Math.round(base * 0.7225));
}

function stockForRecipe(base: GameState, recipeId: string): GameState {
  const recipe = CRAFT_RECIPES.find((r) => r.id === recipeId)!;
  let next: GameState = { ...base, inventory: [], equippedWeaponInstanceId: null };
  for (const ing of recipe.ingredients) {
    next = grantItemToState(next, ing.itemId, ing.quantity, fixedRoll).state;
  }
  if ((recipe.fireDurabilityCost ?? 0) > 0) {
    next = grantItemToState(next, 'pine_torch', 1, fixedRoll).state;
  }
  return next;
}

test('V0.4.0 Batch 2: 30配方完整注册（烹饪3+锻造13+炼金14）且保留既有兼容导出', () => {
  assert.equal(CRAFT_RECIPES.length, 30);
  assert.equal(CRAFT_RECIPES.filter((r) => r.station === 'cooking').length, 3);
  assert.equal(CRAFT_RECIPES.filter((r) => r.station === 'forging').length, 13);
  assert.equal(CRAFT_RECIPES.filter((r) => r.station === 'alchemy').length, 14);
  assert.equal(new Set(CRAFT_RECIPES.map((r) => r.id)).size, 30);
  assert.equal(COOKING_RECIPES.length, 3);
  assert.equal(FIELD_CRAFT_RECIPES.length, 2);
});

test('V0.4.0 Batch 2: 全量25配方经济套利不变量与生肉库存守卫校验', () => {
  // 守卫：raw_meat / boar_meat / elk_meat 不得出现在任何商人基础库存中
  for (const npc of Object.values(NPCS_CATALOG)) {
    for (const stockId of npc.baseStockIds ?? []) {
      assert.equal(
        UNPURCHASABLE_MEATS.has(stockId),
        false,
        `NPC ${npc.id} should not sell unpurchasable meat ${stockId}`
      );
    }
  }

  for (const recipe of CRAFT_RECIPES) {
    const outDef = ITEMS_CATALOG[recipe.result];
    assert.ok(outDef, `Unknown result ${recipe.result}`);
    const sellPrice = getItemSellPrice({
      instanceId: 'probe',
      itemId: recipe.result,
      quantity: 1,
      durability: outDef.maxDurability,
      maxDurability: outDef.maxDurability,
    }) * (recipe.resultQuantity ?? 1);

    const purchasableIngredients = recipe.ingredients.filter((ing) => !UNPURCHASABLE_MEATS.has(ing.itemId));
    if (purchasableIngredients.length === 0) {
      // 烹饪 3 配方全部原料为不可购买生肉，已通过上方库存守卫豁免
      assert.equal(recipe.station, 'cooking');
      continue;
    }

    const minCostSum = purchasableIngredients.reduce(
      (sum, ing) => sum + minDiscountedBuyPrice(ing.itemId) * ing.quantity,
      0
    );
    assert.ok(
      sellPrice < minCostSum,
      `Arbitrage violated on ${recipe.id}: sell=${sellPrice} >= minBuySum=${minCostSum}`
    );
  }
});

test('V0.4.0 Batch 2: 战斗中封锁全部25配方且失败零副作用', () => {
  const { state: base, world } = newSession('exiled_hunter');
  for (const recipe of CRAFT_RECIPES) {
    const stocked = createCombatState('snow_wolf', stockForRecipe(base, recipe.id)).nextState;
    const beforeSnapshot = JSON.stringify({ inv: stocked.inventory, stam: stocked.stamina });
    const res = attemptCraftRecipe(stocked, world, recipe.id, fixedRoll);
    assert.ok(res.error, `Expected combat block on ${recipe.id}`);
    assert.equal(JSON.stringify({ inv: res.state.inventory, stam: res.state.stamina }), beforeSnapshot);
  }
});

test('V0.4.0 Batch 2: 营地与猎屋炼金免体力、野外炼金扣体力、材料或体力不足零副作用', () => {
  const { state: base, world } = newSession('exiled_hunter');

  // 营地 (camp_edge) 炼金免费
  let campState = stockForRecipe({ ...base, currentNodeId: 'camp_edge', stamina: 10 }, 'brew_minor_health');
  const campBrew = attemptCraftRecipe(campState, world, 'brew_minor_health', fixedRoll);
  assert.equal(campBrew.error, undefined);
  assert.equal(campBrew.state.stamina, 10);
  assert.ok(campBrew.state.inventory.some((it) => it.itemId === 'minor_health_potion' && it.quantity === 1));

  // 废弃猎屋 (hunter_cabin) 炼金免费
  let cabinState = stockForRecipe({ ...base, currentNodeId: 'hunter_cabin', stamina: 0 }, 'brew_frostmarrow_elixir');
  const cabinBrew = attemptCraftRecipe(cabinState, world, 'brew_frostmarrow_elixir', fixedRoll);
  assert.equal(cabinBrew.error, undefined);
  assert.equal(cabinBrew.state.stamina, 0);
  assert.ok(cabinBrew.state.inventory.some((it) => it.itemId === 'frostmarrow_elixir' && it.quantity === 1));

  // 野外 (pine_trail) 炼金扣 8 体力，不足时失败且零副作用
  let wildLow = stockForRecipe({ ...base, currentNodeId: 'pine_trail', stamina: 7 }, 'brew_frostmarrow_elixir');
  const failed = attemptCraftRecipe(wildLow, world, 'brew_frostmarrow_elixir', fixedRoll);
  assert.ok(failed.error);
  assert.equal(failed.state.stamina, 7);
  assert.equal(failed.state.inventory.length, wildLow.inventory.length);

  let wildOk = { ...wildLow, stamina: 8 };
  const okWild = attemptCraftRecipe(wildOk, world, 'brew_frostmarrow_elixir', fixedRoll);
  assert.equal(okWild.error, undefined);
  assert.equal(okWild.state.stamina, 0);
  assert.ok(okWild.state.inventory.some((it) => it.itemId === 'frostmarrow_elixir' && it.quantity === 1));

  // 缺料失败零副作用（不扣体力、不扣已有材料）
  let missingMat: GameState = { ...base, currentNodeId: 'pine_trail', stamina: 50, inventory: [] };
  missingMat = grantItemToState(missingMat, 'pine_resin', 1, fixedRoll).state;
  const failMat = attemptCraftRecipe(missingMat, world, 'craft_pine_torch', fixedRoll);
  assert.ok(failMat.error);
  assert.equal(failMat.state.stamina, 50);
  assert.equal(failMat.state.inventory[0].quantity, 1);
});

test('V0.4.0 Batch 2: 不可堆叠实例择优、火源优先级、确定性rng无关及旧接口兼容', () => {
  const { state: base, world } = newSession('exiled_hunter');

  // 1. 不可堆叠原料择优：重铸余烬之刃优先消耗未装备/低强化匕首
  let s: GameState = { ...base, inventory: [], equippedWeaponInstanceId: null };
  s = grantItemToState(s, 'rusty_dagger', 1, fixedRoll).state;
  s = grantItemToState(s, 'rusty_dagger', 1, fixedRoll).state;
  s = grantItemToState(s, 'enhance_stone', 1, fixedRoll).state;
  const [goodDagger, spareDagger] = s.inventory.filter((it) => it.itemId === 'rusty_dagger');
  s = {
    ...s,
    equippedWeaponInstanceId: goodDagger.instanceId,
    inventory: s.inventory.map((it) =>
      it.instanceId === goodDagger.instanceId ? { ...it, enhanceLevel: 2, durability: 12 } : it
    ),
  };
  const reforged = attemptCraftRecipe(s, world, 'craft_ember_blade', fixedRoll);
  assert.equal(reforged.error, undefined);
  assert.ok(reforged.state.inventory.some((it) => it.instanceId === goodDagger.instanceId));
  assert.ok(!reforged.state.inventory.some((it) => it.instanceId === spareDagger.instanceId));
  assert.ok(reforged.state.inventory.some((it) => it.itemId === 'ember_blade'));

  // 2. 火源优先级：淬锻霜铁战斧优先扣火把耐久，不碰余烬之刃
  let axeState = stockForRecipe({ ...base, currentNodeId: 'pine_trail', stamina: 50 }, 'craft_frost_axe');
  axeState = grantItemToState(axeState, 'ember_blade', 1, fixedRoll).state;
  const emberBefore = axeState.inventory.find((it) => it.itemId === 'ember_blade')!.durability;
  const torchBefore = axeState.inventory.find((it) => it.itemId === 'pine_torch')!.durability!;
  const forgedAxe = attemptCraftRecipe(axeState, world, 'craft_frost_axe', fixedRoll);
  assert.equal(forgedAxe.error, undefined);
  assert.equal(forgedAxe.state.inventory.find((it) => it.itemId === 'ember_blade')!.durability, emberBefore);
  assert.equal(forgedAxe.state.inventory.find((it) => it.itemId === 'pine_torch')!.durability, torchBefore - 1);

  // 3. 确定性制作：不同显式 RNG 返回一致的成功结果、材料扣减与产物
  const r0 = attemptCraftRecipe(axeState, world, 'craft_frost_axe', () => 0.0);
  const r9 = attemptCraftRecipe(axeState, world, 'craft_frost_axe', () => 0.99);
  assert.equal(r0.error, undefined);
  assert.equal(r9.error, undefined);
  assert.equal(r0.state.stamina, r9.state.stamina);
  assert.deepEqual(
    r0.state.inventory.map((i) => [i.itemId, i.quantity, i.durability]),
    r9.state.inventory.map((i) => [i.itemId, i.quantity, i.durability])
  );

  // 4. 兼容旧接口：attemptCraftFieldRecipe & cookFoodWithMethod
  const legacyCook = cookFoodWithMethod(stockForRecipe(base, 'cook_raw_meat'), world, 'cook_raw_meat', 'torch', fixedRoll);
  assert.equal(legacyCook.error, undefined);
  assert.ok(legacyCook.state.inventory.some((i) => i.itemId === 'cooked_meat'));

  const legacyForge = attemptCraftFieldRecipe(stockForRecipe(base, 'craft_whetstone'), 'craft_whetstone', fixedRoll);
  assert.equal(legacyForge.error, undefined);
  assert.ok(legacyForge.state.inventory.some((i) => i.itemId === 'whetstone'));
});

test('V0.4.0 Batch 2: 行囊页静态渲染展示三工站与武器涂层按钮', () => {
  const source = `
    import React from 'react';
    import { renderToStaticMarkup } from 'react-dom/server';
    import { InventoryTab } from './src/components/InventoryTab.tsx';
    import { grantItemToState } from './src/game/engine.ts';
    import { newSession, fixedRoll } from './tests/v011-fixtures.ts';
    const { state: base } = newSession('exiled_hunter');
    const withCoating = grantItemToState(base, 'reinforced_coating', 1, fixedRoll).state;
    const out = {};
    for (const lang of ['zh', 'en']) {
      out[lang] = renderToStaticMarkup(
        React.createElement(InventoryTab, {
          lang,
          state: withCoating,
          onUseItem: () => {},
          onEquipWeapon: () => {},
          onRepairWeapon: () => {},
          onEnhanceWeapon: () => {},
          onCoatWeapon: () => {},
          onDiscardItem: () => {},
          onCook: () => {},
          onCraft: () => {},
        })
      );
    }
    console.log(JSON.stringify(out));
  `;
  const raw = execFileSync(process.execPath, ['--import', 'tsx', '--input-type=module'], {
    input: source,
    encoding: 'utf8',
  });
  const html = JSON.parse(raw) as { zh: string; en: string };
  assert.match(html.zh, /荒野炼金/);
  assert.match(html.zh, /锻造与整备/);
  assert.match(html.zh, /涂抹/);
  assert.match(html.en, /Alchemy/);
  assert.match(html.en, /Forging &amp; Prep/);
  assert.match(html.en, /Coat/);
});
