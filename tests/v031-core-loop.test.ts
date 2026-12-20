import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test, type TestContext } from 'node:test';
import {
  attemptCombatRetreat,
  attemptCraftFieldRecipe,
  attemptCraftFieldRecipeDefinition,
  cookFoodWithMethod,
  craftFieldRecipe,
  createInventoryItem,
  createNewRun,
  discardInventoryItem,
  dismissCompanion,
  enhanceWeaponWithStone,
  equipWeapon,
  finalizeDeathCheck,
  grantItemToState,
  investigateCurrentNode,
  moveToMapNode,
  performCombatAttack,
  persistRunAndWorldAsync,
  recruitCompanion,
  repairWeaponWithWhetstone,
  resolveEventChoice,
  sellItemToTradeSession,
  supplyUseError,
  useSupplyItem,
} from '../src/game/engine.ts';
import { APP_VERSION } from '../src/game/config.ts';
import { createCombatState } from '../src/game/combat.ts';
import { buildCrossRunRelationSummary } from '../src/game/crossRunSummary.ts';
import {
  FIELD_CRAFT_RECIPES,
  getFieldCraftIngredients,
  ITEMS_CATALOG,
  type FieldCraftRecipe,
} from '../src/game/data/items.ts';
import { NPCS_CATALOG, buildNpcTradeSession } from '../src/game/data/npcs.ts';
import { SPELLS_CATALOG } from '../src/game/data/spells.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import { evaluateChoiceAvailability } from '../src/game/events/conditions.ts';
import { GAME_EVENTS, GAME_EVENTS_MAP } from '../src/game/events/registry.ts';
import {
  applyCaravanRelationAction,
  getWorldRelations,
  isCaravanWanted,
} from '../src/game/events/worldRelations.ts';
import { loadStorageSnapshot, resetMemoryStorageForTests, RUN_STORAGE_KEY, WORLD_STORAGE_KEY } from '../src/game/storage.ts';
import { deathCause, fixedRoll, newSession } from './v011-fixtures.ts';

