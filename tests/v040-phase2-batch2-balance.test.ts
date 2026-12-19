import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCombatState } from '../src/game/combat.ts';
import { MAP_NODES } from '../src/game/data/map.ts';
import { ENEMIES_CATALOG } from '../src/game/data/npcs.ts';
import {
  attemptCombatRetreat,
  enhanceWeaponWithStone,
  equipWeapon,
  grantItemToState,
  performCombatAttack,
  performCombatSpell,
  useSupplyItem,
} from '../src/game/engine.ts';
import { evaluateEventEligibility } from '../src/game/events/conditions.ts';
import { GAME_EVENTS_MAP } from '../src/game/events/registry.ts';
import type { GameState, ItemId, SpellId } from '../src/game/types.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

type Batch2EnemyId =
  | 'monkey'
  | 'darkkin_imp'
  | 'darkkin_blade_fiend'
  | 'pillbug'
  | 'boar_king'
  | 'snow_king';

type LoadoutId =
  | 'unarmed'
  | 'rotten_club'
  | 'rusty_dagger'
  | 'hunter_spear'
  | 'enhanced_spear_plus2'
  | 'snow_king_stone'
  | 'dark_ritual_bayonet';

interface SimOutcome {
  enemyId: Batch2EnemyId;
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

function runBatch2Sim(params: {
  enemyId: Batch2EnemyId;
  wildsCall: number;
  loadout: LoadoutId;
  openingSpells?: SpellId[];
  carryHealingPotions?: number;
  initialHp?: number;
  initialSanity?: number;
  retreatHpThreshold?: number;
}): SimOutcome {
  const { state: base, world } = newSession('exiled_hunter');
  const startHp = params.initialHp ?? 24;
  const startSanity = params.initialSanity ?? 70;
  let s: GameState = {
    ...base,
    hp: startHp,
    maxHp: startHp,
    gold: 20,
    stamina: 100,
    maxStamina: 100,
    satiety: 60,
    maxSatiety: 100,
    sanity: startSanity,
    maxSanity: 100,
    mana: 30,
    maxMana: 30,
    baseCombat: 5,
    wildsCall: params.wildsCall,
    inventory: [],
    equippedWeaponInstanceId: null,
    knownSpells: [...(params.openingSpells ?? [])],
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
  else if (params.loadout === 'snow_king_stone') grantAndEquip('snow_king_stone');
  else if (params.loadout === 'dark_ritual_bayonet') grantAndEquip('dark_ritual_bayonet');

  for (let i = 0; i < (params.carryHealingPotions ?? 0); i += 1) {
    s = grantItemToState(s, 'greater_health_potion', 1, fixedRoll).state;
  }

  const created = createCombatState(params.enemyId, s);
  s = created.nextState;
  const scaledHp = created.combat.enemyMaxHp;
  const scaledAtk = created.combat.enemyAtk;

  let w = world;
  let rounds = 0;
  let result: 'WIN' | 'RETREAT' | 'LOSS' = 'LOSS';
  const retreatAt = params.retreatHpThreshold ?? 5;
  const spellQueue = [...(params.openingSpells ?? [])];

  while (s.combat && rounds < 25) {
    // 若携带药水且血量 <= 12，战斗回合内先喝 1 瓶强效生命药水（不消耗回合）
    if (s.hp <= 12 && !s.combat.medicineUsedThisRound) {
      const pot = s.inventory.find((i) => i.itemId === 'greater_health_potion' && i.quantity > 0);
      if (pot) {
        const used = useSupplyItem(s, w, pot.instanceId, fixedRoll);
        s = used.state;
        w = used.world;
      }
    }

    if (s.hp <= retreatAt && s.stamina >= 10) {
      const ret = attemptCombatRetreat(s, w, fixedRoll);
      s = ret.state;
      w = ret.world;
      result = s.hp > 0 ? 'RETREAT' : 'LOSS';
      break;
    }

    rounds += 1;
    const nextSpell = spellQueue.shift();
    const step = nextSpell
      ? performCombatSpell(s, w, nextSpell, fixedRoll)
      : performCombatAttack(s, w, fixedRoll);
    s = step.state;
    w = step.world;
    if (!s.combat) {
      result = s.hp > 0 ? 'WIN' : 'LOSS';
      break;
    }
    if (s.hp <= 0 || s.phase !== 'PLAYING') {
      result = 'LOSS';
      break;
    }
  }

  const endDurability = trackedWeaponId
    ? (s.inventory.find((i) => i.instanceId === trackedWeaponId)?.durability ?? 0)
    : 0;

  return {
    enemyId: params.enemyId,
    wildsCall: params.wildsCall,
    loadout: params.openingSpells?.length
      ? `${params.loadout}+${params.openingSpells.join('+')}`
      : params.loadout,
    scaledHp,
    scaledAtk,
    result,
    rounds,
    hpLost: Math.max(0, startHp - s.hp),
    staminaLost: Math.max(0, 100 - s.stamina),
    satietyLost: Math.max(0, 60 - s.satiety),
    durabilityLost: Math.max(0, initialDurability - endDurability),
    sanityLost: Math.max(0, startSanity - s.sanity),
  };
}

test('Phase2 Batch 2 平衡矩阵: 6 敌 × 呼唤档位 × 5 装备组真实结算与单次缩放校验', () => {
  const { state: base, world } = newSession('exiled_hunter');

  const matrix = [
    { enemyId: 'monkey' as const, eventId: 'p2_b2_cmb_monkey_edge', nodeId: 'pine_trail', minCall: 5, calls: [5, 30, 60] },
    { enemyId: 'darkkin_imp' as const, eventId: 'p2_b2_cmb_darkkin_imp_rift', nodeId: 'whisper_rift', minCall: 20, calls: [20, 30, 60] },
    { enemyId: 'darkkin_blade_fiend' as const, eventId: 'p2_b2_cmb_darkkin_blade_fiend_cloister', nodeId: 'dark_cloister', minCall: 45, calls: [45, 60] },
    { enemyId: 'pillbug' as const, eventId: 'p2_b2_cmb_pillbug_bog', nodeId: 'fungal_bog', minCall: 15, calls: [15, 30, 60] },
    { enemyId: 'boar_king' as const, eventId: 'p2_b2_cmb_boar_king_forest', nodeId: 'pine_trail', minCall: 30, calls: [30, 60] },
    { enemyId: 'snow_king' as const, eventId: 'p2_b2_cmb_snow_king_ridge', nodeId: 'howling_ridge', minCall: 55, calls: [55, 60] },
  ];

  const loadouts: LoadoutId[] = ['unarmed', 'rotten_club', 'rusty_dagger', 'hunter_spear', 'enhanced_spear_plus2'];
  const rows: SimOutcome[] = [];

  for (const em of matrix) {
    assert.equal(
      evaluateEventEligibility(
        GAME_EVENTS_MAP[em.eventId],
        { ...base, currentNodeId: em.nodeId, wildsCall: em.minCall - 1 },
        world,
        MAP_NODES[em.nodeId]
      ),
      false,
      `${em.enemyId} 低于最低呼唤 ${em.minCall} 不可遭遇`
    );

    for (const call of em.calls) {
      const scale = 1 + call * 0.008;
      const expectedHp = Math.max(8, Math.round(ENEMIES_CATALOG[em.enemyId].baseHp * scale));
      const expectedAtk = Math.max(2, Math.round(ENEMIES_CATALOG[em.enemyId].baseAtk * scale));
      for (const loadout of loadouts) {
        const res = runBatch2Sim({ enemyId: em.enemyId, wildsCall: call, loadout });
        assert.equal(res.scaledHp, expectedHp);
        assert.equal(res.scaledAtk, expectedAtk);
        rows.push(res);
      }
    }
  }

  // 1. 猴子 @ 呼唤 5：朽木棍与匕首稳胜，耗血低于空手
  const monkeyClub = rows.find((r) => r.enemyId === 'monkey' && r.wildsCall === 5 && r.loadout === 'rotten_club')!;
  const monkeyUnarmed = rows.find((r) => r.enemyId === 'monkey' && r.wildsCall === 5 && r.loadout === 'unarmed')!;
  assert.equal(monkeyClub.result, 'WIN');
  assert.ok(monkeyClub.hpLost < monkeyUnarmed.hpLost);

  // 2. 暗裔小鬼 @ 呼唤 20：空手被迫撤退，长矛 2 轮稳胜且理智损耗严格低于空手/木棍
  const impUnarmed = rows.find((r) => r.enemyId === 'darkkin_imp' && r.wildsCall === 20 && r.loadout === 'unarmed')!;
  const impSpear = rows.find((r) => r.enemyId === 'darkkin_imp' && r.wildsCall === 20 && r.loadout === 'hunter_spear')!;
  assert.notEqual(impUnarmed.result, 'WIN');
  assert.equal(impSpear.result, 'WIN');
  assert.ok(impSpear.sanityLost < impUnarmed.sanityLost);

  // 3. 西瓜虫 @ 呼唤 30：低攻武器被迫撤退，长矛与强化长矛稳胜
  const pbDagger = rows.find((r) => r.enemyId === 'pillbug' && r.wildsCall === 30 && r.loadout === 'rusty_dagger')!;
  const pbEnh = rows.find((r) => r.enemyId === 'pillbug' && r.wildsCall === 30 && r.loadout === 'enhanced_spear_plus2')!;
  assert.notEqual(pbDagger.result, 'WIN');
  assert.equal(pbEnh.result, 'WIN');

  // 4. 后期高危精英（暗裔剑魔 @ 45、雪王 @ 55）：24 HP 无补给无控制纯砍不可轻松白打
  const fiendBare = rows.find((r) => r.enemyId === 'darkkin_blade_fiend' && r.wildsCall === 45 && r.loadout === 'hunter_spear')!;
  const snowBare = rows.find((r) => r.enemyId === 'snow_king' && r.wildsCall === 55 && r.loadout === 'hunter_spear')!;
  assert.notEqual(fiendBare.result, 'WIN');
  assert.notEqual(snowBare.result, 'WIN');
});

test('Phase2 Batch 2 战术破局实测: 刀刃之舞破西瓜虫缩壳、暴风雪/雪王肾结石破野猪王、屏障+影子/补给破暗裔剑魔与雪王', () => {
  // 1. 西瓜虫 @ 30：刀刃之舞（独立法伤绕过缩壳）比纯普攻少 1 轮、省 5 HP
  const pbPlain = runBatch2Sim({ enemyId: 'pillbug', wildsCall: 30, loadout: 'hunter_spear' });
  const pbDance = runBatch2Sim({
    enemyId: 'pillbug',
    wildsCall: 30,
    loadout: 'hunter_spear',
    openingSpells: ['blade_dance'],
  });
  assert.equal(pbDance.result, 'WIN');
  assert.ok(pbDance.rounds < pbPlain.rounds && pbDance.hpLost < pbPlain.hpLost);

  // 2. 野猪王 @ 30（50/9）：白板长矛裸砍落败，但暴风雪或雪王肾结石可 24 HP 无药稳胜
  const bkPlain = runBatch2Sim({ enemyId: 'boar_king', wildsCall: 30, loadout: 'hunter_spear' });
  const bkBliz = runBatch2Sim({
    enemyId: 'boar_king',
    wildsCall: 30,
    loadout: 'hunter_spear',
    openingSpells: ['blizzard'],
  });
  const bkStone = runBatch2Sim({ enemyId: 'boar_king', wildsCall: 30, loadout: 'snow_king_stone' });
  assert.equal(bkPlain.result, 'LOSS');
  assert.equal(bkBliz.result, 'WIN');
  assert.equal(bkStone.result, 'WIN');

  // 3. 暗裔剑魔 @ 45（46/10 暗裔穿透）：屏障 + 影子 + 强化长矛在 24 HP 即可稳胜！
  const fiendTactic = runBatch2Sim({
    enemyId: 'darkkin_blade_fiend',
    wildsCall: 45,
    loadout: 'enhanced_spear_plus2',
    openingSpells: ['barrier', 'shadow'],
  });
  assert.equal(fiendTactic.result, 'WIN', '屏障 + 影子组合应能有效反制暗裔剑魔穿透攻势');

  // 4. 雪王 @ 55（66/12 深层精英）：强化长矛 + 暴风雪 + 屏障 + 1 瓶强效生命药水可在 24 HP 稳胜！
  const snowTactic = runBatch2Sim({
    enemyId: 'snow_king',
    wildsCall: 55,
    loadout: 'enhanced_spear_plus2',
    openingSpells: ['blizzard', 'barrier'],
    carryHealingPotions: 1,
  });
  assert.equal(snowTactic.result, 'WIN', '强化武器 + 暴风雪 + 屏障 + 强效生命药水构筑应能稳胜雪王');
});
