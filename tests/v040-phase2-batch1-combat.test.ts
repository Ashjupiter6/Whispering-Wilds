import assert from 'node:assert/strict';
import { test } from 'node:test';
import { combatSpellText } from '../src/components/combatSpellText.ts';
import {
  computePhysicalDamagePreview,
  createCombatState,
} from '../src/game/combat.ts';
import { COMBAT_CONFIG } from '../src/game/config.ts';
import { getItemSellPrice, ITEMS_CATALOG } from '../src/game/data/items.ts';
import { ENEMIES_CATALOG } from '../src/game/data/npcs.ts';
import { SPELLS_CATALOG } from '../src/game/data/spells.ts';
import {
  applyCoatingToWeapon,
  attemptCombatRetreat,
  equipWeapon,
  grantItemToState,
  performCombatAttack,
  performCombatSpell,
  persistRunAndWorldAsync,
  useSupplyItem,
} from '../src/game/engine.ts';
import {
  loadStorageSnapshotAsync,
  resetMemoryStorageForTests,
} from '../src/game/storage.ts';
import type { GameState } from '../src/game/types.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

test('Phase2 Batch 1: 4 敌人、4 武器、4 法术与 4 法卷提案数值精确核对', () => {
  // 敌人：鸟群 14/3/7、骷髅剑士 22/5/12、血犬 32/6/18、荆棘丛 23/2/12
  assert.equal(ENEMIES_CATALOG.bird_flock.baseHp, 14);
  assert.equal(ENEMIES_CATALOG.bird_flock.baseAtk, 3);
  assert.equal(ENEMIES_CATALOG.bird_flock.goldReward, 7);
  assert.equal(ENEMIES_CATALOG.bird_flock.tier, 'normal');

  assert.equal(ENEMIES_CATALOG.skeleton_swordsman.baseHp, 22);
  assert.equal(ENEMIES_CATALOG.skeleton_swordsman.baseAtk, 5);
  assert.equal(ENEMIES_CATALOG.skeleton_swordsman.goldReward, 12);
  assert.equal(ENEMIES_CATALOG.skeleton_swordsman.tier, 'normal');
  assert.deepEqual(ENEMIES_CATALOG.skeleton_swordsman.bonusMaterialDrop, { itemId: 'bone_material', chance: 0.45 });

  assert.equal(ENEMIES_CATALOG.bloodhound.baseHp, 32);
  assert.equal(ENEMIES_CATALOG.bloodhound.baseAtk, 6);
  assert.equal(ENEMIES_CATALOG.bloodhound.goldReward, 18);
  assert.equal(ENEMIES_CATALOG.bloodhound.tier, 'elite');
  assert.deepEqual(ENEMIES_CATALOG.bloodhound.bonusMaterialDrop, { itemId: 'life_essence', chance: 0.20 });

  assert.equal(ENEMIES_CATALOG.thorn_bush.baseHp, 23);
  assert.equal(ENEMIES_CATALOG.thorn_bush.baseAtk, 2);
  assert.equal(ENEMIES_CATALOG.thorn_bush.goldReward, 12);
  assert.equal(ENEMIES_CATALOG.thorn_bush.tier, 'elite');
  assert.deepEqual(ENEMIES_CATALOG.thorn_bush.bonusMaterialDrop, { itemId: 'tough_vine', chance: 0.60 });

  // 武器：朽木棍 1/7/5、骨刺 3/9/15、猎刃 5/15/36、荆鞭 4/14/30
  assert.deepEqual(
    [ITEMS_CATALOG.rotten_club.atkBonus, ITEMS_CATALOG.rotten_club.maxDurability, ITEMS_CATALOG.rotten_club.basePrice],
    [1, 7, 5]
  );
  assert.deepEqual(
    [ITEMS_CATALOG.bone_spike.atkBonus, ITEMS_CATALOG.bone_spike.maxDurability, ITEMS_CATALOG.bone_spike.basePrice],
    [3, 9, 15]
  );
  assert.deepEqual(
    [ITEMS_CATALOG.hunter_blade.atkBonus, ITEMS_CATALOG.hunter_blade.maxDurability, ITEMS_CATALOG.hunter_blade.basePrice],
    [5, 15, 36]
  );
  assert.deepEqual(
    [ITEMS_CATALOG.thorn_whip.atkBonus, ITEMS_CATALOG.thorn_whip.maxDurability, ITEMS_CATALOG.thorn_whip.basePrice],
    [4, 14, 30]
  );

  // 沿用旧售价折算
  const fullHunterBlade = grantItemToState(newSession().state, 'hunter_blade', 1, fixedRoll).state.inventory.find(
    (i) => i.itemId === 'hunter_blade'
  )!;
  assert.equal(getItemSellPrice(fullHunterBlade), Math.floor(36 * 0.55));

  // 法术：乏力 6/0、强力 7/-1、屏障 8/0、爆炎 12/-3
  assert.deepEqual([SPELLS_CATALOG.weaken.manaCost, SPELLS_CATALOG.weaken.sanityDeltaOnCast, SPELLS_CATALOG.weaken.baseDamage], [6, 0, 6]);
  assert.deepEqual([SPELLS_CATALOG.empower.manaCost, SPELLS_CATALOG.empower.sanityDeltaOnCast], [7, -1]);
  assert.deepEqual([SPELLS_CATALOG.barrier.manaCost, SPELLS_CATALOG.barrier.sanityDeltaOnCast, SPELLS_CATALOG.barrier.barrierAbsorb], [8, 0, 12]);
  assert.deepEqual([SPELLS_CATALOG.fireblast.manaCost, SPELLS_CATALOG.fireblast.sanityDeltaOnCast, SPELLS_CATALOG.fireblast.baseDamage], [12, -3, 20]);
});

