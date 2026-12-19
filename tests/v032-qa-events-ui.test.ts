import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { applySanityDelta, createInventoryItem, recruitCompanion, resolveEventChoice } from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import { evaluateChoiceAvailability, getVisibleEventChoices } from '../src/game/events/conditions.ts';
import { GAME_EVENTS_MAP } from '../src/game/events/registry.ts';
import type { GameState, WorldHistory } from '../src/game/types.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

const snow = 'v3_cri_whiteout_squall';
const ice = 'v3_cri_black_ice_gale';
const compass = 'v3_cri_whiteout_erin_compass';
const guide = 'v3_cri_whiteout_erin_only';
const ward = 'v3_cri_gale_ward';

function crisis(event: string) {
  const { state, world } = newSession();
  return { state: enterEvent({ ...state, currentNodeId: 'frost_gorge', knownSpells: [], inventory: [],
    sanity: 40, stamina: 40, mana: 9, weather: 'Clear' }, event), world };
}

function blocked(state: GameState, world: WorldHistory, id: string) {
  const original = GAME_EVENTS_MAP[state.currentEventId].choices.find(c => c.id === id)!;
  const availability = evaluateChoiceAvailability(original, state, world);
  assert.ok(!availability.visible || availability.disabledReason);
  const rejected = resolveEventChoice(state, world, id, () => assert.fail('无效选择不应掷点'));
  assert.equal(rejected.state, state);
  assert.equal(rejected.world, world);
}

for (const item of [false, true]) for (const helper of [false, true]) {
  test('白毛风 罗盘=' + item + ' 艾琳=' + helper + ' 只保留一条有效路线', () => {
    const { state: base, world } = crisis(snow);
    const state = helper ? recruitCompanion(base, 'erin') : base;
    if (item) state.inventory.push(createInventoryItem('cracked_compass', 1, fixedRoll));
    const routes = getVisibleEventChoices(GAME_EVENTS_MAP[snow], state, world)
      .filter(c => [compass, guide].includes(c.choice.id));
    assert.equal(routes.length, 1);
    const route = routes[0];
    assert.equal(!route.availability.disabledReason, item || helper);
    if (!item && !helper) {
      blocked(state, world, compass);
      blocked(state, world, guide);
      return;
    }
    assert.equal(route.choice.id, helper ? guide : compass);
    blocked(state, world, helper ? compass : guide);
    const cost = helper ? 4 : 5;
    assert.ok(route.choice.hint?.zh.includes(cost + ' 体力'));
    assert.ok(route.choice.hint?.en.includes('-' + cost + ' Stamina'));
    blocked({ ...state, stamina: cost - 1 }, world, route.choice.id);
    const result = resolveEventChoice(state, world, route.choice.id, fixedRoll);
    assert.equal(result.error, undefined);
    assert.equal(result.state.stamina, state.stamina - cost);
    assert.equal(result.state.sanity, applySanityDelta(state, helper ? 4 : 0).sanity);
    assert.equal(result.state.hp, state.hp);
    assert.equal(result.state.weather, 'Blizzard');
    assert.equal(result.state.eventCompletionCounts?.[snow], 1);
    assert.equal(result.state.turn, state.turn + 1);
    assert.deepEqual(result.state.inventory, state.inventory);
    assert.match(result.state.lastOutcome!.narrative.en, helper ? /Erin/ : /needle/);
  });

  test('黑冰罡风 骨符=' + item + ' 清明结界=' + helper + ' 只扣对应费用并结算一次', () => {
    const { state, world } = crisis(ice);
    if (item) state.inventory.push(createInventoryItem('ward_charm', 1, fixedRoll));
    if (helper) state.knownSpells.push('lucid_ward');
    if (item) state.mana = 0;
    const routes = getVisibleEventChoices(GAME_EVENTS_MAP[ice], state, world)
      .filter(c => /Ward Charm|Lucid Ward/.test(c.choice.label.en));
    assert.equal(routes.length, 1);
    const route = routes[0];
    assert.equal(route.choice.id, ward);
    assert.equal(!route.availability.disabledReason, item || helper);
    if (!item && !helper) {
      blocked(state, world, ward);
      return;
    }
    if (item) {
      assert.doesNotMatch(route.choice.hint!.en, /-9 Mana/);
      assert.doesNotMatch(route.choice.hint!.zh, /消耗 9 法力/);
    } else {
      assert.match(route.choice.hint!.en, /-9 Mana/);
      assert.match(route.choice.hint!.zh, /消耗 9 法力/);
      blocked({ ...state, mana: 8 }, world, ward);
    }
    assert.match(route.choice.hint!.en, /-4 Stamina/);
    assert.match(route.choice.hint!.zh, /4 体力/);
    blocked({ ...state, stamina: 3 }, world, ward);
    const result = resolveEventChoice(state, world, ward, fixedRoll);
    assert.equal(result.error, undefined);
    assert.equal(result.state.mana, state.mana - (item ? 0 : 9));
    assert.equal(result.state.stamina, state.stamina - 4);
    assert.equal(result.state.sanity, state.sanity + 3);
    assert.equal(result.state.hp, state.hp);
    assert.equal(result.state.weather, 'Blizzard');
    assert.deepEqual(result.state.inventory, state.inventory);
    assert.equal(result.state.eventCompletionCounts?.[ice], 1);
    assert.equal(result.state.turn, state.turn + 1);
    assert.match(result.state.lastOutcome!.narrative.en, item ? /talisman/ : /Lucid Ward/);
  });
}

