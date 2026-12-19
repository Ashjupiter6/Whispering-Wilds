import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  combatSpellAvailability,
  computeIncomingEnemyDamage,
  computePhysicalDamagePreview,
  createCombatState,
} from '../src/game/combat.ts';
import { ITEMS_CATALOG } from '../src/game/data/items.ts';
import { ENEMIES_CATALOG } from '../src/game/data/npcs.ts';
import { SPELLS_CATALOG } from '../src/game/data/spells.ts';
import {
  attemptCombatRetreat,
  equipWeapon,
  finalizeDeathCheck,
  grantItemToState,
  performCombatAttack,
  performCombatSpell,
  persistRunAndWorldAsync,
  resolveEventChoice,
  useSupplyItem,
} from '../src/game/engine.ts';
import { enterEvent } from '../src/game/eventProgress.ts';
import {
  loadStorageSnapshotAsync,
  resetMemoryStorageForTests,
  RUN_STORAGE_KEY,
  WORLD_STORAGE_KEY,
} from '../src/game/storage.ts';
import type { GameState } from '../src/game/types.ts';
import { deathCause, fixedRoll, newSession } from './v011-fixtures.ts';

test('Phase2 Batch 2: 6 敌人、6 武器、6 法术提案数值精确核对', () => {
  // 敌人：猴子 16/3/8、暗裔小鬼 19/4/13、暗裔剑魔 34/7/22、西瓜虫 27/5/15、野猪王 40/7/21、雪王 46/8/28
  assert.deepEqual([ENEMIES_CATALOG.monkey.baseHp, ENEMIES_CATALOG.monkey.baseAtk, ENEMIES_CATALOG.monkey.goldReward, ENEMIES_CATALOG.monkey.tier], [16, 3, 8, 'normal']);
  assert.deepEqual([ENEMIES_CATALOG.darkkin_imp.baseHp, ENEMIES_CATALOG.darkkin_imp.baseAtk, ENEMIES_CATALOG.darkkin_imp.goldReward, ENEMIES_CATALOG.darkkin_imp.tier, ENEMIES_CATALOG.darkkin_imp.ignoresDefense], [19, 4, 13, 'normal', true]);
  assert.deepEqual([ENEMIES_CATALOG.darkkin_blade_fiend.baseHp, ENEMIES_CATALOG.darkkin_blade_fiend.baseAtk, ENEMIES_CATALOG.darkkin_blade_fiend.goldReward, ENEMIES_CATALOG.darkkin_blade_fiend.tier, ENEMIES_CATALOG.darkkin_blade_fiend.ignoresDefense], [34, 7, 22, 'elite', true]);
  assert.deepEqual([ENEMIES_CATALOG.pillbug.baseHp, ENEMIES_CATALOG.pillbug.baseAtk, ENEMIES_CATALOG.pillbug.goldReward, ENEMIES_CATALOG.pillbug.tier], [27, 5, 15, 'elite']);
  assert.deepEqual([ENEMIES_CATALOG.boar_king.baseHp, ENEMIES_CATALOG.boar_king.baseAtk, ENEMIES_CATALOG.boar_king.goldReward, ENEMIES_CATALOG.boar_king.guaranteedDrop], [40, 7, 21, 'boar_meat']);
  assert.deepEqual([ENEMIES_CATALOG.snow_king.baseHp, ENEMIES_CATALOG.snow_king.baseAtk, ENEMIES_CATALOG.snow_king.goldReward, ENEMIES_CATALOG.snow_king.tier], [46, 8, 28, 'elite']);

  // 武器：骇人骨棒 6/13/38、雪王肾结石 7/12/54、仪式匕首 3/14/28、手术刀 3/18/32、泣血 7/16/56、暗仪刺刀 6/16/49
  assert.deepEqual([ITEMS_CATALOG.grim_bone_club.atkBonus, ITEMS_CATALOG.grim_bone_club.maxDurability, ITEMS_CATALOG.grim_bone_club.basePrice], [6, 13, 38]);
  assert.deepEqual([ITEMS_CATALOG.snow_king_stone.atkBonus, ITEMS_CATALOG.snow_king_stone.maxDurability, ITEMS_CATALOG.snow_king_stone.basePrice], [7, 12, 54]);
  assert.deepEqual([ITEMS_CATALOG.ritual_dagger.atkBonus, ITEMS_CATALOG.ritual_dagger.maxDurability, ITEMS_CATALOG.ritual_dagger.basePrice], [3, 14, 28]);
  assert.deepEqual([ITEMS_CATALOG.scalpel.atkBonus, ITEMS_CATALOG.scalpel.maxDurability, ITEMS_CATALOG.scalpel.basePrice], [3, 18, 32]);
  assert.deepEqual([ITEMS_CATALOG.weeping_blood.atkBonus, ITEMS_CATALOG.weeping_blood.maxDurability, ITEMS_CATALOG.weeping_blood.basePrice], [7, 16, 56]);
  assert.deepEqual([ITEMS_CATALOG.dark_ritual_bayonet.atkBonus, ITEMS_CATALOG.dark_ritual_bayonet.maxDurability, ITEMS_CATALOG.dark_ritual_bayonet.basePrice], [6, 16, 49]);

  // 法术：反转术式 14/-5、暗蚀 10/-7、影子 9/-3、你是猪 8/-2、暴风雪 16/-5、刀刃之舞 13/-4
  assert.deepEqual([SPELLS_CATALOG.reverse_technique.manaCost, SPELLS_CATALOG.reverse_technique.sanityDeltaOnCast, SPELLS_CATALOG.reverse_technique.healHp], [14, -5, 16]);
  assert.deepEqual([SPELLS_CATALOG.dark_erosion.manaCost, SPELLS_CATALOG.dark_erosion.sanityDeltaOnCast, SPELLS_CATALOG.dark_erosion.baseDamage], [10, -7, 18]);
  assert.deepEqual([SPELLS_CATALOG.shadow.manaCost, SPELLS_CATALOG.shadow.sanityDeltaOnCast, SPELLS_CATALOG.shadow.baseDamage], [9, -3, 6]);
  assert.deepEqual([SPELLS_CATALOG.you_are_pig.manaCost, SPELLS_CATALOG.you_are_pig.sanityDeltaOnCast, SPELLS_CATALOG.you_are_pig.baseDamage], [8, -2, 9]);
  assert.deepEqual([SPELLS_CATALOG.blizzard.manaCost, SPELLS_CATALOG.blizzard.sanityDeltaOnCast, SPELLS_CATALOG.blizzard.baseDamage], [16, -5, 18]);
  assert.deepEqual([SPELLS_CATALOG.blade_dance.manaCost, SPELLS_CATALOG.blade_dance.sanityDeltaOnCast, SPELLS_CATALOG.blade_dance.multiHitSpellDamage], [13, -4, { hits: 3, perHit: 6 }]);
});

