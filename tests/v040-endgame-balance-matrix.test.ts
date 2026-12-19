import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCombatState } from '../src/game/combat.ts';
import {
  attemptCombatRetreat,
  equipWeapon,
  grantItemToState,
  performCombatAttack,
  performCombatSpell,
  useSupplyItem,
} from '../src/game/engine.ts';
import type { GameState, ItemId, SpellId, WorldHistory } from '../src/game/types.ts';
import { fixedRoll, newSession } from './v011-fixtures.ts';

interface BuildConfig {
  name: string;
  weapon?: ItemId;
  items?: Array<[ItemId, number]>;
  spells?: SpellId[];
  baseCombat?: number;
  maxHp?: number;
  maxMana?: number;
  sanity?: number;
  wildsCall?: number;
}

function buildHero(cfg: BuildConfig): { state: GameState; world: WorldHistory } {
  const { state: base, world } = newSession('exiled_hunter');
  let st: GameState = {
    ...base,
    hp: cfg.maxHp ?? 90,
    maxHp: cfg.maxHp ?? 90,
    mana: cfg.maxMana ?? 50,
    maxMana: cfg.maxMana ?? 50,
    stamina: 95,
    sanity: cfg.sanity ?? 80,
    maxSanity: 100,
    baseCombat: cfg.baseCombat ?? 7,
    wildsCall: cfg.wildsCall ?? 75,
    inventory: [],
    equippedWeaponInstanceId: null,
    knownSpells: [...new Set([...base.knownSpells, ...(cfg.spells ?? [])])],
  };
  if (cfg.weapon) {
    st = grantItemToState(st, cfg.weapon, 1, fixedRoll).state;
    const wInst = st.inventory.find((i) => i.itemId === cfg.weapon)!;
    st = equipWeapon(st, wInst.instanceId);
  }
  for (const [id, qty] of cfg.items ?? []) {
    st = grantItemToState(st, id, qty, fixedRoll).state;
  }
  return { state: st, world };
}

/**
 * 真实引擎回合制战斗模拟器：按策略自动喝药/施法/普攻直到胜负分出（上限 40 回合防死循环）
 */
function simulateBossFight(
  enemyId: string,
  cfg: BuildConfig
): { won: boolean; rounds: number; endHp: number; endSanity: number; state: GameState } {
  const { state: initState, world: initWorld } = buildHero(cfg);
  const start = createCombatState(enemyId, initState);
  let state: GameState = { ...start.nextState, combat: start.combat };
  let world = initWorld;
  let rounds = 0;

  while (state.combat && state.hp > 0 && rounds < 40) {
    rounds += 1;

    // 1. 血量偏低优先回血，体力不足则饮用体力药剂（遵循每回合限饮 1 瓶规则）
    let usedPotionThisRound = false;
    if (state.hp <= state.maxHp * 0.55) {
      const healPotion = state.inventory.find(
        (i) =>
          i.quantity > 0 &&
          (i.itemId === 'greater_health_potion' ||
            i.itemId === 'minor_health_potion' ||
            i.itemId === 'field_bandage')
      );
      if (healPotion) {
        const used = useSupplyItem(state, world, healPotion.instanceId, fixedRoll);
        if (!used.error) {
          state = used.state;
          world = used.world;
          usedPotionThisRound = true;
        }
      }
    }
    if (!usedPotionThisRound && state.stamina < 20) {
      const staminaPotion = state.inventory.find(
        (i) => i.quantity > 0 && i.itemId === 'stamina_tonic'
      );
      if (staminaPotion) {
        const used = useSupplyItem(state, world, staminaPotion.instanceId, fixedRoll);
        if (!used.error) {
          state = used.state;
          world = used.world;
        }
      }
    }

    if (!state.combat) break;

    // 2. 施法策略：龙吟四海（首发爆发+削弱）/ 屏障 / 余烬火弹
    let acted = false;
    if (
      state.knownSpells.includes('dragon_roar') &&
      state.mana >= 18 &&
      !(state.combat.usedOncePerCombatSpellIds ?? []).includes('dragon_roar')
    ) {
      const res = performCombatSpell(state, world, 'dragon_roar', fixedRoll);
      if (res.state !== state) {
        state = res.state;
        world = res.world;
        acted = true;
      }
    } else if (
      state.knownSpells.includes('barrier') &&
      state.mana >= 10 &&
      (state.combat.barrierRemaining ?? 0) === 0
    ) {
      const res = performCombatSpell(state, world, 'barrier', fixedRoll);
      if (res.state !== state) {
        state = res.state;
        world = res.world;
        acted = true;
      }
    } else if (
      state.knownSpells.includes('ember_bolt') &&
      state.mana >= 8 &&
      (state.combat.enemyId === 'boss_treant' || !state.equippedWeaponInstanceId)
    ) {
      const res = performCombatSpell(state, world, 'ember_bolt', fixedRoll);
      if (res.state !== state) {
        state = res.state;
        world = res.world;
        acted = true;
      }
    }

    // 3. 否则执行物理攻击
    if (!acted && state.combat) {
      const res = performCombatAttack(state, world, fixedRoll);
      state = res.state;
      world = res.world;
    }
  }

  return {
    won: state.combat === null && state.hp > 0,
    rounds,
    endHp: state.hp,
    endSanity: state.sanity,
    state,
  };
}