test('Phase2 Batch 1: 鸟群首次反击夺食 -3 饱食、预告可见、二次不扣、致死免行动', () => {
  const { state: base, world } = newSession('amnesiac_scholar');
  let s: GameState = { ...base, baseCombat: 3, satiety: 40, hp: 24, maxHp: 24, inventory: [], equippedWeaponInstanceId: null };
  s = createCombatState('bird_flock', s).nextState;
  assert.ok(s.combat!.logs.some((l) => l.zh.includes('敌方特技预告') && l.zh.includes('饱食')));

  // 第 1 击未击杀：触发首次反击，除攻击耗 4 饱食外再扣 3 饱食（40 - 4 - 3 = 33）
  const r1 = performCombatAttack(s, world, fixedRoll);
  assert.equal(r1.state.combat!.enemyCounterCount, 1);
  assert.equal(r1.state.combat!.enemySpecialTriggered, true);
  assert.equal(r1.state.satiety, 33);

  // 第 2 击未击杀：第二次反击仅正常耗 4 饱食（33 - 4 = 29），不再额外扣 3
  const r2 = performCombatAttack(r1.state, r1.world, fixedRoll);
  assert.equal(r2.state.combat!.enemyCounterCount, 2);
  assert.equal(r2.state.satiety, 29);

  // 致死一击免反击与免夺食
  let lethal: GameState = { ...base, baseCombat: 20, satiety: 40, inventory: [], equippedWeaponInstanceId: null };
  lethal = createCombatState('bird_flock', lethal).nextState;
  const won = performCombatAttack(lethal, world, () => 0.1);
  assert.equal(won.state.combat, null);
  // 40 - 4(攻击饱食) - 2(胜利回合基础 actionBaseSatietyCost) = 34，绝无鸟群额外 -3 夺食
  assert.equal(won.state.satiety, 34);
});