test('Phase2 Batch 2: 猴子首击藏金（不得透支、胜利归还、撤退损失）', () => {
  const { state: base, world } = newSession('exiled_hunter');

  // 1. 金币不足 3 时不得透支（只有 2 金 -> 仅藏 2 金，余额 0；击败后归还 2 金 + 奖励 8 金 = 10 金）
  let s1: GameState = { ...base, gold: 2, baseCombat: 5, satiety: 40, inventory: [], equippedWeaponInstanceId: null };
  s1 = createCombatState('monkey', s1).nextState;
  const hit1 = performCombatAttack(s1, world, fixedRoll);
  assert.equal(hit1.state.gold, 0);
  assert.equal(hit1.state.combat!.monkeyStolenGold, 2);
  // 补刀击杀后归还 2 金 + 8 奖励 = 10 金
  const killState: GameState = { ...hit1.state, combat: { ...hit1.state.combat!, enemyHp: 1 } };
  const won = performCombatAttack(killState, hit1.world, () => 0.99);
  assert.equal(won.state.combat, null);
  assert.equal(won.state.gold, 10);

  // 2. 持 10 金被藏 3 金后撤退：永久损失 3 金，余 7 金
  let s2: GameState = { ...base, gold: 10, baseCombat: 3, satiety: 40, stamina: 80, inventory: [], equippedWeaponInstanceId: null };
  s2 = createCombatState('monkey', s2).nextState;
  const h2 = performCombatAttack(s2, world, fixedRoll);
  assert.equal(h2.state.gold, 7);
  assert.equal(h2.state.combat!.monkeyStolenGold, 3);
  const ret = attemptCombatRetreat(h2.state, h2.world, fixedRoll);
  assert.equal(ret.state.combat, null);
  assert.equal(ret.state.gold, 7);
});

