import {
  BLESSING_CURSE_PARAMS,
  COMBAT_CONFIG,
  COMPANION_CONFIG,
  GIANT_ELK_FIRST_ANTLER_WORLD_FLAG,
  POTION_RULES,
  REPUTATION_CONFIG,
  SATIETY_MULTIPLIERS,
  STATUS_CONFIG,
  WILDS_CALL_CONFIG,
} from './config.ts';
import {
  actionStaminaError, canAct, computeEffectiveStaminaCost, isSoloShadowMeld, takeDamage,
} from './actionRules.ts';
import { ITEMS_CATALOG } from './data/items.ts';
import { normalizeUnitRoll, pickFromPool } from './events/resolver.ts';
import { ENEMIES_CATALOG, isUniqueNpcSlain, RACE_LABELS } from './data/npcs.ts';
import { SPELLS_CATALOG, type SpellDefinition } from './data/spells.ts';
import type {
  CombatState,
  EnemyDefinition,
  EnemyTier,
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
  return state.inventory.some((item) => {
    if (item.itemId !== 'sugarcane' || item.quantity <= 0) return false;
    const maxC = item.maxCharges ?? STATUS_CONFIG.sugarcaneMaxUses;
    const curC = item.charges ?? maxC;
    return maxC > 0 && curC / maxC > COMBAT_CONFIG.sugarcaneMinLengthRatioExclusive;
  });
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
  finalDamage: number;
  sugarcaneExtraDamage: number;
  isArmed: boolean;
  isCursedBlade: boolean;
}

/**
 * 物理战斗核心公式：
 * 结算伤害 =（初始战斗力 + 武器战斗力）× 增益倍率 × 饱食度倍率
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
  const finalDamage = Math.max(
    1,
    Math.round((state.baseCombat + weaponAtk) * buffMultiplier * satietyMultiplier)
  );

  const sugarcaneExtraDamage = hasActiveSugarcaneBonus(state)
    ? Math.max(
        1,
        Math.round(
          (state.baseCombat + COMBAT_CONFIG.sugarcaneBonusBaseDamage) *
            buffMultiplier *
            satietyMultiplier
        )
      )
    : 0;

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
    finalDamage,
    sugarcaneExtraDamage,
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
  const manaCost = spell ? getEffectiveCombatSpellManaCost(state, spell) : 0;
  const canCast = canAct(state) && !!state.combat && !!spell?.usableInCombat &&
    state.knownSpells.includes(spellId) && state.mana >= manaCost && !sanityBlocked;
  return { canCast, sanityBlocked };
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
  options?: { initiatedByPlayerAssault?: boolean }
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
 * 计算玩家实际受到的敌人反击伤害（含空手风险、武器减伤、护林骨符、庇护/脆弱、鬼魅免疫）
 */