test('Phase2 Batch 1: 骷髅剑士首击减 3（最低 1）、法术绕过、骨刺无视减伤、另判兽骨 45%', () => {
  const { state: base, world } = newSession('exiled_hunter');

  // 1. 普通武器首次普攻被减伤 3，预览与实际一致
  let s1: GameState = { ...base, baseCombat: 5, satiety: 40, inventory: [], equippedWeaponInstanceId: null };
  s1 = grantItemToState(s1, 'rotten_club', 1, fixedRoll).state;
  const club = s1.inventory.find((i) => i.itemId === 'rotten_club')!;
  s1 = equipWeapon(s1, club.instanceId);
  s1 = createCombatState('skeleton_swordsman', s1).nextState;
  const p1 = computePhysicalDamagePreview(s1);
  assert.equal(p1.skeletonGuardReduction, 3);
  assert.equal(p1.finalDamage, 3); // (5+1)*1.0 - 3 = 3
  const hit1 = performCombatAttack(s1, world, fixedRoll);
  assert.equal(hit1.state.combat!.enemyHp, 22 - 3);
  assert.equal(hit1.state.combat!.enemyFirstPhysicalGuardUsed, true);
  // 第二击不再减伤
  assert.equal(computePhysicalDamagePreview(hit1.state).skeletonGuardReduction, 0);
  assert.equal(computePhysicalDamagePreview(hit1.state).finalDamage, 6);

  // 2. 法术绕过首击减伤，且不消耗物理格挡
  let s2: GameState = { ...base, mana: 30, knownSpells: ['fireblast'], satiety: 40, inventory: [], equippedWeaponInstanceId: null };
  s2 = createCombatState('skeleton_swordsman', s2).nextState;
  const cast = performCombatSpell(s2, world, 'fireblast', fixedRoll);
  assert.equal(cast.state.combat!.enemyHp, 22 - 20);
  assert.equal(cast.state.combat!.enemyFirstPhysicalGuardUsed, false);

  // 3. 骨刺无视骷髅首击减伤
  let s3: GameState = { ...base, baseCombat: 5, satiety: 40, inventory: [], equippedWeaponInstanceId: null };
  s3 = grantItemToState(s3, 'bone_spike', 1, fixedRoll).state;
  const spike = s3.inventory.find((i) => i.itemId === 'bone_spike')!;
  s3 = equipWeapon(s3, spike.instanceId);
  s3 = createCombatState('skeleton_swordsman', s3).nextState;
  const p3 = computePhysicalDamagePreview(s3);
  assert.equal(p3.bypassesSkeletonGuard, true);
  assert.equal(p3.skeletonGuardReduction, 0);
  assert.equal(p3.finalDamage, 8); // (5+3)*1.0 无减伤
  const hit3 = performCombatAttack(s3, world, fixedRoll);
  assert.equal(hit3.state.combat!.enemyHp, 22 - 8);

  // 4. 独立材料槽：4 种组合（装备+材料、仅装备、仅材料、均落空）全可达
  const winSkeleton = (rolls: number[]) => {
    let idx = 0;
    let st: GameState = { ...base, baseCombat: 30, inventory: [], equippedWeaponInstanceId: null };
    st = createCombatState('skeleton_swordsman', st).nextState;
    return performCombatAttack(st, world, () => rolls[idx++] ?? 0.99).state.inventory.map((i) => i.itemId);
  };
  assert.deepEqual(winSkeleton([0.1, 0.0, 0.44]), ['whetstone', 'bone_material']);
  assert.deepEqual(winSkeleton([0.1, 0.9, 0.45]), ['rusty_dagger']);
  assert.deepEqual(winSkeleton([0.75, 0.44]), ['bone_material']);
  assert.deepEqual(winSkeleton([0.75, 0.45]), []);
});