test('Phase2 Batch 2: 暗裔无视防御穿透范围与绝不绕过鬼魅/影子/屏障/乏力边界，以及暗裔小鬼/剑魔理智侵蚀', () => {
  const { state: base, world } = newSession('exiled_hunter');

  // 构造全防状态：持械 + 护林骨符(-1) + 庇护(25%) + 铁皮(30%) + 暴雪霜髓(-2)
  let s: GameState = {
    ...base,
    hp: 40,
    maxHp: 40,
    sanity: 70,
    mana: 30,
    weather: 'Blizzard',
    baseCombat: 2,
    satiety: 40,
    knownSpells: ['shadow', 'barrier', 'weaken'],
    modifiers: [
      { id: 'ward', kind: 'blessing', remainingActions: 5, durationUnit: 'exploration_action' },
      { id: 'potion_ironskin', kind: 'potion', remainingActions: 4, durationUnit: 'combat_round' },
      { id: 'potion_frostmarrow', kind: 'potion', remainingActions: 4, durationUnit: 'combat_round' },
    ],
    inventory: [],
    equippedWeaponInstanceId: null,
  };
  s = grantItemToState(s, 'ward_charm', 1, fixedRoll).state;
  s = grantItemToState(s, 'rotten_club', 1, fixedRoll).state;
  s = equipWeapon(s, s.inventory.find((i) => i.itemId === 'rotten_club')!.instanceId);

  // 暗裔剑魔 baseAtk 7：无视防御（穿透持械0.85/骨符/铁皮/庇护/霜髓），直接打出全额 7 伤！
  const fiendState = createCombatState('darkkin_blade_fiend', s).nextState;
  assert.equal(computeIncomingEnemyDamage(7, fiendState, fiendState.combat!), 7);

  // 鬼魅免疫（完全免疫机制）：暗裔绝不可穿透，仍为 0 伤！
  const phantomFiend: GameState = {
    ...fiendState,
    combat: { ...fiendState.combat!, immuneAllDamageThisCombat: true },
  };
  assert.equal(computeIncomingEnemyDamage(7, phantomFiend, phantomFiend.combat!), 0);
  const phantomTurn = performCombatAttack(phantomFiend, world, fixedRoll);
  assert.equal(phantomTurn.state.hp, 40);

  // 影子法术：完全躲开暗裔小鬼反击，既不受伤也不掉反击理智（仅掉施法理智 -3）
  const impState = createCombatState('darkkin_imp', { ...s, sanity: 70 }).nextState;
  const castShadow = performCombatSpell(impState, world, 'shadow', fixedRoll);
  assert.equal(castShadow.state.hp, 40, '影子应完全躲开暗裔小鬼反击伤害');
  assert.equal(castShadow.state.sanity, 67, '影子闪避反击后只扣施法理智 -3，不吃暗裔小鬼 -2 理智');
  // 下一回合正常挨暗裔小鬼反击：全额 4 伤 + 额外 -2 理智
  const impCounter = performCombatAttack(castShadow.state, castShadow.world, fixedRoll);
  assert.equal(impCounter.state.hp, 36);
  assert.equal(impCounter.state.sanity, 65);

  // 屏障与乏力仍可反制暗裔剑魔（乏力削弱敌攻 -3 -> 4 伤，屏障保留最低 1 伤）
  const castWeaken = performCombatSpell(fiendState, world, 'weaken', fixedRoll);
  assert.equal(castWeaken.state.hp, 36); // 7 - 3 = 4
  const castBarrier = performCombatSpell(fiendState, world, 'barrier', fixedRoll);
  assert.equal(castBarrier.state.hp, 39); // 屏障抵挡 6 伤，保留最低 1 伤
  assert.equal(castBarrier.state.combat!.barrierRemaining, 6);

  // 暗裔剑魔逢第 3 次反击额外扣 4 理智（第 2 次后预告，第 3 次触发）
  let f = createCombatState('darkkin_blade_fiend', { ...s, hp: 60, maxHp: 60, sanity: 70, modifiers: [] }).nextState;
  f = performCombatAttack(f, world, fixedRoll).state; // 第 1 次反击
  assert.equal(f.sanity, 70);
  f = performCombatAttack(f, world, fixedRoll).state; // 第 2 次反击 + 预告
  assert.equal(f.sanity, 70);
  assert.ok(f.combat!.logs.some((l) => l.zh.includes('下一次反击将额外斩落 4 点理智')));
  f = performCombatAttack(f, world, fixedRoll).state; // 第 3 次反击 -> -4 理智
  assert.equal(f.sanity, 66);
});

