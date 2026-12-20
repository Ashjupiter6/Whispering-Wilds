import {
  BLESSING_CURSE_PARAMS,
  COMBAT_CONFIG,
  COMPANION_CONFIG,
  GIANT_ELK_FIRST_ANTLER_WORLD_FLAG,
  POTION_RULES,
  REPUTATION_CONFIG,
  RESOURCE_CONFIG,
  SATIETY_MULTIPLIERS,
  STATUS_CONFIG,
  WILDS_CALL_CONFIG,
  WILDS_HEART_SLAIN_WORLD_FLAG,
} from './config.ts';
import {
  actionStaminaError, canAct, computeEffectiveStaminaCost, isSoloShadowMeld, takeDamage,
} from './actionRules.ts';
import { ITEMS_CATALOG } from './data/items.ts';
import { normalizeUnitRoll, pickFromPool } from './events/resolver.ts';
import { applyCaravanRelationAction, applyRavenRelationAction } from './events/worldRelations.ts';
import { ENEMIES_CATALOG, isUniqueNpcSlain, RACE_LABELS } from './data/npcs.ts';
import { SPELLS_CATALOG, type SpellDefinition } from './data/spells.ts';
import type {
  CombatState,
  EnemyDefinition,
  EnemyTier,
  FactionId,
  GameState,
  InventoryItem,
  ItemId,
  LocalizedText,
  SpellId,
  WorldHistory,
} from './types.ts';

export function getSatietyMultiplier(satiety: number): {
  multiplier: number;
  label: LocalizedText;
} {
  for (const band of SATIETY_MULTIPLIERS) {
    if (satiety >= band.minSatiety) {
      return {
        multiplier: band.multiplier,
        label: { zh: band.labelZh, en: band.labelEn },
      };
    }
  }
  const last = SATIETY_MULTIPLIERS[SATIETY_MULTIPLIERS.length - 1];
  return {
    multiplier: last.multiplier,
    label: { zh: last.labelZh, en: last.labelEn },
  };
}

export function isUsableWeapon(item: InventoryItem): boolean {
  return ITEMS_CATALOG[item.itemId]?.category === 'weapon' && item.quantity > 0 &&
    (item.durability === undefined || item.durability > 0);
}

export function getEquippedWeapon(state: GameState): InventoryItem | null {
  if (!state.equippedWeaponInstanceId) return null;
  return state.inventory.find(
    (item) => item.instanceId === state.equippedWeaponInstanceId && isUsableWeapon(item)
  ) ?? null;
}

export function getWeaponAtkBonus(weapon: InventoryItem | null): number {
  if (!weapon) return 0;
  const def = ITEMS_CATALOG[weapon.itemId];
  const baseBonus = def?.atkBonus ?? 0;
  const enhanceBonus = (weapon.enhanceLevel ?? 0) * COMBAT_CONFIG.enhanceAtkBonusPerLevel;
  const coatingBonus = (weapon.coatingCombatsLeft ?? 0) > 0 ? (weapon.coatingAtkBonus ?? 0) : 0;
  return baseBonus + enhanceBonus + coatingBonus;
}

/**
 * 判断背包内是否持有剩余长度 >50% 的甘蔗（战斗每回合额外攻击一次）
 */
export function hasActiveSugarcaneBonus(state: GameState): boolean {
  return state.inventory.some(item => sugarcaneStatus(item).active);
}

export function sugarcaneStatus(item: InventoryItem) {
  const max = item.maxCharges ?? STATUS_CONFIG.sugarcaneMaxUses;
  const current = item.charges ?? max;
  const ratio = max > 0 ? current / max : 0;
  const active = item.itemId === 'sugarcane' && item.quantity > 0 && ratio > COMBAT_CONFIG.sugarcaneMinLengthRatioExclusive;
  return { max, current, ratio, active };
}

/**
 * 判断剧毒孢子能力是否生效（兼容直接布尔标记与跨代遗体继承的遗物实例）
 */
export function hasActiveToxicSpore(state: GameState): boolean {
  return (
    state.hasToxicSpore ||
    state.inventory.some((item) => item.itemId === 'toxic_spore_gland' && item.quantity > 0)
  );
}

/** 逝者之书被动护佑：削弱敌方反击理智侵蚀并减免暗裔/怨灵首领反击伤害 */
function hasObituarySlip(state: GameState): boolean {
  return state.inventory.some((item) => item.itemId === 'obituary_slip' && item.quantity > 0);
}

export interface AttackDamagePreview {
  canAttack: boolean;
  disabledReason?: LocalizedText;
  rawStaminaCost: number;
  staminaCost: number;
  staminaGain: number;
  satietyCost: number;
  baseCombat: number;
  weaponAtk: number;
  buffMultiplier: number;
  satietyMultiplier: number;
  empowerBonus: number;
  hunterBladeHeavyBonus: number;
  hunterBladeDurabilityFallback: boolean;
  weaponDurabilityCost: number;
  skeletonGuardReduction: number;
  bypassesSkeletonGuard: boolean;
  /** V0.4.0 武器特效平加伤害（含 Phase 2 Batch 2 与终局武器特效） */
  weaponSpecialBonus: number;
  weaponSpecialLabel?: LocalizedText;
  /** V0.4.0 Phase 2 Batch 2 西瓜虫偶数回合缩壳普攻减半向上取整 */
  pillbugShellHalved: boolean;
  /** V0.4.0 渡鸦化羽闪避：本次普攻伤害减半向上取整 */
  ravenDodgeHalved: boolean;
  finalDamage: number;
  sugarcaneExtraDamage: number;
  totalDamage: number;
  baseScaledDamage: number;
  caneScaledDamage: number;
  isArmed: boolean;
  isCursedBlade: boolean;
}

/**
 * 物理战斗核心公式：
 * 结算伤害 =（初始战斗力 + 武器战斗力）× 增益倍率 × 饱食度倍率 + 强力/猎刃重斩/武器词条加成 - 骷髅首击格挡（西瓜虫偶数回合减半向上取整）
 * 甘蔗额外攻击基础伤害为 6，享受初始战斗力与所有适用倍率。
 */
export function computePhysicalDamagePreview(state: GameState): AttackDamagePreview {
  const weapon = getEquippedWeapon(state);
  const weaponAtk = getWeaponAtkBonus(weapon);
  const isArmed = weapon !== null;
  const isCursedBlade = weapon?.itemId === 'cursed_blade';
  const free = isCursedBlade || isSoloShadowMeld(state);
  const rawCost = free ? 0 : COMBAT_CONFIG.attackStaminaCost;
  const cost = computeEffectiveStaminaCost(state, rawCost);
  const inverted = state.flowerLanguage.inversionActionsLeft > 0;
  const disabledReason = actionStaminaError(state, rawCost);

  let buffMultiplier = 1.0;
  if (state.flowerLanguage.permanent.includes('slaughter')) {
    buffMultiplier *= STATUS_CONFIG.demonFlowerAtkMultiplier;
  }
  if (state.modifiers.some((m) => m.id === 'potion_bloodhound')) {
    buffMultiplier *= POTION_RULES.bloodhoundAtkMultiplier;
  }

  const satietyMultiplier = getSatietyMultiplier(state.satiety).multiplier;
  const baseScaledDamage = Math.max(
    1,
    Math.round((state.baseCombat + weaponAtk) * buffMultiplier * satietyMultiplier)
  );

  // 强力法术：本场接下来 3 次普攻各 +5（平加于普攻结算）
  const empowerBonus =
    (state.combat?.empowerStrikesLeft ?? 0) > 0 ? COMBAT_CONFIG.empowerBonusDamage : 0;

  // 猎刃：按实例追踪本场命中次数，每第三击重斩 +5 且额外耗 1 耐久；耐久不足 2 时退回普通攻击
  let hunterBladeHeavyBonus = 0;
  let hunterBladeDurabilityFallback = false;
  let weaponDurabilityCost = weapon ? 1 : 0;
  const prevHits = weapon && state.combat
    ? (state.combat.weaponHitCountsByInstanceId?.[weapon.instanceId] ?? 0)
    : 0;
  if (weapon && weapon.itemId === 'hunter_blade' && state.combat) {
    const nextHitIndex = prevHits + 1;
    if (nextHitIndex % COMBAT_CONFIG.hunterBladeHeavyInterval === 0) {
      const requiredDurability = 1 + COMBAT_CONFIG.hunterBladeHeavyExtraDurability;
      if ((weapon.durability ?? 0) >= requiredDurability) {
        hunterBladeHeavyBonus = COMBAT_CONFIG.hunterBladeHeavyBonusDamage;
        weaponDurabilityCost = requiredDurability;
      } else {
        hunterBladeDurabilityFallback = true;
      }
    }
  }

  // Batch 2 & 终局武器特效加成（按实例首击/连击或条件触发，预览与结算同源）
  let weaponSpecialBonus = 0;
  let weaponSpecialLabel: LocalizedText | undefined;
  if (weapon && state.combat) {
    if (weapon.itemId === 'grim_bone_club' && prevHits === 0) {
      weaponSpecialBonus = COMBAT_CONFIG.grimBoneClubFirstHitBonus;
      weaponSpecialLabel = { zh: '骇人骨棒首击+3', en: 'Grim Club 1st Hit +3' };
    } else if (weapon.itemId === 'scalpel' && state.combat.enemyHp === state.combat.enemyMaxHp) {
      weaponSpecialBonus = COMBAT_CONFIG.scalpelFullHpBonus;
      weaponSpecialLabel = { zh: '手术刀满血+3', en: 'Scalpel Full HP +3' };
    } else if (weapon.itemId === 'weeping_blood' && state.hp * 3 < state.maxHp) {
      weaponSpecialBonus = COMBAT_CONFIG.weepingBloodLowHpBonus;
      weaponSpecialLabel = { zh: '泣血残血+3', en: 'Weeping Blood +3' };
    } else if (
      weapon.itemId === 'dark_ritual_bayonet' &&
      state.sanity < RESOURCE_CONFIG.lowSanityThreshold
    ) {
      weaponSpecialBonus = COMBAT_CONFIG.darkRitualBayonetLowSanityBonus;
      weaponSpecialLabel = { zh: '暗仪刺刀低理智+3', en: 'Dark Bayonet +3' };
    } else if (weapon.itemId === 'ebony_club' && (prevHits + 1) % 2 === 0) {
      weaponSpecialBonus = COMBAT_CONFIG.ebonyClubCrushBonus;
      weaponSpecialLabel = { zh: '乌木棒震击+4', en: 'Ebony Crush +4' };
    } else if (weapon.itemId === 'antler_warblade' && prevHits === 0) {
      weaponSpecialBonus = COMBAT_CONFIG.antlerWarbladeFirstHitBonus;
      weaponSpecialLabel = { zh: '鹿角战刃首击+6', en: 'Antler Warblade 1st Hit +6' };
    } else if (
      weapon.itemId === 'soul_scourge' &&
      state.sanity < COMBAT_CONFIG.soulScourgeLowSanityThreshold
    ) {
      weaponSpecialBonus = COMBAT_CONFIG.soulScourgeLowSanityBonus;
      weaponSpecialLabel = { zh: '魂鞭低理智+5', en: 'Soul Scourge +5' };
    } else if (weapon.itemId === 'mantis_twin_blades' && (prevHits + 1) % 2 === 0) {
      weaponSpecialBonus = COMBAT_CONFIG.mantisTwinBladesFollowupBonus;
      weaponSpecialLabel = { zh: '镰臂双刃连斩+6', en: 'Mantis Twin Flurry +6' };
    }
  }

  const preGuardDamage = baseScaledDamage + empowerBonus + hunterBladeHeavyBonus + weaponSpecialBonus;

  // 骷髅剑士：首个普攻伤害减 3，最低 1；骨刺无视骷髅首击减伤
  let skeletonGuardReduction = 0;
  let bypassesSkeletonGuard = false;
  let finalDamage = preGuardDamage;
  if (
    state.combat?.enemyId === 'skeleton_swordsman' &&
    !state.combat.enemyFirstPhysicalGuardUsed
  ) {
    if (weapon?.itemId === 'bone_spike') {
      bypassesSkeletonGuard = true;
    } else {
      finalDamage = Math.max(1, preGuardDamage - COMBAT_CONFIG.skeletonFirstHitDamageReduction);
      skeletonGuardReduction = preGuardDamage - finalDamage;
    }
  }

  // 西瓜虫：偶数回合缩壳，普攻伤害减半向上取整
  let pillbugShellHalved = false;
  if (state.combat?.enemyId === 'pillbug' && state.combat.round % 2 === 0) {
    finalDamage = Math.max(1, Math.ceil(finalDamage / 2));
    pillbugShellHalved = true;
  }

  // 渡鸦化羽闪避：下一次普攻伤害减半向上取整（法术不受影响）
  let ravenDodgeHalved = false;
  if (state.combat?.enemyId === 'boss_raven' && state.combat.ravenDodgeNextPhysical) {
    finalDamage = Math.max(1, Math.ceil(finalDamage / 2));
    ravenDodgeHalved = true;
  }

  let sugarcaneExtraDamage = hasActiveSugarcaneBonus(state)
    ? Math.max(
        1,
        Math.round(
          (state.baseCombat + COMBAT_CONFIG.sugarcaneBonusBaseDamage) *
            buffMultiplier *
            satietyMultiplier
        )
      )
    : 0;
  const caneScaledDamage = sugarcaneExtraDamage;
  if ((pillbugShellHalved || ravenDodgeHalved) && sugarcaneExtraDamage > 0) {
    sugarcaneExtraDamage = Math.max(1, Math.ceil(sugarcaneExtraDamage / 2));
  }

  return {
    canAttack: canAct(state) && !!state.combat && !disabledReason,
    disabledReason,
    rawStaminaCost: rawCost,
    staminaCost: inverted ? 0 : cost,
    staminaGain: inverted ? Math.min(cost, state.maxStamina - state.stamina) : 0,
    satietyCost: free ? 0 : COMBAT_CONFIG.attackSatietyCost,
    baseCombat: state.baseCombat,
    weaponAtk,
    buffMultiplier,
    satietyMultiplier,
    empowerBonus,
    hunterBladeHeavyBonus,
    hunterBladeDurabilityFallback,
    weaponDurabilityCost,
    skeletonGuardReduction,
    bypassesSkeletonGuard,
    weaponSpecialBonus,
    weaponSpecialLabel,
    pillbugShellHalved,
    ravenDodgeHalved,
    finalDamage,
    sugarcaneExtraDamage,
    baseScaledDamage,
    caneScaledDamage,
    totalDamage: finalDamage + (state.combat && state.combat.enemyHp <= finalDamage ? 0 : sugarcaneExtraDamage),
    isArmed,
    isCursedBlade,
  };
}

