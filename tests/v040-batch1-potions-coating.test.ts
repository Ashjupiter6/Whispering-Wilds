import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeEffectiveStaminaCost } from '../src/game/actionRules.ts';
import {
  computeIncomingEnemyDamage,
  computePhysicalDamagePreview,
  createCombatState,
  getWeaponAtkBonus,
} from '../src/game/combat.ts';
import { POTION_RULES, getModifierDefinition } from '../src/game/config.ts';
import { getItemSellPrice, ITEMS_CATALOG } from '../src/game/data/items.ts';
import {
  applyCoatingToWeapon,
  attemptCombatRetreat,
  equipWeapon,
  grantItemToState,
  performCombatAttack,
  performCombatSpell,
  resolveEventChoice,
  restAtCurrentNode,
  supplyUseError,
  useSupplyItem,
} from '../src/game/engine.ts';
import type { GameState, InventoryItem, ItemId } from '../src/game/types.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

function addItem(state: GameState, itemId: ItemId, qty = 1): GameState {
  return grantItemToState(state, itemId, qty, fixedRoll).state;
}

function findInstance(state: GameState, itemId: ItemId): InventoryItem {
  const found = state.inventory.find((it) => it.itemId === itemId && it.quantity > 0);
  assert.ok(found, `Expected item ${itemId} in inventory`);
  return found;
}

test('V0.4.0 Batch 1: 10种新增材料与11种新增药水完整注册且价格/卖价符合规格', () => {
  const newMaterials: Array<[ItemId, number, boolean, number]> = [
    ['pine_resin', 6, true, 3],
    ['tough_vine', 8, true, 4],
    ['charcoal', 5, true, 2],
    ['boar_hide', 10, true, 5],
    ['bone_material', 8, true, 4],
    ['shadow_shard', 18, true, 9],
    ['life_essence', 24, true, 13],
    ['frost_core', 28, true, 15],
    ['giant_elk_antler', 42, false, 23],
    ['reinforced_coating', 30, true, 16],
  ];
  for (const [id, price, stackable, expectedSell] of newMaterials) {
    const def = ITEMS_CATALOG[id];
    assert.ok(def, `missing material ${id}`);
    assert.equal(def.category, 'material');
    assert.equal(def.basePrice, price);
    assert.equal(def.stackable, stackable);
    assert.equal(getItemSellPrice({ instanceId: 't', itemId: id, quantity: 1 }), expectedSell);
  }

  const newPotions: Array<[ItemId, number]> = [
    ['minor_health_potion', 12],
    ['calming_potion', 15],
    ['greater_health_potion', 26],
    ['greater_calming_potion', 28],
    ['greater_mana_elixir', 28],
    ['purifying_draught', 26],
    ['ironskin_tonic', 24],
    ['moon_dew', 30],
    ['quietwood_dew', 30],
    ['bloodhound_serum', 32],
    ['frostmarrow_elixir', 34],
  ];
  for (const [id, price] of newPotions) {
    const def = ITEMS_CATALOG[id];
    assert.ok(def, `missing potion ${id}`);
    assert.equal(def.category, 'medicine');
    assert.equal(def.basePrice, price);
    assert.equal(def.stackable, true);
  }

  const totalMedicines = Object.values(ITEMS_CATALOG).filter((i) => i.category === 'medicine').length;
  assert.equal(totalMedicines, 15);
  assert.ok(getModifierDefinition('potion_ironskin'));
  assert.ok(getModifierDefinition('potion_bloodhound'));
});