test('Phase2 Batch 2: 西瓜虫偶数回合缩壳、野猪王首次半血狂怒+3、雪王每三次反击扣 6 体力', () => {
  const { state: base, world } = newSession('exiled_hunter');

  // 1. 西瓜虫：第 1 回合全伤 7，第 2 回合偶数缩壳减半向上取整 ceil(7/2)=4，法术不受缩壳影响
  let pb: GameState = { ...base, hp: 40, maxHp: 40, baseCombat: 7, satiety: 40, mana: 30, knownSpells: ['ember_bolt'], inventory: [], equippedWeaponInstanceId: null };
  pb = createCombatState('pillbug', pb).nextState;
  assert.equal(computePhysicalDamagePreview(pb).finalDamage, 7);
  pb = performCombatAttack(pb, world, fixedRoll).state; // Round 1 -> Round 2 (缩壳)
  assert.equal(pb.combat!.enemyHp, 20);
  assert.equal(pb.combat!.round, 2);
  const p2 = computePhysicalDamagePreview(pb);
  assert.equal(p2.pillbugShellHalved, true);
  assert.equal(p2.finalDamage, 4); // ceil(7/2) = 4
  const castOnShell = performCombatSpell(pb, world, 'ember_bolt', fixedRoll).state;
  assert.equal(castOnShell.combat!.enemyHp, 8); // 20 - 12 = 8，法术不减半！

  // 2. 野猪王：40 血，跌至 <=20 首次狂怒预告下一次反击 +3（随后清零不重复）
  let bk: GameState = { ...base, hp: 50, maxHp: 50, baseCombat: 20, satiety: 40, inventory: [], equippedWeaponInstanceId: null };
  bk = grantItemToState(bk, 'rotten_club', 1, fixedRoll).state;
  bk = equipWeapon(bk, bk.inventory[0].instanceId);
  bk = createCombatState('boar_king', bk).nextState; // 40/7
  const bk1 = performCombatAttack(bk, world, fixedRoll).state; // 造成 21 伤 -> 剩 19 <= 20，当轮立刻以 7+3=10 攻反击，持械 round(10*0.85)=9 伤！
  assert.equal(bk1.combat!.boarKingEnrageTriggered, true);
  assert.equal(bk1.combat!.boarKingNextCounterBonus, 0);
  assert.equal(bk1.hp, 41); // 50 - 9 = 41
  // 再次打不致死，恢复正常 7 攻（持械 round(7*0.85)=6）
  const bkSmall = performCombatAttack({ ...bk1, baseCombat: 1 }, world, fixedRoll).state;
  assert.equal(bkSmall.hp, 35); // 41 - 6 = 35

  // 3. 雪王：每第 3 次反击额外扣 6 体力
  let sk: GameState = { ...base, hp: 80, maxHp: 80, stamina: 90, baseCombat: 2, satiety: 40, inventory: [], equippedWeaponInstanceId: null };
  sk = createCombatState('snow_king', sk).nextState;
  sk = performCombatAttack(sk, world, fixedRoll).state; // -8 sta => 82
  sk = performCombatAttack(sk, world, fixedRoll).state; // -8 sta => 74 (预告)
  assert.ok(sk.combat!.logs.some((l) => l.zh.includes('额外抽干 6 点体力')));
  sk = performCombatAttack(sk, world, fixedRoll).state; // -8 sta - 6 雪王寒潮 => 60
  assert.equal(sk.stamina, 60);
});