/** 计算战斗施法实际法力消耗（独行融入暗影每场战斗首次施法免蓝，后续恢复正常消耗）。 */
export function getEffectiveCombatSpellManaCost(
  state: GameState,
  spell: SpellDefinition
): number {
  const combat = state.combat;
  // Batch 1/2 已免蓝的存档可能没有 hasCastSpell，仍须视为本场已施法。
  if (combat && isSoloShadowMeld(state) &&
      (combat.hasCastSpell === undefined || combat.hasCastSpell === false) &&
      (combat.shadowMeldFreeSpellUsed === undefined || combat.shadowMeldFreeSpellUsed === false)) {
    return 0;
  }
  return spell.manaCost;
}

/** Direct spell damage uses Sanity before casting. Multi-hit spells use their own per-hit definition. */
export function previewDirectSpellDamage(preCastSanity: number, spell: SpellDefinition) {
  const lowSanBonus = spell.lowSanityBonusDamage && preCastSanity < spell.lowSanityBonusDamage.threshold
    ? spell.lowSanityBonusDamage.bonus : 0;
  return { lowSanBonus, totalSpellDamage: (spell.baseDamage ?? 0) + lowSanBonus };
}

/** 战斗法术先按月露折算，之后再由通用理智规则处理振奋、呼唤、同行与上下限。 */
export function combatSpellSanityDelta(state: GameState, spell: SpellDefinition): number {
  const delta = spell.sanityDeltaOnCast;
  return delta < 0 && state.modifiers.some(m => m.id === 'potion_moon_dew')
    ? -Math.ceil(-delta / 2) : delta;
}

/** 施法、按钮与终局检查共用同一组门槛。 */
export function combatSpellAvailability(state: GameState, spellId: SpellId) {
  const spell = SPELLS_CATALOG[spellId];
  const sanityBlocked = spell?.maxSanityRequirement !== undefined &&
    state.sanity >= spell.maxSanityRequirement;
  const onceUsedBlocked = Boolean(
    spell?.oncePerCombat && state.combat?.usedOncePerCombatSpellIds?.includes(spellId)
  );
  const weaponBlocked = Boolean(spell?.requiresUsableWeapon && !getEquippedWeapon(state));
  const noHealEffectBlocked = Boolean(
    spell?.rejectIfFullHpAndNoBleed && state.hp >= state.maxHp && !state.statuses.bleeding
  );
  const manaCost = spell ? getEffectiveCombatSpellManaCost(state, spell) : 0;
  const canCast =
    canAct(state) &&
    !!state.combat &&
    !!spell?.usableInCombat &&
    state.knownSpells.includes(spellId) &&
    state.mana >= manaCost &&
    !sanityBlocked &&
    !onceUsedBlocked &&
    !weaponBlocked &&
    !noHealEffectBlocked;
  return { canCast, sanityBlocked };
}

/** 战斗面板展示不可施放法术的双语原因（与 combatSpellAvailability 共用同一组门槛）。 */
export function getCombatSpellDisabledReason(
  state: GameState,
  spellId: SpellId
): LocalizedText | undefined {
  const spell = SPELLS_CATALOG[spellId];
  if (!spell) return undefined;
  if (!spell.usableInCombat) return { zh: '仅可在战斗外施放', en: 'Only usable outside combat' };
  const { canCast, sanityBlocked } = combatSpellAvailability(state, spellId);
  if (canCast) return undefined;
  if (sanityBlocked) {
    return {
      zh: `需理智 < ${spell.maxSanityRequirement}`,
      en: `Need Sanity < ${spell.maxSanityRequirement}`,
    };
  }
  if (spell.oncePerCombat && state.combat?.usedOncePerCombatSpellIds?.includes(spellId)) {
    return { zh: '本场战斗已使用过（每战限一次）', en: 'Already used (once per combat)' };
  }
  if (spell.requiresUsableWeapon && !getEquippedWeapon(state)) {
    return { zh: '需装备可用武器方可施放', en: 'Requires an equipped usable weapon' };
  }
  if (spell.rejectIfFullHpAndNoBleed && state.hp >= state.maxHp && !state.statuses.bleeding) {
    return { zh: '满血且无流血，无需施放', en: 'Full HP and not Bleeding' };
  }
  const manaCost = getEffectiveCombatSpellManaCost(state, spell);
  if (state.mana < manaCost) {
    return { zh: `法力不足（需要 ${manaCost}）`, en: `Need ${manaCost} Mana` };
  }
  return undefined;
}

export function computeRetreatPreview(state: GameState) {
  const rawCost = COMBAT_CONFIG.retreatStaminaCost;
  const disabledReason = !state.combat?.escapeAllowed
    ? { zh: '本场战斗无法撤退', en: 'Cannot retreat from this battle' }
    : actionStaminaError(state, rawCost);
  const cost = computeEffectiveStaminaCost(state, rawCost);
  const staminaDelta = state.flowerLanguage.inversionActionsLeft > 0
    ? Math.min(cost, state.maxStamina - state.stamina) : -cost;
  return { canRetreat: canAct(state) && !disabledReason, disabledReason, staminaDelta };
}

/**
 * 生成战斗状态（受荒野呼唤强度倍率、紫罗兰鬼魅免疫、恶魔花虐杀影响）
 */
export function createCombatState(
  enemyId: string,
  state: GameState,
  options?: {
    initiatedByPlayerAssault?: boolean;
    combatVictoryRewards?: CombatState['combatVictoryRewards'];
  }
): {
  nextState: GameState;
  combat: CombatState;
} {
  const enemy = ENEMIES_CATALOG[enemyId] ?? ENEMIES_CATALOG.snow_wolf;
  const callScale = 1 + state.wildsCall * WILDS_CALL_CONFIG.enemyScalePerPoint;
  const scaledHp = Math.max(8, Math.round(enemy.baseHp * callScale));
  const scaledAtk = Math.max(2, Math.round(enemy.baseAtk * callScale));

  let immune = false;
  const nextFlowerLang = {
    ...state.flowerLanguage,
    oneShot: { ...state.flowerLanguage.oneShot },
  };
  if (nextFlowerLang.oneShot.immuneNextCombatDamage) {
    immune = true;
    nextFlowerLang.oneShot.immuneNextCombatDamage = false;
  }

  const hasSlaughter = state.flowerLanguage.permanent.includes('slaughter');
  let nextSanity = state.sanity;
  const logs: LocalizedText[] = [
    {
      zh: `遭遇【${enemy.name.zh}】（生命 ${scaledHp} / 攻击 ${scaledAtk}）！`,
      en: `Encountered [${enemy.name.en}] (HP ${scaledHp} / ATK ${scaledAtk})!`,
    },
  ];

  // 敌方特技战报预告（Phase 2 规则：每个敌方特技须提前在战报预告，致死后不行动）
  if (enemy.id === 'bird_flock') {
    logs.push({
      zh: `【敌方特技预告】${enemy.name.zh}正盯紧你的干粮：首次反击将额外啄夺 ${COMBAT_CONFIG.birdFlockFirstCounterSatietyLoss} 点饱食！`,
      en: `[Enemy Telegraph] ${enemy.name.en} eyes your pack: its first counterattack will snatch -${COMBAT_CONFIG.birdFlockFirstCounterSatietyLoss} Satiety!`,
    });
  } else if (enemy.id === 'skeleton_swordsman') {
    logs.push({
      zh: `【敌方特技预告】${enemy.name.zh}横盾戒备：首个普攻伤害 -${COMBAT_CONFIG.skeletonFirstHitDamageReduction}（最低 1，法术与骨刺可绕过）。`,
      en: `[Enemy Telegraph] ${enemy.name.en} raises its shield: your first physical strike deals -${COMBAT_CONFIG.skeletonFirstHitDamageReduction} damage (min 1; spells & Bone Spike bypass).`,
    });
  } else if (enemy.id === 'bloodhound') {
    logs.push({
      zh: `【敌方特技预告】${enemy.name.zh}龇露血牙：第 2 次反击将撕裂伤口施加「流血」（每场至多触发 1 次）。`,
      en: `[Enemy Telegraph] ${enemy.name.en} bares crimson fangs: its 2nd counterattack will inflict [Bleeding] (once per combat).`,
    });
  } else if (enemy.id === 'thorn_bush') {
    logs.push({
      zh: `【敌方特技预告】${enemy.name.zh}满布毒刺：近战每次命中将反伤 ${COMBAT_CONFIG.thornBushMeleeThornsDamage} 点生命（致死一击或装备荆鞭可免反伤）。`,
      en: `[Enemy Telegraph] ${enemy.name.en} bristles with thorns: each non-lethal melee hit reflects ${COMBAT_CONFIG.thornBushMeleeThornsDamage} damage (prevented by lethal blow or Thorn Whip).`,
    });
  } else if (enemy.id === 'monkey') {
    logs.push({
      zh: `【敌方特技预告】${enemy.name.zh}贼眼紧盯你的钱袋：首次反击将藏起至多 ${COMBAT_CONFIG.monkeyFirstCounterStealGold} 金（不透支；胜利归还，撤退损失）。`,
      en: `[Enemy Telegraph] ${enemy.name.en} eyes your pouch: its first counterattack stashes up to ${COMBAT_CONFIG.monkeyFirstCounterStealGold} Gold (returned on win, lost on retreat).`,
    });
  } else if (enemy.id === 'darkkin_imp') {
    logs.push({
      zh: `【敌方特技预告】${enemy.name.zh}（暗裔无视常规防御，不穿透鬼魅/影子/屏障/乏力）：每次反击额外令你损失 ${COMBAT_CONFIG.darkkinImpCounterSanityLoss} 理智！`,
      en: `[Enemy Telegraph] ${enemy.name.en} (pierces standard defense, respects Phantom/Shadow/Barrier/Weaken): each counter drains -${COMBAT_CONFIG.darkkinImpCounterSanityLoss} Sanity!`,
    });
  } else if (enemy.id === 'darkkin_blade_fiend') {
    logs.push({
      zh: `【敌方特技预告】${enemy.name.zh}（暗裔无视常规防御，不穿透鬼魅/影子/屏障/乏力）：每逢第 3 次反击额外斩落 ${COMBAT_CONFIG.darkkinBladeFiendEvery3rdSanityLoss} 理智！`,
      en: `[Enemy Telegraph] ${enemy.name.en} (pierces standard defense, respects Phantom/Shadow/Barrier/Weaken): every 3rd counter drains -${COMBAT_CONFIG.darkkinBladeFiendEvery3rdSanityLoss} Sanity!`,
    });
  } else if (enemy.id === 'pillbug') {
    logs.push({
      zh: `【敌方特技预告】${enemy.name.zh}在偶数回合（第 2、4、6… 回合）蜷缩硬壳：普攻伤害减半（向上取整），法术不受影响。`,
      en: `[Enemy Telegraph] ${enemy.name.en} curls into its shell on even rounds: physical strikes deal half damage (rounded up); spells bypass.`,
    });
  } else if (enemy.id === 'boar_king') {
    logs.push({
      zh: `【敌方特技预告】${enemy.name.zh}首次跌至半血及以下时狂暴蓄力：下一次反击基础攻击 +${COMBAT_CONFIG.boarKingEnrageCounterAtkBonus}！`,
      en: `[Enemy Telegraph] ${enemy.name.en} enrages the first time it drops to half HP or below: its next counter gains +${COMBAT_CONFIG.boarKingEnrageCounterAtkBonus} base ATK!`,
    });
  } else if (enemy.id === 'snow_king') {
    logs.push({
      zh: `【敌方特技预告】${enemy.name.zh}寒潮缠身：每第 3 次反击将额外抽干 ${COMBAT_CONFIG.snowKingEvery3rdStaminaLoss} 点体力！`,
      en: `[Enemy Telegraph] ${enemy.name.en} radiates glacial chill: every 3rd counter drains an extra ${COMBAT_CONFIG.snowKingEvery3rdStaminaLoss} Stamina!`,
    });
  } else if (enemy.id === 'mantis_god') {
    logs.push({
      zh: `【敌方特技预告】${enemy.name.zh}双镰交叉蓄势：每第 2 次反击将撕裂伤口施加「流血」（可用乏力/屏障/影子或霜冻压制）！`,
      en: `[Enemy Telegraph] ${enemy.name.en} crosses twin scythes: every 2nd counter inflicts [Bleeding] (counter with Weaken/Barrier/Shadow/Freeze)!`,
    });
  } else if (enemy.id === 'omniscience_skull') {
    logs.push({
      zh: `【敌方特技预告】${enemy.name.zh}低声诵念：每次反击侵蚀 ${COMBAT_CONFIG.omniscienceSkullSanityDrain} 理智；若你理智 < ${COMBAT_CONFIG.omniscienceSkullSafeSanityThreshold}，触发「裂魂」攻击 +${COMBAT_CONFIG.omniscienceSkullSoulShearBonus}！`,
      en: `[Enemy Telegraph] ${enemy.name.en} chants: every counter drains -${COMBAT_CONFIG.omniscienceSkullSanityDrain} Sanity; if your Sanity < ${COMBAT_CONFIG.omniscienceSkullSafeSanityThreshold}, Soul Shear adds +${COMBAT_CONFIG.omniscienceSkullSoulShearBonus} ATK!`,
    });
  } else if (enemy.id === 'boss_raven') {
    logs.push({
      zh: `【敌方特技预告】${enemy.name.zh}（暗裔无视常规防御）：奇数反击掠夺 ${COMBAT_CONFIG.ravenOddCounterSatietyLoss} 饱食与 ${COMBAT_CONFIG.ravenOddCounterSanityLoss} 理智，偶数反击化羽闪避令你下次普攻伤害减半（法术不受影响）！`,
      en: `[Enemy Telegraph] ${enemy.name.en} (Darkkin defense pierce): odd counters drain -${COMBAT_CONFIG.ravenOddCounterSatietyLoss} Satiety & -${COMBAT_CONFIG.ravenOddCounterSanityLoss} Sanity; even counters halve your next physical strike (spells bypass)!`,
    });
  } else if (enemy.id === 'boss_treant') {
    logs.push({
      zh: `【敌方特技预告】${enemy.name.zh}扎根再生：每次反击后若本回合未被火焰命中将再生 +${COMBAT_CONFIG.treantRegenPerCounter} 生命（用余烬箭/龙吟四海/余烬之刃可阻断）！`,
      en: `[Enemy Telegraph] ${enemy.name.en} regenerates +${COMBAT_CONFIG.treantRegenPerCounter} HP after each counter unless hit by fire this round (Ember Bolt / Dragon Roar / Ember Blade blocks)!`,
    });
  } else if (enemy.id === 'boss_shadow_lord') {
    logs.push({
      zh: `【敌方特技预告】${enemy.name.zh}（暗裔无视常规防御）：每次反击侵蚀 ${COMBAT_CONFIG.shadowLordCounterSanityLoss} 理智；当你理智 < ${COMBAT_CONFIG.shadowLordLowSanityThreshold} 时攻击额外 +${COMBAT_CONFIG.shadowLordLowSanityAtkBonus}！`,
      en: `[Enemy Telegraph] ${enemy.name.en} (Darkkin defense pierce): every counter drains -${COMBAT_CONFIG.shadowLordCounterSanityLoss} Sanity; gains +${COMBAT_CONFIG.shadowLordLowSanityAtkBonus} ATK while your Sanity < ${COMBAT_CONFIG.shadowLordLowSanityThreshold}!`,
    });
  } else if (enemy.id === 'boss_wilds_heart_form1') {
    logs.push({
      zh: `【敌方特技预告】${enemy.name.zh}（壳缚圣心）：每第 2 次反击释放低语潮汐，额外抽干 ${COMBAT_CONFIG.wildsHeartForm1StaminaDrain} 体力与 ${COMBAT_CONFIG.wildsHeartForm1SanityDrain} 理智；击破外壳后将苏醒为第二形态！`,
      en: `[Enemy Telegraph] ${enemy.name.en} (Phase I): every 2nd counter unleashes Whisper Tide (-${COMBAT_CONFIG.wildsHeartForm1StaminaDrain} Stamina, -${COMBAT_CONFIG.wildsHeartForm1SanityDrain} Sanity); shattering its shell awakens Phase II!`,
    });
  } else if (enemy.id === 'boss_wilds_heart_form2') {
    logs.push({
      zh: `【敌方特技预告】${enemy.name.zh}（暗裔无视常规防御）：每次反击侵蚀 ${COMBAT_CONFIG.wildsHeartForm2SanityDrain} 理智，每第 2 次反击再生 +${COMBAT_CONFIG.wildsHeartForm2RegenPerCounter} 生命（火焰、「生命」圣刃或「龙吟四海」可阻断）！`,
      en: `[Enemy Telegraph] ${enemy.name.en} (Phase II, Darkkin defense pierce): every counter drains -${COMBAT_CONFIG.wildsHeartForm2SanityDrain} Sanity and every 2nd counter heals +${COMBAT_CONFIG.wildsHeartForm2RegenPerCounter} HP unless seared by fire, [Life], or [Dragon Roar]!`,
    });
  }

  if (immune) {
    logs.push({
      zh: '花语【鬼魅】生效：本场战斗免疫所有敌人伤害！',
      en: 'Flower Language [Phantom]: Immune to all damage this combat!',
    });
  }
  if (hasSlaughter && state.statuses.invigoratedSanityGuardActions <= 0) {
    nextSanity = Math.max(0, nextSanity - STATUS_CONFIG.demonFlowerSanityLossPerCombat);
    logs.push({
      zh: `花语【虐杀】灼烧神智：理智 -${STATUS_CONFIG.demonFlowerSanityLossPerCombat}。`,
      en: `Flower Language [Slaughter]: -${STATUS_CONFIG.demonFlowerSanityLossPerCombat} Sanity.`,
    });
  }

  const combat: CombatState = {
    enemyId: enemy.id,
    enemyName: enemy.name,
    enemyHp: scaledHp,
    enemyMaxHp: scaledHp,
    enemyAtk: scaledAtk,
    enemyRace: enemy.race,
    enemyFaction: enemy.faction,
    npcId: enemy.npcId,
    isUniqueNpc: enemy.isUniqueNpc,
    isBoss: enemy.isBoss,
    round: 1,
    enemyFrozenTurns: 0,
    enemyPoisonTurns: 0,
    immuneAllDamageThisCombat: immune,
    demonFlowerApplied: hasSlaughter,
    escapeAllowed: enemy.escapeAllowed,
    ...(options?.initiatedByPlayerAssault === true ? { initiatedByPlayerAssault: true } : {}),
    hasCastSpell: false,
    shadowMeldFreeSpellUsed: false,
    medicineUsedThisRound: false,
    bloodhoundHealTriggeredThisRound: false,
    usedCoatedWeaponThisCombat: false,
    coatedWeaponInstanceIdsThisCombat: [],
    enemyCounterCount: 0,
    enemySpecialTriggered: false,
    enemyFirstPhysicalGuardUsed: false,
    enemyWeakenedCountersLeft: 0,
    enemyWeakenedReduction: 0,
    empowerStrikesLeft: 0,
    barrierRemaining: 0,
    enemyBurnedThisRound: false,
    ravenDodgeNextPhysical: false,
    ...(options?.combatVictoryRewards ? { combatVictoryRewards: options.combatVictoryRewards } : {}),
    weaponHitCountsByInstanceId: {},
    monkeyStolenGold: 0,
    boarKingEnrageTriggered: false,
    boarKingNextCounterBonus: 0,
    shadowDodgePending: false,
    enemySkipCounterThisRound: false,
    usedOncePerCombatSpellIds: [],
    logs,
  };

  return {
    nextState: {
      ...state,
      sanity: nextSanity,
      flowerLanguage: nextFlowerLang,
      combat,
    },
    combat,
  };
}