test('V0.4.0 Batch 1: 15件药剂防空耗、血犬HP<=4拦截、强效宁神独立刷新与净化不解除烟瘾', () => {
  const { state: base, world } = newSession('exiled_hunter');

  // 1. 满状态防空耗
  const fullState: GameState = {
    ...base,
    hp: base.maxHp,
    stamina: base.maxStamina,
    mana: base.maxMana,
    sanity: base.maxSanity,
    wildsCall: 0,
    statuses: { ...base.statuses, poisoned: false, bleeding: false, nauseaActions: 0, invigoratedSanityGuardActions: 2 },
  };
  for (const id of [
    'field_bandage',
    'antidote',
    'stamina_tonic',
    'mana_elixir',
    'minor_health_potion',
    'calming_potion',
    'greater_health_potion',
    'greater_calming_potion',
    'greater_mana_elixir',
    'purifying_draught',
  ] as ItemId[]) {
    assert.ok(supplyUseError(fullState, id), `${id} should be blocked when full`);
  }

  // 2. 血犬血清 HP <= 4 拦截，HP > 4 放行并扣 4 HP
  let s = addItem({ ...base, hp: 4 }, 'bloodhound_serum', 2);
  const blocked = useSupplyItem(s, world, findInstance(s, 'bloodhound_serum').instanceId, fixedRoll);
  assert.ok(blocked.error);
  assert.equal(blocked.state.hp, 4);
  assert.equal(findInstance(blocked.state, 'bloodhound_serum').quantity, 2);

  s = { ...s, hp: 5 };
  const okBlood = useSupplyItem(s, world, findInstance(s, 'bloodhound_serum').instanceId, fixedRoll);
  assert.equal(okBlood.error, undefined);
  assert.equal(okBlood.state.hp, 1);
  assert.ok(okBlood.state.modifiers.some((m) => m.id === 'potion_bloodhound' && m.durationUnit === 'combat_encounter' && m.remainingActions === 2));

  // 3. 强效宁神药水：写入 statuses.invigoratedSanityGuardActions = Math.max(current, 2)，不生成 TimedModifier
  let calm = addItem(
    { ...base, sanity: base.maxSanity, statuses: { ...base.statuses, invigoratedSanityGuardActions: 0 } },
    'greater_calming_potion',
    2
  );
  const calm1 = useSupplyItem(calm, world, findInstance(calm, 'greater_calming_potion').instanceId, fixedRoll);
  assert.equal(calm1.error, undefined);
  assert.equal(calm1.state.statuses.invigoratedSanityGuardActions, 2);
  assert.equal(calm1.state.modifiers.filter((m) => m.kind === 'potion').length, 0);
  // 满理智且护盾已 >= 2 时拦截空耗
  const calm2 = useSupplyItem(calm1.state, world, findInstance(calm1.state, 'greater_calming_potion').instanceId, fixedRoll);
  assert.ok(calm2.error);
  // 已有更高护盾（5）且理智未满时保留 5 不降级也不累加
  let highGuard = addItem(
    { ...base, sanity: 50, statuses: { ...base.statuses, invigoratedSanityGuardActions: 5 } },
    'greater_calming_potion',
    1
  );
  const calm3 = useSupplyItem(highGuard, world, findInstance(highGuard, 'greater_calming_potion').instanceId, fixedRoll);
  assert.equal(calm3.error, undefined);
  assert.equal(calm3.state.statuses.invigoratedSanityGuardActions, 5);

  // 4. 净化药剂：清除中毒、流血、反胃，随机驱散 1 个诅咒，不解除烟瘾
  let cursed = addItem(
    {
      ...base,
      statuses: {
        ...base.statuses,
        poisoned: true,
        bleeding: true,
        nauseaActions: 3,
        nicotineAddiction: true,
        nicotineCountdown: 2,
      },
      modifiers: [
        { id: 'ward', kind: 'blessing', remainingActions: 4 },
        { id: 'fragile', kind: 'curse', remainingActions: 3 },
        { id: 'mind_rot', kind: 'curse', remainingActions: 4 },
      ],
    },
    'purifying_draught',
    1
  );
  const purified = useSupplyItem(cursed, world, findInstance(cursed, 'purifying_draught').instanceId, () => 0.9);
  assert.equal(purified.error, undefined);
  assert.equal(purified.state.statuses.poisoned, false);
  assert.equal(purified.state.statuses.bleeding, false);
  assert.equal(purified.state.statuses.nauseaActions, 0);
  assert.equal(purified.state.statuses.nicotineAddiction, true);
  assert.equal(purified.state.modifiers.filter((m) => m.kind === 'curse').length, 1);
  assert.ok(purified.state.modifiers.some((m) => m.id === 'ward'));
  assert.ok(purified.state.modifiers.some((m) => m.id === 'fragile'));

  // 5. 静林露：呼唤不低于当前节点 depthWildsCall 且移动体耗 -3
  let quiet = addItem({ ...base, currentNodeId: 'pine_trail', wildsCall: 14, stamina: 50 }, 'quietwood_dew', 1);
  const quietRes = useSupplyItem(quiet, world, findInstance(quiet, 'quietwood_dew').instanceId, fixedRoll);
  assert.equal(quietRes.error, undefined);
  assert.equal(quietRes.state.wildsCall, 10); // pine_trail depthWildsCall = 10
  assert.equal(quietRes.state.stamina, 75);
  assert.equal(computeEffectiveStaminaCost(quietRes.state, 12, true), 9);
});