test('Phase2 Batch 2: 6 把新武器特效、换装不重置首击、仪式匕首低血不结算与致死截断', () => {
  const { state: base, world } = newSession('exiled_hunter');

  // 1. 骇人骨棒：首击 +3 & 理智 -2；换装再换回不重置首击！
  let s1: GameState = { ...base, hp: 40, maxHp: 40, sanity: 70, baseCombat: 4, satiety: 40, inventory: [], equippedWeaponInstanceId: null };
  s1 = grantItemToState(s1, 'grim_bone_club', 1, fixedRoll).state;
  s1 = grantItemToState(s1, 'rotten_club', 1, fixedRoll).state;
  const grim = s1.inventory.find((i) => i.itemId === 'grim_bone_club')!;
  const club = s1.inventory.find((i) => i.itemId === 'rotten_club')!;
  s1 = equipWeapon(s1, grim.instanceId);
  s1 = createCombatState('boar_king', s1).nextState;
  assert.equal(computePhysicalDamagePreview(s1).finalDamage, 13); // 4+6+3首击
  let r1 = performCombatAttack(s1, world, fixedRoll).state;
  assert.equal(r1.sanity, 68);
  r1 = equipWeapon(r1, club.instanceId);
  r1 = equipWeapon(r1, grim.instanceId);
  assert.equal(computePhysicalDamagePreview(r1).finalDamage, 10); // 首击不重置！
  const r2 = performCombatAttack(r1, world, fixedRoll).state;
  assert.equal(r2.sanity, 68); // 二击不扣理智

  // 2. 雪王肾结石：首击冻结非首领 1 回合，对首领巨鹿不冻结
  let s2: GameState = { ...base, hp: 40, maxHp: 40, baseCombat: 4, satiety: 40, inventory: [], equippedWeaponInstanceId: null };
  s2 = grantItemToState(s2, 'snow_king_stone', 1, fixedRoll).state;
  s2 = equipWeapon(s2, s2.inventory[0].instanceId);
  const vsElite = createCombatState('bloodhound', s2).nextState;
  const frozenElite = performCombatAttack(vsElite, world, fixedRoll).state;
  assert.equal(frozenElite.hp, 40, '非首领被首击冻结跳过本轮反击');
  const vsBoss = createCombatState('boss_giant_elk', s2).nextState;
  const hitBoss = performCombatAttack(vsBoss, world, fixedRoll).state;
  assert.ok(hitBoss.hp < 40, '首领免疫雪王肾结石冻结，正常反击');

  // 3. 仪式匕首：首击 -2 血 +4 蓝；HP <= 2 时两者均不结算（且不致死）
  let s3: GameState = { ...base, hp: 20, maxHp: 20, mana: 10, maxMana: 30, baseCombat: 4, satiety: 40, inventory: [], equippedWeaponInstanceId: null };
  s3 = grantItemToState(s3, 'ritual_dagger', 1, fixedRoll).state;
  s3 = equipWeapon(s3, s3.inventory[0].instanceId);
  const rdOk = performCombatAttack(createCombatState('bird_flock', s3).nextState, world, fixedRoll).state;
  assert.equal(rdOk.mana, 14);
  const rdLowHp = createCombatState('bird_flock', { ...s3, hp: 2, mana: 10, combat: null }).nextState;
  const rdLowRes = performCombatAttack({ ...rdLowHp, combat: { ...rdLowHp.combat!, enemyHp: 1 } }, world, () => 0.99).state;
  assert.equal(rdLowRes.hp, 2, 'HP<=2 时不扣 2 血');
  assert.equal(rdLowRes.mana, 10, 'HP<=2 时不回 4 蓝');

  // 4. 手术刀满血 +3 / 泣血残血(<1/3) +3 / 暗仪刺刀低理智(<35) +3
  let condBase: GameState = { ...base, hp: 24, maxHp: 24, sanity: 70, baseCombat: 5, satiety: 40, inventory: [], equippedWeaponInstanceId: null };
  condBase = grantItemToState(condBase, 'scalpel', 1, fixedRoll).state;
  condBase = grantItemToState(condBase, 'weeping_blood', 1, fixedRoll).state;
  condBase = grantItemToState(condBase, 'dark_ritual_bayonet', 1, fixedRoll).state;
  const scalpel = condBase.inventory.find((i) => i.itemId === 'scalpel')!;
  const blood = condBase.inventory.find((i) => i.itemId === 'weeping_blood')!;
  const bayonet = condBase.inventory.find((i) => i.itemId === 'dark_ritual_bayonet')!;

  const scFull = createCombatState('boar_king', equipWeapon(condBase, scalpel.instanceId)).nextState;
  assert.equal(computePhysicalDamagePreview(scFull).finalDamage, 11); // 5+3+3
  const scDamaged: GameState = { ...scFull, combat: { ...scFull.combat!, enemyHp: 39 } };
  assert.equal(computePhysicalDamagePreview(scDamaged).finalDamage, 8);

  const wbHigh = createCombatState('boar_king', equipWeapon({ ...condBase, hp: 8 }, blood.instanceId)).nextState;
  assert.equal(computePhysicalDamagePreview(wbHigh).finalDamage, 12); // 8 >= 24/3 不触发
  const wbLow = createCombatState('boar_king', equipWeapon({ ...condBase, hp: 7 }, blood.instanceId)).nextState;
  assert.equal(computePhysicalDamagePreview(wbLow).finalDamage, 15); // 7 < 24/3 触发 +3

  const bayHigh = createCombatState('boar_king', equipWeapon({ ...condBase, sanity: 35 }, bayonet.instanceId)).nextState;
  assert.equal(computePhysicalDamagePreview(bayHigh).finalDamage, 11);
  const bayLow = createCombatState('boar_king', equipWeapon({ ...condBase, sanity: 34 }, bayonet.instanceId)).nextState;
  assert.equal(computePhysicalDamagePreview(bayLow).finalDamage, 14);
});

