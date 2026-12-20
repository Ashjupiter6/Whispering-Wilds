/**
 * Whispering Wilds V0.1 统一可配置游戏参数表
 * 所有尚未固定死的数值与规则系数均集中在此配置，禁止在事件或组件中硬编码。
 */

export const APP_VERSION = 'V0.5.0';
export const APP_VERSION_LABEL = {
  zh: `${APP_VERSION} 荒野手札`,
  en: `${APP_VERSION} Edition`,
} as const;

export const RESOURCE_CONFIG = {
  /** 默认参考上限 */
  defaultMaxHp: 24,
  defaultMaxStamina: 100,
  defaultMaxSatiety: 100,
  defaultMaxSanity: 100,
  defaultMaxMana: 30,

  /** 体力警告阈值与后台防卡档加权线 */
  lowStaminaWarnThreshold: 25,
  antiSoftlockStaminaThreshold: 30,
  antiSoftlockWeightMultiplier: 2.5,

  /** 移动、调查、休息等行动基础体力消耗 */
  moveStaminaCost: 12,
  investigateStaminaCost: 10,
  restStaminaCost: 0,
  restStaminaGain: 35,
  restHpGain: 2,
  restSanityGain: 5,
  restSatietyCost: 6,

  /** 饱食度过低时的生命惩罚 */
  starvationMildThreshold: 15,
  starvationMildHpLoss: 3,
  starvationZeroHpLoss: 5,
  actionBaseSatietyCost: 2,

  /** 理智阈值（理智并非越高越好） */
  lowSanityThreshold: 35, // < 35 无法正常睡眠、无法在世界地图留下新测绘、解锁低理智事件与NPC
  highSanityThreshold: 65, // >= 65 更容易发现真实环境信息并测绘，但屏蔽部分异常事件
  cannibalSanityThreshold: 20, // < 20 才能食用「自己的肉」
  sanityMinCapFloor: 45, // 理智上限被永久降低后的最低保底上限
} as const;

/**
 * 饱食度区间攻击伤害倍率（采用区间倍率，避免连续公式）
 */
export const SATIETY_MULTIPLIERS: ReadonlyArray<{
  minSatiety: number;
  multiplier: number;
  labelZh: string;
  labelEn: string;
}> = [
  { minSatiety: 80, multiplier: 1.35, labelZh: '饱腹充盈 (×1.35)', labelEn: 'Well-Fed (×1.35)' },
  { minSatiety: 50, multiplier: 1.15, labelZh: '精力尚足 (×1.15)', labelEn: 'Steady (×1.15)' },
  { minSatiety: 25, multiplier: 1.0, labelZh: '勉强果腹 (×1.00)', labelEn: 'Passable (×1.00)' },
  { minSatiety: 10, multiplier: 0.8, labelZh: '饥肠辘辘 (×0.80)', labelEn: 'Hungry (×0.80)' },
  { minSatiety: 0, multiplier: 0.6, labelZh: '濒临饿殍 (×0.60)', labelEn: 'Starving (×0.60)' },
];

/**
 * 荒野呼唤配置（0 ~ 100）
 * 严格仅影响 5 个方面：敌人/NPC强度、高级事件概率、低级事件概率、理智增减幅度放大、祝福/诅咒触发概率。
 */
export const WILDS_CALL_CONFIG = {
  maxWildsCall: 100,
  /** 1. 敌人和NPC强度倍率：1 + wildsCall * enemyScalePerPoint */
  enemyScalePerPoint: 0.008,
  /** 2 & 3. 高级事件阈值与权重倍率 / 低级事件权重衰减 */
  highTierCallThreshold: 30,
  highTierWeightBonusPerPoint: 0.02,
  lowTierWeightPenaltyPerPoint: 0.012,
  minLowTierWeightFactor: 0.25,
  /** 4. 理智增减幅度同时放大系数 */
  sanitySwingScalePerPoint: 0.008,
  /** 5. 祝福/诅咒触发门槛与基础触发率 */
  blessingCurseTriggerCallThreshold: 25,
  blessingBaseChance: 0.16,
  curseBaseChance: 0.16,
  chanceScalePerPointAboveThreshold: 0.003,
} as const;