test('V0.4.0 Batch 1: 战斗每回合限1瓶药水不耗回合、同类增益不叠加只刷新', () => {
  const { state: base, world } = newSession('exiled_hunter');
  let s = addItem(addItem({ ...base, hp: 10 }, 'minor_health_potion', 2), 'ironskin_tonic', 2);
  s = createCombatState('snow_wolf', s).nextState;
  assert.equal(s.combat?.round, 1);
  assert.equal(s.combat?.medicineUsedThisRound, false);

  // 同回合第 1 瓶成功且不推进回合
  const drink1 = useSupplyItem(s, world, findInstance(s, 'ironskin_tonic').instanceId, fixedRoll);
  assert.equal(drink1.error, undefined);
  assert.equal(drink1.state.combat?.round, 1);
  assert.equal(drink1.state.combat?.medicineUsedThisRound, true);

  // 同回合第 2 瓶拦截且零副作用
  const drink2 = useSupplyItem(drink1.state, world, findInstance(drink1.state, 'minor_health_potion').instanceId, fixedRoll);
  assert.ok(drink2.error);
  assert.equal(drink2.state.hp, 10);
  assert.equal(findInstance(drink2.state, 'minor_health_potion').quantity, 2);

  // 推进 1 回合（未击杀）：combat_round -1 (4 -> 3)，medicineUsedThisRound 重置为 false
  const withTankEnemy: GameState = {
    ...drink1.state,
    combat: { ...drink1.state.combat!, enemyHp: 99, enemyMaxHp: 99, enemyAtk: 2 },
  };
  const attacked = performCombatAttack(withTankEnemy, world, fixedRoll);
  assert.equal(attacked.state.combat?.round, 2);
  assert.equal(attacked.state.combat?.medicineUsedThisRound, false);
  assert.equal(attacked.state.modifiers.find((m) => m.id === 'potion_ironskin')?.remainingActions, 3);

  // 未满时长（3 < 4）允许再次饮用，刷新回 4 而非累加到 7
  const refreshed = useSupplyItem(attacked.state, world, findInstance(attacked.state, 'ironskin_tonic').instanceId, fixedRoll);
  assert.equal(refreshed.error, undefined);
  assert.equal(refreshed.state.modifiers.filter((m) => m.id === 'potion_ironskin').length, 1);
  assert.equal(refreshed.state.modifiers.find((m) => m.id === 'potion_ironskin')?.remainingActions, 4);

  // 满时长（4 >= 4）在下一回合或脱战后拦截空耗
  const outOfCombatFull = { ...refreshed.state, combat: null };
  assert.ok(supplyUseError(outOfCombatFull, 'ironskin_tonic'));
});