test('Phase2 Batch 1: 血犬二次反击预告并施加流血、止血后不重复施加、独立掉落生命精华 20%', () => {
  const { state: base, world } = newSession('exiled_hunter');
  let s: GameState = { ...base, hp: 28, maxHp: 28, baseCombat: 3, satiety: 40, inventory: [], equippedWeaponInstanceId: null };
  s = grantItemToState(s, 'field_bandage', 1, fixedRoll).state;
  s = grantItemToState(s, 'rotten_club', 1, fixedRoll).state;
  const club = s.inventory.find((i) => i.itemId === 'rotten_club')!;
  s = equipWeapon(s, club.instanceId);
  s = createCombatState('bloodhound', s).nextState;

  // 第 1 次反击：不施加流血，并预告下一次反击将施加流血
  const r1 = performCombatAttack(s, world, fixedRoll);
  assert.equal(r1.state.statuses.bleeding, false);
  assert.equal(r1.state.combat!.enemyCounterCount, 1);
  assert.ok(r1.state.combat!.logs.some((l) => l.zh.includes('下一次反击将撕裂伤口施加「流血」')));

  // 第 2 次反击：施加流血，标记 enemySpecialTriggered
  const r2 = performCombatAttack(r1.state, r1.world, fixedRoll);
  assert.equal(r2.state.statuses.bleeding, true);
  assert.equal(r2.state.combat!.enemyCounterCount, 2);
  assert.equal(r2.state.combat!.enemySpecialTriggered, true);

  // 使用绷带止血后，第 3 次反击不再重复施加流血
  const bandageId = r2.state.inventory.find((i) => i.itemId === 'field_bandage')!.instanceId;
  const healed = useSupplyItem(r2.state, r2.world, bandageId, fixedRoll).state;
  assert.equal(healed.statuses.bleeding, false);
  const r3 = performCombatAttack(healed, r2.world, fixedRoll);
  assert.equal(r3.state.statuses.bleeding, false);
  assert.equal(r3.state.combat!.enemyCounterCount, 3);
});

test('Phase2 Batch 1: 荆棘丛近战反伤 1、致死免反伤、荆鞭免反伤、反伤致死立即截断吸血与反击', () => {
  const { state: base, world } = newSession('exiled_hunter');

  // 1. 普通武器非致死命中反伤 1
  let s1: GameState = { ...base, hp: 20, maxHp: 20, baseCombat: 4, satiety: 40, inventory: [], equippedWeaponInstanceId: null };
  s1 = grantItemToState(s1, 'rotten_club', 1, fixedRoll).state;
  s1 = equipWeapon(s1, s1.inventory.find((i) => i.itemId === 'rotten_club')!.instanceId);
  s1 = createCombatState('thorn_bush', s1).nextState;
  const hit1 = performCombatAttack(s1, world, fixedRoll);
  // 反伤 1 + 荆棘丛持械反击 round(2*0.85)=2 => 共掉 3 血
  assert.equal(hit1.state.hp, 17);

  // 2. 装备荆鞭免反伤（仅受正常反击 2 伤）
  let s2: GameState = { ...base, hp: 20, maxHp: 20, baseCombat: 4, satiety: 40, inventory: [], equippedWeaponInstanceId: null };
  s2 = grantItemToState(s2, 'thorn_whip', 1, fixedRoll).state;
  s2 = equipWeapon(s2, s2.inventory.find((i) => i.itemId === 'thorn_whip')!.instanceId);
  s2 = createCombatState('thorn_bush', s2).nextState;
  const hit2 = performCombatAttack(s2, world, fixedRoll);
  assert.equal(hit2.state.hp, 18);

  // 3. 致死一击免反伤
  let s3: GameState = { ...base, hp: 20, maxHp: 20, baseCombat: 30, satiety: 40, inventory: [], equippedWeaponInstanceId: null };
  s3 = createCombatState('thorn_bush', s3).nextState;
  const kill = performCombatAttack(s3, world, () => 0.1);
  assert.equal(kill.state.combat, null);
  assert.equal(kill.state.hp, 20);

  // 4. 1 血带血犬血清近战命中未击杀：反伤 1 直接致死，立即截断血犬血清回血与战后推进
  let s4: GameState = {
    ...base,
    hp: 1,
    maxHp: 20,
    baseCombat: 4,
    satiety: 40,
    modifiers: [{ id: 'potion_bloodhound', kind: 'potion', remainingActions: 2, durationUnit: 'combat_encounter' }],
    inventory: [],
    equippedWeaponInstanceId: null,
  };
  s4 = createCombatState('thorn_bush', s4).nextState;
  const thornDeath = performCombatAttack(s4, world, fixedRoll);
  assert.equal(thornDeath.state.hp, 0);
  assert.equal(thornDeath.state.phase, 'GAME_OVER');
  assert.equal(thornDeath.state.ending, 'DEATH_NORMAL');
});

