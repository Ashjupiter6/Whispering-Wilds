import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';

test('B2.1 中英文文字战斗显示真实费用、免蓝与理智门槛，行囊提示损坏并禁用装备', () => {
  const source = `
    import React from 'react';
    import { renderToStaticMarkup } from 'react-dom/server';
    import { CombatPanel } from './src/components/CombatPanel.tsx';
    import { CharacterTab } from './src/components/CharacterTab.tsx';
    import { InventoryTab } from './src/components/InventoryTab.tsx';
    import { createCombatState } from './src/game/combat.ts';
    import { createInventoryItem, performCombatSpell, recruitCompanion } from './src/game/engine.ts';
    import { newSession, fixedRoll } from './tests/v011-fixtures.ts';
    const { state, world } = newSession('amnesiac_scholar');
    world.worldFlags = ['v3_arc_bell_harmonized'];
    const solo = createCombatState('snow_wolf', {
      ...state, mana: 0, sanity: 70, knownSpells: ['frost_needle', 'abyssal_gaze'],
      flowerLanguage: { ...state.flowerLanguage, permanent: ['shadow_meld'] },
    }).nextState;
    const spent = performCombatSpell(solo, world, 'frost_needle', fixedRoll).state;
    const sword = createInventoryItem('ember_blade', 1, fixedRoll);
    const bag = item => ({ ...state, inventory: [item], equippedWeaponInstanceId: null });
    const render = (view, state, lang) => renderToStaticMarkup(React.createElement(view, { lang, state, world, isBusy: false }));
    console.log(JSON.stringify(['zh', 'en'].map(lang => [
      render(CombatPanel, solo, lang), render(CombatPanel, spent, lang),
      render(CombatPanel, recruitCompanion(solo, 'erin'), lang),
      render(InventoryTab, bag({ ...sword, durability: 0 }), lang),
      render(InventoryTab, bag({ ...sword, quantity: 0 }), lang),
      render(InventoryTab, bag(sword), lang),
      render(CharacterTab, solo, lang), render(CharacterTab, spent, lang),
    ])));
  `;
  const output: string[][] = JSON.parse(execFileSync(process.execPath, ['--import', 'tsx', '--input-type=module'],
    { input: source, encoding: 'utf8' }));
  function button(html: string, label: string) {
    const match = html.match(/<button\b[^>]*>[\s\S]*?<\/button>/g)?.find(b => b.includes(label));
    assert.ok(match, label);
    return { disabled: /\bdisabled=/.test(match), text: match.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') };
  }
  assert.equal(output.length, 2);
  for (const [index, [solo, spent, team, broken, empty, usable, freeSheet, paidSheet]] of output.entries()) {
    const zh = index === 0;
    const name = zh ? '霜针术' : 'Frost Needle';
    assert.ok(freeSheet.includes(zh ? '永冻和鸣' : 'Buried Bell'));
    const free = button(solo, name);
    assert.equal(free.disabled, false);
    assert.match(free.text, zh ? /\b0 法力/ : /\b0 MP/);
    assert.ok(free.text.includes(zh ? '融入暗影' : 'Shadow Meld'));
    assert.ok(freeSheet.includes(zh ? '0 法力 · 融入暗影首施免蓝' : '0 MP · Shadow Meld (first cast)'));
    assert.doesNotMatch(freeSheet, /10 (法力|MP|Mana)/);
    assert.ok(paidSheet.includes(zh ? '10 法力' : '10 MP'));
    assert.doesNotMatch(free.text, /10 (法力|MP|Mana)/);
    assert.match(free.text, zh ? /理智 -6/ : /Sanity -6/);
    const gaze = button(solo, zh ? '深渊凝视' : 'Abyssal Gaze');
    assert.equal(gaze.disabled, true);
    assert.match(gaze.text, /&lt; 55/);
    for (const html of [spent, team]) {
      const paid = button(html, name);
      assert.equal(paid.disabled, true);
      assert.ok(paid.text.includes(zh ? '10 法力' : '10 MP'));
      assert.ok(!paid.text.includes(zh ? '融入暗影' : 'Shadow Meld'));
    }
    const equip = zh ? '装备' : 'Equip';
    assert.equal(button(broken, equip).disabled, true);
    assert.ok(broken.includes(zh ? '已损坏' : 'Broken'));
    assert.equal(button(empty, equip).disabled, true);
    assert.equal(button(usable, equip).disabled, false);
  }
});