test('V0.4.0 Batch 1: 减伤50%上限、霜髓抗寒与35%冻结、月露施法理智减半向上取整', () => {
  const { state: base, world } = newSession('amnesiac_scholar');
  // 减伤上限：ward(25%) + ironskin(30%) 封顶 50%（而非 55%）
  let s = createCombatState('boss_giant_elk', { ...base, weather: 'Clear' }).nextState;
  const unarmedNoBuff = computeIncomingEnemyDamage(20, s, s.combat!); // 20 * 1.35 = 27
  assert.equal(unarmedNoBuff, 27);
  const bothBuffs: GameState = {
    ...s,
    modifiers: [
      { id: 'ward', kind: 'blessing', remainingActions: 3 },
      { id: 'potion_ironskin', kind: 'potion', remainingActions: 4, durationUnit: 'combat_round' },
    ],
  };
  // 27 * (1 - 0.50) = 13.5 -> round 14（若按 55% 则为 12.15 -> 12）
  assert.equal(computeIncomingEnemyDamage(20, bothBuffs, bothBuffs.combat!), 14);

  // 霜髓抗寒：对抗 frostborn 或 Blizzard 天气额外 -2，最低 1 伤
  const frostEnemy = createCombatState('enemy_frost_scout', { ...base, weather: 'Clear' }).nextState;
  const withFrostMarrow: GameState = {
    ...frostEnemy,
    modifiers: [{ id: 'potion_frostmarrow', kind: 'potion', remainingActions: 4, durationUnit: 'combat_round' }],
  };
  assert.equal(
    computeIncomingEnemyDamage(10, withFrostMarrow, withFrostMarrow.combat!),
    computeIncomingEnemyDamage(10, frostEnemy, frostEnemy.combat!) - POTION_RULES.frostmarrowColdCounterReduction
  );
  // 最低 1 伤保护
  assert.equal(computeIncomingEnemyDamage(1, withFrostMarrow, withFrostMarrow.combat!), 1);

  // 霜髓 35% 冻结（roll 0.2 < 0.35 命中，0.35 未命中）
  const freezeHit = performCombatAttack(
    { ...withFrostMarrow, combat: { ...withFrostMarrow.combat!, enemyHp: 50, enemyMaxHp: 50 } },
    world,
    () => 0.2
  );
  // 冻结当回合敌方跳过反击并消耗该 1 回合冻结 -> 玩家满血不受反击
  assert.equal(freezeHit.state.hp, withFrostMarrow.hp);

  // 月露：余烬弹 (-5 理智) 减半向上取整为 -3；清明结界 (+8 理智) 保持正向
  const moonState: GameState = {
    ...createCombatState('snow_wolf', { ...base, wildsCall: 0, sanity: 80 }).nextState,
    modifiers: [{ id: 'potion_moon_dew', kind: 'potion', remainingActions: 3, durationUnit: 'combat_round' }],
  };
  const castEmber = performCombatSpell(
    { ...moonState, combat: { ...moonState.combat!, enemyHp: 50, enemyMaxHp: 50 } },
    world,
    'ember_bolt',
    fixedRoll
  );
  assert.equal(castEmber.state.sanity, 77); // 80 - ceil(5/2) = 77
});

test('V0.4.0 Batch 1: 血犬血清每回合限1次吸血（含甘蔗追击+凯德辅助）且反击致死不拉活', () => {
  const { state: base, world } = newSession('exiled_hunter');
  let s = addItem(base, 'sugarcane', 1);
  // 确保甘蔗 >50% 长度，并带猎人同行者凯德
  s = {
    ...s,
    hp: 15,
    maxHp: 26,
    companion: {
      npcId: 'kael',
      name: { zh: '凯德', en: 'Kael' },
      race: 'human',
      ability: 'combat_assist',
      abilityDesc: { zh: '辅助', en: 'Assist' },
    },
    modifiers: [{ id: 'potion_bloodhound', kind: 'potion', remainingActions: 2, durationUnit: 'combat_encounter' }],
  };
  s = createCombatState('boss_giant_elk', s).nextState;
  const preview = computePhysicalDamagePreview(s);
  assert.equal(preview.buffMultiplier, POTION_RULES.bloodhoundAtkMultiplier);
  assert.ok(preview.sugarcaneExtraDamage > 0);

  // 敌人设为 99 HP、冻结 1 回合（方便精准观测吸血量）
  const frozenCombat: GameState = {
    ...s,
    combat: { ...s.combat!, enemyHp: 99, enemyMaxHp: 99, enemyFrozenTurns: 1 },
  };
  const res = performCombatAttack(frozenCombat, world, fixedRoll);
  // 主攻 + 甘蔗 + 凯德三段伤害，合计仅回血 1 次 (+2 HP: 15 -> 17)
  assert.equal(res.state.hp, 17);
  assert.equal(res.state.combat?.bloodhoundHealTriggeredThisRound, false); // 新回合已重置

  // 反击致死不拉活
  const lethal: GameState = {
    ...s,
    hp: 2,
    combat: { ...s.combat!, enemyHp: 99, enemyMaxHp: 99, enemyAtk: 30, enemyFrozenTurns: 0 },
  };
  const dead = performCombatAttack(lethal, world, fixedRoll);
  assert.equal(dead.state.hp, 0);
  assert.equal(dead.state.phase, 'GAME_OVER');
  assert.equal(dead.state.ending, 'DEATH_NORMAL');
  assert.equal(dead.state.combat, null);
});