/**
 * 同行者配置（集中参数，避免硬编码在各事件中）
 */
export const COMPANION_CONFIG = {
  /** 同行者放大理智正向变化 */
  positiveSanityMultiplier: 1.4,
  /** 同行者降低理智负向变化 */
  negativeSanityMultiplier: 0.65,
  /** 招募/解散对理智的即时影响 */
  recruitSanityBonus: 8,
  dismissSanityPenalty: -6,
  /** 猎人同行者每回合辅助攻击基础伤害 */
  hunterAssistDamage: 5,
  /** 测绘师同行者降低行动体力消耗 */
  cartographerMoveStaminaDiscount: 3,
} as const;

/**
 * 战斗配置
 */
export const COMBAT_CONFIG = {
  attackStaminaCost: 8,
  attackSatietyCost: 4,
  retreatStaminaCost: 10,
  /** 空手攻击时受到敌人反击的额外伤害倍率与基础风险 */
  unarmedCounterDamageMultiplier: 1.35,
  armedCounterDamageMultiplier: 0.85,
  /** 甘蔗额外攻击基础伤害与生效剩余长度门槛（>50%） */
  sugarcaneBonusBaseDamage: 6,
  sugarcaneMinLengthRatioExclusive: 0.5,
  /** 武器修复与强化参数 */
  whetstoneRepairAmount: 4,
  enhanceAtkBonusPerLevel: 2,
  enhanceMaxLevel: 3,
  /** 毒孢子中毒每回合伤害 */
  poisonSporeEnemyDot: 3,
  /** 随机池触发率，独立于 guaranteedDrop。首领与唯一 NPC 的非空池必触发。 */
  normalEnemyLootDropChance: 0.70,
  eliteEnemyLootDropChance: 0.85,
  /** V0.4.0 Phase 2 Batch 1 敌人/武器/法术提案数值常量 */
  birdFlockFirstCounterSatietyLoss: 3,
  skeletonFirstHitDamageReduction: 3,
  thornBushMeleeThornsDamage: 1,
  hunterBladeHeavyInterval: 3,
  hunterBladeHeavyBonusDamage: 5,
  hunterBladeHeavyExtraDurability: 1,
  weakenCounterReduction: 3,
  weakenCounterCount: 2,
  empowerBonusDamage: 5,
  empowerStrikeCount: 3,
  barrierTotalAbsorb: 12,
  /** V0.4.0 Phase 2 Batch 2 敌人/武器/法术提案数值常量 */
  monkeyFirstCounterStealGold: 3,
  darkkinImpCounterSanityLoss: 2,
  darkkinBladeFiendEvery3rdSanityLoss: 4,
  boarKingEnrageCounterAtkBonus: 3,
  snowKingEvery3rdStaminaLoss: 6,
  grimBoneClubFirstHitBonus: 3,
  grimBoneClubFirstHitSanityLoss: 2,
  ritualDaggerFirstHitManaGain: 4,
  ritualDaggerFirstHitHpCost: 2,
  scalpelFullHpBonus: 3,
  weepingBloodLowHpBonus: 3,
  darkRitualBayonetLowSanityBonus: 3,
  /** V0.4.0 终局武器与敌怪/BOSS 数值常量 */
  ebonyClubCrushBonus: 4,
  antlerWarbladeFirstHitBonus: 6,
  soulScourgeLowSanityThreshold: 50,
  soulScourgeLowSanityBonus: 5,
  soulScourgeKillManaGain: 6,
  soulScourgeKillSanityGain: 4,
  mantisTwinBladesFollowupBonus: 6,
  lifeBladeHitHeal: 2,
  dragonRoarWeakenReduction: 4,
  dragonRoarWeakenCount: 2,
  treantRegenPerCounter: 6,
  wildsHeartForm2RegenPerCounter: 5,
  omniscienceSkullSanityDrain: 3,
  omniscienceSkullSoulShearBonus: 5,
  omniscienceSkullSafeSanityThreshold: 50,
  ravenOddCounterSatietyLoss: 4,
  ravenOddCounterSanityLoss: 2,
  shadowLordCounterSanityLoss: 3,
  shadowLordLowSanityThreshold: 40,
  shadowLordLowSanityAtkBonus: 2,
  wildsHeartForm1StaminaDrain: 5,
  wildsHeartForm1SanityDrain: 3,
  wildsHeartForm2SanityDrain: 3,
} as const;

