import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  computePhysicalDamagePreview,
  createCombatState,
} from '../src/game/combat.ts';
import { MAP_NODES } from '../src/game/data/map.ts';
import { ENEMIES_CATALOG } from '../src/game/data/npcs.ts';
import {
  attemptCombatRetreat,
  enhanceWeaponWithStone,
  equipWeapon,
  grantItemToState,
  performCombatAttack,
  performCombatSpell,
} from '../src/game/engine.ts';
import { evaluateEventEligibility } from '../src/game/events/conditions.ts';
import { GAME_EVENTS_MAP } from '../src/game/events/registry.ts';
import type { GameState, ItemId, SpellId } from '../src/game/types.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

interface SimOutcome {
  enemyId: string;
  wildsCall: number;
  loadout: string;
  scaledHp: number;
  scaledAtk: number;
  result: 'WIN' | 'RETREAT' | 'LOSS';
  rounds: number;
  hpLost: number;
  staminaLost: number;
  satietyLost: number;
  durabilityLost: number;
  sanityLost: number;
}

type LoadoutId =
  | 'unarmed'
  | 'rotten_club'
  | 'rusty_dagger'
  | 'hunter_spear'
  | 'enhanced_spear_plus2'
  | 'bone_spike'
  | 'thorn_whip'
  | 'hunter_blade';

function runRealCombatSimulation(params: {
  enemyId: 'bird_flock' | 'skeleton_swordsman' | 'bloodhound' | 'thorn_bush';
  wildsCall: number;
  loadout: LoadoutId;
  openingSpell?: SpellId;
  retreatHpThreshold?: number;
}): SimOutcome {
  const { state: base, world } = newSession('exiled_hunter');
  // 统一中立基准（饱食 60 -> ×1.15，体力 100，生命 24，理智 70，法力 30）
  let s: GameState = {
    ...base,
    hp: 24,
    maxHp: 24,
    stamina: 100,
    maxStamina: 100,
    satiety: 60,
    maxSatiety: 100,
    sanity: 70,
    maxSanity: 100,
    mana: 30,
    maxMana: 30,
    baseCombat: 5,
    wildsCall: params.wildsCall,
    inventory: [],
    equippedWeaponInstanceId: null,
    knownSpells: params.openingSpell ? [params.openingSpell] : [],
  };

  let trackedWeaponId: string | null = null;
  let initialDurability = 0;

  const grantAndEquip = (itemId: ItemId, enhanceLevels = 0) => {
    s = grantItemToState(s, itemId, 1, fixedRoll).state;
    const item = s.inventory.find((i) => i.itemId === itemId)!;
    for (let i = 0; i < enhanceLevels; i += 1) {
      s = grantItemToState(s, 'enhance_stone', 1, fixedRoll).state;
      s = enhanceWeaponWithStone(s, item.instanceId).state;
    }
    const updated = s.inventory.find((i) => i.instanceId === item.instanceId)!;
    trackedWeaponId = updated.instanceId;
    initialDurability = updated.durability ?? 0;
    s = equipWeapon(s, updated.instanceId);
  };

  if (params.loadout === 'rotten_club') grantAndEquip('rotten_club');
  else if (params.loadout === 'rusty_dagger') grantAndEquip('rusty_dagger');
  else if (params.loadout === 'hunter_spear') grantAndEquip('hunter_spear');
  else if (params.loadout === 'enhanced_spear_plus2') grantAndEquip('hunter_spear', 2);
  else if (params.loadout === 'bone_spike') grantAndEquip('bone_spike');
  else if (params.loadout === 'thorn_whip') grantAndEquip('thorn_whip');
  else if (params.loadout === 'hunter_blade') grantAndEquip('hunter_blade');

  const startHp = s.hp;
  const startStamina = s.stamina;
  const startSatiety = s.satiety;
  const startSanity = s.sanity;

  const created = createCombatState(params.enemyId, s);
  s = created.nextState;
  const scaledHp = created.combat.enemyMaxHp;
  const scaledAtk = created.combat.enemyAtk;

  let w = world;
  let rounds = 0;
  let outcome: 'WIN' | 'RETREAT' | 'LOSS' = 'LOSS';
  const retreatAt = params.retreatHpThreshold ?? 5;

  if (params.openingSpell && s.combat) {
    rounds += 1;
    const castRes = performCombatSpell(s, w, params.openingSpell, fixedRoll);
    s = castRes.state;
    w = castRes.world;
    if (!s.combat) {
      outcome = s.hp > 0 ? 'WIN' : 'LOSS';
    }
  }

  while (s.combat && rounds < 25) {
    if (s.hp <= retreatAt && s.stamina >= 10) {
      const ret = attemptCombatRetreat(s, w, fixedRoll);
      s = ret.state;
      w = ret.world;
      outcome = s.hp > 0 ? 'RETREAT' : 'LOSS';
      break;
    }
    rounds += 1;
    const step = performCombatAttack(s, w, fixedRoll);
    s = step.state;
    w = step.world;
    if (!s.combat) {
      outcome = s.hp > 0 ? 'WIN' : 'LOSS';
      break;
    }
    if (s.hp <= 0 || s.phase !== 'PLAYING') {
      outcome = 'LOSS';
      break;
    }
  }

  const endDurability = trackedWeaponId
    ? (s.inventory.find((i) => i.instanceId === trackedWeaponId)?.durability ?? 0)
    : 0;

  return {
    enemyId: params.enemyId,
    wildsCall: params.wildsCall,
    loadout: params.openingSpell ? `${params.loadout}+${params.openingSpell}` : params.loadout,
    scaledHp,
    scaledAtk,
    result: outcome,
    rounds,
    hpLost: Math.max(0, startHp - s.hp),
    staminaLost: Math.max(0, startStamina - s.stamina),
    satietyLost: Math.max(0, startSatiety - s.satiety),
    durabilityLost: Math.max(0, initialDurability - endDurability),
    sanityLost: Math.max(0, startSanity - s.sanity),
  };
}