test('Phase2 Batch 2: 6 个新法术组合与边界（反转术式拒用、暗蚀低理智、你是猪限普通、暴风雪非首领、刀刃之舞无武器禁施且不触发咒刃击杀）', () => {
  const { state: base, world } = newSession('amnesiac_scholar');

  // 1. 反转术式：满血无流血拒用；受伤或流血时回 16 血并解流血
  let sRev: GameState = { ...base, hp: 24, maxHp: 24, mana: 30, knownSpells: ['reverse_technique'], statuses: { ...base.statuses, bleeding: false } };
  sRev = createCombatState('bloodhound', sRev).nextState;
  assert.equal(combatSpellAvailability(sRev, 'reverse_technique').canCast, false);
  const injuredBleed: GameState = { ...sRev, hp: 6, statuses: { ...sRev.statuses, bleeding: true } };
  assert.equal(combatSpellAvailability(injuredBleed, 'reverse_technique').canCast, true);
  const revCast = performCombatSpell(injuredBleed, world, 'reverse_technique', fixedRoll).state;
  assert.equal(revCast.statuses.bleeding, false);
  assert.ok(revCast.hp >= 14); // 6+16=22，受血犬空手反击 8 => 14

  // 2. 暗蚀：理智 >=35 打 18 伤，理智 <35 打 22 伤
  let sDark: GameState = { ...base, mana: 30, sanity: 50, knownSpells: ['dark_erosion'] };
  const dHigh = performCombatSpell(createCombatState('boar_king', sDark).nextState, world, 'dark_erosion', fixedRoll).state;
  assert.equal(dHigh.combat!.enemyHp, 40 - 18);
  const dLow = performCombatSpell(createCombatState('boar_king', { ...sDark, sanity: 34 }).nextState, world, 'dark_erosion', fixedRoll).state;
  assert.equal(dLow.combat!.enemyHp, 40 - 22);

  // 3. 你是猪：普通敌（猴子）本轮禁反击且每战限一次；精英敌（血犬）仍会反击
  let sPig: GameState = { ...base, hp: 30, maxHp: 30, mana: 30, knownSpells: ['you_are_pig'] };
  const pigNormal = performCombatSpell(createCombatState('monkey', sPig).nextState, world, 'you_are_pig', fixedRoll).state;
  assert.equal(pigNormal.combat!.enemyHp, 16 - 9);
  assert.equal(pigNormal.hp, 30, '普通敌人本轮无法反击');
  assert.equal(combatSpellAvailability(pigNormal, 'you_are_pig').canCast, false, '每战限一次');
  const pigElite = performCombatSpell(createCombatState('bloodhound', sPig).nextState, world, 'you_are_pig', fixedRoll).state;
  assert.ok(pigElite.hp < 30, '精英敌人不受你是猪禁反击影响');

  // 4. 暴风雪：18 伤 + 冻结非首领 1 回合（首领不冻），每战限一次
  let sBliz: GameState = { ...base, hp: 30, maxHp: 30, mana: 30, knownSpells: ['blizzard'] };
  const blizElite = performCombatSpell(createCombatState('bloodhound', sBliz).nextState, world, 'blizzard', fixedRoll).state;
  assert.equal(blizElite.combat!.enemyHp, 32 - 18);
  assert.equal(blizElite.hp, 30, '非首领被暴风雪冻结跳过反击');
  assert.equal(combatSpellAvailability(blizElite, 'blizzard').canCast, false);
  const blizBoss = performCombatSpell(createCombatState('boss_giant_elk', sBliz).nextState, world, 'blizzard', fixedRoll).state;
  assert.ok(blizBoss.hp < 30, '首领免疫暴风雪冻结');

  // 5. 刀刃之舞：无可用武器拒用；装备咒刃击杀不触发咒刃 +12 理智且不耗咒刃耐久！
  let sDance: GameState = { ...base, mana: 30, sanity: 50, knownSpells: ['blade_dance'], inventory: [], equippedWeaponInstanceId: null };
  sDance = createCombatState('bird_flock', sDance).nextState;
  assert.equal(combatSpellAvailability(sDance, 'blade_dance').canCast, false, '空手不可施放刀刃之舞');
  let withCursed = grantItemToState(sDance, 'cursed_blade', 1, fixedRoll).state;
  const cb = withCursed.inventory.find((i) => i.itemId === 'cursed_blade')!;
  withCursed = equipWeapon(withCursed, cb.instanceId);
  const beforeDur = cb.durability!;
  const beforeSan = withCursed.sanity;
  const danceKill = performCombatSpell(withCursed, world, 'blade_dance', () => 0.99).state;
  assert.equal(danceKill.combat, null);
  assert.equal(danceKill.inventory.find((i) => i.instanceId === cb.instanceId)!.durability, beforeDur, '刀刃之舞不耗武器耐久');
  assert.equal(danceKill.sanity, beforeSan - 4, '刀刃之舞不触发咒刃击杀 +12 理智，仅扣施法理智 -4');
});