/**
 * 食物与特殊效果状态配置
 */
export const STATUS_CONFIG = {
  /** 中毒：每次行动额外失去 1 生命和 1 体力 */
  poisonHpLossPerAction: 1,
  poisonStaminaLossPerAction: 1,
  /** 反胃：持续 3 次行动，无法进食 */
  nauseaActions: 3,
  /** 振奋：下一次进食饱食度翻倍；接下来 5 次行动不降低理智 */
  invigoratedSanityGuardActions: 5,
  /** 流血：每次行动额外失去 1 生命，战斗中每回合额外失去 3 生命 */
  bleedingActionHpLoss: 1,
  bleedingCombatHpLoss: 3,
  /** 奶白蘑菇：接下来 7 次行动不受中毒影响，并可延后烟瘾戒断 7 次行动 */
  milkMushroomPoisonImmuneActions: 7,
  milkMushroomDelayNicotineActions: 7,
  /** 烟瘾：5 次行动后未再使用烟草则开始戒断，每次行动失去 30 体力与 30 理智 */
  nicotineGraceActions: 5,
  nicotineWithdrawalStaminaLoss: 30,
  nicotineWithdrawalSanityLoss: 30,
  /** 叶绿精华：此后每次行动恢复 5 饱食和 5 体力 */
  chlorophyllSatietyGain: 5,
  chlorophyllStaminaGain: 5,
  /** 甘蔗：每次生成 5~8 次可用长度 */
  sugarcaneMinUses: 5,
  sugarcaneMaxUses: 8,
  /** 雄壮：下一次实际回血时同时提高生命上限和基础攻击力 */
  majesticMaxHpBonus: 5,
  majesticBaseCombatBonus: 2,
  /** 咒刃：获取后永久限制理智上限，击杀恢复理智 */
  cursedBladeSanityCapPenalty: 35,
  cursedBladeKillSanityGain: 12,
  /** 烹饪消耗 */
  cookStaminaCost: 50,
  cookTorchDurabilityCost: 1,
  /** 假花「颠倒」：接下来耗体行动反而恢复体力 */
  fakeFlowerReverseActions: 3,
  /** 恶魔花「虐杀」：攻击倍率 ×1.5，每场战斗失去 3 理智 */
  demonFlowerAtkMultiplier: 1.5,
  demonFlowerSanityLossPerCombat: 3,
  /** 成长事件所需次数 */
  mushroomRequiredFeeds: 3,
  cursedBladeRequiredStudies: 3,
  cursedBladeStudySanityCost: 18,
  /** 延迟事件默认延迟行动数 */
  yetiHuntDelayActions: 2,
  edelweissYetiDelayActions: 2,
} as const;

/**
 * 祝福与诅咒定义配置
 */
export interface BlessingCurseDefinition {
  id: string;
  kind: 'blessing' | 'curse';
  nameZh: string;
  nameEn: string;
  descZh: string;
  descEn: string;
  defaultDuration: number;
  maxStack: number;
}