/**
 * 计算玩家实际受到的敌人反击伤害（含空手风险、武器减伤、护林骨符、庇护/脆弱、暗裔无视防御与鬼魅免疫）
 * 暗裔系（ignoresDefense=true）穿透护林骨符、庇护、铁皮、霜髓寒抗与持械 0.85 减伤，
 * 但绝不绕过鬼魅完全免疫（0 伤）、影子闪避、乏力（削弱敌攻）与屏障（法术护障）。
 */
export function computeIncomingEnemyDamage(
  rawEnemyAtk: number,
  state: GameState,
  combat: CombatState
): number {
  if (combat.immuneAllDamageThisCombat) return 0;

  const isArmed = getEquippedWeapon(state) !== null;
  const ignoresDefense = ENEMIES_CATALOG[combat.enemyId]?.ignoresDefense === true;
  let dmg =
    rawEnemyAtk *
    (isArmed
      ? (ignoresDefense ? 1.0 : COMBAT_CONFIG.armedCounterDamageMultiplier)
      : COMBAT_CONFIG.unarmedCounterDamageMultiplier);

  if (!ignoresDefense) {
    // 护林骨符被动减伤
    const hasWardCharm = state.inventory.some((i) => i.itemId === 'ward_charm' && i.quantity > 0);
    if (hasWardCharm) dmg -= 1;

    // 祝福「庇护」(25%) 与「铁皮药效」(30%) 百分比减伤合计硬上限 50%
    let percentReduction = 0;
    if (state.modifiers.some((m) => m.id === 'ward')) {
      percentReduction += POTION_RULES.wardDamageReduction;
    }
    if (state.modifiers.some((m) => m.id === 'potion_ironskin')) {
      percentReduction += POTION_RULES.ironskinDamageReduction;
    }
    if (percentReduction > 0) {
      const capped = Math.min(POTION_RULES.maxPercentDamageReduction, percentReduction);
      dmg *= 1 - capped;
    }

    // 霜髓药剂：受霜裔敌人或暴雪天气环境反击伤害额外 -2（最低 1 伤）
    if (
      state.modifiers.some((m) => m.id === 'potion_frostmarrow') &&
      (combat.enemyRace === 'frostborn' || state.weather === 'Blizzard')
    ) {
      dmg -= POTION_RULES.frostmarrowColdCounterReduction;
    }
  }

  // 脆弱诅咒属易伤而非防御，始终生效
  if (state.modifiers.some((m) => m.id === 'fragile')) {
    dmg *= BLESSING_CURSE_PARAMS.fragileDamageFactor;
  }

  // 乏力 / 龙吟四海削弱敌人发力而非玩家防御，始终生效（最低 1 伤）
  if ((combat.enemyWeakenedCountersLeft ?? 0) > 0) {
    const reduction = combat.enemyWeakenedReduction && combat.enemyWeakenedReduction > 0
      ? combat.enemyWeakenedReduction
      : COMBAT_CONFIG.weakenCounterReduction;
    dmg -= reduction;
  }

  // 逝者之书被动护佑：面对渡鸦 / 全知头骨 / 暗影领主时反击伤害额外 -1（最低 1 伤）
  if (
    hasObituarySlip(state) &&
    (combat.enemyId === 'boss_raven' ||
      combat.enemyId === 'omniscience_skull' ||
      combat.enemyId === 'boss_shadow_lord')
  ) {
    dmg -= 1;
  }

  return Math.max(POTION_RULES.minIncomingDamage, Math.round(dmg));
}

/** 荒野之心一形态击破后原地切换为第二形态（不消耗额外行动、不反击，保留玩家增益与每战一次记录） */
function transitionWildsHeartToPhase2(combat: CombatState, state: GameState): boolean {
  if (combat.enemyId !== 'boss_wilds_heart_form1' || combat.enemyHp > 0) return false;
  const form2 = ENEMIES_CATALOG.boss_wilds_heart_form2;
  const callScale = 1 + state.wildsCall * WILDS_CALL_CONFIG.enemyScalePerPoint;
  const scaledHp = Math.max(8, Math.round(form2.baseHp * callScale));
  const scaledAtk = Math.max(2, Math.round(form2.baseAtk * callScale));
  combat.enemyId = form2.id;
  combat.enemyName = form2.name;
  combat.enemyHp = scaledHp;
  combat.enemyMaxHp = scaledHp;
  combat.enemyAtk = scaledAtk;
  combat.enemyRace = form2.race;
  combat.enemyFaction = form2.faction;
  combat.isBoss = true;
  combat.escapeAllowed = false;
  combat.enemyCounterCount = 0;
  combat.enemySpecialTriggered = false;
  combat.enemyFrozenTurns = 0;
  combat.enemyPoisonTurns = 0;
  combat.enemyBurnedThisRound = false;
  combat.enemyWeakenedCountersLeft = 0;
  combat.enemyWeakenedReduction = 0;
  combat.enemySkipCounterThisRound = false;
  combat.medicineUsedThisRound = false;
  combat.bloodhoundHealTriggeredThisRound = false;
  combat.round += 1;
  combat.logs.push({
    zh: `【阶段转换】圣心木壳轰然崩裂！原初真核【${form2.name.zh}】（生命 ${scaledHp} / 攻击 ${scaledAtk}）自裂隙深处苏醒！本回合喘息免受反击！`,
    en: `[Phase Shift] The wooden shell shatters! [${form2.name.en}] (HP ${scaledHp} / ATK ${scaledAtk}) awakens from the core—no counterattack on the transition turn!`,
  });
  combat.logs.push({
    zh: `【敌方特技预告】${form2.name.zh}（暗裔无视常规防御）：每次反击侵蚀 ${COMBAT_CONFIG.wildsHeartForm2SanityDrain} 理智，每第 2 次反击再生 +${COMBAT_CONFIG.wildsHeartForm2RegenPerCounter} 生命（火焰、「生命」圣刃或「龙吟四海」可阻断）！`,
    en: `[Enemy Telegraph] ${form2.name.en} (Phase II, Darkkin defense pierce): every counter drains -${COMBAT_CONFIG.wildsHeartForm2SanityDrain} Sanity and every 2nd counter heals +${COMBAT_CONFIG.wildsHeartForm2RegenPerCounter} HP unless seared by fire, [Life], or [Dragon Roar]!`,
  });
  return true;
}

/** 检测野猪王首次跌至半血及以下并预告下一次反击 +3（致死时不触发） */
function checkBoarKingEnrage(combat: CombatState): void {
  if (
    combat.enemyId === 'boar_king' &&
    !combat.boarKingEnrageTriggered &&
    combat.enemyHp > 0 &&
    combat.enemyHp <= Math.floor(combat.enemyMaxHp / 2)
  ) {
    combat.boarKingEnrageTriggered = true;
    combat.boarKingNextCounterBonus = COMBAT_CONFIG.boarKingEnrageCounterAtkBonus;
    combat.logs.push({
      zh: `【敌方特技预告】野猪王首次跌破半血、狂暴咆哮！下一次反击基础攻击 +${COMBAT_CONFIG.boarKingEnrageCounterAtkBonus}！`,
      en: `[Enemy Telegraph] Wild Boar King drops to half HP and enrages! Next counter gains +${COMBAT_CONFIG.boarKingEnrageCounterAtkBonus} base ATK!`,
    });
  }
}

/**
 * 仅递减 combat_round 计时域修饰符（回合推进时调用，不影响 exploration_action / combat_encounter）
 */
function tickCombatRoundModifiers(state: GameState): GameState {
  if (state.modifiers.length === 0) return state;
  const nextModifiers = state.modifiers
    .map((m) =>
      m.durationUnit === 'combat_round'
        ? { ...m, remainingActions: m.remainingActions - 1 }
        : m
    )
    .filter((m) => m.remainingActions > 0);
  return { ...state, modifiers: nextModifiers };
}

/**
 * V0.4.0 唯一战斗出口结算收敛函数（仅在战斗胜利与撤退成功各调用 1 次，死亡/吞噬路径严禁调用）：
 * 1. 递减 combat_round 修饰符 -1（归 0 移除）
 * 2. 原子性递减 combat_encounter 修饰符 -1（归 0 移除）
 * 3. 仅对本场实际普攻过的涂层武器实例（coatedWeaponInstanceIdsThisCombat）各扣减 1 场涂层（归 0 清空涂层加成）
 */