function installIsolatedStorage(t: TestContext) {
  resetMemoryStorageForTests();
  const prev = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
    },
  });
  t.after(() => {
    resetMemoryStorageForTests();
    if (prev) Object.defineProperty(globalThis, 'localStorage', prev);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  return store;
}

test('V0.3.1-B1-01 剧毒孢子跨代遗体继承生效，出售或丢弃后解除附毒，旧档读回自动自愈', async (t) => {
  const store = installIsolatedStorage(t);

  // 第 1 代持有剧毒孢子在 pine_trail 普通死亡
  const s1 = newSession('exiled_hunter');
  let gen1 = moveToMapNode(s1.state, s1.world, 'pine_trail', fixedRoll);
  // 清空其他物品仅留剧毒孢子确保必入遗体保留池
  gen1.state = {
    ...gen1.state,
    inventory: [createInventoryItem('toxic_spore_gland', 1, fixedRoll)],
    equippedWeaponInstanceId: null,
    hasToxicSpore: true,
  };
  const dead1 = finalizeDeathCheck({ ...gen1.state, hp: 0 }, gen1.world, deathCause, fixedRoll);
  assert.equal(dead1.state.ending, 'DEATH_NORMAL');
  assert.equal(dead1.world.corpses.length, 1);

  // 第 2 代学者前往 pine_trail 搜刮遗体，获得剧毒孢子并在战斗中成功附毒
  const gen2Start = createNewRun(dead1.world, 'amnesiac_scholar', 'PLAYING', fixedRoll);
  assert.equal(gen2Start.hasToxicSpore, false);
  const atCorpse = moveToMapNode(gen2Start, dead1.world, 'pine_trail', fixedRoll);
  assert.equal(atCorpse.state.currentEventId, 'history_unknown_corpse');
  const looted = resolveEventChoice(atCorpse.state, atCorpse.world, 'loot_corpse_pack', fixedRoll);
  assert.equal(looted.error, undefined);
  assert.ok(looted.state.inventory.some((i) => i.itemId === 'toxic_spore_gland'));
  assert.equal(looted.state.hasToxicSpore, true, '跨代拾取剧毒孢子后应激活附毒标记');

  const wolfFight = createCombatState('snow_wolf', looted.state);
  const hit1 = performCombatAttack(
    { ...wolfFight.nextState, combat: { ...wolfFight.combat, enemyHp: 50 } },
    looted.world,
    fixedRoll
  );
  assert.ok((hit1.state.combat?.enemyPoisonTurns ?? 0) > 0, '跨代继承的剧毒孢子攻击后应令敌人中毒');

  // 出售或丢弃剧毒孢子后不再白嫖附毒
  const sporeInstId = looted.state.inventory.find((i) => i.itemId === 'toxic_spore_gland')!.instanceId;
  const withTrade = {
    ...looted.state,
    trade: buildNpcTradeSession('marrow', looted.state, looted.world),
  };
  const afterSell = sellItemToTradeSession(withTrade, sporeInstId);
  assert.equal(afterSell.hasToxicSpore, false);
  const afterDiscard = discardInventoryItem(looted.state, sporeInstId);
  assert.equal(afterDiscard.hasToxicSpore, false);
  const wolfAfterDiscard = createCombatState('snow_wolf', afterDiscard);
  const hitNoPoison = performCombatAttack(
    { ...wolfAfterDiscard.nextState, combat: { ...wolfAfterDiscard.combat, enemyHp: 50 } },
    looted.world,
    fixedRoll
  );
  assert.equal(hitNoPoison.state.combat?.enemyPoisonTurns, 0, '丢弃剧毒孢子后攻击不再附毒');

  // 模拟旧档已拾取剧毒孢子但布尔位误存为 false：读档后应自动恢复 hasToxicSpore=true
  const legacyBuggedState = { ...looted.state, hasToxicSpore: false };
  assert.ok((await persistRunAndWorldAsync(legacyBuggedState, looted.world)).ok);
  const rawRun = JSON.parse(store.get(RUN_STORAGE_KEY)!);
  rawRun.current.state.hasToxicSpore = false;
  store.set(RUN_STORAGE_KEY, JSON.stringify(rawRun));
  const healedSnap = loadStorageSnapshot();
  assert.equal(healedSnap.status, 'OK');
  assert.equal(healedSnap.activeRun?.hasToxicSpore, true);
  assert.ok(Boolean(store.get(WORLD_STORAGE_KEY)));
});

test('V0.3.1-B1-02 战斗期间封锁营火烹饪与野外锻造，行囊静态渲染同步置灰', () => {
  const { state, world } = newSession('exiled_hunter');
  let armed = grantItemToState(state, 'scrap_metal', 1, fixedRoll).state;
  armed = grantItemToState(armed, 'enhance_stone', 1, fixedRoll).state;
  armed = grantItemToState(armed, 'rusty_dagger', 1, fixedRoll).state;
  const fighting = createCombatState('snow_wolf', armed).nextState;

  const cookTorch = cookFoodWithMethod(fighting, world, 'cook_raw_meat', 'torch', fixedRoll);
  assert.ok(cookTorch.error);
  assert.equal(cookTorch.state, fighting);

  const cookStam = cookFoodWithMethod(fighting, world, 'cook_raw_meat', 'stamina', fixedRoll);
  assert.ok(cookStam.error);
  assert.equal(cookStam.state, fighting);

  const craftAttempt = attemptCraftFieldRecipe(fighting, 'craft_rusty_dagger', fixedRoll);
  assert.ok(craftAttempt.error);
  assert.equal(craftAttempt.state, fighting);
  assert.equal(craftFieldRecipe(fighting, 'craft_ember_blade', fixedRoll), fighting);

  // 非战斗时依然可正常烹饪与锻造
  const calmCook = cookFoodWithMethod(armed, world, 'cook_raw_meat', 'torch', fixedRoll);
  assert.equal(calmCook.error, undefined);
  const calmCraft = attemptCraftFieldRecipe(calmCook.state, 'craft_ember_blade', fixedRoll);
  assert.equal(calmCraft.error, undefined);
  assert.ok(calmCraft.state.inventory.some((i) => i.itemId === 'ember_blade'));
});

test('V0.3.1-B1-03 药水/法卷/磨刀石防空耗与野外锻造智能择优（保护已装备高强化武器与高耐久火把）', () => {
  const { state, world } = newSession('amnesiac_scholar');
  // 学者自带 ember_bolt、满生命、满体力、满法力、无中毒、无流血
  let stocked = grantItemToState(state, 'tome_ember_bolt', 1, fixedRoll).state;
  stocked = grantItemToState(stocked, 'antidote', 1, fixedRoll).state;
  stocked = grantItemToState(stocked, 'field_bandage', 1, fixedRoll).state;
  stocked = grantItemToState(stocked, 'stamina_tonic', 1, fixedRoll).state;
  stocked = grantItemToState(stocked, 'mana_elixir', 1, fixedRoll).state;
  stocked = grantItemToState(stocked, 'rusty_dagger', 1, fixedRoll).state;
  stocked = grantItemToState(stocked, 'whetstone', 1, fixedRoll).state;

  for (const itemId of ['tome_ember_bolt', 'antidote', 'field_bandage', 'stamina_tonic', 'mana_elixir'] as const) {
    assert.ok(supplyUseError(stocked, itemId), `${itemId} 在满状态/已学状态下应给出拦截原因`);
    const inst = stocked.inventory.find((i) => i.itemId === itemId)!;
    const res = useSupplyItem(stocked, world, inst.instanceId, fixedRoll);
    assert.ok(res.error, `${itemId} 应拒绝无效空耗`);
    assert.equal(res.state, stocked);
  }

  // 满血但处于流血状态时，战地绷带仍可合法使用以止血
  const bleedingFullHp = { ...stocked, statuses: { ...stocked.statuses, bleeding: true } };
  const bandageInst = bleedingFullHp.inventory.find((i) => i.itemId === 'field_bandage')!;
  const curedBleed = useSupplyItem(bleedingFullHp, world, bandageInst.instanceId, fixedRoll);
  assert.equal(curedBleed.error, undefined);
  assert.equal(curedBleed.state.statuses.bleeding, false);

  // 满耐久武器使用磨刀石被拒且不扣磨刀石
  const daggerFull = stocked.inventory.find((i) => i.itemId === 'rusty_dagger')!;
  const repFull = repairWeaponWithWhetstone(stocked, daggerFull.instanceId);
  assert.ok(repFull.error);
  assert.equal(repFull.state, stocked);

  // 智能择优锻造：同时持有已装备 +2 匕首与未装备 +0 残损匕首时，锻造余烬之刃严格消耗 +0 备用匕首
  let forgeTest = equipWeapon(stocked, daggerFull.instanceId);
  forgeTest = grantItemToState(forgeTest, 'enhance_stone', 3, fixedRoll).state;
  forgeTest = enhanceWeaponWithStone(forgeTest, daggerFull.instanceId).state;
  forgeTest = enhanceWeaponWithStone(forgeTest, daggerFull.instanceId).state;
  const spareDagger = { ...createInventoryItem('rusty_dagger', 1, fixedRoll), durability: 2 };
  const fullTorch = createInventoryItem('pine_torch', 1, fixedRoll); // 5/5
  const wornTorch = { ...createInventoryItem('pine_torch', 1, fixedRoll), durability: 1 }; // 1/5
  forgeTest = {
    ...forgeTest,
    inventory: [...forgeTest.inventory, spareDagger, fullTorch, wornTorch],
  };
  forgeTest = grantItemToState(forgeTest, 'scrap_metal', 1, fixedRoll).state;

  const afterEmber = attemptCraftFieldRecipe(forgeTest, 'craft_ember_blade', fixedRoll);
  assert.equal(afterEmber.error, undefined);
  assert.ok(
    afterEmber.state.inventory.some((i) => i.instanceId === daggerFull.instanceId && i.enhanceLevel === 2),
    '主手 +2 匕首必须完整保留'
  );
  assert.equal(
    afterEmber.state.inventory.some((i) => i.instanceId === spareDagger.instanceId),
    false,
    '应优先消耗未装备的 +0 备用匕首'
  );

  const afterDagger = attemptCraftFieldRecipe(afterEmber.state, 'craft_rusty_dagger', fixedRoll);
  assert.equal(afterDagger.error, undefined);
  assert.ok(
    afterDagger.state.inventory.some((i) => i.instanceId === fullTorch.instanceId && i.durability === 5),
    '满耐久火把必须保留'
  );
  assert.equal(
    afterDagger.state.inventory.some((i) => i.instanceId === wornTorch.instanceId),
    false,
    '应优先消耗 1 耐久的残火把'
  );
});

test('V0.3.1-B1-04 人物页静态渲染完整展示已掌握法术及深渊凝视理智限制', () => {
  const source = `
    import React from 'react';
    import { renderToStaticMarkup } from 'react-dom/server';
    import { CharacterTab } from './src/components/CharacterTab.tsx';
    import { newSession } from './tests/v011-fixtures.ts';
    const { state, world } = newSession('grave_scavenger');
    console.log(renderToStaticMarkup(React.createElement(CharacterTab, {
      lang: 'zh', state, world, onDismissCompanion: () => {}
    })));
  `;
  const html = execFileSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', source], {
    encoding: 'utf8',
  });
  assert.match(html, /已掌握法术/);
  assert.match(html, /深渊凝视/);
  assert.match(html, /需理智 &lt; 55|需理智 < 55/);
});