export const BLESSING_CURSE_CATALOG: Record<string, BlessingCurseDefinition> = {
  excavation: {
    id: 'excavation',
    kind: 'blessing',
    nameZh: '发掘祝福',
    nameEn: 'Blessing of Foraging',
    descZh: '每次有效行动随机获得一份基础食物。',
    descEn: 'Gain a random basic food after each valid action.',
    defaultDuration: 3,
    maxStack: 1,
  },
  nimble: {
    id: 'nimble',
    kind: 'blessing',
    nameZh: '轻盈祝福',
    nameEn: 'Blessing of Nimbleness',
    descZh: '行动体力消耗降低 30%。',
    descEn: 'Reduces action stamina cost by 30%.',
    defaultDuration: 5,
    maxStack: 1,
  },
  mending: {
    id: 'mending',
    kind: 'blessing',
    nameZh: '愈合祝福',
    nameEn: 'Blessing of Mending',
    descZh: '每次有效行动恢复 2 点生命。',
    descEn: 'Restores 2 HP after each valid action.',
    defaultDuration: 4,
    maxStack: 1,
  },
  ward: {
    id: 'ward',
    kind: 'blessing',
    nameZh: '庇护祝福',
    nameEn: 'Blessing of Ward',
    descZh: '受到的伤害降低 25%。',
    descEn: 'Reduces incoming damage by 25%.',
    defaultDuration: 5,
    maxStack: 1,
  },
  parched: {
    id: 'parched',
    kind: 'curse',
    nameZh: '饥渴诅咒',
    nameEn: 'Curse of Hunger',
    descZh: '每次行动额外消耗 4 点饱食度。',
    descEn: 'Extra -4 Satiety per action.',
    defaultDuration: 4,
    maxStack: 1,
  },
  lethargy: {
    id: 'lethargy',
    kind: 'curse',
    nameZh: '乏力诅咒',
    nameEn: 'Curse of Lethargy',
    descZh: '每次行动所需的体力增加 25%。',
    descEn: 'Action stamina cost increased by 25%.',
    defaultDuration: 5,
    maxStack: 1,
  },
  fragile: {
    id: 'fragile',
    kind: 'curse',
    nameZh: '脆弱诅咒',
    nameEn: 'Curse of Frailty',
    descZh: '受到的伤害增加 25%。',
    descEn: 'Increases incoming damage by 25%.',
    defaultDuration: 4,
    maxStack: 1,
  },
  mind_rot: {
    id: 'mind_rot',
    kind: 'curse',
    nameZh: '侵心诅咒',
    nameEn: 'Curse of Mind Rot',
    descZh: '每次有效行动额外损失 3 点理智。',
    descEn: 'Extra -3 Sanity per valid action.',
    defaultDuration: 4,
    maxStack: 1,
  },
};

export const BLESSING_CURSE_PARAMS = {
  nimbleStaminaFactor: 0.7,
  lethargyStaminaFactor: 1.25,
  wardDamageFactor: 0.75,
  fragileDamageFactor: 1.25,
  mendingHpPerAction: 2,
  parchedExtraSatietyLoss: 4,
  mindRotSanityLoss: 3,
} as const;

/**
 * V0.4.0 药水增益定义与核心规则常量
 */
export interface PotionBuffDefinition {
  id: string;
  kind: 'potion';
  nameZh: string;
  nameEn: string;
  descZh: string;
  descEn: string;
  defaultDuration: number;
  durationUnit: 'exploration_action' | 'combat_round' | 'combat_encounter';
  maxStack: number;
}