export function settleCombatExitModifiers(state: GameState): GameState {
  const combat = state.combat;
  if (!combat) return state;

  const nextModifiers = state.modifiers
    .map((m) =>
      m.durationUnit === 'combat_round' || m.durationUnit === 'combat_encounter'
        ? { ...m, remainingActions: m.remainingActions - 1 }
        : m
    )
    .filter((m) => m.remainingActions > 0);

  const usedCoatedIds = new Set(combat.coatedWeaponInstanceIdsThisCombat ?? []);
  const nextInventory =
    usedCoatedIds.size === 0
      ? state.inventory
      : state.inventory.map((item) => {
          if (!usedCoatedIds.has(item.instanceId)) return item;
          if ((item.coatingCombatsLeft ?? 0) <= 0) return item;
          const nextLeft = Math.max(0, (item.coatingCombatsLeft ?? 0) - 1);
          return {
            ...item,
            coatingCombatsLeft: nextLeft,
            coatingAtkBonus: nextLeft > 0 ? item.coatingAtkBonus : 0,
          };
        });

  return {
    ...state,
    modifiers: nextModifiers,
    inventory: nextInventory,
  };
}

export interface CombatTurnCallbacks {
  grantItem: (state: GameState, itemId: keyof typeof ITEMS_CATALOG) => GameState;
  applySanityChange: (state: GameState, rawDelta: number) => GameState;
  applyStaminaSpend: (state: GameState, rawCost: number) => GameState;
  recordWorldKill: (
    state: GameState,
    world: WorldHistory,
    params: {
      npcId?: string;
      isUniqueNpc?: boolean;
      race?: CombatState['enemyRace'];
      faction?: CombatState['enemyFaction'];
      initiatedByPlayerAssault?: boolean;
    }
  ) => { state: GameState; world: WorldHistory; auraTriggered: boolean; caravanWantedTriggered?: boolean };
}

/**
 * 结算敌人回合（包括中毒跳血、第 2 回合雪绒花凝霜冻结、流血战斗额外失血与反击）
 */