test('V0.3.1-B2-01 (A1) 事件施法满足掌握与特殊理智限制、消耗显示一致且不改法术基础数值', () => {
  // 1. 法术目录基础数值零变动
  assert.equal(SPELLS_CATALOG.ember_bolt.manaCost, 8);
  assert.equal(SPELLS_CATALOG.frost_needle.manaCost, 10);
  assert.equal(SPELLS_CATALOG.whisper_mend.manaCost, 10);
  assert.equal(SPELLS_CATALOG.lucid_ward.manaCost, 9);
  assert.equal(SPELLS_CATALOG.abyssal_gaze.manaCost, 14);
  assert.equal(SPELLS_CATALOG.abyssal_gaze.maxSanityRequirement, 55);

  // 2. 枚举全库全部带 requiredSpellsAny 的未隔离选项：校验掌握门槛、法力精确扣费与提示一致性
  const spellEntries = GAME_EVENTS.flatMap((ev) =>
    ev.choices
      .filter((ch) => !ch.pendingFeatureTag && Boolean(ch.condition?.requiredSpellsAny))
      .map((ch) => ({ ev, ch }))
  );
  // V0.3.2 原 13 项 + 原 27 项隔离中解封的 6 项法术选项 + V0.4.0 终局 1 项 = 20 项
  assert.equal(spellEntries.length, 20);

  for (const { ev, ch } of spellEntries) {
    const { state, world } = newSession('exiled_hunter');
    const spellId = ch.condition!.requiredSpellsAny![0];
    const expectedManaCost = ch.manaCost ?? ch.effect?.manaCost ?? 0;

    // 提示文本包含精确法力消耗
    if (expectedManaCost > 0) {
      assert.ok(
        ch.hint?.zh.includes(`消耗 ${expectedManaCost} 法力`),
        `${ev.id}.${ch.id} 中文提示应明确标出消耗 ${expectedManaCost} 法力`
      );
      assert.ok(
        ch.hint?.en.includes(`-${expectedManaCost} Mana`),
        `${ev.id}.${ch.id} 英文提示应明确标出 -${expectedManaCost} Mana`
      );
    }

    // 未掌握法术不可执行
    const withoutSpell = enterEvent({ ...state, knownSpells: [], mana: 40, sanity: 30 }, ev.id, {
      reason: 'encounter',
    });
    const avNoSpell = evaluateChoiceAvailability(ch, withoutSpell, world);
    assert.ok(avNoSpell.disabledReason || !avNoSpell.visible, `${ev.id}.${ch.id} 未掌握法术应被拒`);

    // 掌握法术但法力差 1 不可执行
    if (expectedManaCost > 0) {
      const lowMana = enterEvent(
        { ...state, knownSpells: [spellId], mana: expectedManaCost - 1, sanity: 30 },
        ev.id,
        { reason: 'encounter' }
      );
      const avLowMana = evaluateChoiceAvailability(ch, lowMana, world);
      assert.ok(avLowMana.disabledReason, `${ev.id}.${ch.id} 法力不足应禁用`);
    }

    // 满足条件结算，检查精确扣费（含净回复分支）
    const ready = enterEvent(
      {
        ...state,
        knownSpells: [spellId],
        gold: Math.max(state.gold, ch.goldCost ?? 0),
        stamina: Math.max(state.stamina, ch.staminaCost ?? 0),
        mana: 30,
        maxMana: 45,
        sanity: 30,
        maxSanity: 100,
      },
      ev.id,
      { reason: 'encounter' }
    );
    const res = resolveEventChoice(ready, world, ch.id, fixedRoll);
    assert.equal(res.error, undefined, `${ev.id}.${ch.id} 满足条件时应成功结算`);
    const expectedManaAfter = Math.min(
      ready.maxMana,
      Math.max(0, ready.mana - expectedManaCost + (ch.effect?.manaDelta ?? 0))
    );
    assert.equal(res.state.mana, expectedManaAfter, `${ev.id}.${ch.id} 实际法力结算应与配置一致`);
  }

  // 3. 深渊凝视事件选项强制执行理智 < 55 的特殊使用限制
  const mirrorEv = GAME_EVENTS_MAP.v3_san_mirror_puddle;
  const abyssalCh = mirrorEv.choices.find((c) => c.id === 'v3_san_mirror_abyssal')!;
  const { state: baseState, world: baseWorld } = newSession('grave_scavenger');
  const highSan = enterEvent({ ...baseState, sanity: 55, mana: 20, knownSpells: ['abyssal_gaze'] }, mirrorEv.id, {
    reason: 'encounter',
  });
  const blockedAv = evaluateChoiceAvailability(abyssalCh, highSan, baseWorld);
  assert.equal(blockedAv.visible, true);
  assert.match(blockedAv.disabledReason?.zh ?? '', /理智 < 55/);
  assert.ok(resolveEventChoice(highSan, baseWorld, abyssalCh.id, fixedRoll).error);

  const okSan = enterEvent({ ...baseState, sanity: 54, mana: 20, knownSpells: ['abyssal_gaze'] }, mirrorEv.id, {
    reason: 'encounter',
  });
  const okRes = resolveEventChoice(okSan, baseWorld, abyssalCh.id, fixedRoll);
  assert.equal(okRes.error, undefined);
  assert.equal(okRes.state.mana, 14);
});

