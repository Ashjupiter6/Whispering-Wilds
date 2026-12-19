import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCombatState } from '../src/game/combat.ts';
import { CRAFT_RECIPES, ITEMS_CATALOG } from '../src/game/data/items.ts';
import { ENEMIES_CATALOG, NPCS_CATALOG } from '../src/game/data/npcs.ts';
import { GAME_EVENTS } from '../src/game/events/registry.ts';
import { attemptCraftRecipe, createInventoryItem, grantItemToState, previewCraftRecipe, supplyUseError, useSupplyItem } from '../src/game/engine.ts';
import type { GameState, ItemId } from '../src/game/types.ts';
import { countItem, fixedRoll, newSession } from './v011-fixtures.ts';

const noRoll = () => assert.fail('此配方和产物初始化无需掷点');

// 独立于配方目录核对成品、原料及附加成本。最后一列为野外体耗。
const specs = [
  ['cook_raw_meat', 'cooked_meat', 'raw_meat', 0],
  ['cook_boar_meat', 'cooked_boar_meat', 'boar_meat', 0],
  ['cook_elk_meat', 'cooked_elk_meat', 'elk_meat', 0],
  ['craft_rusty_dagger', 'rusty_dagger', 'scrap_metal pine_torch', 0],
  ['craft_ember_blade', 'ember_blade', 'rusty_dagger enhance_stone', 0],
  ['craft_pine_torch', 'pine_torch', 'pine_resin pine_resin charcoal', 4],
  ['craft_field_bandage', 'field_bandage', 'tough_vine pine_resin', 4],
  ['craft_whetstone', 'whetstone', 'scrap_metal bone_material', 6],
  ['craft_hunter_spear', 'hunter_spear', 'scrap_metal bone_material bone_material tough_vine', 8],
  ['craft_frost_axe', 'frost_axe', 'scrap_metal scrap_metal frost_core bone_material', 10],
  ['craft_reinforced_coating', 'reinforced_coating', 'pine_resin enhance_stone', 6],
  ['forge_ebony_club', 'ebony_club', 'tree_heart bone_material bone_material pine_resin pine_resin', 12],
  ['forge_antler_warblade', 'antler_warblade', 'giant_elk_antler enhance_stone frost_core', 14],
  ['forge_soul_scourge', 'soul_scourge', 'soul_fragment nightmare_matter tough_vine tough_vine', 14],
  ['forge_mantis_twin_blades', 'mantis_twin_blades', 'mantis_left_arm mantis_right_arm enhance_stone', 14],
  ['forge_life_blade', 'life_blade', 'tree_heart life_essence life_essence soul_fragment', 16],
  ['brew_minor_health', 'minor_health_potion', 'red_berry red_berry pine_resin', 4],
  ['brew_calming_potion', 'calming_potion', 'blue_berry blue_berry pine_resin', 4],
  ['brew_antidote', 'antidote', 'milk_mushroom pine_resin', 4],
  ['brew_stamina_tonic', 'stamina_tonic', 'yellow_berry yellow_berry pine_resin', 4],
  ['brew_mana_elixir', 'mana_elixir', 'purple_berry blue_berry', 4],
  ['brew_greater_health', 'greater_health_potion', 'minor_health_potion life_essence', 6],
  ['brew_greater_calming', 'greater_calming_potion', 'calming_potion matsutake', 6],
  ['brew_greater_mana', 'greater_mana_elixir', 'mana_elixir shadow_shard', 6],
  ['brew_purifying_draught', 'purifying_draught', 'antidote milk_mushroom charcoal', 6],
  ['brew_ironskin_tonic', 'ironskin_tonic', 'boar_hide bone_material pine_resin', 6],
  ['brew_moon_dew', 'moon_dew', 'blue_berry blue_berry shadow_shard', 6],
  ['brew_quietwood_dew', 'quietwood_dew', 'pine_resin pine_resin tough_vine life_essence', 6],
  ['brew_bloodhound_serum', 'bloodhound_serum', 'raw_meat life_essence charcoal', 6],
  ['brew_frostmarrow_elixir', 'frostmarrow_elixir', 'frost_core bone_material pine_resin', 8],
] as const;

test('所有配方原料有生产来源，战利品、商人和已开放事件覆盖完整目录', () => {
  const sources = new Set(Object.values(NPCS_CATALOG).flatMap(n => n.baseStockIds ?? []));
  for (const enemy of Object.values(ENEMIES_CATALOG)) {
    if (enemy.guaranteedDrop) sources.add(enemy.guaranteedDrop);
    if (enemy.bonusMaterialDrop) sources.add(enemy.bonusMaterialDrop.itemId);
    for (const item of [...enemy.lootItems ?? [], ...enemy.supplementalLoot?.items ?? []]) sources.add(item);
  }
  // 巨鹿首杀在 combat.ts 中由代码保底发放 giant_elk_antler（不写入静态 lootItems 以免改变旧掉落池权重）
  sources.add('giant_elk_antler');
  for (const event of GAME_EVENTS) for (const choice of event.choices) {
    if (event.pendingFeatureTag || choice.pendingFeatureTag || choice.condition?.pendingFeatureTag) continue;
    for (const id of choice.effect?.addItems ?? []) sources.add(id);
  }
  assert.deepEqual(CRAFT_RECIPES.map(r => r.id).sort(), specs.map(s => s[0]).sort());
  for (const r of CRAFT_RECIPES) for (const ing of r.ingredients) assert.ok(sources.has(ing.itemId), ing.itemId);
});

