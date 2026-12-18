import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test, type TestContext } from 'node:test';
import {
  attemptCraftFieldRecipe,
  cookFoodWithMethod,
  craftFieldRecipe,
  createInventoryItem,
  createNewRun,
  discardInventoryItem,
  enhanceWeaponWithStone,
  equipWeapon,
  finalizeDeathCheck,
  grantItemToState,
  moveToMapNode,
  performCombatAttack,
  persistRunAndWorldAsync,
  repairWeaponWithWhetstone,
  resolveEventChoice,
  sellItemToTradeSession,
  supplyUseError,
  useSupplyItem,
} from '../src/game/engine.ts';
import { createCombatState } from '../src/game/combat.ts';
import { buildNpcTradeSession } from '../src/game/data/npcs.ts';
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