test('V0.3.1-B2-02 (B1) 尼克斯低理智(<35)调查免理智损耗并获额外发现，遵循单节点防刷与工具文案校准', () => {
  // 1. 工具描述校准且不改既有移动体耗机制
  assert.match(ITEMS_CATALOG.cracked_compass.description.zh, /无被动移速或体耗减免/);
  assert.match(ITEMS_CATALOG.ward_charm.description.zh, /战斗受击伤害 -1/);
  assert.match(NPCS_CATALOG.nyx.abilityDesc!.zh, /理智低于 35 时调查节点/);

  const noCompass = newSession('exiled_hunter');
  const withCompass = newSession('exiled_hunter');
  withCompass.state = grantItemToState(withCompass.state, 'cracked_compass', 1, fixedRoll).state;
  const m1 = moveToMapNode(noCompass.state, noCompass.world, 'pine_trail', fixedRoll);
  const m2 = moveToMapNode(withCompass.state, withCompass.world, 'pine_trail', fixedRoll);
  assert.equal(m1.state.stamina, m2.state.stamina, 'cracked_compass 不改变既有移动体力消耗');

  // 2. 低理智 (<35) 携带有效同行者尼克斯调查节点：免 -4 理智，得块根+额外补给+5金币，不测绘，且不可重复刷取
  const base = newSession('grave_scavenger');
  const atPine = moveToMapNode(base.state, base.world, 'pine_trail', fixedRoll);
  const worldUncharted = { ...atPine.world, chartedNodes: { camp_edge: atPine.world.chartedNodes.camp_edge } };
  const nyxState = { ...recruitCompanion(atPine.state, 'nyx'), sanity: 25 };
  const invBefore = nyxState.inventory.reduce((s, i) => s + i.quantity, 0);
  const goldBefore = nyxState.gold;
  const stamBefore = nyxState.stamina;

  const invWithNyx = investigateCurrentNode(nyxState, worldUncharted, () => 0.1);
  assert.equal(invWithNyx.error, undefined);
  assert.equal(invWithNyx.state.sanity, 25, '尼克斯同行低理智调查应免除 -4 理智损耗');
  assert.equal(invWithNyx.state.gold, goldBefore + 5);
  assert.ok(invWithNyx.state.stamina < stamBefore, '仍正常扣除调查体力');
  assert.equal(invWithNyx.state.inventory.reduce((s, i) => s + i.quantity, 0), invBefore + 2, '应获得块根与1份额外补给');
  assert.equal(invWithNyx.world.chartedNodes.pine_trail, undefined, '低理智下仍禁止写入跨周目测绘');

  // 同一节点再次调查被严格拦截（防重复领取与刷资源）
  const repeatAttempt = investigateCurrentNode(invWithNyx.state, invWithNyx.world, () => 0.1);
  assert.ok(repeatAttempt.error);
  assert.equal(repeatAttempt.state, invWithNyx.state);

  // 3. 解散尼克斯或尼克斯已死亡时，不再触发能力（照常扣 -4 理智且只得块根）
  const dismissed = { ...dismissCompanion(nyxState), sanity: 25 };
  const invNoNyx = investigateCurrentNode(dismissed, worldUncharted, () => 0.1);
  assert.equal(invNoNyx.error, undefined);
  assert.ok(invNoNyx.state.sanity < 25, '无尼克斯同行时应正常扣除低理智调查损耗');
  assert.equal(invNoNyx.state.gold, dismissed.gold);

  const deadNyxWorld = { ...worldUncharted, slainUniqueNpcIds: ['nyx'] };
  const invDeadNyx = investigateCurrentNode(nyxState, deadNyxWorld, () => 0.1);
  assert.ok(invDeadNyx.state.sanity < 25, '尼克斯已死亡时不得触发同行能力');

  // 4. 能力不扩展至其他理智消耗事件（例如主线石碑或常规扣理智事件仍正常扣理智）
  const otherEv = enterEvent(
    { ...nyxState, currentEventId: 'main_rift_monolith', sanity: 25 },
    'main_rift_monolith',
    { reason: 'encounter' }
  );
  const otherRes = resolveEventChoice(otherEv, worldUncharted, 'listen_low_sanity', fixedRoll);
  assert.equal(otherRes.error, undefined);
  assert.ok(otherRes.state.sanity < 25, '尼克斯能力不得扩展至其他事件的理智消耗');
});