test('Phase2 Batch 2: 跨代遗体继承新武器/新法卷 + 旧档归一化与每战限一次法术防回退', async (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Reflect.deleteProperty(globalThis, 'localStorage');
  resetMemoryStorageForTests();
  t.after(() => {
    resetMemoryStorageForTests();
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
  });

  // 1. 跨代遗体继承新武器（weeping_blood）与新法卷（tome_blizzard）并通过 E01 转移保留属性
  const { state: g1Base, world: w0 } = newSession('exiled_hunter');
  let g1: GameState = { ...g1Base, currentNodeId: 'fungal_bog', inventory: [], equippedWeaponInstanceId: null };
  g1 = grantItemToState(g1, 'weeping_blood', 1, fixedRoll).state;
  const wb = g1.inventory[0];
  const dead = finalizeDeathCheck({ ...g1, hp: 0 }, w0, deathCause, fixedRoll);
  assert.equal(dead.world.corpses.length, 1);

  const g2 = newSession('amnesiac_scholar', dead.world);
  const atE01 = enterEvent({ ...g2.state, currentNodeId: 'fungal_bog', sanity: 30 }, 'event_b2_inverted_resin_grove', { reason: 'encounter' });
  const heard = resolveEventChoice(atE01, g2.world, 'e01_listen_forest_echo', fixedRoll);
  assert.ok(heard.state.inventory.some((i) => i.instanceId === wb.instanceId && i.itemId === 'weeping_blood'));

  // 2. 战斗中施放「影子」后 V2 异步存档与读回 + 伪造清除 usedOncePerCombatSpellIds 被防回退拦截
  let sc: GameState = { ...g1Base, mana: 30, knownSpells: ['shadow', 'blizzard'] };
  sc = createCombatState('monkey', sc).nextState;
  sc = performCombatSpell(sc, w0, 'shadow', fixedRoll).state;
  const saved = await persistRunAndWorldAsync(sc, w0);
  assert.equal(saved.ok, true);
  const loaded = await loadStorageSnapshotAsync();
  assert.equal(loaded.status, 'OK');
  assert.deepEqual(loaded.activeRun!.combat!.usedOncePerCombatSpellIds, ['shadow']);
  assert.equal(combatSpellAvailability(loaded.activeRun!, 'shadow').canCast, false);

  const forged: GameState = {
    ...loaded.activeRun!,
    combat: { ...loaded.activeRun!.combat!, usedOncePerCombatSpellIds: [] },
  };
  const rejected = await persistRunAndWorldAsync(forged, loaded.world);
  assert.equal(rejected.ok, false, '不得通过伪造提交重置每战限一次法术');

  // 3. 旧 V0.1 裸战斗存档缺失全部 Batch 2 字段时无损读回归一化
  resetMemoryStorageForTests();
  const legacyCombatRun = { ...createCombatState('snow_wolf', g1Base).nextState };
  const strippedCombat = { ...legacyCombatRun.combat! } as Record<string, unknown>;
  delete strippedCombat.monkeyStolenGold;
  delete strippedCombat.boarKingEnrageTriggered;
  delete strippedCombat.boarKingNextCounterBonus;
  delete strippedCombat.shadowDodgePending;
  delete strippedCombat.enemySkipCounterThisRound;
  delete strippedCombat.usedOncePerCombatSpellIds;
  const legacyRun = { ...legacyCombatRun, combat: strippedCombat };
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
  map.set(WORLD_STORAGE_KEY, JSON.stringify(w0));
  map.set(RUN_STORAGE_KEY, JSON.stringify(legacyRun));
  const migrated = await loadStorageSnapshotAsync();
  assert.equal(migrated.status, 'OK');
  assert.equal(migrated.activeRun!.combat!.monkeyStolenGold, 0);
  assert.deepEqual(migrated.activeRun!.combat!.usedOncePerCombatSpellIds, []);
  // 重复法卷学习不消耗
  let learnDup = grantItemToState(migrated.activeRun!, 'tome_blizzard', 1, fixedRoll).state;
  learnDup = grantItemToState(learnDup, 'tome_blizzard', 1, fixedRoll).state;
  const tomes = learnDup.inventory.filter((i) => i.itemId === 'tome_blizzard');
  const firstRead = useSupplyItem(learnDup, migrated.world, tomes[0].instanceId, fixedRoll);
  assert.ok(firstRead.state.knownSpells.includes('blizzard'));
  const secondRead = useSupplyItem(firstRead.state, firstRead.world, tomes[1].instanceId, fixedRoll);
  assert.ok(secondRead.error);
  assert.equal(secondRead.state.inventory.filter((i) => i.itemId === 'tome_blizzard').length, 1);
});