test('V0.4.0 真实引擎数值平衡：多套不同流派均可通关双形态终局 BOSS（不存在唯一解）', () => {
  const builds: BuildConfig[] = [
    {
      name: '双刃物理爆发流（螳螂双刃 + 强效生命药水 + 体力药剂 + 屏障）',
      weapon: 'mantis_twin_blades',
      items: [['greater_health_potion', 3], ['stamina_tonic', 2], ['ward_charm', 1], ['obituary_slip', 1]],
      spells: ['barrier'],
      baseCombat: 8,
    },
    {
      name: '生命续航流（生命之刃 + 体力药剂 + 屏障 + 龙吟四海）',
      weapon: 'life_blade',
      items: [['greater_health_potion', 3], ['stamina_tonic', 2], ['ward_charm', 1], ['obituary_slip', 1]],
      spells: ['dragon_roar', 'barrier'],
      baseCombat: 7,
    },
    {
      name: '法术火伤流（鹿角战刃 + 龙吟四海 + 余烬火弹 + 药水）',
      weapon: 'antler_warblade',
      items: [['greater_health_potion', 3], ['stamina_tonic', 2], ['ward_charm', 1], ['obituary_slip', 1]],
      spells: ['dragon_roar', 'ember_bolt', 'barrier'],
      baseCombat: 7,
      maxMana: 65,
    },
    {
      name: '暗裔魂刃流（灵魂鞭挞 + 体力药剂 + 死亡通知单 + 屏障）',
      weapon: 'soul_scourge',
      items: [['greater_health_potion', 3], ['stamina_tonic', 2], ['ward_charm', 1], ['obituary_slip', 1]],
      spells: ['dragon_roar', 'barrier'],
      baseCombat: 8,
      sanity: 55,
      wildsCall: 85,
    },
  ];

  for (const b of builds) {
    const res = simulateBossFight('boss_wilds_heart_form1', b);
    assert.equal(
      res.won,
      true,
      `流派 [${b.name}] 应能通关双形态荒野之心（实际 rounds=${res.rounds}, hp=${res.endHp}, enemy=${res.state.combat?.enemyId}）`
    );
    assert.ok(res.rounds >= 4 && res.rounds <= 35, `流派 [${b.name}] 终局战斗回合数应合理 (${res.rounds})`);
    assert.ok(
      res.state.worldMemory.some((m) => m.flag === 'defeated_wilds_heart_boss'),
      `流派 [${b.name}] 击败后应获得终局记忆`
    );
  }
});

test('V0.4.0 真实引擎数值平衡：全套终局 BOSS / 精英均有合理策略空间，且未备战初始角色不会一击秒杀 BOSS', () => {
  const preparedBuild: BuildConfig = {
    name: '常规中后期备战流',
    weapon: 'ebony_club',
    items: [['greater_health_potion', 3], ['ward_charm', 1], ['obituary_slip', 1]],
    spells: ['ember_bolt', 'barrier'],
    baseCombat: 7,
    maxHp: 90,
  };

  for (const enemyId of ['boss_treant', 'mantis_god', 'omniscience_skull', 'boss_shadow_lord', 'boss_raven']) {
    const res = simulateBossFight(enemyId, preparedBuild);
    assert.equal(res.won, true, `备战构筑应能击败 ${enemyId}（rounds=${res.rounds}, hp=${res.endHp}）`);
  }

  // 零准备初始角色（生锈匕首、无药、无护符、无法术）面对终局双形态 BOSS 不应轻易通关，且允许撤退脱离
  const rawStarter: BuildConfig = {
    name: '零准备初始角色',
    weapon: 'rusty_dagger',
    baseCombat: 3,
    maxHp: 55,
    maxMana: 10,
  };
  const starterFight = simulateBossFight('boss_wilds_heart_form1', rawStarter);
  assert.equal(starterFight.won, false, '零准备初始角色不应无准备击败双形态终局 BOSS');

  // 确认面对终局 BOSS 仍可选择撤退脱离，不存在无解强制死局
  const { state: retreatBase, world: retreatWorld } = buildHero(rawStarter);
  const start = createCombatState('boss_treant', retreatBase);
  const fled = attemptCombatRetreat({ ...start.nextState, combat: start.combat }, retreatWorld, () => 0.01);
  assert.equal(fled.state.combat, null, '备战不足时应允许撤退脱离');
});