test('V0.3.1-B3-01 (C1) 主动袭杀行商幂等触发跨周目商队通缉，区分劫匪自卫并跑通双倍物价/E11逃跑/马罗销账闭环', async (t) => {
  installIsolatedStorage(t);

  // 1. V0.4.0 终局：原 27 个 pendingFeatureTag 隔离项已全部完成依赖并解封
  const pendingCount = GAME_EVENTS.flatMap((ev) =>
    ev.choices.filter((ch) => Boolean(ev.pendingFeatureTag || ch.pendingFeatureTag || ch.condition?.pendingFeatureTag))
  ).length;
  assert.equal(pendingCount, 0);

  // 2. 自卫反击拦路劫匪（v3_cmb_desperate_bandit 复用 enemy_npc_wanderer）绝不触发商队通缉
  const sDefend = newSession('exiled_hunter');
  const banditEvent = enterEvent({ ...sDefend.state, currentNodeId: 'pine_trail' }, 'v3_cmb_desperate_bandit', {
    reason: 'encounter',
  });
  const banditStart = resolveEventChoice(banditEvent, sDefend.world, 'v3_cmb_bandit_fight', fixedRoll);
  assert.equal(banditStart.state.combat?.initiatedByPlayerAssault, undefined);
  const banditKill = performCombatAttack(
    { ...banditStart.state, combat: { ...banditStart.state.combat!, enemyHp: 1 } },
    banditStart.world,
    fixedRoll
  );
  assert.equal(isCaravanWanted(banditKill.world), false, '击杀拦路劫匪不应触发商队通缉');

  // 3. 主动袭杀散商但撤退不触发通缉；读档保留主动袭杀标记并击杀后触发通缉（且幂等）
  const s1 = newSession('exiled_hunter');
  const peddlerEv = enterEvent({ ...s1.state, currentNodeId: 'pine_trail' }, 'npc_wanderer_peddler', {
    reason: 'encounter',
  });
  const robStart = resolveEventChoice(peddlerEv, s1.world, 'rob_wanderer', fixedRoll);
  assert.equal(robStart.state.combat?.initiatedByPlayerAssault, true);

  // 中途撤退不触发通缉
  const retreated = attemptCombatRetreat(robStart.state, robStart.world, fixedRoll);
  assert.equal(isCaravanWanted(retreated.world), false, '撤退未击杀行商不应触发通缉');

  // 保存并重载战斗中途快照，验证 initiatedByPlayerAssault 持久化保留
  assert.ok((await persistRunAndWorldAsync(robStart.state, robStart.world)).ok);
  const midSnap = loadStorageSnapshot();
  assert.equal(midSnap.status, 'OK');
  assert.equal(midSnap.activeRun?.combat?.initiatedByPlayerAssault, true);

  // 击杀散商 -> 触发商队通缉 (wantedSeq = 1)
  const killPeddler = performCombatAttack(
    { ...midSnap.activeRun!, combat: { ...midSnap.activeRun!.combat!, enemyHp: 1 } },
    midSnap.world,
    fixedRoll
  );
  assert.equal(isCaravanWanted(killPeddler.world), true);
  assert.equal(getWorldRelations(killPeddler.world).caravan.wantedSeq, 1);

  // 幂等验证：已处于通缉状态时再次主动袭杀或重复触发不会重复递增 wantedSeq
  const dupTrigger = applyCaravanRelationAction(killPeddler.world, 'trigger_wanted', killPeddler.state.generation);
  assert.equal(dupTrigger.changed, false);
  assert.equal(getWorldRelations(dupTrigger.world).caravan.wantedSeq, 1);

  const peddlerEv2 = enterEvent({ ...killPeddler.state, currentNodeId: 'pine_trail' }, 'npc_wanderer_peddler', {
    reason: 'encounter',
  });
  const robStart2 = resolveEventChoice(peddlerEv2, killPeddler.world, 'rob_wanderer', fixedRoll);
  const killPeddler2 = performCombatAttack(
    { ...robStart2.state, combat: { ...robStart2.state.combat!, enemyHp: 1 } },
    robStart2.world,
    fixedRoll
  );
  assert.equal(getWorldRelations(killPeddler2.world).caravan.wantedSeq, 1, '已通缉下再杀散商应保持幂等');

  // 4. 第 1 代死亡持久化进入第 2 代：验证通缉继承、双倍物价、E11 逃跑、马罗账本销账与二次重触发
  const dead1 = finalizeDeathCheck({ ...killPeddler2.state, hp: 0 }, killPeddler2.world, deathCause, fixedRoll);
  assert.ok((await persistRunAndWorldAsync(dead1.state, dead1.world)).ok);
  const gen2Snap = loadStorageSnapshot();
  assert.equal(gen2Snap.status, 'OK');
  assert.equal(isCaravanWanted(gen2Snap.world), true, '商队通缉应跨周目继承');

  const gen2 = createNewRun(gen2Snap.world, 'amnesiac_scholar', 'PLAYING', fixedRoll);
  // 双倍物价校验
  const wantedTrade = buildNpcTradeSession('marrow', gen2, gen2Snap.world);
  assert.equal(wantedTrade.caravanWantedSurcharge, true);
  const bandageWanted = wantedTrade.offers.find((o) => o.itemId === 'field_bandage')!;
  assert.equal(bandageWanted.price, Math.round(ITEMS_CATALOG.field_bandage.basePrice * 2));

  // E11 逃跑校验（隐藏友好助推，仅显示通缉烟雾弹逃跑）
  const e11State = enterEvent({ ...gen2, currentNodeId: 'mist_hollow' }, 'event_b2_sealed_wax_crate', {
    reason: 'encounter',
  });
  const e11Friendly = GAME_EVENTS_MAP.event_b2_sealed_wax_crate.choices.find(
    (c) => c.id === 'e11_help_cart_friendly'
  )!;
  const e11Wanted = GAME_EVENTS_MAP.event_b2_sealed_wax_crate.choices.find(
    (c) => c.id === 'e11_help_cart_wanted'
  )!;
  assert.equal(evaluateChoiceAvailability(e11Friendly, e11State, gen2Snap.world).visible, false);
  assert.equal(evaluateChoiceAvailability(e11Wanted, e11State, gen2Snap.world).visible, true);
  const fledRes = resolveEventChoice(e11State, gen2Snap.world, 'e11_help_cart_wanted', fixedRoll);
  assert.equal(fledRes.error, undefined);
  assert.ok(fledRes.state.worldMemory.some((m) => m.flag === 'b2_e11_merchant_fled'));

  // 马罗夜灯账本销账校验 -> 恢复原价
  const ledgerState = enterEvent(
    { ...fledRes.state, gold: 50, currentNodeId: 'bone_cairn' },
    'v3_npc_marrow_midnight_ledger',
    { reason: 'encounter' }
  );
  const cleared = resolveEventChoice(ledgerState, fledRes.world, 'v3_npc_marrow_clear_wanted', fixedRoll);
  assert.equal(cleared.error, undefined);
  assert.equal(isCaravanWanted(cleared.world), false);
  assert.equal(getWorldRelations(cleared.world).caravan.clearedWantedSeq, 1);

  const normalTrade = buildNpcTradeSession('marrow', cleared.state, cleared.world);
  assert.equal(normalTrade.caravanWantedSurcharge, undefined);
  const bandageNormal = normalTrade.offers.find((o) => o.itemId === 'field_bandage')!;
  assert.equal(bandageNormal.price, ITEMS_CATALOG.field_bandage.basePrice);

  // 销账后再主动袭杀马罗 -> 重新单调触发通缉 (wantedSeq = 2) 且马罗永久死亡
  const marrowEv = enterEvent({ ...cleared.state, currentNodeId: 'pine_trail' }, 'npc_marrow_encounter', {
    reason: 'encounter',
  });
  const extortStart = resolveEventChoice(marrowEv, cleared.world, 'extort_marrow', fixedRoll);
  assert.equal(extortStart.state.combat?.initiatedByPlayerAssault, true);
  const killMarrow = performCombatAttack(
    { ...extortStart.state, combat: { ...extortStart.state.combat!, enemyHp: 1 } },
    extortStart.world,
    fixedRoll
  );
  assert.equal(isCaravanWanted(killMarrow.world), true);
  assert.equal(getWorldRelations(killMarrow.world).caravan.wantedSeq, 2);
  assert.ok(killMarrow.world.slainUniqueNpcIds.includes('marrow'));
});