test('假同行、当代或跨代死亡、零数量道具和未学习的法卷都不能解锁选项', () => {
  const { state, world } = crisis(snow);
  state.inventory = [{ ...createInventoryItem('cracked_compass'), quantity: 0 }];
  const erin = recruitCompanion(state, 'erin');
  for (const invalid of [
    { ...erin, slainNpcIdsThisRun: ['erin'] },
    { ...erin, companion: { ...erin.companion!, ability: 'combat_assist' as const } },
    recruitCompanion(state, 'lin'),
  ]) {
    blocked(invalid, world, guide);
    blocked(invalid, world, compass);
  }
  blocked(erin, { ...world, slainUniqueNpcIds: ['erin'] }, guide);
  const gale = crisis(ice).state;
  gale.inventory = [{ ...createInventoryItem('ward_charm'), quantity: 0 }, createInventoryItem('tome_lucid_ward')];
  blocked(gale, world, ward);
});

test('独行融入暗影仅免体力，事件清明结界仍扣 9 法力，骨符和法术同时存在时不扣法力', () => {
  const { state, world } = crisis(ice);
  state.flowerLanguage.permanent = ['shadow_meld'];
  state.knownSpells.push('lucid_ward');
  state.stamina = 0;
  blocked({ ...state, mana: 8 }, world, ward);
  const option = getVisibleEventChoices(GAME_EVENTS_MAP[ice], state, world).find(c => c.choice.id === ward)!;
  assert.match(option.choice.hint!.en, /0 Stamina/);
  const cast = resolveEventChoice(state, world, ward, fixedRoll);
  assert.equal(cast.state.mana, 0);
  assert.equal(cast.state.stamina, 0);
  assert.equal(cast.state.sanity, state.sanity + 3);
  const both = resolveEventChoice({ ...state, inventory: [createInventoryItem('ward_charm')] }, world, ward, fixedRoll);
  assert.equal(both.state.mana, 9);
  assert.equal(both.state.sanity, state.sanity + 3);
});

test('颠倒时结界提示恢复体力，实际施法仍扣法力且只消耗一次颠倒', () => {
  const { state, world } = crisis(ice);
  state.flowerLanguage.inversionActionsLeft = 2;
  state.knownSpells.push('lucid_ward');
  state.stamina = 0;
  const option = getVisibleEventChoices(GAME_EVENTS_MAP[ice], state, world).find(c => c.choice.id === ward)!;
  assert.match(option.choice.hint!.en, /\+4 Stamina.*-9 Mana/);
  assert.match(option.choice.hint!.zh, /恢复 4 体力.*消耗 9 法力/);
  const cast = resolveEventChoice(state, world, ward, fixedRoll);
  assert.equal(cast.state.stamina, 4);
  assert.equal(cast.state.mana, 0);
  assert.equal(cast.state.flowerLanguage.inversionActionsLeft, 1);
});

test('中英文地图路线、真实调查横幅与战斗耐久按当前语言渲染', () => {
  const source = `
    import React from 'react';
    import { renderToStaticMarkup } from 'react-dom/server';
    import { WildsMap } from './src/components/WildsMap.tsx';
    import { CombatPanel } from './src/components/CombatPanel.tsx';
    import { createCombatState, getEquippedWeapon } from './src/game/combat.ts';
    import { investigateCurrentNode } from './src/game/engine.ts';
    import { newSession, fixedRoll } from './tests/v011-fixtures.ts';
    const {state,world}=newSession();
    const investigation=investigateCurrentNode({...state,sanity:90},world,fixedRoll);
    const fighting=createCombatState('snow_wolf',state).nextState;
    const weapon=getEquippedWeapon(fighting);
    const render=(view, state, lang)=>renderToStaticMarkup(React.createElement(view,{
      lang,state,world,isBusy:false,mapOutcome:investigation.state.lastOutcome
    }));
    console.log(JSON.stringify(['zh','en'].map(lang=>[
      render(WildsMap, state, lang), render(CombatPanel, fighting, lang),
      investigation.state.lastOutcome.narrative[lang],weapon.durability+'/'+weapon.maxDurability
    ])));
  `;
  const rows: string[][] = JSON.parse(execFileSync(process.execPath, ['--import', 'tsx', '--input-type=module'],
    { input: source, encoding: 'utf8' }));
  for (const [index, [map, combat, raw, fraction]] of rows.entries()) {
    const item = raw.match(/\[\[(.+?)\]\]/)?.[1];
    assert.ok(item && map.includes(item));
    assert.doesNotMatch(map, /\[\[|\]\]/);
    assert.match(map, index ? /\(Wilds Call \d+\)/ : /\(呼唤\d+\)/);
    assert.ok(combat.includes((index ? 'Durability ' : '耐久 ') + fraction));
    if (index) {
      assert.doesNotMatch(map, /呼唤/);
      assert.doesNotMatch(combat, /耐久/);
    }
  }
});

test('跨代谢礼与琥珀块根使用简体中文，保留英文文本', () => {
  const label = GAME_EVENTS_MAP.v3_xr_rescued_stranger.choices.find(c => c.id === 'v3_xr_stranger_accept')!.label;
  const desc = GAME_EVENTS_MAP.v3_for_amber_marrow_root.description;
  assert.doesNotMatch(label.zh, /lineage/);
  assert.match(label.zh, /恩人.*谢礼/);
  assert.match(label.en, /predecessor/);
  assert.match(desc.zh, /饱满.*块根/);
  assert.doesNotMatch(desc.zh, /塊/);
  assert.match(desc.en, /tubers/);
});