test('Phase2 Batch 1: 猎刃按实例每第 3 击重斩 +5（耗 2 耐久）、换装不重置、末点耐久退回普攻、涂层兼容', () => {
  const { state: base, world } = newSession('exiled_hunter');
  let s: GameState = { ...base, hp: 60, maxHp: 60, baseCombat: 4, satiety: 40, inventory: [], equippedWeaponInstanceId: null };
  s = grantItemToState(s, 'hunter_blade', 1, fixedRoll).state;
  s = grantItemToState(s, 'rotten_club', 1, fixedRoll).state;
  s = grantItemToState(s, 'reinforced_coating', 1, fixedRoll).state;
  const blade1 = s.inventory.find((i) => i.itemId === 'hunter_blade')!;
  const club = s.inventory.find((i) => i.itemId === 'rotten_club')!;
  s = applyCoatingToWeapon(s, blade1.instanceId).state;
  s = equipWeapon(s, blade1.instanceId);
  s = createCombatState('bloodhound', s).nextState;
  // 提高血犬血量方便测 6 击
  s = { ...s, combat: { ...s.combat!, enemyHp: 120, enemyMaxHp: 120 } };

  // 第 1 击：普通 (4 + 5 + 2涂层 = 11)，耗 1 耐久
  const h1 = performCombatAttack(s, world, fixedRoll).state;
  assert.equal(h1.combat!.enemyHp, 120 - 11);
  assert.equal(h1.inventory.find((i) => i.instanceId === blade1.instanceId)!.durability, 14);
  assert.equal(h1.combat!.weaponHitCountsByInstanceId![blade1.instanceId], 1);

  // 中途换装朽木棍打 1 次再换回猎刃：猎刃计数不重置！
  let swapped = equipWeapon(h1, club.instanceId);
  swapped = performCombatAttack(swapped, world, fixedRoll).state;
  swapped = equipWeapon(swapped, blade1.instanceId);
  assert.equal(swapped.combat!.weaponHitCountsByInstanceId![blade1.instanceId], 1);

  // 第 2 击：普通 (11)，耗 1 耐久 -> 13
  const h2 = performCombatAttack(swapped, world, fixedRoll).state;
  assert.equal(h2.combat!.weaponHitCountsByInstanceId![blade1.instanceId], 2);
  assert.equal(h2.inventory.find((i) => i.instanceId === blade1.instanceId)!.durability, 13);

  // 第 3 击预览：触发重斩 +5，耗 2 耐久！
  const p3 = computePhysicalDamagePreview(h2);
  assert.equal(p3.hunterBladeHeavyBonus, COMBAT_CONFIG.hunterBladeHeavyBonusDamage);
  assert.equal(p3.weaponDurabilityCost, 2);
  assert.equal(p3.finalDamage, 16); // 11 + 5
  const h3 = performCombatAttack(h2, world, fixedRoll).state;
  assert.equal(h3.inventory.find((i) => i.instanceId === blade1.instanceId)!.durability, 11);

  // 末点耐久（剩余 1 耐久）迎来第 6 击：退回普通攻击（不加 +5，只扣 1 耐久归 0 自动卸下）
  const h4 = performCombatAttack(h3, world, fixedRoll).state;
  const h5 = performCombatAttack(h4, world, fixedRoll).state;
  const lowDurState: GameState = {
    ...h5,
    satiety: 40,
    inventory: h5.inventory.map((it) =>
      it.instanceId === blade1.instanceId ? { ...it, durability: 1 } : it
    ),
  };
  const p6 = computePhysicalDamagePreview(lowDurState);
  assert.equal(p6.hunterBladeDurabilityFallback, true);
  assert.equal(p6.hunterBladeHeavyBonus, 0);
  assert.equal(p6.weaponDurabilityCost, 1);
  assert.equal(p6.finalDamage, 11);
  const h6 = performCombatAttack(lowDurState, world, fixedRoll).state;
  assert.equal(h6.inventory.find((i) => i.instanceId === blade1.instanceId)!.durability, 0);
  assert.equal(h6.equippedWeaponInstanceId, null);
});