test('V0.3.1-B3-02 连续剧情链跨周目世界印记在人物页与下一代出发事件中准确回响且读档保留', async (t) => {
  installIsolatedStorage(t);
  let s = newSession('amnesiac_scholar');
  for (const [evId, chId, nodeId] of [
    ['v3_arc_bell_01', 'v3_arc_bell01_investigate', 'bone_cairn'],
    ['v3_arc_bell_02', 'v3_arc_bell02_read_inscriptions', 'old_altar'],
    ['v3_arc_bell_03', 'v3_arc_bell03_study_clapper', 'whisper_rift'],
    ['v3_arc_bell_04', 'v3_arc_bell04_sound_harmony', 'whisper_rift'],
  ] as const) {
    const next = resolveEventChoice(
      enterEvent({ ...s.state, currentNodeId: nodeId }, evId, { reason: 'encounter' }),
      s.world,
      chId,
      fixedRoll
    );
    assert.equal(next.error, undefined);
    s = { state: next.state, world: next.world };
  }
  const dead = finalizeDeathCheck({ ...s.state, hp: 0 }, s.world, deathCause, fixedRoll);
  assert.ok((await persistRunAndWorldAsync(dead.state, dead.world)).ok);
  const reloaded = loadStorageSnapshot();
  assert.equal(reloaded.status, 'OK');
  assert.ok(reloaded.world.worldFlags.includes('v3_arc_bell_harmonized'));

  const gen2 = createNewRun(reloaded.world, 'exiled_hunter', 'PLAYING', fixedRoll);
  const summary = buildCrossRunRelationSummary(reloaded.world, gen2.generation);
  assert.ok(summary.worldMarks.some((m) => m.flag === 'v3_arc_bell_harmonized'));

  const departureDesc = GAME_EVENTS_MAP.main_camp_departure.renderDescription!(gen2, reloaded.world);
  assert.match(departureDesc.zh, /地脉钟鸣/);
  assert.match(departureDesc.en, /buried bell now rests in harmony/i);
});