function resolveEnemyPhase(
  state: GameState,
  combat: CombatState,
  callbacks: CombatTurnCallbacks
): { state: GameState; combat: CombatState; enemyDefeatedByDot: boolean } {
  let nextState = state;
  const nextCombat: CombatState = { ...combat, logs: [...combat.logs] };

  // 1. 敌人身上中毒跳血
  if (nextCombat.enemyPoisonTurns > 0 && nextCombat.enemyHp > 0) {
    nextCombat.enemyHp = Math.max(0, nextCombat.enemyHp - COMBAT_CONFIG.poisonSporeEnemyDot);
    nextCombat.enemyPoisonTurns -= 1;
    nextCombat.logs.push({
      zh: `剧毒孢子发作，${nextCombat.enemyName.zh} 失去 ${COMBAT_CONFIG.poisonSporeEnemyDot} 点生命！`,
      en: `Poison deals ${COMBAT_CONFIG.poisonSporeEnemyDot} damage to ${nextCombat.enemyName.en}!`,
    });
    if (nextCombat.enemyHp <= 0) {
      return { state: nextState, combat: nextCombat, enemyDefeatedByDot: true };
    }
    checkBoarKingEnrage(nextCombat);
  }

  // 2. 花语「凝霜」：每场战斗第 2 回合自动冻结敌人一次使其无法行动
  if (
    nextCombat.round === 2 &&
    nextState.flowerLanguage.permanent.includes('frostbound') &&
    nextCombat.enemyFrozenTurns === 0
  ) {
    nextCombat.enemyFrozenTurns = 1;
    nextCombat.logs.push({
      zh: '花语【凝霜】触发！寒霜锁住敌人四肢，本回合无法行动！',
      en: 'Flower Language [Frostbound] freezes the enemy solid for this round!',
    });
  }

  // 3. 玩家流血状态：战斗中每回合额外失去 3 生命
  if (nextState.statuses.bleeding) {
    nextState = takeDamage(nextState, STATUS_CONFIG.bleedingCombatHpLoss);
    nextCombat.logs.push({
      zh: `伤口撕裂流血，你额外失去 ${STATUS_CONFIG.bleedingCombatHpLoss} 点生命。`,
      en: `Bleeding worsens in combat: -${STATUS_CONFIG.bleedingCombatHpLoss} HP.`,
    });
    if (nextState.hp <= 0) {
      return { state: nextState, combat: nextCombat, enemyDefeatedByDot: false };
    }
  }

  // 4. 敌人行动或跳过冻结/变形/影子闪避回合
  if (nextCombat.enemyFrozenTurns > 0) {
    nextCombat.enemyFrozenTurns -= 1;
    nextCombat.logs.push({
      zh: `${nextCombat.enemyName.zh} 被寒冰冻结，本回合无法反击。`,
      en: `${nextCombat.enemyName.en} is frozen and skips its attack.`,
    });
  } else if (nextCombat.enemySkipCounterThisRound) {
    nextCombat.enemySkipCounterThisRound = false;
    nextCombat.logs.push({
      zh: `【你是猪】咒效发作，${nextCombat.enemyName.zh} 陷入变形慌乱，本回合无法反击！`,
      en: `[You Are Pig] befuddles ${nextCombat.enemyName.en}—it cannot counter this round!`,
    });
  } else if (nextCombat.shadowDodgePending) {
    nextCombat.shadowDodgePending = false;
    const dodgedEnrage = (nextCombat.boarKingNextCounterBonus ?? 0) > 0;
    if (dodgedEnrage) nextCombat.boarKingNextCounterBonus = 0;
    nextCombat.logs.push({
      zh: `【影子】瞬影错身，你完全躲开了 ${nextCombat.enemyName.zh} 的本次反击${dodgedEnrage ? '（顺势化解了野猪王的狂暴蓄力）' : ''}！`,
      en: `[Shadow] slips aside—you completely dodge ${nextCombat.enemyName.en}'s counterattack${dodgedEnrage ? ' (negating its enraged strike)' : ''}!`,
    });
  } else {
    const enrageBonus = nextCombat.boarKingNextCounterBonus ?? 0;
    const skullShearBonus =
      nextCombat.enemyId === 'omniscience_skull' &&
      nextState.sanity < COMBAT_CONFIG.omniscienceSkullSafeSanityThreshold
        ? COMBAT_CONFIG.omniscienceSkullSoulShearBonus
        : 0;
    const shadowLowSanBonus =
      nextCombat.enemyId === 'boss_shadow_lord' &&
      nextState.sanity < COMBAT_CONFIG.shadowLordLowSanityThreshold
        ? COMBAT_CONFIG.shadowLordLowSanityAtkBonus
        : 0;
    const rawCounterAtk = nextCombat.enemyAtk + enrageBonus + skullShearBonus + shadowLowSanBonus;
    if (enrageBonus > 0) {
      nextCombat.boarKingNextCounterBonus = 0;
    }

    const weakenApplied = (nextCombat.enemyWeakenedCountersLeft ?? 0) > 0;
    const activeWeakenReduction = weakenApplied
      ? (nextCombat.enemyWeakenedReduction && nextCombat.enemyWeakenedReduction > 0
          ? nextCombat.enemyWeakenedReduction
          : COMBAT_CONFIG.weakenCounterReduction)
      : 0;
    const preBarrierDamage = computeIncomingEnemyDamage(rawCounterAtk, nextState, nextCombat);
    if (weakenApplied) {
      nextCombat.enemyWeakenedCountersLeft = Math.max(0, (nextCombat.enemyWeakenedCountersLeft ?? 0) - 1);
      if (nextCombat.enemyWeakenedCountersLeft === 0) {
        nextCombat.enemyWeakenedReduction = 0;
      }
    }

    let incoming = preBarrierDamage;
    let barrierAbsorbed = 0;
    // 屏障法术：累计抵挡 12 点反击伤害，按最低 1 伤规则先保留至少 1 点伤害
    if (
      !nextCombat.immuneAllDamageThisCombat &&
      preBarrierDamage > POTION_RULES.minIncomingDamage &&
      (nextCombat.barrierRemaining ?? 0) > 0
    ) {
      barrierAbsorbed = Math.min(
        nextCombat.barrierRemaining!,
        preBarrierDamage - POTION_RULES.minIncomingDamage
      );
      incoming = preBarrierDamage - barrierAbsorbed;
      nextCombat.barrierRemaining = Math.max(0, nextCombat.barrierRemaining! - barrierAbsorbed);
    }

    nextState = takeDamage(nextState, incoming);
    nextCombat.enemyCounterCount = (nextCombat.enemyCounterCount ?? 0) + 1;

    const ignoresDef = ENEMIES_CATALOG[nextCombat.enemyId]?.ignoresDefense === true;
    const pierceNoteZh = ignoresDef && incoming > 0 ? '（暗裔穿透防御）' : '';
    const pierceNoteEn = ignoresDef && incoming > 0 ? ' (Darkkin defense pierce)' : '';
    const enrageNoteZh =
      enrageBonus > 0
        ? `（狂暴+${enrageBonus}）`
        : skullShearBonus > 0
          ? `（裂魂+${skullShearBonus}）`
          : shadowLowSanBonus > 0
            ? `（低理智暗涌+${shadowLowSanBonus}）`
            : '';
    const enrageNoteEn =
      enrageBonus > 0
        ? ` (Enraged +${enrageBonus})`
        : skullShearBonus > 0
          ? ` (Soul Shear +${skullShearBonus})`
          : shadowLowSanBonus > 0
            ? ` (Dark Surge +${shadowLowSanBonus})`
            : '';
    const weakenNoteZh = weakenApplied ? `（削弱减伤 -${activeWeakenReduction}）` : '';
    const weakenNoteEn = weakenApplied ? ` ([Weakened] -${activeWeakenReduction})` : '';
    const barrierNoteZh =
      barrierAbsorbed > 0
        ? `，【屏障】抵挡 ${barrierAbsorbed} 点（剩余 ${nextCombat.barrierRemaining}）`
        : '';
    const barrierNoteEn =
      barrierAbsorbed > 0
        ? `, [Barrier] absorbed ${barrierAbsorbed} (${nextCombat.barrierRemaining} left)`
        : '';

    nextCombat.logs.push({
      zh:
        incoming === 0
          ? `${nextCombat.enemyName.zh} 扑向虚影，【鬼魅】令你未受任何伤害！`
          : `${nextCombat.enemyName.zh} 发起反击${enrageNoteZh}${pierceNoteZh}${weakenNoteZh}${barrierNoteZh}，你受到 ${incoming} 点伤害！`,
      en:
        incoming === 0
          ? `${nextCombat.enemyName.en} strikes air—[Phantom] blocks all damage!`
          : `${nextCombat.enemyName.en} retaliates${enrageNoteEn}${pierceNoteEn}${weakenNoteEn}${barrierNoteEn} for ${incoming} damage!`,
    });

    // 敌方反击附带特技（玩家未致死且未被鬼魅免疫扑空时结算；致死立即截断）
    if (nextState.hp > 0 && !nextCombat.immuneAllDamageThisCombat) {
      if (
        nextCombat.enemyId === 'bird_flock' &&
        nextCombat.enemyCounterCount === 1 &&
        !nextCombat.enemySpecialTriggered
      ) {
        nextCombat.enemySpecialTriggered = true;
        const loss = Math.min(nextState.satiety, COMBAT_CONFIG.birdFlockFirstCounterSatietyLoss);
        nextState = { ...nextState, satiety: Math.max(0, nextState.satiety - COMBAT_CONFIG.birdFlockFirstCounterSatietyLoss) };
        nextCombat.logs.push({
          zh: `【鸟群掠食】首次反击啄夺你的行囊口粮，额外损失 ${loss} 点饱食！`,
          en: `[Flock Plunder] First counterattack snatches rations: -${loss} Satiety!`,
        });
      } else if (
        nextCombat.enemyId === 'bloodhound' &&
        nextCombat.enemyCounterCount === 1 &&
        !nextCombat.enemySpecialTriggered
      ) {
        nextCombat.logs.push({
          zh: '【敌方特技预告】血犬压低前爪蓄力，下一次反击将撕裂伤口施加「流血」！',
          en: '[Enemy Telegraph] Bloodhound crouches low—its next counterattack will inflict [Bleeding]!',
        });
      } else if (
        nextCombat.enemyId === 'bloodhound' &&
        nextCombat.enemyCounterCount === 2 &&
        !nextCombat.enemySpecialTriggered
      ) {
        nextCombat.enemySpecialTriggered = true;
        const alreadyBleeding = nextState.statuses.bleeding;
        if (!alreadyBleeding) {
          nextState = {
            ...nextState,
            statuses: { ...nextState.statuses, bleeding: true },
          };
        }
        nextCombat.logs.push({
          zh: alreadyBleeding
            ? '【血犬撕咬】第二次反击咬开旧伤（流血不重复叠加，本场不再触发）。'
            : '【血犬撕咬】第二次反击撕裂护具，你陷入「流血」状态（本场不再重复施加）！',
          en: alreadyBleeding
            ? '[Bloodhound Rend] 2nd counter reopens wounds (Bleeding already active; will not trigger again).'
            : '[Bloodhound Rend] 2nd counter inflicts [Bleeding] (will not reapply this combat)!',
        });
      } else if (
        nextCombat.enemyId === 'monkey' &&
        nextCombat.enemyCounterCount === 1 &&
        !nextCombat.enemySpecialTriggered
      ) {
        nextCombat.enemySpecialTriggered = true;
        const stolen = Math.min(nextState.gold, COMBAT_CONFIG.monkeyFirstCounterStealGold);
        nextCombat.monkeyStolenGold = stolen;
        if (stolen > 0) {
          nextState = { ...nextState, gold: nextState.gold - stolen };
          nextCombat.logs.push({
            zh: `【野猴顺手牵羊】首次反击藏起了你 ${stolen} 枚金币（击败可追回，撤退则损失）！`,
            en: `[Monkey Snatch] First counter stashes ${stolen} Gold (returned on victory, lost on retreat)!`,
          });
        } else {
          nextCombat.logs.push({
            zh: '【野猴顺手牵羊】猴子翻向你的钱袋，却发现身无分文（不得透支）。',
            en: '[Monkey Snatch] The monkey grabs at an empty pouch (0 Gold stolen).',
          });
        }
      } else if (nextCombat.enemyId === 'darkkin_imp') {
        const beforeSan = nextState.sanity;
        nextState = callbacks.applySanityChange(nextState, -COMBAT_CONFIG.darkkinImpCounterSanityLoss);
        const lostSan = Math.max(0, beforeSan - nextState.sanity);
        nextCombat.logs.push({
          zh: `【暗裔侵蚀】暗裔小鬼的尖啸令你额外损失 ${lostSan} 点理智！`,
          en: `[Darkkin Whisper] Darkkin Imp's shriek drains -${lostSan} Sanity!`,
        });
      } else if (nextCombat.enemyId === 'darkkin_blade_fiend') {
        if (nextCombat.enemyCounterCount % 3 === 2) {
          nextCombat.logs.push({
            zh: `【敌方特技预告】暗裔剑魔黑雾缠刃，下一次反击将额外斩落 ${COMBAT_CONFIG.darkkinBladeFiendEvery3rdSanityLoss} 点理智！`,
            en: `[Enemy Telegraph] Darkkin Blade Fiend charges black mist—its next counter will drain -${COMBAT_CONFIG.darkkinBladeFiendEvery3rdSanityLoss} Sanity!`,
          });
        } else if (nextCombat.enemyCounterCount % 3 === 0) {
          const beforeSan = nextState.sanity;
          nextState = callbacks.applySanityChange(
            nextState,
            -COMBAT_CONFIG.darkkinBladeFiendEvery3rdSanityLoss
          );
          const lostSan = Math.max(0, beforeSan - nextState.sanity);
          nextCombat.logs.push({
            zh: `【暗裔斩魂】暗裔剑魔第三次反击裂开神智，额外损失 ${lostSan} 点理智！`,
            en: `[Darkkin Soul-Cleave] 3rd counter rends your mind: -${lostSan} Sanity!`,
          });
        }
      } else if (nextCombat.enemyId === 'snow_king') {
        if (nextCombat.enemyCounterCount % 3 === 2) {
          nextCombat.logs.push({
            zh: `【敌方特技预告】雪王凝起凛冬寒潮，下一次反击将额外抽干 ${COMBAT_CONFIG.snowKingEvery3rdStaminaLoss} 点体力！`,
            en: `[Enemy Telegraph] Snow King gathers glacial frost—its next counter will drain -${COMBAT_CONFIG.snowKingEvery3rdStaminaLoss} Stamina!`,
          });
        } else if (nextCombat.enemyCounterCount % 3 === 0) {
          const lostSta = Math.min(nextState.stamina, COMBAT_CONFIG.snowKingEvery3rdStaminaLoss);
          nextState = {
            ...nextState,
            stamina: Math.max(0, nextState.stamina - COMBAT_CONFIG.snowKingEvery3rdStaminaLoss),
          };
          nextCombat.logs.push({
            zh: `【雪王霜压】第三次反击寒风刺骨，额外扣除 ${lostSta} 点体力！`,
            en: `[Glacial Crush] Snow King's 3rd counter drains an extra -${lostSta} Stamina!`,
          });
        }
      } else if (nextCombat.enemyId === 'mantis_god') {
        if (nextCombat.enemyCounterCount % 2 === 1) {
          nextCombat.logs.push({
            zh: '【敌方特技预告】镰臂螳螂神双镰交叉蓄势，下一次反击将撕裂护甲施加「流血」！',
            en: '[Enemy Telegraph] Scythe Mantis God raises twin blades—its next counter will inflict [Bleeding]!',
          });
        } else {
          const alreadyBleeding = nextState.statuses.bleeding;
          if (!alreadyBleeding) {
            nextState = { ...nextState, statuses: { ...nextState.statuses, bleeding: true } };
          }
          nextCombat.logs.push({
            zh: alreadyBleeding
              ? '【双镰撕裂】镰臂斩开旧伤（流血不重复叠加）。'
              : '【双镰撕裂】双镰划开动脉，你陷入「流血」状态！',
            en: alreadyBleeding
              ? '[Twin Scythe Rend] reopens wounds (Bleeding already active).'
              : '[Twin Scythe Rend] inflicts [Bleeding]!',
          });
        }
      } else if (nextCombat.enemyId === 'omniscience_skull') {
        const rawSanLoss = hasObituarySlip(nextState)
          ? Math.max(1, COMBAT_CONFIG.omniscienceSkullSanityDrain - 1)
          : COMBAT_CONFIG.omniscienceSkullSanityDrain;
        const beforeSan = nextState.sanity;
        nextState = callbacks.applySanityChange(nextState, -rawSanLoss);
        const lostSan = Math.max(0, beforeSan - nextState.sanity);
        nextCombat.logs.push({
          zh: `【全知低语】头骨诵出禁忌真名，理智 -${lostSan}！`,
          en: `[Omniscient Chant] drains -${lostSan} Sanity!`,
        });
      } else if (nextCombat.enemyId === 'boss_raven') {
        if (nextCombat.enemyCounterCount % 2 === 1) {
          const lostSat = Math.min(nextState.satiety, COMBAT_CONFIG.ravenOddCounterSatietyLoss);
          nextState = { ...nextState, satiety: Math.max(0, nextState.satiety - COMBAT_CONFIG.ravenOddCounterSatietyLoss) };
          const rawSanLoss = hasObituarySlip(nextState)
            ? Math.max(1, COMBAT_CONFIG.ravenOddCounterSanityLoss - 1)
            : COMBAT_CONFIG.ravenOddCounterSanityLoss;
          const beforeSan = nextState.sanity;
          nextState = callbacks.applySanityChange(nextState, -rawSanLoss);
          const lostSan = Math.max(0, beforeSan - nextState.sanity);
          nextCombat.logs.push({
            zh: `【渡鸦掠食】黑羽扑面，掠走 ${lostSat} 饱食并侵蚀 ${lostSan} 理智！`,
            en: `[Raven Plunder] steals -${lostSat} Satiety and -${lostSan} Sanity!`,
          });
        } else {
          nextCombat.ravenDodgeNextPhysical = true;
          nextCombat.logs.push({
            zh: '【敌方特技预告】渡鸦化作漫天黑羽：你的下一次普攻伤害将减半（向上取整），法术不受影响！',
            en: '[Enemy Telegraph] Raven disperses into feathers: your next physical strike deals half damage (spells bypass)!',
          });
        }
      } else if (nextCombat.enemyId === 'boss_treant') {
        if (!nextCombat.enemyBurnedThisRound) {
          const beforeHp = nextCombat.enemyHp;
          nextCombat.enemyHp = Math.min(nextCombat.enemyMaxHp, nextCombat.enemyHp + COMBAT_CONFIG.treantRegenPerCounter);
          const healed = nextCombat.enemyHp - beforeHp;
          if (healed > 0) {
            nextCombat.logs.push({
              zh: `【古树再生】树根汲取腐土生机，古树精恢复了 +${healed} 生命（本回合未被火焰灼烧）！`,
              en: `[Ancient Regen] Treant heals +${healed} HP (not seared by fire this round)!`,
            });
          }
        } else {
          nextCombat.logs.push({
            zh: '【火焰抑止】焦黑的火焰阻断了古树精本回合的再生！',
            en: '[Flame Suppress] Fire seared the bark and blocked Treant regeneration this round!',
          });
        }
      } else if (nextCombat.enemyId === 'boss_shadow_lord') {
        const rawSanLoss = hasObituarySlip(nextState)
          ? Math.max(1, COMBAT_CONFIG.shadowLordCounterSanityLoss - 1)
          : COMBAT_CONFIG.shadowLordCounterSanityLoss;
        const beforeSan = nextState.sanity;
        nextState = callbacks.applySanityChange(nextState, -rawSanLoss);
        const lostSan = Math.max(0, beforeSan - nextState.sanity);
        nextCombat.logs.push({
          zh: `【暗影压迫】深渊寒意渗入脑海，理智 -${lostSan}！`,
          en: `[Shadow Oppression] drains -${lostSan} Sanity!`,
        });
      } else if (nextCombat.enemyId === 'boss_wilds_heart_form1') {
        if (nextCombat.enemyCounterCount % 2 === 1) {
          nextCombat.logs.push({
            zh: `【敌方特技预告】壳缚圣心深处回响低语潮汐，下一次反击将额外抽干 ${COMBAT_CONFIG.wildsHeartForm1StaminaDrain} 体力与 ${COMBAT_CONFIG.wildsHeartForm1SanityDrain} 理智！`,
            en: `[Enemy Telegraph] Heart of the Wilds gathers Whisper Tide—next counter drains -${COMBAT_CONFIG.wildsHeartForm1StaminaDrain} Stamina & -${COMBAT_CONFIG.wildsHeartForm1SanityDrain} Sanity!`,
          });
        } else {
          const lostSta = Math.min(nextState.stamina, COMBAT_CONFIG.wildsHeartForm1StaminaDrain);
          nextState = { ...nextState, stamina: Math.max(0, nextState.stamina - COMBAT_CONFIG.wildsHeartForm1StaminaDrain) };
          const rawSanLoss = hasObituarySlip(nextState)
            ? Math.max(1, COMBAT_CONFIG.wildsHeartForm1SanityDrain - 1)
            : COMBAT_CONFIG.wildsHeartForm1SanityDrain;
          const beforeSan = nextState.sanity;
          nextState = callbacks.applySanityChange(nextState, -rawSanLoss);
          const lostSan = Math.max(0, beforeSan - nextState.sanity);
          nextCombat.logs.push({
            zh: `【低语潮汐】圣心震颤抽干了你 ${lostSta} 体力与 ${lostSan} 理智！`,
            en: `[Whisper Tide] drains -${lostSta} Stamina and -${lostSan} Sanity!`,
          });
        }
      } else if (nextCombat.enemyId === 'boss_wilds_heart_form2') {
        const rawSanLoss = hasObituarySlip(nextState)
          ? Math.max(1, COMBAT_CONFIG.wildsHeartForm2SanityDrain - 1)
          : COMBAT_CONFIG.wildsHeartForm2SanityDrain;
        const beforeSan = nextState.sanity;
        nextState = callbacks.applySanityChange(nextState, -rawSanLoss);
        const lostSan = Math.max(0, beforeSan - nextState.sanity);
        nextCombat.logs.push({
          zh: `【真核侵蚀】原初低语直刺识海，理智 -${lostSan}！`,
          en: `[Primal Erosion] drains -${lostSan} Sanity!`,
        });
        if (nextCombat.enemyCounterCount % 2 === 0) {
          if (!nextCombat.enemyBurnedThisRound) {
            const beforeHp = nextCombat.enemyHp;
            nextCombat.enemyHp = Math.min(nextCombat.enemyMaxHp, nextCombat.enemyHp + COMBAT_CONFIG.wildsHeartForm2RegenPerCounter);
            const healed = nextCombat.enemyHp - beforeHp;
            if (healed > 0) {
              nextCombat.logs.push({
                zh: `【真核脉动】荒野真核汲取地脉再生 +${healed} 生命（火焰或「生命」圣刃可阻断）！`,
                en: `[Primal Pulse] Heart regenerates +${healed} HP (fire or [Life] blocks)!`,
              });
            }
          } else {
            nextCombat.logs.push({
              zh: '【再生抑止】炽焰或圣辉灼烧真核，成功阻断本回合再生！',
              en: '[Regen Suppress] Fire or [Life] seared the Primal Core, blocking regeneration!',
            });
          }
        }
      }
    }
  }

  if (nextState.hp > 0) {
    nextState = tickCombatRoundModifiers(nextState);
    nextCombat.medicineUsedThisRound = false;
    nextCombat.bloodhoundHealTriggeredThisRound = false;
    nextCombat.enemyBurnedThisRound = false;
    nextCombat.enemySkipCounterThisRound = false;
    nextCombat.round += 1;
    if (nextCombat.enemyId === 'pillbug' && nextCombat.round % 2 === 0) {
      nextCombat.logs.push({
        zh: `【敌方特技预告】西瓜虫缩入厚壳！第 ${nextCombat.round} 回合所有普攻伤害减半（向上取整），法术不受影响。`,
        en: `[Enemy Telegraph] Giant Pillbug curls into its shell! Round ${nextCombat.round} physical hits are halved (rounded up).`,
      });
    }
  }
  return { state: nextState, combat: nextCombat, enemyDefeatedByDot: false };
}

export function resolveEnemyTier(enemy: EnemyDefinition): EnemyTier {
  if (enemy.tier) return enemy.tier;
  if (enemy.isBoss || enemy.id.startsWith('boss_')) return 'boss';
  return enemy.isUniqueNpc ? 'unique_npc' : 'normal';
}

function rollEnemyLoot(
  enemy: EnemyDefinition, rng: () => number, pool: ItemId[] | undefined, tierShare = 1
): ItemId | undefined {
  if (!pool?.length) return undefined;
  const tier = resolveEnemyTier(enemy);
  const tierChance = tier === 'normal' ? COMBAT_CONFIG.normalEnemyLootDropChance
    : tier === 'elite' ? COMBAT_CONFIG.eliteEnemyLootDropChance : 1;
  // 两槽分别掷点。新增物品保留混合池中的实际掉率，不占原池的份额。
  const chance = tierChance * tierShare;
  if (chance === 1 || normalizeUnitRoll(rng) < chance) {
    return pickFromPool(pool, rng);
  }
  return undefined;
}

/**
 * 处理击败敌人后的战利品、BOSS 巨鹿唯一掉落、咒刃回理智及杀戮气息结算
 */