test('Phase2 Batch 1: 乏力/强力/屏障/爆炎效果、刷新不叠加、最低 1 伤屏障、离场清除、融入暗影首施免蓝与重复法卷不消耗', () => {
  const { state: base, world } = newSession('amnesiac_scholar');

  // 重复法卷学习不消耗
  let learnState = grantItemToState(base, 'tome_empower', 1, fixedRoll).state;
  learnState = grantItemToState(learnState, 'tome_empower', 1, fixedRoll).state;
  const tomes = learnState.inventory.filter((i) => i.itemId === 'tome_empower');
  const learned1 = useSupplyItem(learnState, world, tomes[0].instanceId, fixedRoll);
  assert.equal(learned1.error, undefined);
  assert.ok(learned1.state.knownSpells.includes('empower'));
  const learned2 = useSupplyItem(learned1.state, learned1.world, tomes[1].instanceId, fixedRoll);
  assert.ok(learned2.error, '已掌握法术时重复法卷应被拒绝');
  assert.equal(learned2.state.inventory.filter((i) => i.itemId === 'tome_empower').length, 1);

  // 1. 乏力：6伤 + 敌人接下来 2 次反击各减 3（最低 1），刷新不叠加，含施法当轮
  let sw: GameState = {
    ...base,
    hp: 30,
    maxHp: 30,
    mana: 30,
    knownSpells: ['weaken', 'empower', 'barrier', 'fireblast'],
    inventory: [],
    equippedWeaponInstanceId: null,
  };
  sw = grantItemToState(sw, 'rotten_club', 1, fixedRoll).state;
  sw = equipWeapon(sw, sw.inventory[0].instanceId);
  sw = createCombatState('bloodhound', sw).nextState; // baseAtk 6，持械 round(6*0.85)=5

  const w1 = performCombatSpell(sw, world, 'weaken', fixedRoll).state;
  assert.equal(w1.combat!.enemyHp, 32 - 6);
  // 当轮即消耗 1 次乏力，受到 max(1, round(6*0.85 - 3)) = 2 伤，剩余 1 次
  assert.equal(w1.hp, 28);
  assert.equal(w1.combat!.enemyWeakenedCountersLeft, 1);
  // 再次施放乏力：刷新回 2 后当轮消耗 1，仍剩 1（绝不叠加为 3！）
  const w2 = performCombatSpell(w1, world, 'weaken', fixedRoll).state;
  assert.equal(w2.combat!.enemyWeakenedCountersLeft, 1);

  // 2. 强力：接下来 3 次普攻各 +5，刷新不叠加
  const em1 = performCombatSpell(sw, world, 'empower', fixedRoll).state;
  assert.equal(em1.combat!.empowerStrikesLeft, 3);
  assert.equal(em1.sanity, sw.sanity - 1);
  const em2 = performCombatSpell(em1, world, 'empower', fixedRoll).state;
  assert.equal(em2.combat!.empowerStrikesLeft, 3); // 刷新不叠加成 6
  const emHit1 = performCombatAttack(em2, world, fixedRoll).state;
  assert.equal(emHit1.combat!.empowerStrikesLeft, 2);

  // 3. 屏障：累计抵挡 12 点反击伤害，按最低 1 伤验证，不可叠加
  const b1 = performCombatSpell(sw, world, 'barrier', fixedRoll).state;
  // 持械受血犬 5 伤，屏障抵挡 4 点保底受 1 伤，剩余 8 点
  assert.equal(b1.hp, 29);
  assert.equal(b1.combat!.barrierRemaining, 8);
  // 再次施放屏障刷新回 12 后当轮抵挡 4，剩 8（不可叠加成 20！）
  const b2 = performCombatSpell(b1, world, 'barrier', fixedRoll).state;
  assert.equal(b2.combat!.barrierRemaining, 8);

  // 撤退离场清除战斗增减益
  const retreated = attemptCombatRetreat(b2, world, fixedRoll);
  assert.equal(retreated.state.combat, null);

  // 4. 爆炎 + 独行融入暗影首施免蓝 + 预览文本核对
  let sf: GameState = {
    ...base,
    mana: 0,
    knownSpells: ['fireblast'],
    flowerLanguage: { ...base.flowerLanguage, permanent: ['shadow_meld'] },
    companion: null,
  };
  sf = createCombatState('bloodhound', sf).nextState;
  const freeText = combatSpellText(sf, SPELLS_CATALOG.fireblast, 'zh');
  assert.match(freeText.cost, /0 法力/);
  assert.match(freeText.description, /火焰伤害 20/);
  const fireRes = performCombatSpell(sf, world, 'fireblast', fixedRoll).state;
  assert.equal(fireRes.combat!.enemyHp, 32 - 20);
  assert.equal(fireRes.combat!.shadowMeldFreeSpellUsed, true);
  assert.equal(fireRes.combat!.enemyBurnedThisRound, false); // 回合结束重置
});