test('V0.4.0 Batch 1: 强化涂层原位保留实例、禁重涂、换装按实例扣减与三计时域出口收敛', () => {
  const { state: base, world } = newSession('exiled_hunter');
  // 准备两把武器：主手 hunter_spear（强化+1，已用 3 次，耐久 6/14，带 legacyRecreated）和副手 rusty_dagger
  let s = addItem(addItem(base, 'rusty_dagger', 1), 'reinforced_coating', 3);
  const spear = findInstance(s, 'hunter_spear');
  const dagger = findInstance(s, 'rusty_dagger');
  s = {
    ...s,
    equippedWeaponInstanceId: spear.instanceId,
    inventory: s.inventory.map((it) =>
      it.instanceId === spear.instanceId
        ? { ...it, durability: 6, uses: 3, enhanceLevel: 1, legacyRecreated: true }
        : it
    ),
  };

  // 涂抹主手长矛：原位保留全部属性，修 +6 耐久(6->12)，+2 攻，3 场
  const coated1 = applyCoatingToWeapon(s, spear.instanceId);
  assert.equal(coated1.error, undefined);
  const coatedSpear = findInstance(coated1.state, 'hunter_spear');
  assert.equal(coatedSpear.instanceId, spear.instanceId);
  assert.equal(coatedSpear.durability, 12);
  assert.equal(coatedSpear.uses, 3);
  assert.equal(coatedSpear.enhanceLevel, 1);
  assert.equal(coatedSpear.legacyRecreated, true);
  assert.equal(coatedSpear.coatingAtkBonus, 2);
  assert.equal(coatedSpear.coatingCombatsLeft, 3);
  assert.equal(coated1.state.equippedWeaponInstanceId, spear.instanceId);
  assert.equal(getWeaponAtkBonus(coatedSpear), 5 + 2 + 2); // base 5 + enh 2 + coat 2

  // 已有有效涂层时禁止重涂（即便耐久未满）
  const recoated = applyCoatingToWeapon(coated1.state, spear.instanceId);
  assert.ok(recoated.error);

  // 同时给副手匕首涂抹涂层
  const coated2 = applyCoatingToWeapon(coated1.state, dagger.instanceId);
  assert.equal(coated2.error, undefined);

  // 挂齐三种计时域修饰符，验证探索休整只扣 exploration_action
  let ready: GameState = {
    ...coated2.state,
    stamina: 50,
    modifiers: [
      { id: 'potion_quietwood', kind: 'potion', remainingActions: 3, durationUnit: 'exploration_action' },
      { id: 'potion_ironskin', kind: 'potion', remainingActions: 4, durationUnit: 'combat_round' },
      { id: 'potion_bloodhound', kind: 'potion', remainingActions: 2, durationUnit: 'combat_encounter' },
    ],
  };
  const rested = restAtCurrentNode(ready, world, fixedRoll);
  assert.equal(rested.state.modifiers.find((m) => m.id === 'potion_quietwood')?.remainingActions, 2);
  assert.equal(rested.state.modifiers.find((m) => m.id === 'potion_ironskin')?.remainingActions, 4);
  assert.equal(rested.state.modifiers.find((m) => m.id === 'potion_bloodhound')?.remainingActions, 2);

  // 进入战斗 1：仅用长矛普攻 1 次击杀 -> 胜利出口扣 combat_round(-1)、combat_encounter(-1)、仅长矛涂层(-1)，副手匕首保持 3 场，随后 1 次探索 Tick 扣 exploration_action(-1)
  let inCombat1 = createCombatState('snow_wolf', rested.state).nextState;
  inCombat1 = { ...inCombat1, combat: { ...inCombat1.combat!, enemyHp: 1, enemyMaxHp: 1 } };
  const won1 = performCombatAttack(inCombat1, rested.world, fixedRoll);
  assert.equal(won1.state.combat, null);
  assert.equal(won1.state.modifiers.find((m) => m.id === 'potion_quietwood')?.remainingActions, 1);
  assert.equal(won1.state.modifiers.find((m) => m.id === 'potion_ironskin')?.remainingActions, 3);
  assert.equal(won1.state.modifiers.find((m) => m.id === 'potion_bloodhound')?.remainingActions, 1);
  assert.equal(findInstance(won1.state, 'hunter_spear').coatingCombatsLeft, 2);
  assert.equal(findInstance(won1.state, 'rusty_dagger').coatingCombatsLeft, 3); // 未使用不扣！

  // 进入战斗 2：长矛普攻 1 次 -> 换装匕首 -> 匕首普攻 1 次 -> 撤退成功 -> 两把实际普攻过的武器各 -1，combat_encounter 归 0 移除
  let inCombat2 = createCombatState('boss_giant_elk', won1.state).nextState;
  inCombat2 = { ...inCombat2, combat: { ...inCombat2.combat!, enemyHp: 99, enemyMaxHp: 99, enemyAtk: 2, escapeAllowed: true } };
  const hitSpear = performCombatAttack(inCombat2, won1.world, fixedRoll);
  assert.deepEqual(hitSpear.state.combat?.coatedWeaponInstanceIdsThisCombat, [spear.instanceId]);
  const swapped = equipWeapon(hitSpear.state, dagger.instanceId);
  const hitDagger = performCombatAttack(swapped, hitSpear.world, fixedRoll);
  assert.deepEqual(hitDagger.state.combat?.coatedWeaponInstanceIdsThisCombat, [spear.instanceId, dagger.instanceId]);
  const retreated = attemptCombatRetreat(hitDagger.state, hitDagger.world, fixedRoll);
  assert.equal(retreated.error, undefined);
  assert.equal(retreated.state.combat, null);
  assert.equal(findInstance(retreated.state, 'hunter_spear').coatingCombatsLeft, 1);
  assert.equal(findInstance(retreated.state, 'rusty_dagger').coatingCombatsLeft, 2);
  assert.equal(retreated.state.modifiers.some((m) => m.id === 'potion_bloodhound'), false); // 1 -> 0 移除
  assert.equal(retreated.state.modifiers.some((m) => m.id === 'potion_quietwood'), false); // 探索 Tick 1 -> 0 移除

  // 战斗内死亡：不调用 settleCombatExitModifiers，遗体原样冻结死亡瞬间武器涂层
  let lethalState: GameState = {
    ...retreated.state,
    hp: 1,
    inventory: [findInstance(retreated.state, 'hunter_spear')],
    equippedWeaponInstanceId: spear.instanceId,
  };
  lethalState = createCombatState('boss_giant_elk', lethalState).nextState;
  lethalState = {
    ...lethalState,
    combat: { ...lethalState.combat!, enemyHp: 99, enemyMaxHp: 99, enemyAtk: 25 },
  };
  const died = performCombatAttack(lethalState, retreated.world, fixedRoll);
  assert.equal(died.state.ending, 'DEATH_NORMAL');
  assert.equal(died.state.combat, null);
  const corpse = died.world.corpses[died.world.corpses.length - 1];
  assert.ok(corpse);
  const frozenSpear = corpse.items.find((it) => typeof it !== 'string' && it.itemId === 'hunter_spear') as InventoryItem;
  assert.ok(frozenSpear);
  assert.equal(frozenSpear.coatingCombatsLeft, 1); // 死亡瞬间原样冻结，未扣减为 0！
  assert.equal(frozenSpear.coatingAtkBonus, 2);
});
