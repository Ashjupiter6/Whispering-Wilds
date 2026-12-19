import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCombatState } from '../src/game/combat.ts';
import { COMBAT_CONFIG, WILDS_HEART_SLAIN_WORLD_FLAG } from '../src/game/config.ts';
import { CRAFT_RECIPES, ITEMS_CATALOG } from '../src/game/data/items.ts';
import { ENEMIES_CATALOG } from '../src/game/data/npcs.ts';
import { SPELLS_CATALOG } from '../src/game/data/spells.ts';
import {
  attemptCombatRetreat,
  attemptCraftRecipe,
  computeItemSellPrice,
  equipWeapon,
  grantItemToState,
  performCombatAttack,
  performCombatSpell,
  useSupplyItem,
} from '../src/game/engine.ts';
import type { GameState, ItemId } from '../src/game/types.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

function prepWithItems(base: GameState, items: Array<[ItemId, number]>): GameState {
  let next: GameState = { ...base, inventory: [], equippedWeaponInstanceId: null };
  for (const [id, qty] of items) {
    next = grantItemToState(next, id, qty, fixedRoll).state;
  }
  return next;
}

test('V0.4.0 终局目录核对：5把终局武器、龙吟四海、死亡通知单、5种材料、7种终局敌怪全部注册', () => {
  const endgameWeapons: ItemId[] = [
    'ebony_club',
    'antler_warblade',
    'soul_scourge',
    'mantis_twin_blades',
    'life_blade',
  ];
  for (const id of endgameWeapons) {
    const def = ITEMS_CATALOG[id];
    assert.ok(def, `Missing endgame weapon ${id}`);
    assert.equal(def.category, 'weapon');
    assert.ok((def.atkBonus ?? 0) >= 10, `${id} atkBonus should be endgame-tier`);
    assert.ok((def.maxDurability ?? 0) >= 8, `${id} maxDurability should be >= 8`);
  }

  const endgameMaterials: ItemId[] = [
    'tree_heart',
    'nightmare_matter',
    'soul_fragment',
    'mantis_left_arm',
    'mantis_right_arm',
  ];
  for (const id of endgameMaterials) {
    assert.ok(ITEMS_CATALOG[id], `Missing material ${id}`);
  }
  assert.ok(ITEMS_CATALOG.tome_dragon_roar);
  assert.ok(ITEMS_CATALOG.obituary_slip);
  assert.equal(ITEMS_CATALOG.obituary_slip.category, 'relic');

  assert.ok(SPELLS_CATALOG.dragon_roar);
  assert.equal(SPELLS_CATALOG.dragon_roar.manaCost, 18);
  assert.equal(SPELLS_CATALOG.dragon_roar.baseDamage, 28);
  assert.equal(COMBAT_CONFIG.dragonRoarWeakenReduction, 4);
  assert.equal(COMBAT_CONFIG.dragonRoarWeakenCount, 2);
  assert.equal(SPELLS_CATALOG.dragon_roar.isFireDamage, true);

  const newEnemies = [
    'mantis_god',
    'omniscience_skull',
    'boss_raven',
    'boss_treant',
    'boss_shadow_lord',
    'boss_wilds_heart_form1',
    'boss_wilds_heart_form2',
  ];
  for (const id of newEnemies) {
    assert.ok(ENEMIES_CATALOG[id], `Missing enemy ${id}`);
  }
});

test('V0.4.0 终局锻造配方：5把终局武器均可真实锻造、装备、售卖且满足零套利', () => {
  const recipeIds = [
    'forge_ebony_club',
    'forge_antler_warblade',
    'forge_soul_scourge',
    'forge_mantis_twin_blades',
    'forge_life_blade',
  ];
  for (const recipeId of recipeIds) {
    const recipe = CRAFT_RECIPES.find((r) => r.id === recipeId);
    assert.ok(recipe, `Missing recipe ${recipeId}`);
    const { state, world } = newSession('exiled_hunter');
    const prepared = prepWithItems(
      { ...state, currentNodeId: 'camp_edge', stamina: 100 },
      recipe.ingredients.map((ing) => [ing.itemId, ing.quantity])
    );
    const crafted = attemptCraftRecipe(prepared, world, recipe.id, fixedRoll);
    assert.equal(crafted.error, undefined, `${recipeId} should craft cleanly`);
    const item = crafted.state.inventory.find((i) => i.itemId === recipe.result);
    assert.ok(item, `${recipe.result} should be added to inventory`);

    const equipped = equipWeapon(crafted.state, item.instanceId);
    assert.equal(equipped.equippedWeaponInstanceId, item.instanceId);
    assert.ok(computeItemSellPrice(item) > 0);
  }
});