for (const [id, output, materials, cost] of specs) {
  test('实制、预检、缺料、精确扣费 ' + id, () => {
    const recipe = CRAFT_RECIPES.find(r => r.id === id)!;
    const {state: base, world} = newSession();
    const cooking = id.startsWith('cook_');
    const needsFire = cooking || id === 'craft_frost_axe';
    let s: GameState = { ...base, stamina: cost, currentNodeId: 'pine_trail', inventory: [], equippedWeaponInstanceId: null };
    if (needsFire) s.inventory.push({ ...createInventoryItem('pine_torch'), durability: 1 });
    const inputs = materials.split(' ') as ItemId[];
    for (const item of inputs) {
      assert.ok(previewCraftRecipe(s, recipe).error);
      const before = structuredClone(s);
      const failed = attemptCraftRecipe(s, world, id, noRoll);
      assert.ok(failed.error);
      assert.equal(failed.state, s);
      assert.deepEqual(s, before);
      s = grantItemToState(s, item, 1, noRoll).state;
    }
    const before = structuredClone(s);
    const preview = previewCraftRecipe(s, recipe);
    assert.equal(preview.error, undefined);
    assert.equal(preview.effectiveStaminaCost, cost);
    assert.equal(preview.fireCost, needsFire ? 1 : 0);
    const result = attemptCraftRecipe(s, world, id, noRoll);
    assert.equal(result.error, undefined);
    assert.equal(result.state.stamina, 0);
    assert.equal(result.state.turn, s.turn);
    assert.deepEqual(result.state.inventory.map(i => [i.itemId, i.quantity]), [[output, 1]]);
    assert.deepEqual(s, before);
    if (cost) {
      const short = { ...s, stamina: cost - 1 };
      assert.ok(previewCraftRecipe(short, recipe).error);
      assert.equal(attemptCraftRecipe(short, world, id, noRoll).state, short);
    }
    if (cooking) {
      const friction = { ...s, stamina: 50, inventory: s.inventory.slice(1) };
      const options = { cookMethod: 'stamina' as const };
      assert.equal(previewCraftRecipe(friction, recipe, options).effectiveStaminaCost, 50);
      const cooked = attemptCraftRecipe(friction, world, id, noRoll, options);
      assert.equal(cooked.state.stamina, 0);
      assert.equal(countItem(cooked.state, output), 1);
    }
    if (recipe.station === 'alchemy') for (const node of ['camp_edge', 'hunter_cabin']) {
      const shelter = { ...s, currentNodeId: node, stamina: 0 };
      assert.equal(previewCraftRecipe(shelter, recipe).effectiveStaminaCost, 0);
      assert.equal(countItem(attemptCraftRecipe(shelter, world, id, noRoll).state, output), 1);
    }
  });
}

for (const def of Object.values(ITEMS_CATALOG).filter(d => d.category === 'medicine')) {
  test('药品限次、拒绝空耗与回合冻结 ' + def.id, () => {
    const {state: base, world} = newSession();
    const item = createInventoryItem(def.id, 2, fixedRoll);
    const start = createCombatState('snow_wolf', { ...base, hp: 10, mana: 0, stamina: 20, sanity: 15,
      inventory: [item], statuses: { ...base.statuses, poisoned: true, bleeding: true, nauseaActions: 2 },
    }).nextState;
    const res = useSupplyItem(start, world, item.instanceId, fixedRoll);
    assert.equal(res.error, undefined);
    const used = res.state;
    assert.equal(used.combat?.medicineUsedThisRound, true);
    assert.equal(used.combat.round, start.combat!.round);
    assert.equal(used.turn, start.turn);
    assert.equal(countItem(used, def.id), 1);
    assert.equal(used.hp, Math.min(start.maxHp, 10 + (def.hpRestore ?? 0) - (def.hpCost ?? 0)));
    assert.equal(used.mana, Math.min(start.maxMana, def.manaRestore ?? 0));
    assert.equal(used.stamina, Math.min(start.maxStamina, 20 + (def.staminaRestore ?? 0)));
    assert.equal(used.sanity, Math.min(start.maxSanity, 15 + (def.sanityRestore ?? 0)));
    assert.equal(used.statuses.poisoned, !def.curesPoison);
    assert.equal(used.statuses.bleeding, !def.curesBleeding);
    assert.equal(used.statuses.nauseaActions, def.curesNausea ? 0 : 2);
    const sameRound = { ...start, combat: used.combat };
    const denied = useSupplyItem(sameRound, world, item.instanceId, noRoll);
    assert.match(denied.error!.en, /this combat round/);
    assert.equal(denied.state, sameRound);
    const full = { ...used, hp: used.maxHp, stamina: used.maxStamina, mana: used.maxMana, sanity: used.maxSanity,
      combat: null, wildsCall: 0, statuses: { ...base.statuses, invigoratedSanityGuardActions: 2 } };
    assert.ok(supplyUseError(full, def.id));
    assert.equal(useSupplyItem(full, world, item.instanceId, noRoll).state, full);
    if (def.grantModifier) {
      const mod = def.grantModifier;
      const short = { ...full, modifiers: full.modifiers.map(m => ({ ...m, remainingActions: 1 })) };
      const refreshed = useSupplyItem(short, world, item.instanceId, noRoll).state;
      assert.deepEqual(refreshed.modifiers, [{id: mod.id, durationUnit: mod.durationUnit, kind: 'potion', remainingActions: mod.duration}]);
    }
  });
}