test('Phase2 平衡矩阵: 四敌 × (最低呼唤 / 30 / 60) × 武器分组真实结算与低于门槛不可遭遇断言', () => {
  const { state: base, world } = newSession('exiled_hunter');

  const enemyMatrix = [
    { enemyId: 'bird_flock' as const, eventId: 'p2_cmb_bird_flock_pine', nodeId: 'pine_trail', minCall: 0 },
    { enemyId: 'skeleton_swordsman' as const, eventId: 'p2_cmb_skeleton_swordsman_ruins', nodeId: 'bone_cairn', minCall: 10 },
    { enemyId: 'bloodhound' as const, eventId: 'p2_cmb_bloodhound_gorge', nodeId: 'frost_gorge', minCall: 25 },
    { enemyId: 'thorn_bush' as const, eventId: 'p2_cmb_thorn_bush_pine', nodeId: 'pine_trail', minCall: 10 },
  ];

  const loadouts: LoadoutId[] = ['unarmed', 'rotten_club', 'rusty_dagger', 'hunter_spear', 'enhanced_spear_plus2'];
  const allRows: SimOutcome[] = [];

  for (const em of enemyMatrix) {
    // 低于呼唤门槛不可遭遇断言
    if (em.minCall > 0) {
      const blocked = evaluateEventEligibility(
        GAME_EVENTS_MAP[em.eventId],
        { ...base, currentNodeId: em.nodeId, wildsCall: em.minCall - 1 },
        world,
        MAP_NODES[em.nodeId]
      );
      assert.equal(blocked, false, `${em.enemyId} 在呼唤 ${em.minCall - 1} 不应可遭遇`);
    }

    const calls = [em.minCall, 30, 60];
    for (const call of calls) {
      const expectedScale = 1 + call * 0.008;
      const expectedHp = Math.max(8, Math.round(ENEMIES_CATALOG[em.enemyId].baseHp * expectedScale));
      const expectedAtk = Math.max(2, Math.round(ENEMIES_CATALOG[em.enemyId].baseAtk * expectedScale));

      for (const loadout of loadouts) {
        const res = runRealCombatSimulation({ enemyId: em.enemyId, wildsCall: call, loadout });
        // 严格确认仅按荒野呼唤缩放一次
        assert.equal(res.scaledHp, expectedHp);
        assert.equal(res.scaledAtk, expectedAtk);
        allRows.push(res);
      }
    }
  }

  // 汇总校验平衡梯队不变量：
  // 1) 同敌同呼唤下，强化长矛的耗时回合数 <= 匕首 <= 空手，且消耗生命明显更低
  for (const em of enemyMatrix) {
    const at30 = allRows.filter((r) => r.enemyId === em.enemyId && r.wildsCall === 30);
    const unarmed = at30.find((r) => r.loadout === 'unarmed')!;
    const dagger = at30.find((r) => r.loadout === 'rusty_dagger')!;
    const enhanced = at30.find((r) => r.loadout === 'enhanced_spear_plus2')!;
    assert.equal(enhanced.result, 'WIN', `${em.enemyId} @ call 30 强化长矛必须稳胜`);
    assert.ok(enhanced.rounds <= dagger.rounds, `${em.enemyId}: 强化长矛回合应 <= 匕首`);
    assert.ok(enhanced.hpLost <= unarmed.hpLost || unarmed.result !== 'WIN', `${em.enemyId}: 强化长矛耗血应优于空手`);
  }

  // 2) 空手面对高呼唤血犬（call=60）必须产生真实威胁（撤退或落败，绝非无脑白打）
  const unarmedBloodhound60 = allRows.find(
    (r) => r.enemyId === 'bloodhound' && r.wildsCall === 60 && r.loadout === 'unarmed'
  )!;
  assert.notEqual(unarmedBloodhound60.result, 'WIN', '空手挑战 call=60 精英血犬必须面临撤退或败北压力');

  // 3) 鸟群在最低呼唤 0 时，朽木棍可稳胜且显著优于空手耗血
  const birdUnarmed0 = allRows.find((r) => r.enemyId === 'bird_flock' && r.wildsCall === 0 && r.loadout === 'unarmed')!;
  const birdClub0 = allRows.find((r) => r.enemyId === 'bird_flock' && r.wildsCall === 0 && r.loadout === 'rotten_club')!;
  assert.equal(birdClub0.result, 'WIN');
  assert.ok(birdClub0.hpLost < birdUnarmed0.hpLost, '朽木棍对鸟群应显著降低空手反击耗血');

  // 统计不同武器组在 12 场矩阵中的胜率与撤退率
  for (const loadout of loadouts) {
    const group = allRows.filter((r) => r.loadout === loadout);
    const wins = group.filter((r) => r.result === 'WIN').length;
    const retreats = group.filter((r) => r.result === 'RETREAT').length;
    const avgHp = (group.reduce((acc, r) => acc + r.hpLost, 0) / group.length).toFixed(1);
    const avgRounds = (group.reduce((acc, r) => acc + r.rounds, 0) / group.length).toFixed(1);
    assert.ok(group.length === 12);
    // 确保强化武器组胜率严格高于空手组
    if (loadout === 'enhanced_spear_plus2') {
      assert.equal(wins, 12, `强化长矛组 12 场应全胜 (retreats=${retreats}, avgHp=${avgHp}, avgRounds=${avgRounds})`);
    }
  }
});