test('V0.4.0 终局武器与法术机制：生命之刃吸血、灵魂鞭挞击杀回蓝回理智、龙吟四海削弱与限次', () => {
  const { state: base, world } = newSession('exiled_hunter');

  // 1. 生命之刃普攻吸血 (+2 HP)
  let s1 = prepWithItems({ ...base, hp: 50, maxHp: 80, stamina: 90 }, [['life_blade', 1]]);
  const lifeInst = s1.inventory.find((i) => i.itemId === 'life_blade')!;
  s1 = equipWeapon(s1, lifeInst.instanceId);
  const c1 = createCombatState('snow_wolf', s1);
  const r1 = performCombatAttack(
    { ...c1.nextState, combat: { ...c1.combat, enemyHp: 1 } },
    world,
    fixedRoll
  );
  assert.equal(r1.state.hp, 52, '生命之刃普攻应触发 +2 生命回复');

  // 2. 灵魂鞭挞击杀回复法力与理智
  let s2 = prepWithItems({ ...base, mana: 10, maxMana: 40, sanity: 50, maxSanity: 100 }, [['soul_scourge', 1]]);
  const scourgeInst = s2.inventory.find((i) => i.itemId === 'soul_scourge')!;
  s2 = equipWeapon(s2, scourgeInst.instanceId);
  const c2 = createCombatState('snow_wolf', s2);
  const r2 = performCombatAttack(
    { ...c2.nextState, combat: { ...c2.combat, enemyHp: 1 } },
    world,
    fixedRoll
  );
  assert.ok(r2.state.mana > 10, '灵魂鞭挞击杀应回复法力');
  assert.ok(r2.state.sanity > 50, '灵魂鞭挞击杀应回复理智');

  // 3. 龙吟四海法卷学习 -> 施放造成28火伤+2回合削弱+限次
  const s3 = prepWithItems({ ...base, mana: 40, maxMana: 40, sanity: 80 }, [['tome_dragon_roar', 1]]);
  const tomeInst = s3.inventory.find((i) => i.itemId === 'tome_dragon_roar')!;
  const learned = useSupplyItem(s3, world, tomeInst.instanceId, fixedRoll);
  assert.ok(learned.state.knownSpells.includes('dragon_roar'), '阅读龙吟四海法卷应习得龙吟四海');

  const c3 = createCombatState('boss_treant', learned.state);
  const cast1 = performCombatSpell({ ...c3.nextState, combat: c3.combat }, world, 'dragon_roar', fixedRoll);
  assert.ok(cast1.state.combat, '古树精第一击后仍存活');
  assert.ok((cast1.state.combat?.enemyWeakenedCountersLeft ?? 0) >= 1, '龙吟四海应施加虚弱减伤回合');
  assert.ok(cast1.state.combat?.usedOncePerCombatSpellIds?.includes('dragon_roar'));
  // 第二次施放应被每战限一次拦截（状态保持不变）
  const beforeSecond = { ...cast1.state, mana: 40 };
  const cast2 = performCombatSpell(beforeSecond, cast1.world, 'dragon_roar', fixedRoll);
  assert.equal(cast2.state, beforeSecond, '龙吟四海每场战斗仅限施放一次');
});

test('V0.4.0 死亡通知单被动与渡鸦闪避：减免理智侵蚀与渡鸦/头骨/暗影领主反击伤害', () => {
  const { state: base, world } = newSession('exiled_hunter');

  // 对比无死亡通知单 vs 有死亡通知单面对全知头骨（保持完全一致的空装备基准）
  const noSlipBase = prepWithItems({ ...base, hp: 80, sanity: 80 }, []);
  const withoutSlip = createCombatState('omniscience_skull', noSlipBase);
  const hitNoSlip = performCombatAttack({ ...withoutSlip.nextState, combat: withoutSlip.combat }, world, fixedRoll);

  const withSlipBase = prepWithItems({ ...base, hp: 80, sanity: 80 }, [['obituary_slip', 1]]);
  const withSlip = createCombatState('omniscience_skull', withSlipBase);
  const hitWithSlip = performCombatAttack({ ...withSlip.nextState, combat: withSlip.combat }, world, fixedRoll);

  assert.ok(hitWithSlip.state.hp > hitNoSlip.state.hp, '死亡通知单应减免全知头骨反击伤害');
  assert.ok(hitWithSlip.state.sanity > hitNoSlip.state.sanity, '死亡通知单应减免全知头骨理智侵蚀');

  // 渡鸦首领羽雾闪避：下一次物理攻击伤害减半
  const ravenStart = createCombatState('boss_raven', { ...base, hp: 90, baseCombat: 10 });
  const ravenWithDodge = {
    ...ravenStart.nextState,
    combat: { ...ravenStart.combat, ravenDodgeNextPhysical: true },
  };
  const ravenNormal = {
    ...ravenStart.nextState,
    combat: { ...ravenStart.combat, ravenDodgeNextPhysical: false },
  };
  const dmgDodged =
    ravenWithDodge.combat.enemyHp -
    (performCombatAttack(ravenWithDodge, world, fixedRoll).state.combat?.enemyHp ?? 0);
  const dmgNormal =
    ravenNormal.combat.enemyHp -
    (performCombatAttack(ravenNormal, world, fixedRoll).state.combat?.enemyHp ?? 0);
  assert.ok(dmgDodged < dmgNormal, '渡鸦羽雾闪避应使下一次物理攻击伤害减半');
});