function finalizeCombatVictory(
  state: GameState,
  world: WorldHistory,
  combat: CombatState,
  callbacks: CombatTurnCallbacks,
  rng: () => number,
  killingWeaponId?: ItemId
): { state: GameState; world: WorldHistory; summaryNarrative: LocalizedText } {
  const enemy = ENEMIES_CATALOG[combat.enemyId];
  let nextState = state;
  let nextWorld = world;
  const droppedNamesZh: string[] = [];
  const droppedNamesEn: string[] = [];

  // 金币奖励 + 追回猴子本场藏起的金币
  const goldGain = enemy?.goldReward ?? 10;
  const recoveredGold = Math.max(0, combat.monkeyStolenGold ?? 0);
  nextState = { ...nextState, gold: nextState.gold + goldGain + recoveredGold };

  // 必掉物品（如 BOSS 巨鹿唯一掉落 elk_meat）
  if (enemy?.guaranteedDrop) {
    nextState = callbacks.grantItem(nextState, enemy.guaranteedDrop);
    const def = ITEMS_CATALOG[enemy.guaranteedDrop];
    droppedNamesZh.push(def.name.zh);
    droppedNamesEn.push(def.name.en);
  }
  // V0.4.0 方案 A：首次击败荒野巨鹿（boss_giant_elk）与 elk_meat 并行保底掉落 1 件巨鹿角并写入防重复世界标记
  if (
    combat.enemyId === 'boss_giant_elk' &&
    !nextWorld.worldFlags.includes(GIANT_ELK_FIRST_ANTLER_WORLD_FLAG)
  ) {
    nextState = callbacks.grantItem(nextState, 'giant_elk_antler');
    const antlerDef = ITEMS_CATALOG.giant_elk_antler;
    droppedNamesZh.push(antlerDef.name.zh);
    droppedNamesEn.push(antlerDef.name.en);
    nextWorld = {
      ...nextWorld,
      worldFlags: [...nextWorld.worldFlags, GIANT_ELK_FIRST_ANTLER_WORLD_FLAG],
    };
  }
  // V0.4.0 镰臂螳螂神智能补缺掉落：优先补齐尚未持有的左臂或右臂，确保双臂组件可稳定凑齐
  if (combat.enemyId === 'mantis_god') {
    const hasLeft = nextState.inventory.some((i) => i.itemId === 'mantis_left_arm' && i.quantity > 0);
    const hasRight = nextState.inventory.some((i) => i.itemId === 'mantis_right_arm' && i.quantity > 0);
    const armDrop: ItemId =
      !hasLeft && hasRight
        ? 'mantis_left_arm'
        : hasLeft && !hasRight
          ? 'mantis_right_arm'
          : !hasLeft && !hasRight
            ? 'mantis_left_arm'
            : normalizeUnitRoll(rng) < 0.5
              ? 'mantis_left_arm'
              : 'mantis_right_arm';
    nextState = callbacks.grantItem(nextState, armDrop);
    const armDef = ITEMS_CATALOG[armDrop];
    droppedNamesZh.push(armDef.name.zh);
    droppedNamesEn.push(armDef.name.en);
  }
  const extra = enemy?.supplementalLoot;
  for (const picked of [
    enemy && rollEnemyLoot(enemy, rng, enemy.lootItems),
    extra && rollEnemyLoot(enemy, rng, extra.items, extra.tierShare),
  ]) {
    if (!picked) continue;
    nextState = callbacks.grantItem(nextState, picked);
    const def = ITEMS_CATALOG[picked];
    droppedNamesZh.push(def.name.zh);
    droppedNamesEn.push(def.name.en);
  }
  // Phase 2 独立材料掉落判定（不干扰原有装备/补给随机池）
  if (enemy?.bonusMaterialDrop && normalizeUnitRoll(rng) < enemy.bonusMaterialDrop.chance) {
    const matId = enemy.bonusMaterialDrop.itemId;
    nextState = callbacks.grantItem(nextState, matId);
    const matDef = ITEMS_CATALOG[matId];
    droppedNamesZh.push(matDef.name.zh);
    droppedNamesEn.push(matDef.name.en);
  }

  // V0.4.0 击败最终 BOSS 第二形态：记录局内记忆与跨周目世界标记
  if (combat.enemyId === 'boss_wilds_heart_form2') {
    if (!nextState.worldMemory.some((m) => m.flag === 'defeated_wilds_heart_boss')) {
      nextState = {
        ...nextState,
        worldMemory: [
          ...nextState.worldMemory,
          {
            flag: 'defeated_wilds_heart_boss',
            label: { zh: '斩破荒野之心', en: 'Shattered the Heart of the Wilds' },
            turn: nextState.turn,
          },
        ],
        lastHighlightedFlag: 'defeated_wilds_heart_boss',
      };
    }
    if (!nextWorld.worldFlags.includes(WILDS_HEART_SLAIN_WORLD_FLAG)) {
      nextWorld = {
        ...nextWorld,
        worldFlags: [...nextWorld.worldFlags, WILDS_HEART_SLAIN_WORLD_FLAG],
      };
    }
  }

  // 只奖励主攻击致死。此时武器可能已损坏，战利品也可能已自动装备。
  if (killingWeaponId === 'cursed_blade') {
    nextState = callbacks.applySanityChange(nextState, STATUS_CONFIG.cursedBladeKillSanityGain);
  } else if (killingWeaponId === 'soul_scourge') {
    nextState = {
      ...nextState,
      mana: Math.min(nextState.maxMana, nextState.mana + COMBAT_CONFIG.soulScourgeKillManaGain),
    };
    nextState = callbacks.applySanityChange(nextState, COMBAT_CONFIG.soulScourgeKillSanityGain);
  }

  // V0.4.0 事件绑定胜后奖励（严格仅胜利发放，撤退或战败绝不结算）
  const reward = combat.combatVictoryRewards;
  let bonusGoldGain = 0;
  let rewardWantedTriggered = false;
  let rewardRavenGrudgeTriggered = false;
  if (reward) {
    if (reward.goldDelta) {
      bonusGoldGain = reward.goldDelta;
      nextState = { ...nextState, gold: Math.max(0, nextState.gold + reward.goldDelta) };
    }
    if (reward.addItems?.length) {
      for (const rawId of reward.addItems) {
        const finalId =
          reward.duplicateWeaponFallback &&
          rawId === reward.duplicateWeaponFallback.weaponId &&
          nextState.inventory.some((i) => i.itemId === rawId && i.quantity > 0)
            ? reward.duplicateWeaponFallback.fallbackItemId
            : rawId;
        nextState = callbacks.grantItem(nextState, finalId);
        const def = ITEMS_CATALOG[finalId];
        droppedNamesZh.push(def.name.zh);
        droppedNamesEn.push(def.name.en);
      }
    }
    if (reward.extraWeaponChance && normalizeUnitRoll(rng) < reward.extraWeaponChance.chance) {
      const targetWeaponId = reward.extraWeaponChance.weaponId;
      const alreadyOwned = nextState.inventory.some((i) => i.itemId === targetWeaponId && i.quantity > 0);
      const extraId = alreadyOwned ? reward.extraWeaponChance.fallbackItemId : targetWeaponId;
      nextState = callbacks.grantItem(nextState, extraId);
      const def = ITEMS_CATALOG[extraId];
      droppedNamesZh.push(def.name.zh);
      droppedNamesEn.push(def.name.en);
    }
    if (reward.factionReputationDelta) {
      const { faction, delta } = reward.factionReputationDelta;
      nextState = {
        ...nextState,
        factionReputations: {
          ...nextState.factionReputations,
          [faction]: (nextState.factionReputations[faction] ?? 0) + delta,
        },
      };
    }
    if (reward.addMemory && !nextState.worldMemory.some((m) => m.flag === reward.addMemory!.flag)) {
      nextState = {
        ...nextState,
        worldMemory: [
          ...nextState.worldMemory,
          { flag: reward.addMemory.flag, label: reward.addMemory.label, turn: nextState.turn },
        ],
        lastHighlightedFlag: reward.addMemory.flag,
      };
    }
    if (reward.addWorldFlags?.length) {
      nextWorld = {
        ...nextWorld,
        worldFlags: Array.from(new Set([...nextWorld.worldFlags, ...reward.addWorldFlags])),
      };
    }
    if (reward.caravanAction === 'trigger_wanted') {
      const wantedRes = applyCaravanRelationAction(nextWorld, 'trigger_wanted', nextState.generation);
      nextWorld = wantedRes.world;
      rewardWantedTriggered = wantedRes.changed;
    }
    if (reward.ravenAction === 'trigger_grudge') {
      const grudgeRes = applyRavenRelationAction(nextWorld, 'trigger_grudge', nextState.generation);
      nextWorld = grudgeRes.world;
      rewardRavenGrudgeTriggered = grudgeRes.changed;
    }
  }

  // 记录击杀与杀戮气息（如果击杀带种族/NPC）
  const killRes = callbacks.recordWorldKill(nextState, nextWorld, {
    npcId: combat.npcId,
    isUniqueNpc: combat.isUniqueNpc,
    race: combat.enemyRace,
    faction: combat.enemyFaction,
    initiatedByPlayerAssault: combat.initiatedByPlayerAssault,
  });
  nextState = killRes.state;
  nextWorld = killRes.world;

  const lootZh = droppedNamesZh.length > 0 ? `，拾获 ${droppedNamesZh.join('、')}` : '';
  const lootEn = droppedNamesEn.length > 0 ? `, looted ${droppedNamesEn.join(', ')}` : '';
  const auraZh = killRes.auraTriggered
    ? ` 「你身上有杀戮的气息。」（${RACE_LABELS[combat.enemyRace!].zh}对你的敌意已记入因果）`
    : '';
  const auraEn = killRes.auraTriggered
    ? ` "You carry the scent of slaughter." (${RACE_LABELS[combat.enemyRace!].en} hostility recorded)`
    : '';
  const wantedZh =
    killRes.caravanWantedTriggered || rewardWantedTriggered
      ? ' 商队眼线目睹了你的劫杀行径，【商队通缉】已刻入荒野商路！'
      : '';
  const wantedEn =
    killRes.caravanWantedTriggered || rewardWantedTriggered
      ? ' Caravan scouts witnessed the ambush—[Caravan Wanted] is now posted across the trails!'
      : '';
  const grudgeZh = rewardRavenGrudgeTriggered
    ? ' 渡鸦在溃逃前发出了怨毒的嘶鸣——【渡鸦怨恨】已刻入跨周目因果！'
    : '';
  const grudgeEn = rewardRavenGrudgeTriggered
    ? ' The Raven lets out a venomous shriek—[Raven Grudge] is carved across generations!'
    : '';

  nextState = settleCombatExitModifiers({ ...nextState, combat });

  const totalGoldGain = goldGain + bonusGoldGain;
  const recoveredZh = recoveredGold > 0 ? `并追回被藏起的 ${recoveredGold} 金币` : '';
  const recoveredEn = recoveredGold > 0 ? ` (plus ${recoveredGold} recovered Gold)` : '';

  return {
    state: { ...nextState, combat: null },
    world: nextWorld,
    summaryNarrative: {
      zh: `你击败了【${combat.enemyName.zh}】，获得 ${totalGoldGain} 金币${recoveredZh}${lootZh}。${auraZh}${wantedZh}${grudgeZh}`,
      en: `Defeated [${combat.enemyName.en}], gained ${totalGoldGain} Gold${recoveredEn}${lootEn}.${auraEn}${wantedEn}${grudgeEn}`,
    },
  };
}

/**
 * 执行一次物理攻击回合
 */
