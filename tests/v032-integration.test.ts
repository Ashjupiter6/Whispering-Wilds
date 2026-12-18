import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { STATUS_CONFIG } from '../src/game/config.ts';
import { ITEMS_CATALOG } from '../src/game/data/items.ts';
import { SPELLS_CATALOG } from '../src/game/data/spells.ts';
import {
  attemptCraftFieldRecipeDefinition, createInventoryItem, performCombatAttack, performCombatSpell, resolveEventChoice,
} from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import { isCaravanWanted } from '../src/game/events/worldRelations.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

for (const direct of [false, true]) {
  test('集成：主动袭击散商时独立判断通缉、首施和咒刃归属，致死来源为' + (direct ? '末点咒刃' : '法术'), () => {
    const { state, world } = newSession();
    const blade = { ...createInventoryItem('cursed_blade', 1, fixedRoll), durability: 1 };
    const encounter = enterEvent({
      ...state, currentNodeId: 'pine_trail', inventory: [blade], equippedWeaponInstanceId: blade.instanceId,
      sanity: 40, maxSanity: 65, mana: 0, knownSpells: ['frost_needle'],
      flowerLanguage: { ...state.flowerLanguage, permanent: ['shadow_meld'] },
    }, 'npc_wanderer_peddler', { reason: 'encounter' });
    const start = resolveEventChoice(encounter, world, 'rob_wanderer', fixedRoll);
    assert.equal(start.error, undefined);
    const { combat } = start.state;
    assert.ok(combat?.initiatedByPlayerAssault);
    assert.equal(combat.hasCastSpell, false);
    assert.equal(combat.shadowMeldFreeSpellUsed, false);
    assert.equal(isCaravanWanted(start.world), false);
    const turn = { ...start.state, combat: { ...combat, enemyHp: 1 } };
    const win = direct
      ? performCombatAttack(turn, start.world, fixedRoll)
      : performCombatSpell(turn, start.world, 'frost_needle', fixedRoll);
    assert.equal(win.state.combat, null);
    assert.equal(isCaravanWanted(win.world), true);
    assert.equal(win.state.sanity, turn.sanity + (direct
      ? STATUS_CONFIG.cursedBladeKillSanityGain : SPELLS_CATALOG.frost_needle.sanityDeltaOnCast));
    assert.equal(win.state.inventory.find(i => i.instanceId === blade.instanceId)?.durability, direct ? 0 : 1);
  });
}

test('锻造定义拒绝无效数量、空配方和非法消耗，失败不改变输入或抽取随机数', () => {
  const { state } = newSession();
  const before = structuredClone(state);
  const recipe = {
    id: 'test_invalid', ingredients: ['scrap_metal'] as const,
    result: 'field_bandage' as const, note: { zh: '测试', en: 'Test' },
  };
  for (const patch of [
    { ingredients: [] }, { staminaCost: -1 }, { fireDurabilityCost: NaN },
    ...[0, -1, 1.5, NaN].map(quantity => ({
      requiredIngredients: [{ itemId: 'scrap_metal' as const, quantity }],
    })),
  ]) {
    const input = { ...state, inventory: [createInventoryItem('scrap_metal', 1, fixedRoll)] };
    const original = structuredClone(input);
    const failed = attemptCraftFieldRecipeDefinition(input, { ...recipe, ...patch }, () => assert.fail('失败时不应抽取随机数'));
    assert.ok(failed.error?.zh && failed.error?.en);
    assert.equal(failed.state, input);
    assert.deepEqual(input, original);
  }
  assert.deepEqual(state, before);
});