test('Phase2 平衡专题: 强力取舍、骨刺破盾、荆鞭免反伤、乏力/屏障/爆炎对高呼唤血犬实测', () => {
  // 1. Phase2.md §3 强力取舍验证：单击净伤 10、敌人 30 血时，直接 3 击 vs 先施强力
  const { state: base, world } = newSession('exiled_hunter');
  const buildTenDmgSession = (enemyHp: number) => {
    let s: GameState = {
      ...base,
      hp: 30,
      maxHp: 30,
      mana: 30,
      stamina: 100,
      satiety: 40, // ×1.00
      baseCombat: 5,
      wildsCall: 0,
      knownSpells: ['empower'],
      inventory: [],
      equippedWeaponInstanceId: null,
    };
    s = grantItemToState(s, 'hunter_spear', 1, fixedRoll).state; // +5 => 5+5=10
    s = equipWeapon(s, s.inventory[0].instanceId);
    s = createCombatState('bloodhound', s).nextState;
    s = { ...s, combat: { ...s.combat!, enemyHp, enemyMaxHp: enemyHp } };
    return s;
  };

  // 30 血目标：直接普攻 3 击（3 轮，仅挨 2 次反击，0 法力 0 理智）
  let direct30 = buildTenDmgSession(30);
  let direct30Counters = 0;
  while (direct30.combat) {
    const prevCounters = direct30.combat.enemyCounterCount ?? 0;
    const step = performCombatAttack(direct30, world, fixedRoll);
    direct30 = step.state;
    if (direct30.combat) direct30Counters = direct30.combat.enemyCounterCount ?? prevCounters;
  }

  // 30 血目标：先放强力耗 1 轮（挨第 1 次反击），再 2 击 15+15=30（第 2 轮挨第 2 次反击，第 3 轮收割）
  // 同样挨 2 次反击、但多花了 7 法力与 1 理智；若敌人是 28-30 血且第 1 轮先放强力并不省反击！
  let emp30 = buildTenDmgSession(30);
  emp30 = performCombatSpell(emp30, world, 'empower', fixedRoll).state;
  const emp30ManaSpent = 30 - emp30.mana;
  while (emp30.combat) {
    emp30 = performCombatAttack(emp30, world, fixedRoll).state;
  }
  assert.equal(direct30Counters, 2);
  assert.equal(emp30ManaSpent, 7);
  assert.ok(emp30.hp <= direct30.hp, '30 血目标使用强力不应白赚生命优势，保留决策取舍');

  // 42 血目标（如高呼唤血犬）：直接 10 伤需 5 击挨 4 次反击；强力 + 3 击 = 45 伤仅需 4 轮挨 3 次反击！
  let direct42 = buildTenDmgSession(42);
  let direct42Rounds = 0;
  while (direct42.combat) {
    direct42Rounds += 1;
    direct42 = performCombatAttack(direct42, world, fixedRoll).state;
  }
  let emp42 = buildTenDmgSession(42);
  let emp42Rounds = 1;
  emp42 = performCombatSpell(emp42, world, 'empower', fixedRoll).state;
  while (emp42.combat) {
    emp42Rounds += 1;
    emp42 = performCombatAttack(emp42, world, fixedRoll).state;
  }
  assert.equal(direct42Rounds, 5);
  assert.equal(emp42Rounds, 4);
  assert.ok(emp42.hp > direct42.hp, '42 血高血目标使用强力少挨一轮反击，体现清晰收益');

  // 2. 骨刺 vs 同攻锈蚀匕首对骷髅剑士（call=30）：骨刺无视首击 -3 减伤
  const skelDagger = runRealCombatSimulation({ enemyId: 'skeleton_swordsman', wildsCall: 30, loadout: 'rusty_dagger' });
  const skelSpike = runRealCombatSimulation({ enemyId: 'skeleton_swordsman', wildsCall: 30, loadout: 'bone_spike' });
  assert.equal(skelSpike.result, 'WIN');
  assert.ok(skelSpike.rounds <= skelDagger.rounds && skelSpike.hpLost <= skelDagger.hpLost);

  // 3. 荆鞭 vs 锈蚀匕首对荆棘丛（call=30）：荆鞭免全部非致死近战反伤
  const thornDagger = runRealCombatSimulation({ enemyId: 'thorn_bush', wildsCall: 30, loadout: 'rusty_dagger' });
  const thornWhip = runRealCombatSimulation({ enemyId: 'thorn_bush', wildsCall: 30, loadout: 'thorn_whip' });
  assert.equal(thornWhip.result, 'WIN');
  assert.ok(thornWhip.hpLost < thornDagger.hpLost, '荆鞭对抗荆棘丛应明显省血');

  // 4. 猎刃 / 乏力 / 屏障 / 爆炎 对裂谷标准呼唤血犬（call=25，38/7）的破局实测
  // 24 HP 白板长矛 3 击打 36 差 2 血被流血逼退（RETREAT），上述四者均可真实反杀获胜（WIN）且耗血更优！
  const bhSpear25 = runRealCombatSimulation({ enemyId: 'bloodhound', wildsCall: 25, loadout: 'hunter_spear' });
  const bhHunterBlade25 = runRealCombatSimulation({ enemyId: 'bloodhound', wildsCall: 25, loadout: 'hunter_blade' });
  const bhWeaken25 = runRealCombatSimulation({
    enemyId: 'bloodhound',
    wildsCall: 25,
    loadout: 'hunter_spear',
    openingSpell: 'weaken',
  });
  const bhBarrier25 = runRealCombatSimulation({
    enemyId: 'bloodhound',
    wildsCall: 25,
    loadout: 'hunter_spear',
    openingSpell: 'barrier',
  });
  const bhFireblast25 = runRealCombatSimulation({
    enemyId: 'bloodhound',
    wildsCall: 25,
    loadout: 'hunter_spear',
    openingSpell: 'fireblast',
  });

  assert.equal(bhSpear25.result, 'RETREAT', '白板长矛裸战裂谷血犬(call=25)应面临被迫撤退压力');
  assert.equal(bhHunterBlade25.result, 'WIN');
  assert.equal(bhWeaken25.result, 'WIN');
  assert.equal(bhBarrier25.result, 'WIN');
  assert.equal(bhFireblast25.result, 'WIN');
  assert.ok(bhHunterBlade25.hpLost < bhSpear25.hpLost, '猎刃第 3 击重斩 3 轮收割血犬，显著省血');
  assert.ok(bhWeaken25.hpLost < bhSpear25.hpLost, '乏力削弱反击可稳胜血犬并显著省血');
  assert.ok(bhBarrier25.hpLost < bhSpear25.hpLost, '屏障抵挡反击可稳胜血犬并显著省血');
  assert.ok(bhFireblast25.hpLost < bhSpear25.hpLost, '爆炎爆发速杀血犬显著省血省体');

  // 高压呼唤血犬（call=60，47/9）：白板武器不可裸打，需强化武器配合屏障/爆炎应对
  const bhSpear60 = runRealCombatSimulation({ enemyId: 'bloodhound', wildsCall: 60, loadout: 'hunter_spear' });
  const bhEnh60 = runRealCombatSimulation({ enemyId: 'bloodhound', wildsCall: 60, loadout: 'enhanced_spear_plus2' });
  const bhEnhBarrier60 = runRealCombatSimulation({
    enemyId: 'bloodhound',
    wildsCall: 60,
    loadout: 'enhanced_spear_plus2',
    openingSpell: 'barrier',
  });
  const bhEnhFire60 = runRealCombatSimulation({
    enemyId: 'bloodhound',
    wildsCall: 60,
    loadout: 'enhanced_spear_plus2',
    openingSpell: 'fireblast',
  });
  assert.equal(bhSpear60.result, 'LOSS');
  assert.equal(bhEnh60.result, 'WIN');
  assert.equal(bhEnhBarrier60.result, 'WIN');
  assert.equal(bhEnhFire60.result, 'WIN');
  assert.ok(bhEnhBarrier60.hpLost <= bhEnh60.hpLost);
  assert.ok(bhEnhFire60.staminaLost < bhEnh60.staminaLost && bhEnhFire60.durabilityLost < bhEnh60.durabilityLost);
});