export const POTION_BUFF_CATALOG: Record<string, PotionBuffDefinition> = {
  potion_ironskin: {
    id: 'potion_ironskin',
    kind: 'potion',
    nameZh: '铁皮药效',
    nameEn: 'Ironskin',
    descZh: '战斗受击伤害降低 30%（与庇护祝福合计减伤上限 50%，最低 1 伤）。',
    descEn: 'Reduces incoming combat hit damage by 30% (50% combined cap with Ward, min 1 damage).',
    defaultDuration: 4,
    durationUnit: 'combat_round',
    maxStack: 1,
  },
  potion_moon_dew: {
    id: 'potion_moon_dew',
    kind: 'potion',
    nameZh: '月露清明',
    nameEn: 'Moon Dew Clarity',
    descZh: '战斗施法的负向理智消耗减半（向上取整）。',
    descEn: 'Halves negative Sanity cost of combat spells (rounded up).',
    defaultDuration: 3,
    durationUnit: 'combat_round',
    maxStack: 1,
  },
  potion_quietwood: {
    id: 'potion_quietwood',
    kind: 'potion',
    nameZh: '静林步履',
    nameEn: 'Quietwood Stride',
    descZh: '地图移动体力消耗额外减少 3 点。',
    descEn: 'Reduces map travel Stamina cost by 3.',
    defaultDuration: 3,
    durationUnit: 'exploration_action',
    maxStack: 1,
  },
  potion_bloodhound: {
    id: 'potion_bloodhound',
    kind: 'potion',
    nameZh: '血犬狂沸',
    nameEn: 'Bloodhound Frenzy',
    descZh: '物理伤害 ×1.25；每战斗回合首次物理命中回复 2 生命（每回合上限 1 次）。',
    descEn: 'Physical damage ×1.25; first physical hit each combat round heals +2 HP (max once/round).',
    defaultDuration: 2,
    durationUnit: 'combat_encounter',
    maxStack: 1,
  },
  potion_frostmarrow: {
    id: 'potion_frostmarrow',
    kind: 'potion',
    nameZh: '霜髓凝锋',
    nameEn: 'Frostmarrow Edge',
    descZh: '普攻 35% 概率冻结敌人 1 回合；受霜裔或暴雪环境反击伤害额外 -2（最低 1 伤）。',
    descEn: '35% chance on physical strike to freeze enemy 1 round; -2 damage from Frostborn/Blizzard counters (min 1).',
    defaultDuration: 4,
    durationUnit: 'combat_round',
    maxStack: 1,
  },
};

export const POTION_RULES = {
  /** 百分比减伤硬上限（铁皮 30% + 庇护 25% 封顶 50%） */
  maxPercentDamageReduction: 0.5,
  minIncomingDamage: 1,
  ironskinDamageReduction: 0.3,
  wardDamageReduction: 0.25,
  bloodhoundAtkMultiplier: 1.25,
  bloodhoundHealPerRound: 2,
  bloodhoundHpCost: 4,
  quietwoodMoveStaminaDiscount: 3,
  frostmarrowFreezeChance: 0.35,
  frostmarrowColdCounterReduction: 2,
  coatingRepairDurability: 6,
  coatingAtkBonus: 2,
  coatingCombats: 3,
  greaterCalmingSanityGuardActions: 2,
} as const;

export function getModifierDefinition(
  id: string
): BlessingCurseDefinition | PotionBuffDefinition | undefined {
  return BLESSING_CURSE_CATALOG[id] ?? POTION_BUFF_CATALOG[id];
}

/** V0.4.0 方案 A：巨鹿首次击败保底掉落巨鹿角的唯一世界标记（禁止被未来非唯一巨兽复用） */
export const GIANT_ELK_FIRST_ANTLER_WORLD_FLAG = 'boss_giant_elk_first_antler_claimed' as const;
/** V0.4.0 终局世界标记常量 */
export const WILDS_HEART_SLAIN_WORLD_FLAG = 'world_wilds_heart_slain' as const;
export const RIFT_MAP_UNLOCKED_WORLD_FLAG = 'world_rift_map_unlocked' as const;
export const PARCHMENT_RELAY_MAX_STACKS = 3 as const;

/** V0.4.0 分层节点调查材料采集池（每局每节点限 1 次） */
export const NODE_INVESTIGATION_MATERIAL_POOLS = {
  early: ['pine_resin', 'charcoal', 'bone_material'],
  mid: ['tough_vine', 'boar_hide', 'shadow_shard'],
  // 深层高阶材料池：life_essence 低权（1/5），frost_core 与 shadow_shard 各 2/5
  deep: ['frost_core', 'frost_core', 'shadow_shard', 'shadow_shard', 'life_essence'],
} as const;

export const EARLY_INVESTIGATION_NODE_IDS = new Set(['camp_edge', 'pine_trail', 'mist_hollow', 'bone_cairn']);
/** Phase 2 Batch 1：林缘首次调查候选（可拾得朽木棍） */
export const FOREST_EDGE_INVESTIGATION_NODE_IDS = new Set(['camp_edge', 'pine_trail']);
export const MID_INVESTIGATION_NODE_IDS = new Set(['hunter_cabin', 'fungal_bog', 'old_altar']);