export function computeIncomingEnemyDamage(
  rawEnemyAtk: number,
  state: GameState,
  combat: CombatState
): number {
  if (combat.immuneAllDamageThisCombat) return 0;

  const isArmed = getEquippedWeapon(state) !== null;
  let dmg =
    rawEnemyAtk *
    (isArmed
      ? COMBAT_CONFIG.armedCounterDamageMultiplier
      : COMBAT_CONFIG.unarmedCounterDamageMultiplier);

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
  if (state.modifiers.some((m) => m.id === 'fragile')) {
    dmg *= BLESSING_CURSE_PARAMS.fragileDamageFactor;
  }

  // 霜髓药剂：受霜裔敌人或暴雪天气环境反击伤害额外 -2（最低 1 伤）
  if (
    state.modifiers.some((m) => m.id === 'potion_frostmarrow') &&
    (combat.enemyRace === 'frostborn' || state.weather === 'Blizzard')
  ) {
    dmg -= POTION_RULES.frostmarrowColdCounterReduction;
  }

  return Math.max(POTION_RULES.minIncomingDamage, Math.round(dmg));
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

  // 4. 敌人行动或跳过冻结回合
  if (nextCombat.enemyFrozenTurns > 0) {
    nextCombat.enemyFrozenTurns -= 1;
    nextCombat.logs.push({
      zh: `${nextCombat.enemyName.zh} 被寒冰冻结，本回合无法反击。`,
      en: `${nextCombat.enemyName.en} is frozen and skips its attack.`,
    });
  } else {
    const incoming = computeIncomingEnemyDamage(nextCombat.enemyAtk, nextState, nextCombat);
    nextState = takeDamage(nextState, incoming);
    nextCombat.logs.push({
      zh:
        incoming === 0
          ? `${nextCombat.enemyName.zh} 扑向虚影，【鬼魅】令你未受任何伤害！`
          : `${nextCombat.enemyName.zh} 发起反击，你受到 ${incoming} 点伤害！`,
      en:
        incoming === 0
          ? `${nextCombat.enemyName.en} strikes air—[Phantom] blocks all damage!`
          : `${nextCombat.enemyName.en} retaliates for ${incoming} damage!`,
    });
  }

  if (nextState.hp > 0) {
    nextState = tickCombatRoundModifiers(nextState);
    nextCombat.medicineUsedThisRound = false;
    nextCombat.bloodhoundHealTriggeredThisRound = false;
    nextCombat.round += 1;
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

  // 金币奖励
  const goldGain = enemy?.goldReward ?? 10;
  nextState = { ...nextState, gold: nextState.gold + goldGain };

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

  // 只奖励主攻击致死。此时武器可能已损坏，战利品也可能已自动装备。
  if (killingWeaponId === 'cursed_blade') {
    nextState = callbacks.applySanityChange(nextState, STATUS_CONFIG.cursedBladeKillSanityGain);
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
  const wantedZh = killRes.caravanWantedTriggered
    ? ' 商队眼线目睹了你的劫杀行径，【商队通缉】已刻入荒野商路！'
    : '';
  const wantedEn = killRes.caravanWantedTriggered
    ? ' Caravan scouts witnessed the ambush—[Caravan Wanted] is now posted across the trails!'
    : '';

  nextState = settleCombatExitModifiers({ ...nextState, combat });

  return {
    state: { ...nextState, combat: null },
    world: nextWorld,
    summaryNarrative: {
      zh: `你击败了【${combat.enemyName.zh}】，获得 ${goldGain} 金币${lootZh}。${auraZh}${wantedZh}`,
      en: `Defeated [${combat.enemyName.en}], gained ${goldGain} Gold${lootEn}.${auraEn}${wantedEn}`,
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
    logs: [...state.combat.logs],
  };
  const weapon = getEquippedWeapon(nextState);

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

  // 2. 主武器攻击结算 + 记录涂层武器实例 + 消耗武器耐久与使用次数
  if (weapon && (weapon.coatingCombatsLeft ?? 0) > 0) {
    if (!nextCombat.coatedWeaponInstanceIdsThisCombat!.includes(weapon.instanceId)) {
      nextCombat.coatedWeaponInstanceIdsThisCombat!.push(weapon.instanceId);
    }
    nextCombat.usedCoatedWeaponThisCombat = true;
  }
  nextCombat.enemyHp = Math.max(0, nextCombat.enemyHp - preview.finalDamage);
  const killingWeaponId = nextCombat.enemyHp === 0 ? weapon?.itemId : undefined;
  nextCombat.logs.push({
    zh: weapon
      ? `你以【${ITEMS_CATALOG[weapon.itemId].name.zh}】发动攻击（(${preview.baseCombat}+${preview.weaponAtk})×${preview.buffMultiplier.toFixed(2)}×${preview.satietyMultiplier.toFixed(2)}），造成 ${preview.finalDamage} 点伤害！`
      : `你空手挥拳搏杀（${preview.baseCombat}×${preview.buffMultiplier.toFixed(2)}×${preview.satietyMultiplier.toFixed(2)}），造成 ${preview.finalDamage} 点伤害！`,
    en: weapon
      ? `You strike with [${ITEMS_CATALOG[weapon.itemId].name.en}] for ${preview.finalDamage} damage!`
      : `You fight unarmed for ${preview.finalDamage} damage!`,
  });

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

  if (weapon) {
    let brokeEquippedWeapon = false;
    nextState = {
      ...nextState,
      inventory: nextState.inventory.map((item) => {
        if (item.instanceId !== weapon.instanceId) return item;
        const nextDur = Math.max(0, (item.durability ?? 1) - 1);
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

  // 3. 甘蔗额外攻击（剩余长度 > 50%，不消耗长度）
  if (preview.sugarcaneExtraDamage > 0 && nextCombat.enemyHp > 0) {
    nextCombat.enemyHp = Math.max(0, nextCombat.enemyHp - preview.sugarcaneExtraDamage);
    nextCombat.logs.push({
      zh: `【甘蔗】挥出额外打击！造成 ${preview.sugarcaneExtraDamage} 点伤害（未缩短甘蔗长度）。`,
      en: `[Iron Sugarcane] delivers a bonus strike for ${preview.sugarcaneExtraDamage} damage (no length lost).`,
    });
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
  }

  // 检查是否获胜
  if (nextCombat.enemyHp <= 0) {
    const won = finalizeCombatVictory(nextState, world, nextCombat, callbacks, rng, killingWeaponId);
    return { state: won.state, world: won.world, victoryNarrative: won.summaryNarrative };
  }

  // 6. 敌人反击回合
  const enemyRes = resolveEnemyPhase(nextState, nextCombat, callbacks);
  if (enemyRes.state.hp <= 0) return { state: enemyRes.state, world };
  if (enemyRes.enemyDefeatedByDot) {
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
  const nextCombat: CombatState = { ...state.combat, logs: [...state.combat.logs] };
  const manaCost = getEffectiveCombatSpellManaCost(nextState, spell);
  // 校验已通过。付费施法同样用掉首次机会，普通攻击不改动此标记。
  nextCombat.hasCastSpell = true;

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

  if (spell.baseDamage) {
    nextCombat.enemyHp = Math.max(0, nextCombat.enemyHp - spell.baseDamage);
    nextCombat.logs.push({
      zh: `你施放【${spell.name.zh}】，独立法术造成 ${spell.baseDamage} 点伤害（理智${sanity}）！`,
      en: `Cast [${spell.name.en}] for ${spell.baseDamage} independent spell damage (Sanity ${sanity})!`,
    });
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
    nextCombat.logs.push({
      zh: `【${spell.name.zh}】恢复了 +${healed} 生命与 +${spell.healStamina ?? 0} 体力（理智${sanity}）。`,
      en: `[${spell.name.en}] restores +${healed} HP and +${spell.healStamina ?? 0} Stamina (Sanity ${sanity}).`,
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

  if (nextCombat.enemyHp <= 0) {
    const won = finalizeCombatVictory(nextState, world, nextCombat, callbacks, rng);
    return { state: won.state, world: won.world, victoryNarrative: won.summaryNarrative };
  }

  const enemyRes = resolveEnemyPhase(nextState, nextCombat, callbacks);
  if (enemyRes.state.hp <= 0) return { state: enemyRes.state, world };
  if (enemyRes.enemyDefeatedByDot) {
    const won = finalizeCombatVictory(enemyRes.state, world, enemyRes.combat, callbacks, rng);
    return { state: won.state, world: won.world, victoryNarrative: won.summaryNarrative };
  }

  return {
    state: { ...enemyRes.state, combat: enemyRes.combat },
    world,
  };
}