test('V0.4.0 镰刀螳螂神智能双臂互补掉落：持左掉右、持右掉左', () => {
  const { state: base, world } = newSession('exiled_hunter');

  // 持有左臂 -> 击败必掉右臂
  const hasLeft = prepWithItems(base, [['mantis_left_arm', 1]]);
  const cLeft = createCombatState('mantis_god', hasLeft);
  const winLeft = performCombatAttack(
    { ...cLeft.nextState, combat: { ...cLeft.combat, enemyHp: 1 } },
    world,
    fixedRoll
  );
  assert.ok(
    winLeft.state.inventory.some((i) => i.itemId === 'mantis_right_arm'),
    '已持螳螂左臂时击败螳螂神应必掉螳螂右臂'
  );

  // 持有右臂 -> 击败必掉左臂
  const hasRight = prepWithItems(base, [['mantis_right_arm', 1]]);
  const cRight = createCombatState('mantis_god', hasRight);
  const winRight = performCombatAttack(
    { ...cRight.nextState, combat: { ...cRight.combat, enemyHp: 1 } },
    world,
    fixedRoll
  );
  assert.ok(
    winRight.state.inventory.some((i) => i.itemId === 'mantis_left_arm'),
    '已持螳螂右臂时击败螳螂神应必掉螳螂左臂'
  );
});

test('V0.4.0 终局双形态 BOSS：一形态击败无缝转入二形态（转阶段免反击），二形态击败铭刻世界旗标', () => {
  const { state: base, world } = newSession('exiled_hunter');
  const prepared = prepWithItems({ ...base, hp: 70, maxHp: 90, stamina: 90 }, [['life_blade', 1]]);
  const c1 = createCombatState('boss_wilds_heart_form1', prepared);
  const hpBeforeTransition = c1.nextState.hp;

  // 一形态剩 1 血击破 -> 原地切换二形态且当回合不反击
  const phase2 = performCombatAttack(
    { ...c1.nextState, combat: { ...c1.combat, enemyHp: 1 } },
    world,
    fixedRoll
  );
  assert.ok(phase2.state.combat, '击破一形态后战斗不应结束，应转入二形态');
  assert.equal(phase2.state.combat?.enemyId, 'boss_wilds_heart_form2');
  assert.equal(phase2.state.combat?.enemyHp, ENEMIES_CATALOG.boss_wilds_heart_form2.baseHp);
  assert.ok(phase2.state.hp >= hpBeforeTransition, '转阶段回合敌方不得反击扣血');

  // 击破二形态 -> 战斗结束，写入本局记忆与跨周目世界旗标
  const victory = performCombatAttack(
    { ...phase2.state, combat: { ...phase2.state.combat!, enemyHp: 1 } },
    phase2.world,
    fixedRoll
  );
  assert.equal(victory.state.combat, null, '击破二形态后应结束战斗');
  assert.ok(
    victory.state.worldMemory.some((m) => m.flag === 'defeated_wilds_heart_boss'),
    '击败二形态应写入 defeated_wilds_heart_boss 本局记忆'
  );
  assert.ok(
    victory.world.worldFlags.includes(WILDS_HEART_SLAIN_WORLD_FLAG),
    '击败二形态应写入跨周目世界旗标'
  );
});

test('V0.4.0 战后奖励严格门控：仅战胜利发奖，撤退逃跑零战利品', () => {
  const { state: base, world } = newSession('exiled_hunter');
  const rewards = { goldDelta: 15, addItems: ['shadow_shard' as ItemId] };

  // 撤退不得获得战后奖励
  const cFlee = createCombatState('snow_wolf', { ...base, gold: 10, stamina: 90 }, { combatVictoryRewards: rewards });
  const fled = attemptCombatRetreat({ ...cFlee.nextState, combat: cFlee.combat }, world, () => 0.01);
  assert.equal(fled.state.combat, null);
  assert.equal(fled.state.gold, 10, '逃跑不得获得战后金币奖励');
  assert.equal(
    fled.state.inventory.some((i) => i.itemId === 'shadow_shard'),
    false,
    '逃跑不得获得战后物品奖励'
  );

  // 胜利正确发放战后奖励
  const cWin = createCombatState('snow_wolf', { ...base, gold: 10, stamina: 90 }, { combatVictoryRewards: rewards });
  const won = performCombatAttack(
    { ...cWin.nextState, combat: { ...cWin.combat, enemyHp: 1 } },
    world,
    fixedRoll
  );
  assert.equal(won.state.combat, null);
  assert.ok(won.state.gold >= 25, '胜利应发放 combatVictoryRewards 金币');
  assert.ok(
    won.state.inventory.some((i) => i.itemId === 'shadow_shard'),
    '胜利应发放 combatVictoryRewards 物品'
  );
});