export const TRADE_CONFIG = {
  sellPriceFactor: 0.55,
  brokenDurabilitySellFloorFactor: 0.20,
} as const;

/** V0.4.0 Phase 2 Batch 3 探索及经济法术集中参数 */
export const EXPLORATION_SPELL_CONFIG = {
  wildsBlessingMoves: 3,
  wildsBlessingMoveDiscount: 4,
  abundanceCommonBerryPool: ['red_berry', 'yellow_berry', 'blue_berry'] as const,
  charmTradePriceFactor: 0.9,
} as const;

/**
 * 阵营与声誉配置
 */
export const REPUTATION_CONFIG = {
  /** 杀死某种族成员后的阵营声誉扣除 */
  killFactionPenalty: -35,
  /** 大王花/暗裔遗种导致的交恶值 */
  hostileReputationThreshold: -20,
  friendlyReputationThreshold: 20,
  /** 交易价格受声誉影响倍率 */
  friendlyPriceFactor: 0.85,
  waryPriceFactor: 1.25,
} as const;

/**
 * 死亡与遗体配置
 */
export const CORPSE_CONFIG = {
  minRetainedItems: 1,
  maxRetainedItems: 3,
} as const;

/**
 * 新事件双轨稀有度抽取配置（Batch 1 基础设施，仅在存在 weightModel === 'rarity' 新事件时参与协调）
 */
export const NEW_EVENT_SELECTION_CONFIG = {
  /** 新旧双池并存时，新事件池基础锚点占比与数量敏感系数 */
  baseNewPoolShare: 0.5,
  countSensitivity: 0.5,
  minNewPoolShare: 0.25,
  maxNewPoolShare: 0.7,
  /** 新事件池三档基础配额（候选 80 / 18 / 2，全可配置） */
  rarityBaseWeights: {
    common: 80,
    rare: 18,
    very_rare: 2,
  },
  /** 满荒野呼唤(100)时相对基础配额的线性偏移（总和为 0） */
  rarityWildsCallShiftAtMax: {
    common: -24,
    rare: 16,
    very_rare: 8,
  },
  /** 新事件连续重复冷却乘数 */
  repeatSameEventFactor: 0.15,
} as const;

/**
 * 荒野呼唤五档统一区间（0–100，严禁各事件私自设定不同阈值）
 */
export type WildsCallTierId = 'calm' | 'alert' | 'danger' | 'warped' | 'core';

export const WILDS_CALL_TIERS: Record<
  WildsCallTierId,
  { min: number; max: number; labelZh: string; labelEn: string }
> = {
  calm: { min: 0, max: 19, labelZh: '平静', labelEn: 'Calm' },
  alert: { min: 20, max: 39, labelZh: '警觉', labelEn: 'Alert' },
  danger: { min: 40, max: 59, labelZh: '危险', labelEn: 'Danger' },
  warped: { min: 60, max: 79, labelZh: '异化', labelEn: 'Warped' },
  core: { min: 80, max: 100, labelZh: '核心', labelEn: 'Core' },
} as const;

export function getWildsCallTier(wildsCall: number): WildsCallTierId {
  const clamped = Math.max(0, Math.min(WILDS_CALL_CONFIG.maxWildsCall, Math.floor(wildsCall)));
  if (clamped <= WILDS_CALL_TIERS.calm.max) return 'calm';
  if (clamped <= WILDS_CALL_TIERS.alert.max) return 'alert';
  if (clamped <= WILDS_CALL_TIERS.danger.max) return 'danger';
  if (clamped <= WILDS_CALL_TIERS.warped.max) return 'warped';
  return 'core';
}

/**
 * 阵营声誉变动的初始平衡基准（小/中/大幅）
 */
export const REPUTATION_DELTA_TIERS = {
  small: 3,
  medium: 6,
  large: 12,
} as const;

/**
 * 浆果物品集合（用于泛称浆果条件与扣除）
 */
export const ALL_BERRY_ITEM_IDS = [
  'red_berry',
  'blue_berry',
  'purple_berry',
  'black_berry',
  'yellow_berry',
] as const;