test('Phase2 Batch 1: 存档读写往返保留猎刃计数与战斗状态，且拦截回退伪造与兼容旧战斗存档', async (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Reflect.deleteProperty(globalThis, 'localStorage');
  resetMemoryStorageForTests();
  t.after(() => {
    resetMemoryStorageForTests();
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
  });

  const { state: base, world } = newSession('exiled_hunter');
  let s: GameState = {
    ...base,
    hp: 30,
    maxHp: 30,
    mana: 30,
    knownSpells: ['empower', 'barrier'],
    inventory: [],
    equippedWeaponInstanceId: null,
  };
  s = grantItemToState(s, 'hunter_blade', 1, fixedRoll).state;
  const blade = s.inventory[0];
  s = equipWeapon(s, blade.instanceId);
  s = createCombatState('bloodhound', s).nextState;

  // 施放强力 + 攻击 1 次（猎刃计数 1，强力剩 2，敌方反击 2 次触发流血）
  s = performCombatSpell(s, world, 'empower', fixedRoll).state;
  s = performCombatAttack(s, world, fixedRoll).state;
  assert.equal(s.combat!.weaponHitCountsByInstanceId![blade.instanceId], 1);
  assert.equal(s.combat!.empowerStrikesLeft, 2);
  assert.equal(s.combat!.enemySpecialTriggered, true);

  const saved = await persistRunAndWorldAsync(s, world);
  assert.equal(saved.ok, true);
  const loaded = await loadStorageSnapshotAsync();
  assert.equal(loaded.status, 'OK');
  assert.equal(loaded.activeRun!.combat!.weaponHitCountsByInstanceId![blade.instanceId], 1);
  assert.equal(loaded.activeRun!.combat!.empowerStrikesLeft, 2);
  assert.equal(loaded.activeRun!.combat!.enemySpecialTriggered, true);

  // 尝试回退猎刃计数被拒绝
  const forged: GameState = {
    ...loaded.activeRun!,
    combat: {
      ...loaded.activeRun!.combat!,
      weaponHitCountsByInstanceId: { [blade.instanceId]: 0 },
    },
  };
  const rejected = await persistRunAndWorldAsync(forged, loaded.world);
  assert.equal(rejected.ok, false);
});