export function executeCombatPhysicalAttack(
  state: GameState,
  world: WorldHistory,
  callbacks: CombatTurnCallbacks,
  rng: () => number = Math.random
): { state: GameState; world: WorldHistory; victoryNarrative?: LocalizedText; error?: LocalizedText } {
  if (!state.combat || state.generation !== world.generation || !canAct(state)) return { state, world };
  if (state.combat.enemyId === 'boss_giant_elk' && isUniqueNpcSlain('giant_elk', state, world)) return { state, world };
  const preview = computePhysicalDamagePreview(state);
  if (!preview.canAttack) return { state, world, error: preview.disabledReason };

  let nextState = state;
  const nextCombat: CombatState = {
    ...state.combat,
    coatedWeaponInstanceIdsThisCombat: [...(state.combat.coatedWeaponInstanceIdsThisCombat ?? [])],
    weaponHitCountsByInstanceId: { ...(state.combat.weaponHitCountsByInstanceId ?? {}) },
    usedOncePerCombatSpellIds: [...(state.combat.usedOncePerCombatSpellIds ?? [])],
    logs: [...state.combat.logs],
  };
  const weapon = getEquippedWeapon(nextState);
  const weaponPrevHits = weapon ? (nextCombat.weaponHitCountsByInstanceId![weapon.instanceId] ?? 0) : 0;

  // 1. 攻击资源消耗：咒刃攻击不消耗体力和饱食度；独自融入暗影不消耗体力/饱食
  if (preview.rawStaminaCost > 0) {
    nextState = callbacks.applyStaminaSpend(nextState, preview.rawStaminaCost);
  }
  if (preview.satietyCost > 0) {
    nextState = {
      ...nextState,
      satiety: Math.max(0, nextState.satiety - preview.satietyCost),
    };
  }

  // 2. 主武器攻击结算 + 按实例递增命中计数 + 记录涂层武器实例 + 消耗强力/骷髅首击格挡 + 消耗武器耐久与使用次数
  if (weapon) {
    nextCombat.weaponHitCountsByInstanceId![weapon.instanceId] = weaponPrevHits + 1;
    if ((weapon.coatingCombatsLeft ?? 0) > 0) {
      if (!nextCombat.coatedWeaponInstanceIdsThisCombat!.includes(weapon.instanceId)) {
        nextCombat.coatedWeaponInstanceIdsThisCombat!.push(weapon.instanceId);
      }
      nextCombat.usedCoatedWeaponThisCombat = true;
    }
  }
  if (preview.empowerBonus > 0) {
    nextCombat.empowerStrikesLeft = Math.max(0, (nextCombat.empowerStrikesLeft ?? 0) - 1);
  }
  if (preview.ravenDodgeHalved) {
    nextCombat.ravenDodgeNextPhysical = false;
  }
  if (
    nextCombat.enemyId === 'skeleton_swordsman' &&
    !nextCombat.enemyFirstPhysicalGuardUsed
  ) {
    nextCombat.enemyFirstPhysicalGuardUsed = true;
  }

  nextCombat.enemyHp = Math.max(0, nextCombat.enemyHp - preview.finalDamage);
  const killingWeaponId = nextCombat.enemyHp === 0 ? weapon?.itemId : undefined;
  if ((weapon?.itemId === 'ember_blade' || weapon?.itemId === 'life_blade') && preview.finalDamage > 0) {
    nextCombat.enemyBurnedThisRound = true;
  }
  const extraPartsZh: string[] = [];
  const extraPartsEn: string[] = [];
  if (preview.empowerBonus > 0) {
    extraPartsZh.push(`强力+${preview.empowerBonus}`);
    extraPartsEn.push(`Empower +${preview.empowerBonus}`);
  }
  if (preview.hunterBladeHeavyBonus > 0) {
    extraPartsZh.push(`猎刃重斩+${preview.hunterBladeHeavyBonus}`);
    extraPartsEn.push(`Heavy Slash +${preview.hunterBladeHeavyBonus}`);
  }
  if (preview.weaponSpecialBonus > 0 && preview.weaponSpecialLabel) {
    extraPartsZh.push(preview.weaponSpecialLabel.zh);
    extraPartsEn.push(preview.weaponSpecialLabel.en);
  }
  if (preview.bypassesSkeletonGuard) {
    extraPartsZh.push('骨刺无视首击减伤');
    extraPartsEn.push('Bone Spike pierces guard');
  } else if (preview.skeletonGuardReduction > 0) {
    extraPartsZh.push(`残盾格挡-${preview.skeletonGuardReduction}`);
    extraPartsEn.push(`Shield Guard -${preview.skeletonGuardReduction}`);
  }
  if (preview.pillbugShellHalved) {
    extraPartsZh.push('西瓜虫缩壳减半');
    extraPartsEn.push('Pillbug Shell Halved');
  }
  if (preview.ravenDodgeHalved) {
    extraPartsZh.push('渡鸦化羽闪避减半');
    extraPartsEn.push('Raven Feather Dodge Halved');
  }
  if (weapon?.itemId === 'ember_blade' && preview.finalDamage > 0) {
    extraPartsZh.push('余烬灼烧');
    extraPartsEn.push('Ember Sear');
  }
  const suffixZh = extraPartsZh.length > 0 ? ` [${extraPartsZh.join(' / ')}]` : '';
  const suffixEn = extraPartsEn.length > 0 ? ` [${extraPartsEn.join(' / ')}]` : '';
  nextCombat.logs.push({
    zh: weapon
      ? `你以【${ITEMS_CATALOG[weapon.itemId].name.zh}】发动攻击（(${preview.baseCombat}+${preview.weaponAtk})×${preview.buffMultiplier.toFixed(2)}×${preview.satietyMultiplier.toFixed(2)}）${suffixZh}，造成 ${preview.finalDamage} 点伤害！`
      : `你空手挥拳搏杀（${preview.baseCombat}×${preview.buffMultiplier.toFixed(2)}×${preview.satietyMultiplier.toFixed(2)}）${suffixZh}，造成 ${preview.finalDamage} 点伤害！`,
    en: weapon
      ? `You strike with [${ITEMS_CATALOG[weapon.itemId].name.en}]${suffixEn} for ${preview.finalDamage} damage!`
      : `You fight unarmed${suffixEn} for ${preview.finalDamage} damage!`,
  });
  if (preview.hunterBladeDurabilityFallback) {
    nextCombat.logs.push({
      zh: '【猎刃】仅剩 1 点耐久，不足以支付重斩额外损耗，已退回普通攻击。',
      en: '[Hunter Blade] only 1 durability left—insufficient for heavy slash; reverted to normal strike.',
    });
  }
  checkBoarKingEnrage(nextCombat);

  if (weapon) {
    let brokeEquippedWeapon = false;
    nextState = {
      ...nextState,
      inventory: nextState.inventory.map((item) => {
        if (item.instanceId !== weapon.instanceId) return item;
        const nextDur = Math.max(0, (item.durability ?? 1) - preview.weaponDurabilityCost);
        const nextUses = (item.uses ?? 0) + 1;
        if (nextDur <= 0 && nextState.equippedWeaponInstanceId === item.instanceId) {
          brokeEquippedWeapon = true;
        }
        return { ...item, durability: nextDur, uses: nextUses };
      }),
    };
    if (brokeEquippedWeapon) {
      nextState = {
        ...nextState,
        equippedWeaponInstanceId: null,
      };
      nextCombat.logs.push({
        zh: `【${ITEMS_CATALOG[weapon.itemId].name.zh}】耐久耗尽，已自动卸下（保留于行囊中，可用磨刀石修复）。`,
        en: `[${ITEMS_CATALOG[weapon.itemId].name.en}] reached 0 durability and was unequipped (kept in inventory for repair).`,
      });
    }
  }

  // 2.5 荆棘丛近战反伤（致死一击免反伤，装备荆鞭免反伤，鬼魅免疫；若反伤致死立即截断后续吸血/首击特效/追击）
  if (nextCombat.enemyId === 'thorn_bush' && preview.finalDamage > 0) {
    if (nextCombat.enemyHp <= 0) {
      nextCombat.logs.push({
        zh: '致死一击直接斩断荆棘主干，免除近战反伤！',
        en: 'Lethal blow severs the bramble stem, avoiding thorns damage!',
      });
    } else if (weapon?.itemId === 'thorn_whip') {
      nextCombat.logs.push({
        zh: '【荆鞭】隔开倒刺抽击，免除荆棘丛反伤！',
        en: '[Thorn Whip] strikes from reach, avoiding Thorn Bush reflection!',
      });
    } else if (!nextCombat.immuneAllDamageThisCombat) {
      nextState = takeDamage(nextState, COMBAT_CONFIG.thornBushMeleeThornsDamage);
      nextCombat.logs.push({
        zh: `【荆棘反伤】尖刺划伤手臂，你受到 ${COMBAT_CONFIG.thornBushMeleeThornsDamage} 点反伤！`,
        en: `[Thorn Reflection] Barbs slash back for ${COMBAT_CONFIG.thornBushMeleeThornsDamage} damage!`,
      });
      if (nextState.hp <= 0) {
        return { state: nextState, world };
      }
    }
  }

  // 2.6 Batch 2 武器按实例首击副作用（均在荆棘反伤存活校验之后执行，特效不递归触发）
  if (weapon && weaponPrevHits === 0) {
    if (weapon.itemId === 'grim_bone_club') {
      nextState = callbacks.applySanityChange(nextState, -COMBAT_CONFIG.grimBoneClubFirstHitSanityLoss);
      nextCombat.logs.push({
        zh: `【骇人骨棒】首击寒骨震慑心神，理智 -${COMBAT_CONFIG.grimBoneClubFirstHitSanityLoss}。`,
        en: `[Grim Bone Club] First-strike dread drains -${COMBAT_CONFIG.grimBoneClubFirstHitSanityLoss} Sanity.`,
      });
    } else if (weapon.itemId === 'snow_king_stone' && nextCombat.enemyHp > 0) {
      if (!nextCombat.isBoss) {
        nextCombat.enemyFrozenTurns = Math.max(nextCombat.enemyFrozenTurns, 1);
        nextCombat.logs.push({
          zh: `【雪王肾结石】首击透出极寒，${nextCombat.enemyName.zh} 被冻结 1 回合！`,
          en: `[Snow King Stone] First strike freezes ${nextCombat.enemyName.en} for 1 round!`,
        });
      } else {
        nextCombat.logs.push({
          zh: `【雪王肾结石】寒气袭向首领，但 ${nextCombat.enemyName.zh} 免疫了首击冻结。`,
          en: `[Snow King Stone] Boss ${nextCombat.enemyName.en} resists first-strike Freeze.`,
        });
      }
    } else if (weapon.itemId === 'ritual_dagger') {
      if (nextState.hp > COMBAT_CONFIG.ritualDaggerFirstHitHpCost) {
        const manaGain = Math.min(
          nextState.maxMana - nextState.mana,
          COMBAT_CONFIG.ritualDaggerFirstHitManaGain
        );
        nextState = {
          ...nextState,
          hp: nextState.hp - COMBAT_CONFIG.ritualDaggerFirstHitHpCost,
          mana: Math.min(nextState.maxMana, nextState.mana + COMBAT_CONFIG.ritualDaggerFirstHitManaGain),
        };
        nextCombat.logs.push({
          zh: `【仪式匕首】首击献血 -${COMBAT_CONFIG.ritualDaggerFirstHitHpCost} 生命，导引回复 +${manaGain} 法力！`,
          en: `[Ritual Dagger] First strike spends -${COMBAT_CONFIG.ritualDaggerFirstHitHpCost} HP to restore +${manaGain} Mana!`,
        });
      } else {
        nextCombat.logs.push({
          zh: '【仪式匕首】生命不足（≤2），首击献血与回蓝均未结算。',
          en: '[Ritual Dagger] Insufficient HP (<=2): first-strike blood cost and Mana gain both skipped.',
        });
      }
    }
  }

  // 终局武器【生命】：每次物理攻击命中回复 +2 生命
  if (weapon?.itemId === 'life_blade' && preview.finalDamage > 0 && nextState.hp > 0) {
    const healed = Math.min(nextState.maxHp - nextState.hp, COMBAT_CONFIG.lifeBladeHitHeal);
    if (healed > 0) {
      nextState = { ...nextState, hp: Math.min(nextState.maxHp, nextState.hp + healed) };
      if (nextState.statuses.majesticPending) {
        nextState = {
          ...nextState,
          maxHp: nextState.maxHp + STATUS_CONFIG.majesticMaxHpBonus,
          hp: nextState.hp + STATUS_CONFIG.majesticMaxHpBonus,
          baseCombat: nextState.baseCombat + STATUS_CONFIG.majesticBaseCombatBonus,
          statuses: { ...nextState.statuses, majesticPending: false },
        };
      }
      nextCombat.logs.push({
        zh: `【生命】翠光回涌，回复 +${healed} 生命！`,
        en: `[Life] verdant pulse restores +${healed} HP!`,
      });
    }
  }

  // 血犬血清单回合首次物理命中吸血（每战斗回合上限 1 次，不因甘蔗追击或同行者辅助重复触发）
  if (
    preview.finalDamage > 0 &&
    nextState.hp > 0 &&
    !nextCombat.bloodhoundHealTriggeredThisRound &&
    nextState.modifiers.some((m) => m.id === 'potion_bloodhound')
  ) {
    nextCombat.bloodhoundHealTriggeredThisRound = true;
    const healed = Math.min(nextState.maxHp - nextState.hp, POTION_RULES.bloodhoundHealPerRound);
    if (healed > 0) {
      nextState = { ...nextState, hp: Math.min(nextState.maxHp, nextState.hp + healed) };
      if (nextState.statuses.majesticPending) {
        nextState = {
          ...nextState,
          maxHp: nextState.maxHp + STATUS_CONFIG.majesticMaxHpBonus,
          hp: nextState.hp + STATUS_CONFIG.majesticMaxHpBonus,
          baseCombat: nextState.baseCombat + STATUS_CONFIG.majesticBaseCombatBonus,
          statuses: { ...nextState.statuses, majesticPending: false },
        };
      }
      nextCombat.logs.push({
        zh: `【血犬狂沸】嗜血回涌，回复 +${healed} 生命（本回合上限 1 次）。`,
        en: `[Bloodhound Frenzy] restores +${healed} HP (max once per round).`,
      });
    }
  }

  // 3. 甘蔗额外攻击（剩余长度 > 50%，不消耗长度）
  if (preview.sugarcaneExtraDamage > 0 && nextCombat.enemyHp > 0) {
    nextCombat.enemyHp = Math.max(0, nextCombat.enemyHp - preview.sugarcaneExtraDamage);
    nextCombat.logs.push({
      zh: `【甘蔗】挥出额外打击！造成 ${preview.sugarcaneExtraDamage} 点伤害（未缩短甘蔗长度）。`,
      en: `[Iron Sugarcane] delivers a bonus strike for ${preview.sugarcaneExtraDamage} damage (no length lost).`,
    });
    checkBoarKingEnrage(nextCombat);
    if (
      nextCombat.enemyId === 'thorn_bush' &&
      nextCombat.enemyHp > 0 &&
      weapon?.itemId !== 'thorn_whip' &&
      !nextCombat.immuneAllDamageThisCombat
    ) {
      nextState = takeDamage(nextState, COMBAT_CONFIG.thornBushMeleeThornsDamage);
      nextCombat.logs.push({
        zh: `【荆棘反伤】甘蔗追击触发倒刺反伤 ${COMBAT_CONFIG.thornBushMeleeThornsDamage} 点！`,
        en: `[Thorn Reflection] Sugarcane strike takes ${COMBAT_CONFIG.thornBushMeleeThornsDamage} thorns damage!`,
      });
      if (nextState.hp <= 0) {
        return { state: nextState, world };
      }
    }
  }

  // 4. 剧毒孢子附毒
  if (hasActiveToxicSpore(nextState) && nextCombat.enemyHp > 0) {
    nextCombat.enemyPoisonTurns = Math.max(nextCombat.enemyPoisonTurns, 3);
    nextCombat.logs.push({
      zh: '【剧毒孢子】附着伤口，敌人陷入中毒状态！',
      en: '[Toxic Spore] infects the enemy with Poison!',
    });
  }

  // 4.5 霜髓药剂：普攻 35% 概率冻结敌人 1 回合（仅生效时消耗随机数）
  if (
    nextCombat.enemyHp > 0 &&
    nextState.modifiers.some((m) => m.id === 'potion_frostmarrow') &&
    normalizeUnitRoll(rng) < POTION_RULES.frostmarrowFreezeChance
  ) {
    nextCombat.enemyFrozenTurns = Math.max(nextCombat.enemyFrozenTurns, 1);
    nextCombat.logs.push({
      zh: `【霜髓凝锋】寒气透刃，${nextCombat.enemyName.zh} 被冻结 1 回合！`,
      en: `[Frostmarrow Edge] freezes ${nextCombat.enemyName.en} for 1 round!`,
    });
  }

  // 5. 猎人凯德辅助战斗
  if (nextState.companion?.ability === 'combat_assist' && nextCombat.enemyHp > 0) {
    const assist = COMPANION_CONFIG.hunterAssistDamage;
    nextCombat.enemyHp = Math.max(0, nextCombat.enemyHp - assist);
    nextCombat.logs.push({
      zh: `同行猎手【${nextState.companion.name.zh}】补射一箭，造成 ${assist} 点辅助伤害！`,
      en: `Companion [${nextState.companion.name.en}] fires an assist shot for ${assist} damage!`,
    });
    checkBoarKingEnrage(nextCombat);
  }

  // 检查是否触发最终 BOSS 双形态切换或战斗胜利
  if (nextCombat.enemyHp <= 0) {
    if (transitionWildsHeartToPhase2(nextCombat, nextState)) {
      const ticked = tickCombatRoundModifiers(nextState);
      return { state: { ...ticked, combat: nextCombat }, world };
    }
    const won = finalizeCombatVictory(nextState, world, nextCombat, callbacks, rng, killingWeaponId);
    return { state: won.state, world: won.world, victoryNarrative: won.summaryNarrative };
  }

  // 6. 敌人反击回合
  const enemyRes = resolveEnemyPhase(nextState, nextCombat, callbacks);
  if (enemyRes.state.hp <= 0) return { state: enemyRes.state, world };
  if (enemyRes.enemyDefeatedByDot) {
    if (transitionWildsHeartToPhase2(enemyRes.combat, enemyRes.state)) {
      const ticked = tickCombatRoundModifiers(enemyRes.state);
      return { state: { ...ticked, combat: enemyRes.combat }, world };
    }
    const won = finalizeCombatVictory(enemyRes.state, world, enemyRes.combat, callbacks, rng);
    return { state: won.state, world: won.world, victoryNarrative: won.summaryNarrative };
  }

  return {
    state: { ...enemyRes.state, combat: enemyRes.combat },
    world,
  };
}