test('V0.3.1-B4-01 野外锻造接口兼容既有配方并支持多数量/体力/火源耐久扩展', () => {
  assert.equal(APP_VERSION, 'V0.6.0');
  assert.equal(FIELD_CRAFT_RECIPES.length, 2);

  // 既有两项配方数值与原料完全不变
  const rustyRecipe = FIELD_CRAFT_RECIPES.find((r) => r.id === 'craft_rusty_dagger')!;
  const emberRecipe = FIELD_CRAFT_RECIPES.find((r) => r.id === 'craft_ember_blade')!;
  assert.deepEqual(getFieldCraftIngredients(rustyRecipe), [
    { itemId: 'scrap_metal', quantity: 1 },
    { itemId: 'pine_torch', quantity: 1 },
  ]);
  assert.equal(rustyRecipe.staminaCost, undefined);
  assert.equal(rustyRecipe.fireDurabilityCost, undefined);
  assert.deepEqual(getFieldCraftIngredients(emberRecipe), [
    { itemId: 'rusty_dagger', quantity: 1 },
    { itemId: 'enhance_stone', quantity: 1 },
  ]);

  // 扩展接口：支持多数量原料、体力消耗与火源耐久消耗（且优先扣火把而非火源武器）
  const customRecipe: FieldCraftRecipe = {
    id: 'test_multi_craft',
    ingredients: ['scrap_metal', 'scrap_metal'],
    requiredIngredients: [
      { itemId: 'scrap_metal', quantity: 2 },
      { itemId: 'red_berry', quantity: 1 },
    ],
    staminaCost: 15,
    fireDurabilityCost: 2,
    result: 'field_bandage',
    note: { zh: '测试扩展配方', en: 'Test extended recipe' },
  };
  assert.deepEqual(getFieldCraftIngredients(customRecipe), [
    { itemId: 'scrap_metal', quantity: 2 },
    { itemId: 'red_berry', quantity: 1 },
  ]);

  const { state } = newSession('exiled_hunter');
  const emberWeapon = createInventoryItem('ember_blade', 1, fixedRoll);
  const torch = createInventoryItem('pine_torch', 1, fixedRoll);
  assert.equal(torch.durability, ITEMS_CATALOG.pine_torch.maxDurability);
  const baseState = {
    ...state,
    stamina: 40,
    equippedWeaponInstanceId: emberWeapon.instanceId,
    inventory: [
      emberWeapon,
      torch,
      createInventoryItem('scrap_metal', 1, fixedRoll),
      createInventoryItem('red_berry', 1, fixedRoll),
    ],
  };

  // 缺少第 2 份 scrap_metal -> 报错且零副作用
  const missingMat = attemptCraftFieldRecipeDefinition(baseState, customRecipe, fixedRoll);
  assert.ok(missingMat.error);
  assert.equal(missingMat.state.stamina, 40);

  // 体力不足 -> 报错且零副作用
  const lowStamina = attemptCraftFieldRecipeDefinition(
    {
      ...baseState,
      stamina: 5,
      inventory: [...baseState.inventory, createInventoryItem('scrap_metal', 1, fixedRoll)],
    },
    customRecipe,
    fixedRoll
  );
  assert.ok(lowStamina.error);
  assert.equal(lowStamina.state.inventory.filter((it) => it.itemId === 'scrap_metal').length, 2);

  // 满足全部条件 -> 扣 2 份 scrap_metal、1 份 red_berry、15 体力，并优先扣松脂火把 2 耐久（余烬之刃完好）
  const fullState = {
    ...baseState,
    inventory: [...baseState.inventory, createInventoryItem('scrap_metal', 1, fixedRoll)],
  };
  const ok = attemptCraftFieldRecipeDefinition(fullState, customRecipe, fixedRoll);
  assert.equal(ok.error, undefined);
  assert.equal(ok.state.stamina, 25);
  assert.equal(ok.state.inventory.filter((it) => it.itemId === 'scrap_metal').length, 0);
  assert.equal(ok.state.inventory.filter((it) => it.itemId === 'red_berry').length, 0);
  const remainingTorch = ok.state.inventory.find((it) => it.instanceId === torch.instanceId);
  assert.equal(remainingTorch?.durability, torch.durability! - 2);
  const untouchedEmber = ok.state.inventory.find((it) => it.instanceId === emberWeapon.instanceId);
  assert.equal(untouchedEmber?.durability, emberWeapon.durability);
  assert.ok(ok.state.inventory.some((it) => it.itemId === 'field_bandage'));
});