test('中英文行囊和引擎一致处理火把材料占用、颠倒、独行免体耗及正常体力门槛', () => {
  // 在隔离子进程注册两条临时测试定义，不改变生产目录或其他测试。
  const source = `
    import React from 'react';
    import { renderToStaticMarkup } from 'react-dom/server';
    import { InventoryTab } from './src/components/InventoryTab.tsx';
    import { FIELD_CRAFT_RECIPES } from './src/game/data/items.ts';
    import { attemptCraftFieldRecipe, cookFoodWithMethod, createInventoryItem } from './src/game/engine.ts';
    import { newSession, fixedRoll } from './tests/v011-fixtures.ts';
    const { state, world } = newSession();
    const item = id => createInventoryItem(id, 1, fixedRoll);
    const common = { result: 'field_bandage', note: { zh: '测试', en: 'Test' } };
    FIELD_CRAFT_RECIPES.push(
      { ...common, id: 'test_heat', ingredients: ['pine_torch'], fireDurabilityCost: 1 },
      { ...common, id: 'test_effort', ingredients: ['scrap_metal'], staminaCost: 4 }
    );
    const results = [];
    for (const lang of ['zh', 'en']) for (const mode of ['empty', 'inverse', 'solo', 'enough']) {
      const st = { ...state, stamina: mode === 'enough' ? 50 : 0, equippedWeaponInstanceId: null,
        inventory: [item('scrap_metal'), item('raw_meat'), item('pine_torch')],
        flowerLanguage: { ...state.flowerLanguage, inversionActionsLeft: mode === 'inverse' ? 1 : 0,
          permanent: mode === 'solo' ? ['shadow_meld'] : [] } };
      if (mode === 'enough') st.inventory.push(item('pine_torch'));
      const before = JSON.stringify(st);
      const html = renderToStaticMarkup(React.createElement(InventoryTab, { lang, state: st }));
      const buttons = [...html.matchAll(/<button([^>]*)>([^<]*)<\\/button>/g)];
      const usable = b => !!b && !b[1].includes('disabled');
      const forge = buttons.filter(b => b[2] === (lang === 'zh' ? '锻造' : 'Forge')).slice(-2);
      const cooking = buttons.find(b => b[2].includes(lang === 'zh' ? '体力烹饪' : 'Stam'));
      const heat = attemptCraftFieldRecipe(st, 'test_heat', fixedRoll);
      const effort = attemptCraftFieldRecipe(st, 'test_effort', fixedRoll);
      const cook = cookFoodWithMethod(st, world, 'cook_raw_meat', 'stamina', fixedRoll);
      results.push({ lang, mode, ui: [...forge.map(usable), usable(cooking)],
        engine: [heat, effort, cook].map(r => !r.error && r.state !== st),
        text: cooking?.[2], log: cook.state.lastOutcome?.narrative[lang],
        stamina: effort.state.stamina, inverted: effort.state.flowerLanguage.inversionActionsLeft,
        unchanged: before === JSON.stringify(st), heatRollback: heat.state === st,
        torches: heat.state.inventory.filter(i => i.itemId === 'pine_torch').map(i => i.durability) });
    }
    console.log(JSON.stringify(results));
  `;
  const rows = JSON.parse(execFileSync(process.execPath, ['--import', 'tsx', '--input-type=module'],
    { input: source, encoding: 'utf8' }));
  assert.equal(rows.length, 8);
  for (const row of rows) {
    const expected = [row.mode === 'enough', row.mode !== 'empty', row.mode !== 'empty'];
    assert.deepEqual(row.engine, expected);
    assert.deepEqual(row.ui, expected, row.lang + ' ' + row.mode);
    assert.equal(row.unchanged, true);
    assert.equal(row.heatRollback, !expected[0]);
    assert.deepEqual(row.torches, [ITEMS_CATALOG.pine_torch.maxDurability! - (expected[0] ? 1 : 0)]);
    assert.equal(row.stamina, row.mode === 'enough' ? 46 : row.mode === 'inverse' ? 4 : 0);
    assert.equal(row.inverted, 0);
    const cost = row.mode === 'solo' ? '0' : row.mode === 'inverse' ? '+50' : '50';
    assert.equal(row.text, cost + (row.lang === 'zh' ? '体力烹饪' : ' Stam'));
    if (expected[2]) assert.ok(row.log.includes(row.mode === 'enough' ? '-50' : cost));
  }
});