/**
 * 战斗中施放独立法术（不继承武器攻击力）
 */
export function executeCombatSpell(
  state: GameState,
  world: WorldHistory,
  spellId: SpellId,
  callbacks: CombatTurnCallbacks,
  rng: () => number = Math.random
): { state: GameState; world: WorldHistory; victoryNarrative?: LocalizedText } {
  if (!state.combat || state.generation !== world.generation ||
      !combatSpellAvailability(state, spellId).canCast) return { state, world };
  if (state.combat.enemyId === 'boss_giant_elk' && isUniqueNpcSlain('giant_elk', state, world)) return { state, world };
  const spell = SPELLS_CATALOG[spellId];

  let nextState = state;
  const nextCombat: CombatState = {
    ...state.combat,
    coatedWeaponInstanceIdsThisCombat: [...(state.combat.coatedWeaponInstanceIdsThisCombat ?? [])],
    weaponHitCountsByInstanceId: { ...(state.combat.weaponHitCountsByInstanceId ?? {}) },
    usedOncePerCombatSpellIds: [...(state.combat.usedOncePerCombatSpellIds ?? [])],
    logs: [...state.combat.logs],
  };
  const manaCost = getEffectiveCombatSpellManaCost(nextState, spell);
  const preCastSanity = nextState.sanity;
  // 校验已通过。付费施法同样用掉首次机会，普通攻击不改动此标记。
  nextCombat.hasCastSpell = true;
  if (spell.oncePerCombat && !nextCombat.usedOncePerCombatSpellIds!.includes(spellId)) {
    nextCombat.usedOncePerCombatSpellIds!.push(spellId);
  }

  // 消耗法力（独自融入暗影每场战斗首次施法免蓝；后续恢复正常法力消耗）
  if (manaCost > 0) {
    nextState = { ...nextState, mana: Math.max(0, nextState.mana - manaCost) };
  }
  if (manaCost < spell.manaCost) {
    nextCombat.shadowMeldFreeSpellUsed = true;
    nextCombat.logs.push({
      zh: '【融入暗影】免除了本场战斗首次施法的法力消耗。',
      en: '[Shadow Meld] waived the mana cost of your first spell this combat.',
    });
  }

  // 法术对理智的影响（清明结界正向反馈；月露使负向理智消耗减半向上取整）
  nextState = callbacks.applySanityChange(nextState, combatSpellSanityDelta(nextState, spell));
  const delta = nextState.sanity - state.sanity;
  const sanity = delta > 0 ? `+${delta}` : String(delta);

  if (spell.multiHitSpellDamage) {
    const { hits, perHit } = spell.multiHitSpellDamage;
    let totalDealt = 0;
    let actualHits = 0;
    for (let i = 0; i < hits && nextCombat.enemyHp > 0; i += 1) {
      const dealt = Math.min(nextCombat.enemyHp, perHit);
      nextCombat.enemyHp = Math.max(0, nextCombat.enemyHp - perHit);
      totalDealt += dealt;
      actualHits += 1;
    }
    nextCombat.logs.push({
      zh: `你施放【${spell.name.zh}】，御刃旋斩 ${actualHits}×${perHit} 段独立法术伤害（共 ${totalDealt} 点，理智${sanity}，不消耗耐久、不触发武器击杀）！`,
      en: `Cast [${spell.name.en}]: ${actualHits}×${perHit} independent spell hits (${totalDealt} total, Sanity ${sanity}, no durability/weapon-kill trigger)!`,
    });
    checkBoarKingEnrage(nextCombat);
  } else if (spell.baseDamage) {
    const { lowSanBonus, totalSpellDamage } = previewDirectSpellDamage(preCastSanity, spell);
    nextCombat.enemyHp = Math.max(0, nextCombat.enemyHp - totalSpellDamage);
    if (spell.isFireDamage) {
      nextCombat.enemyBurnedThisRound = true;
    }
    const sanityTagZh = `理智${sanity}`;
    const fireTagZh = spell.isFireDamage ? '火焰' : '';
    const fireTagEn = spell.isFireDamage ? 'fire ' : '';
    const lowSanTagZh = lowSanBonus > 0 ? `，低理智加伤+${lowSanBonus}` : '';
    const lowSanTagEn = lowSanBonus > 0 ? ` (+${lowSanBonus} low-Sanity bonus)` : '';
    nextCombat.logs.push({
      zh: `你施放【${spell.name.zh}】，独立${fireTagZh}法术造成 ${totalSpellDamage} 点伤害（${sanityTagZh}${lowSanTagZh}）！`,
      en: `Cast [${spell.name.en}] for ${totalSpellDamage} independent ${fireTagEn}spell damage${lowSanTagEn} (Sanity ${sanity})!`,
    });
    checkBoarKingEnrage(nextCombat);
  }
  if (spell.weakenEnemyCounters) {
    // 同名刷新不叠加，离场清除（龙吟四海 -4 与乏力 -3 共享削弱槽并按当前法术强度写入）
    nextCombat.enemyWeakenedCountersLeft = spell.weakenEnemyCounters.count;
    nextCombat.enemyWeakenedReduction = spell.weakenEnemyCounters.atkReduction;
    nextCombat.logs.push({
      zh: `【${spell.name.zh}】侵蚀敌势：${nextCombat.enemyName.zh} 接下来 ${spell.weakenEnemyCounters.count} 次反击各减 ${spell.weakenEnemyCounters.atkReduction} 伤（最低 1 伤）。`,
      en: `[${spell.name.en}] saps foe's strength: next ${spell.weakenEnemyCounters.count} counters reduced by ${spell.weakenEnemyCounters.atkReduction} (min 1).`,
    });
  }
  if (spell.empowerStrikes) {
    // 同名刷新不叠加，离场清除
    nextCombat.empowerStrikesLeft = spell.empowerStrikes.count;
    nextCombat.logs.push({
      zh: `你施放【${spell.name.zh}】，本场接下来 ${spell.empowerStrikes.count} 次普攻各 +${spell.empowerStrikes.bonusDamage} 伤害（刷新不叠加）！`,
      en: `Cast [${spell.name.en}]: your next ${spell.empowerStrikes.count} physical strikes deal +${spell.empowerStrikes.bonusDamage} damage!`,
    });
  }
  if (spell.barrierAbsorb) {
    // 同名刷新不叠加，离场清除
    nextCombat.barrierRemaining = spell.barrierAbsorb;
    nextCombat.logs.push({
      zh: `你施放【${spell.name.zh}】，展开累计抵挡 ${spell.barrierAbsorb} 点反击伤害的护障（保留最低 1 伤，不可叠加）！`,
      en: `Cast [${spell.name.en}]: absorbing up to ${spell.barrierAbsorb} counter damage this combat (min 1 hit, non-stacking)!`,
    });
  }
  if (spell.dodgeNextCounter) {
    nextCombat.shadowDodgePending = true;
    nextCombat.logs.push({
      zh: `【${spell.name.zh}】化出幽影残像：下一次敌人反击将被完全躲开！`,
      en: `[${spell.name.en}] leaves an afterimage: the next enemy counterattack will be dodged!`,
    });
  }
  if (spell.skipNormalEnemyCounterThisRound && nextCombat.enemyHp > 0) {
    const enemyDef = ENEMIES_CATALOG[nextCombat.enemyId];
    if (enemyDef && resolveEnemyTier(enemyDef) === 'normal') {
      nextCombat.enemySkipCounterThisRound = true;
      nextCombat.logs.push({
        zh: `【${spell.name.zh}】命中有生普通目标，${nextCombat.enemyName.zh} 本轮将无法反击！`,
        en: `[${spell.name.en}] transforms ${nextCombat.enemyName.en}—it cannot counter this round!`,
      });
    } else {
      nextCombat.logs.push({
        zh: `【${spell.name.zh}】未能困住强敌，${nextCombat.enemyName.zh} 仍可在本轮反击。`,
        en: `[${spell.name.en}] cannot stun a non-normal foe; ${nextCombat.enemyName.en} will still counter.`,
      });
    }
  }
  if (spell.healHp) {
    const healed = Math.min(nextState.maxHp - nextState.hp, spell.healHp);
    nextState = { ...nextState, hp: Math.min(nextState.maxHp, nextState.hp + spell.healHp) };
    if (healed > 0 && nextState.statuses.majesticPending) {
      // 雄壮：实际生命恢复时提升上限与基础攻击力
      nextState = {
        ...nextState,
        maxHp: nextState.maxHp + STATUS_CONFIG.majesticMaxHpBonus,
        hp: nextState.hp + STATUS_CONFIG.majesticMaxHpBonus,
        baseCombat: nextState.baseCombat + STATUS_CONFIG.majesticBaseCombatBonus,
        statuses: { ...nextState.statuses, majesticPending: false },
      };
      nextCombat.logs.push({
        zh: `【雄壮】在治疗中觉醒：生命上限 +${STATUS_CONFIG.majesticMaxHpBonus}，基础战斗力 +${STATUS_CONFIG.majesticBaseCombatBonus}！`,
        en: `[Majestic] awakens on heal: Max HP +${STATUS_CONFIG.majesticMaxHpBonus}, Base Combat +${STATUS_CONFIG.majesticBaseCombatBonus}!`,
      });
    }
    const curedBleed = Boolean(spell.curesBleeding && nextState.statuses.bleeding);
    if (curedBleed) {
      nextState = { ...nextState, statuses: { ...nextState.statuses, bleeding: false } };
    }
    const staminaPartZh = spell.healStamina ? `与 +${spell.healStamina} 体力` : '';
    const staminaPartEn = spell.healStamina ? ` and +${spell.healStamina} Stamina` : '';
    const bleedPartZh = curedBleed ? '，并解除了「流血」状态' : '';
    const bleedPartEn = curedBleed ? ' and cured [Bleeding]' : '';
    nextCombat.logs.push({
      zh: `【${spell.name.zh}】恢复了 +${healed} 生命${staminaPartZh}${bleedPartZh}（理智${sanity}）。`,
      en: `[${spell.name.en}] restores +${healed} HP${staminaPartEn}${bleedPartEn} (Sanity ${sanity}).`,
    });
  }
  if (spell.healStamina) {
    nextState = {
      ...nextState,
      stamina: Math.min(nextState.maxStamina, nextState.stamina + spell.healStamina),
    };
  }
  if (spell.freezeTurns) {
    nextCombat.enemyFrozenTurns += spell.freezeTurns;
    nextCombat.logs.push({
      zh: `寒霜凝结，${nextCombat.enemyName.zh} 被冻结 ${spell.freezeTurns} 回合！`,
      en: `${nextCombat.enemyName.en} is frozen for ${spell.freezeTurns} round!`,
    });
  }
  if (spell.freezeNonBossTurns && nextCombat.enemyHp > 0) {
    if (!nextCombat.isBoss) {
      nextCombat.enemyFrozenTurns += spell.freezeNonBossTurns;
      nextCombat.logs.push({
        zh: `暴雪席卷战场，${nextCombat.enemyName.zh} 被冻结 ${spell.freezeNonBossTurns} 回合！`,
        en: `Blizzard locks ${nextCombat.enemyName.en} in ice for ${spell.freezeNonBossTurns} round!`,
      });
    } else {
      nextCombat.logs.push({
        zh: `暴雪呼啸而过，但首领 ${nextCombat.enemyName.zh} 抵御了冻结效果。`,
        en: `Boss ${nextCombat.enemyName.en} resists the Blizzard freeze.`,
      });
    }
  }

  if (nextCombat.enemyHp <= 0) {
    if (transitionWildsHeartToPhase2(nextCombat, nextState)) {
      const ticked = tickCombatRoundModifiers(nextState);
      return { state: { ...ticked, combat: nextCombat }, world };
    }
    const won = finalizeCombatVictory(nextState, world, nextCombat, callbacks, rng);
    return { state: won.state, world: won.world, victoryNarrative: won.summaryNarrative };
  }

  const enemyRes = resolveEnemyPhase(nextState, nextCombat, callbacks);
  if (enemyRes.state.hp <= 0) return { state: enemyRes.state, world };
  if (enemyRes.enemyDefeatedByDot) {
    if (transitionWildsHeartToPhase2(enemyRes.combat, enemyRes.state)) {
      const ticked = tickCombatRoundModifiers(enemyRes.state);
      return { state: { ...ticked, combat: enemyRes.combat }, world };
    }
    const won = finalizeCombatVictory(enemyRes.state, world, enemyRes.combat, callbacks, rng);
    return { state: won.state, world: won.world, victoryNarrative: won.summaryNarrative };
  }

  return {
    state: { ...enemyRes.state, combat: enemyRes.combat },
    world,
  };
}