test('V0.3.1-B4-02 V1 裸存档迁移与跨标签页版本冲突保持 V0.3.1 状态一致', async (t) => {
  const store = installIsolatedStorage(t);
  const { state, world } = newSession('exiled_hunter');

  // 模拟 V0.1 裸 JSON 存档（缺少 V0.3.1 字段且 hasToxicSpore 未置位但背包有剧毒孢子囊）
  const legacyWorld = { ...world };
  const legacyRun = {
    ...state,
    hasToxicSpore: false,
    inventory: [...state.inventory, createInventoryItem('toxic_spore_gland', 1, fixedRoll)],
  };
  store.set(WORLD_STORAGE_KEY, JSON.stringify(legacyWorld));
  store.set(RUN_STORAGE_KEY, JSON.stringify(legacyRun));

  const migrated = loadStorageSnapshot();
  assert.equal(migrated.status, 'OK');
  assert.equal(migrated.isLegacyV1, true);
  assert.ok(migrated.activeRun);
  assert.equal(migrated.activeRun.hasToxicSpore, true);

  // 首次提交升级为 V2 双信封
  const tabAWrite = await persistRunAndWorldAsync(migrated.activeRun, migrated.world);
  assert.equal(tabAWrite.ok, true);
  const snapA = loadStorageSnapshot();
  assert.equal(snapA.status, 'OK');
  assert.equal(snapA.isLegacyV1, false);
  assert.ok(snapA.activeRun);

  // 模拟标签页 B 在外部推进了一个版本（如触发商队通缉）
  const tabBWorld = applyCaravanRelationAction(
    snapA.world,
    'trigger_wanted',
    snapA.activeRun.generation
  ).world;
  const tabBWrite = await persistRunAndWorldAsync(snapA.activeRun, tabBWorld);
  assert.equal(tabBWrite.ok, true);

  // 标签页 A 持旧版本号尝试覆盖写入 -> 必须命中 VERSION_CONFLICT 并返回最新跨标签页快照
  const staleAWrite = await persistRunAndWorldAsync(snapA.activeRun, snapA.world);
  assert.equal(staleAWrite.ok, false);
  assert.equal(staleAWrite.reason, 'VERSION_CONFLICT');
  assert.equal(isCaravanWanted(staleAWrite.latestSnapshot!.world), true);
});
