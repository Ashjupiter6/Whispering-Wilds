/**
 * Whispering Wilds V0.1 核心领域类型定义
 */

export type Language = 'zh' | 'en';
export type Weather = 'Clear' | 'Fog' | 'Blizzard';

export interface LocalizedText {
  zh: string;
  en: string;
}

export type RaceId = 'human' | 'fungoid' | 'darkkin' | 'frostborn' | 'wildfolk';
export type FactionId = 'wanderers' | 'mycelium' | 'darkkin_court' | 'frost_kin' | 'wild_spirits';

/**
 * 统一物品类别
 */
export type ItemCategory = 'food' | 'flower' | 'weapon' | 'medicine' | 'tool' | 'material' | 'spell_tome' | 'relic';

export type FoodId =
  | 'unknown_tuber'
  | 'raw_meat'
  | 'cooked_meat'
  | 'red_berry'
  | 'blue_berry'
  | 'purple_berry'
  | 'black_berry'
  | 'yellow_berry'
  | 'milk_mushroom'
  | 'matsutake'
  | 'yeti_meat'
  | 'eternal_fruit'
  | 'own_flesh'
  | 'chlorophyll_essence'
  | 'tobacco'
  | 'sugarcane'
  | 'elk_meat'
  | 'cooked_elk_meat'
  | 'boar_meat'
  | 'cooked_boar_meat'
  | 'altar_relic';

export type FlowerId =
  | 'rose'
  | 'violet'
  | 'demon_flower'
  | 'edelweiss'
  | 'rafflesia'
  | 'fake_flower'
  | 'darkkin_relic_flower';

export type WeaponId =
  | 'rusty_dagger'
  | 'hunter_spear'
  | 'ember_blade'
  | 'frost_axe'
  | 'cursed_blade'
  // V0.4.0 Phase 2 Batch 1 新增 4 把武器
  | 'rotten_club'
  | 'bone_spike'
  | 'hunter_blade'
  | 'thorn_whip'
  // V0.4.0 Phase 2 Batch 2 新增 6 把武器
  | 'grim_bone_club'
  | 'snow_king_stone'
  | 'ritual_dagger'
  | 'scalpel'
  | 'weeping_blood'
  | 'dark_ritual_bayonet'
  // V0.4.0 终局 5 把武器
  | 'ebony_club'
  | 'antler_warblade'
  | 'soul_scourge'
  | 'mantis_twin_blades'
  | 'life_blade';

export type SupplyItemId =
  | 'antidote'
  | 'field_bandage'
  | 'stamina_tonic'
  | 'mana_elixir'
  | 'pine_torch'
  | 'whetstone'
  | 'enhance_stone'
  | 'ward_charm'
  | 'cracked_compass'
  | 'scrap_metal'
  | 'toxic_spore_gland'
  | 'tome_ember_bolt'
  | 'tome_frost_needle'
  | 'tome_whisper_mend'
  | 'tome_lucid_ward'
  | 'tome_abyssal_gaze'
  // V0.4.0 Phase 2 Batch 1 新增 4 本法卷
  | 'tome_weaken'
  | 'tome_empower'
  | 'tome_barrier'
  | 'tome_fireblast'
  // V0.4.0 Phase 2 Batch 2 新增 6 本法卷
  | 'tome_reverse_technique'
  | 'tome_dark_erosion'
  | 'tome_shadow'
  | 'tome_you_are_pig'
  | 'tome_blizzard'
  | 'tome_blade_dance'
  // V0.4.0 Phase 2 Batch 3 新增 4 本探索/经济法卷
  | 'tome_wilds_blessing'
  | 'tome_abundance'
  | 'tome_alchemy'
  | 'tome_charm'
  // V0.4.0 终局法卷
  | 'tome_dragon_roar'
  // V0.4.0 新增 10 种材料（含强化涂层）
  | 'pine_resin'
  | 'tough_vine'
  | 'charcoal'
  | 'boar_hide'
  | 'bone_material'
  | 'shadow_shard'
  | 'life_essence'
  | 'frost_core'
  | 'giant_elk_antler'
  | 'reinforced_coating'
  // V0.4.0 终局材料与遗物（树心/梦魇物质/灵魂碎片/螳螂神双臂组件/渡鸦讣告纸条）
  | 'tree_heart'
  | 'nightmare_matter'
  | 'soul_fragment'
  | 'mantis_left_arm'
  | 'mantis_right_arm'
  | 'obituary_slip'
  // V0.4.0 新增 11 种药水
  | 'minor_health_potion'
  | 'calming_potion'
  | 'greater_health_potion'
  | 'greater_calming_potion'
  | 'greater_mana_elixir'
  | 'purifying_draught'
  | 'ironskin_tonic'
  | 'moon_dew'
  | 'quietwood_dew'
  | 'bloodhound_serum'
  | 'frostmarrow_elixir';

export type DurationUnit = 'exploration_action' | 'combat_round' | 'combat_encounter';

export type CraftStation = 'cooking' | 'forging' | 'alchemy';

export interface CraftRecipe {
  id: string;
  station: CraftStation;
  name: LocalizedText;
  description?: LocalizedText;
  ingredients: Array<{ itemId: ItemId; quantity: number }>;
  result: ItemId;
  resultQuantity?: number;
  staminaCost?: number;
  /** 营地或废弃猎屋（camp_edge / hunter_cabin）免体力消耗 */
  freeStaminaAtCampOrCabin?: boolean;
  fireDurabilityCost?: number;
  /** 烹饪类：允许用高额体力替代火源耐久 */
  allowStaminaFallback?: boolean;
}

export type ItemId = FoodId | FlowerId | WeaponId | SupplyItemId;

export type SpellId =
  | 'ember_bolt'
  | 'frost_needle'
  | 'whisper_mend'
  | 'lucid_ward'
  | 'abyssal_gaze'
  // V0.4.0 Phase 2 Batch 1 新增 4 个法术
  | 'weaken'
  | 'empower'
  | 'barrier'
  | 'fireblast'
  // V0.4.0 Phase 2 Batch 2 新增 6 个法术
  | 'reverse_technique'
  | 'dark_erosion'
  | 'shadow'
  | 'you_are_pig'
  | 'blizzard'
  | 'blade_dance'
  // V0.4.0 Phase 2 Batch 3 新增 4 个探索/经济法术
  | 'wilds_blessing'
  | 'abundance'
  | 'alchemy'
  | 'charm'
  // V0.4.0 终局法术
  | 'dragon_roar';

export interface ItemDefinition {
  id: ItemId;
  category: ItemCategory;
  name: LocalizedText;
  description: LocalizedText;
  badge: LocalizedText;
  basePrice: number;
  stackable: boolean;
  /** 武器字段 */
  atkBonus?: number;
  maxDurability?: number;
  isFireSource?: boolean;
  /** 消耗品即时恢复（非食物药物） */
  hpRestore?: number;
  staminaRestore?: number;
  manaRestore?: number;
  sanityRestore?: number;
  wildsCallDelta?: number;
  hpCost?: number;
  curesPoison?: boolean;
  curesBleeding?: boolean;
  curesNausea?: boolean;
  curesRandomCurseCount?: number;
  /** 写入既有 statuses.invigoratedSanityGuardActions（如强效宁神药水），不创建 TimedModifier */
  grantSanityGuardActions?: number;
  /** 施加带独立计时域的药水持续增益 */
  grantModifier?: { id: string; duration: number; durationUnit: DurationUnit };
  /** 武器涂层参数（如 reinforced_coating） */
  weaponCoating?: { repairDurability: number; atkBonus: number; combats: number };
  grantsSpell?: SpellId;
}

/**
 * 背包中实际持有的物品实例（支持耐久、使用次数、强化、涂层、甘蔗剩余长度等）
 */
export interface InventoryItem {
  instanceId: string;
  itemId: ItemId;
  quantity: number;
  durability?: number;
  maxDurability?: number;
  uses?: number;
  enhanceLevel?: number;
  /** V0.4.0 武器强化涂层附加攻击与剩余战斗场次 */
  coatingAtkBonus?: number;
  coatingCombatsLeft?: number;
  /** 甘蔗剩余可用次数与初始总长度 */
  charges?: number;
  maxCharges?: number;
  /** 旧档仅有物品类型，实例由目录默认值重建，原实例属性不可考。 */
  legacyRecreated?: true;
}

/**
 * 食物及核心异常状态（与祝福/诅咒、花语完全独立）
 */
export interface ActiveStatuses {
  poisoned: boolean;
  nauseaActions: number; // > 0 时无法进食
  invigoratedSatietyDouble: boolean; // 下一次进食饱食翻倍
  invigoratedSanityGuardActions: number; // > 0 时不降低理智
  bleeding: boolean;
  poisonImmuneActions: number; // 奶白蘑菇免疫中毒行动数
  nicotineAddiction: boolean; // 是否染上烟瘾
  nicotineCountdown: number; // 距离戒断或触发扣减的剩余行动数（<=0 时每次行动触发戒断惩罚）
  chlorophyllActive: boolean; // 叶绿精华：每次行动回 5 饱食 5 体力
  majesticPending: boolean; // 雄壮：下一次实际恢复生命时提高生命上限和基础攻击力
  replaceNextFoodWithEternal: boolean; // 永恒大果：下一次获得的食物被替换为永恒大果
  randomizeNextChoice: boolean; // 黑浆果：下一次选择完全随机
}

export interface TimedModifier {
  id: string;
  kind: 'blessing' | 'curse' | 'potion';
  remainingActions: number;
  /** 缺省视为 'exploration_action'（兼容旧档） */
  durationUnit?: DurationUnit;
}

export type FlowerLanguageId =
  | 'charismatic'
  | 'phantom'
  | 'slaughter'
  | 'frostbound'
  | 'inversion'
  | 'shadow_meld';

export interface FlowerLanguageState {
  /** 永久花语（例如 虐杀、凝霜、融入暗影） */
  permanent: FlowerLanguageId[];
  /** 一次性效果（例如 魅力四射、鬼魅） */
  oneShot: {
    replaceNextActionWithFriendlyNpc: boolean;
    immuneNextCombatDamage: boolean;
  };
  /** 剩余次数类效果（例如 假花「颠倒」） */
  inversionActionsLeft: number;
  /** 本局已使用过的花朵 ID（每种花每局仅能使用一次） */
  usedFlowersThisRun: FlowerId[];
}

export interface CharacterOrigin {
  id: string;
  name: LocalizedText;
  title: LocalizedText;
  description: LocalizedText;
  maxHp: number;
  maxStamina: number;
  maxSatiety: number;
  maxSanity: number;
  maxMana: number;
  initialSanity: number;
  baseCombat: number;
  gold: number;
  startingItems: Array<{ itemId: ItemId; quantity?: number }>;
  startingSpells: SpellId[];
}

export type MapNodeType = 'camp' | 'trail' | 'hollow' | 'ridge' | 'ruins' | 'sanctuary' | 'core';

export interface MapNode {
  id: string;
  layer: number; // 0 ~ 6
  xPercent: number; // 羊皮纸 SVG 横向位置 10~90
  yPercent: number; // 羊皮纸 SVG 纵向位置 10~90
  type: MapNodeType;
  name: LocalizedText;
  description: LocalizedText;
  artKey: 'clear' | 'fog' | 'blizzard' | 'beacon';
  /** 与之相连的相邻节点（支持前进与折返） */
  connections: string[];
  /** 进入该区域时提升到的最低荒野呼唤值 */
  depthWildsCall: number;
  /** 本区域事件池标签 */
  eventPoolTags: string[];
  /** 本区域可遭遇的 NPC 池 ID */
  npcIds: string[];
  /** 是否存在必定触发的主线节点事件 */
  mainStoryEventId?: string;
}

export type CompanionAbilityId = 'prevent_nicotine' | 'combat_assist' | 'map_scout' | 'darkkin_insight';

export interface NpcDefinition {
  id: string;
  name: LocalizedText;
  title: LocalizedText;
  race: RaceId;
  faction: FactionId;
  isUnique: boolean;
  role: 'companion' | 'merchant' | 'whisperer' | 'boss' | 'wanderer';
  artKey: 'erin' | 'marrow' | 'clear' | 'fog' | 'blizzard';
  description: LocalizedText;
  companionAbility?: CompanionAbilityId;
  abilityDesc?: LocalizedText;
  minWildsCall?: number;
  maxSanity?: number; // 低理智专属 NPC
  minSanity?: number;
  combatEnemyId?: string;
  baseStockIds?: ItemId[];
}

export interface ActiveCompanion {
  npcId: string;
  name: LocalizedText;
  race: RaceId;
  ability: CompanionAbilityId;
  abilityDesc: LocalizedText;
}

export type EnemyTier = 'normal' | 'elite' | 'boss' | 'unique_npc';

export interface EnemyDefinition {
  id: string;
  tier?: EnemyTier;
  name: LocalizedText;
  description: LocalizedText;
  race?: RaceId;
  faction?: FactionId;
  npcId?: string;
  isUniqueNpc?: boolean;
  isBoss?: boolean;
  baseHp: number;
  baseAtk: number;
  goldReward: number;
  lootItems?: ItemId[];
  /** 独立于原池判定。tierShare 为新增物品在 a89a75e 混合池中所占权重。 */
  supplementalLoot?: { tierShare: number; items: ItemId[] };
  guaranteedDrop?: ItemId;
  /** V0.4.0 Phase 2 独立材料掉落判定（不占用普通/精英装备补给槽随机数） */
  bonusMaterialDrop?: { itemId: ItemId; chance: number };
  /** V0.4.0 Phase 2 Batch 2 暗裔无视防御标记（穿透护林骨符/铁皮/庇护/霜髓/持械减伤，绝不穿透鬼魅/影子/屏障/乏力） */
  ignoresDefense?: boolean;
  escapeAllowed: boolean;
}

export interface CombatState {
  enemyId: string;
  enemyName: LocalizedText;
  enemyHp: number;
  enemyMaxHp: number;
  enemyAtk: number;
  enemyRace?: RaceId;
  enemyFaction?: FactionId;
  npcId?: string;
  isUniqueNpc?: boolean;
  isBoss?: boolean;
  round: number;
  enemyFrozenTurns: number;
  enemyPoisonTurns: number;
  immuneAllDamageThisCombat: boolean;
  demonFlowerApplied: boolean;
  escapeAllowed: boolean;
  /** 本场已有成功施法（含付费）。旧档可能仅记录了下方的免蓝标记。 */
  hasCastSpell?: boolean;
  shadowMeldFreeSpellUsed?: boolean;
  /** V0.4.0 本战斗回合是否已使用过药水（每回合限 1 瓶） */
  medicineUsedThisRound?: boolean;
  /** V0.4.0 本战斗回合是否已触发过血犬血清吸血（每回合上限 1 次） */
  bloodhoundHealTriggeredThisRound?: boolean;
  /** V0.4.0 兼容摘要：恒等于 coatedWeaponInstanceIdsThisCombat 非空 */
  usedCoatedWeaponThisCombat?: boolean;
  /** V0.4.0 本场战斗实际用于普攻的涂层武器实例 ID 列表（去重） */
  coatedWeaponInstanceIdsThisCombat?: string[];
  /** V0.4.0 Phase 2 本场敌人已实际执行反击次数（冻结跳过不计入） */
  enemyCounterCount?: number;
  /** V0.4.0 Phase 2 本场一次性敌方特技是否已触发（鸟群首击夺食 / 血犬二次流血） */
  enemySpecialTriggered?: boolean;
  /** V0.4.0 Phase 2 骷髅剑士首个普攻减伤格挡是否已消耗 */
  enemyFirstPhysicalGuardUsed?: boolean;
  /** V0.4.0 Phase 2 乏力法术剩余削弱敌人反击次数（离场清除、同名刷新不叠加） */
  enemyWeakenedCountersLeft?: number;
  /** V0.4.0 Phase 2 强力法术剩余普攻加伤次数（离场清除、同名刷新不叠加） */
  empowerStrikesLeft?: number;
  /** V0.4.0 Phase 2 屏障法术剩余累计吸收量（离场清除、同名刷新不叠加） */
  barrierRemaining?: number;
  /** V0.4.0 Phase 2 本回合敌人是否受到火伤（用于后续树人阻疗钩子，回合推进重置） */
  enemyBurnedThisRound?: boolean;
  /** V0.4.0 Phase 2 按武器实例追踪本场普攻计数（换装与读档不重置） */
  weaponHitCountsByInstanceId?: Record<string, number>;
  /** V0.4.0 Phase 2 Batch 2 猴子首次反击藏起的金币数（胜利归还、撤退损失） */
  monkeyStolenGold?: number;
  /** V0.4.0 Phase 2 Batch 2 野猪王是否已触发首次半血狂怒 */
  boarKingEnrageTriggered?: boolean;
  /** V0.4.0 Phase 2 Batch 2 野猪王下次反击额外攻击加成（触发后清零） */
  boarKingNextCounterBonus?: number;
  /** V0.4.0 Phase 2 Batch 2 「影子」法术待触发的下一次反击完全闪避标记 */
  shadowDodgePending?: boolean;
  /** V0.4.0 Phase 2 Batch 2 「你是猪」使普通敌人本轮无法反击标记（回合推进重置） */
  enemySkipCounterThisRound?: boolean;
  /** V0.4.0 Phase 2 Batch 2 本场战斗已消耗的「每战限一次」法术 ID 列表 */
  usedOncePerCombatSpellIds?: SpellId[];
  /** V0.4.0 乏力/龙吟四海当前削弱敌人反击攻击力数值（缺省 3） */
  enemyWeakenedReduction?: number;
  /** V0.4.0 渡鸦第 3 次反击后下一次普攻闪避半伤标记 */
  ravenDodgeNextPhysical?: boolean;
  /** V0.4.0 事件触发战斗的战后专属奖励（仅战斗胜利发放，撤退零收益） */
  combatVictoryRewards?: {
    goldDelta?: number;
    addItems?: ItemId[];
    factionReputationDelta?: { faction: FactionId; delta: number };
    addMemory?: { flag: string; label: LocalizedText };
    addWorldFlags?: string[];
    caravanAction?: 'trigger_wanted';
    ravenAction?: 'trigger_grudge';
    duplicateWeaponFallback?: { weaponId: ItemId; fallbackItemId: ItemId };
    extraWeaponChance?: { weaponId: ItemId; chance: number; fallbackItemId: ItemId };
  };
  /** 标记本场战斗由玩家主动袭杀/劫掠 NPC 发起（用于区分主动袭杀与自卫反击） */
  initiatedByPlayerAssault?: boolean;
  logs: LocalizedText[];
}

export interface TradeItemOffer {
  itemId: ItemId;
  price: number;
  originalPrice?: number;
  stock: number;
}

export interface TradeSession {
  /** 只在开市时的旅人、节点与当前报价内有效。 */
  nodeId: string;
  runId: string;
  generation: number;
  revision: number;
  npcId: string;
  npcName: LocalizedText;
  race: RaceId;
  faction: FactionId;
  refusedReason?: LocalizedText;
  offers: TradeItemOffer[];
  /** 是否触发跨周目商路首件折扣 */
  firstItemDiscountActive?: boolean;
  /** V0.4.0 Phase 2 Batch 3 魅力法术首件九折标记（与现有折扣择优不叠加） */
  charmDiscountActive?: boolean;
  /** 是否处于商队通缉加价状态 */
  caravanWantedSurcharge?: boolean;
}

/** 只保留当前遭遇的余量。价格、折扣和拒售原因在重新开店时复核。 */
export interface EncounterShop {
  runId: string;
  generation: number;
  nodeId: string;
  eventId: string;
  eventSeq: number;
  npcId: string;
  choiceId: string;
  remaining: Partial<Record<ItemId, number>>;
}

/** V0.4.0 Phase 2 Batch 3 非战斗探索/经济法术持久状态（读档保留、防无收益刷新） */
export interface ExplorationSpellEffects {
  /** 荒野祝福：接下来 N 次有效移动体力消耗 -4（最低 0，上限 3） */
  wildsBlessingMovesLeft: number;
  /** 丰饶：下次有效节点调查额外获得 1 份普通浆果 */
  abundanceActive: boolean;
  /** 炼金术：下一次原本需耗体力的成功炼金免体力（免费营地/猎屋炼金不消耗） */
  alchemyFreeCraftActive: boolean;
  /** 魅力：下一次非敌对交易首件商品九折（与现有折扣择优不叠加；不绕过通缉与销账） */
  charmTradeDiscountActive: boolean;
}

export interface GrowthProgress {
  talkingMushroom: {
    feeds: number;
    rewarded: boolean;
  };
  cursedBlade: {
    studies: number;
    rewarded: boolean;
  };
}

export interface DelayedEventEntry {
  id: string;
  eventId: string;
  remainingActions: number;
  sourceNote: LocalizedText;
}

export type EventWeightModel = 'legacy' | 'rarity';
export type NewEventRarity = 'common' | 'rare' | 'very_rare';
export type EventArcId =
  | 'core'
  | 'mycelium'
  | 'physician'
  | 'raven_trade'
  | 'bone_throne'
  | 'parchment_cycle'
  | 'wilds_v3'
  | 'shadowless_traveler'
  | 'second_camp'
  | 'buried_bell'
  | 'hungry_god'
  | 'phase2_proto'
  | 'endgame_v040';

export type V3EventCategory =
  | 'exploration'
  | 'foraging'
  | 'survival_crisis'
  | 'npc_trade'
  | 'combat'
  | 'sanity'
  | 'ritual'
  | 'cross_run'
  | 'story_chain'
  | 'very_rare';
export type EventRepeatScope =
  | 'repeatable'
  | 'once_per_node'
  | 'once_per_run'
  | 'limited_per_run'
  | 'once_per_world';
export type PendingFeatureTag =
  | 'spell:blizzard'
  | 'spell:wilds_blessing'
  | 'spell:abundance'
  | 'spell:alchemy'
  | 'spell:blade_dance'
  | 'spell:fireblast'
  | 'spell:you_are_pig'
  | 'spell:charm'
  | 'spell:reverse_technique'
  | 'spell:shadow'
  | 'item:unregistered'
  | 'enemy:unregistered'
  | 'status:unregistered'
  | 'balance:pending'
  | 'companion:kael_e07';

export interface EventRepeatPolicy {
  scope: EventRepeatScope;
  maxPerRun?: number;
  cooldownTurns?: number;
}

export interface WorldEventClaim {
  eventId: string;
  choiceId: string;
  generation: number;
  grantedWorldFlags: string[];
}

export interface EventRewardPoolEntry {
  weight: number;
  itemId?: ItemId;
  goldDelta?: number;
  addModifierId?: string;
}

export interface EventRewardPool {
  rolls: number;
  entries: EventRewardPoolEntry[];
}

export interface UniqueNpcCondition {
  requiresSlainUniqueNpcIds?: string[];
  forbidSlainUniqueNpcIds?: string[];
}

/** 新事件声明式事件级触发条件（legacy 事件通过兼容适配器保留原逻辑） */
export interface EventTriggerCondition extends UniqueNpcCondition {
  allowedNodeIds?: string[];
  excludedNodeIds?: string[];
  minWildsCall?: number;
  maxWildsCall?: number;
  minSanity?: number;
  maxSanity?: number;
  minGeneration?: number;
  maxGeneration?: number;
  minPastRuns?: number;
  requiresAnyCorpse?: boolean;
  minFactionReputation?: { faction: FactionId; value: number };
  maxFactionReputation?: { faction: FactionId; value: number };
  requiredKillingAuraRace?: RaceId;
  forbidKillingAuraRace?: RaceId;
  requiredCompletedEventsAll?: string[];
  requiredWorldFlagsAll?: string[];
  excludedWorldFlagsAny?: string[];
  requiredRunFlagsAll?: string[];
  excludedRunFlagsAny?: string[];
  requiredItemsAny?: ItemId[];
  requiredSpellsAny?: SpellId[];
  requiredCompanionNpcId?: string;
  customPredicate?: (state: GameState, world: WorldHistory) => boolean;
}

export interface EventChoiceCondition extends UniqueNpcCondition {
  requiredItemsAny?: ItemId[];
  requiredItemsAll?: Array<{ itemId: ItemId; quantity: number }>;
  requiredItemGroup?: { itemIds: readonly ItemId[]; totalQuantity: number; label: LocalizedText };
  requireFireSourceDurability?: number;
  requireRavenGrudge?: boolean;
  forbidRavenGrudge?: boolean;
  requireCaravanWanted?: boolean;
  forbidCaravanWanted?: boolean;
  requireUnredeemedPawnedMemory?: boolean;
  requireUnconsumedGentleOrchard?: boolean;
  requiredFlagsAll?: string[];
  excludedFlagsAny?: string[];
  requiredRunFlagsAll?: string[];
  excludedRunFlagsAny?: string[];
  requiredWorldFlagsAll?: string[];
  excludedWorldFlagsAny?: string[];
  requiredSpellsAny?: SpellId[];
  requiredCompanionNpcId?: string;
  minGold?: number;
  minMana?: number;
  minHp?: number;
  minStamina?: number;
  minWildsCall?: number;
  maxWildsCall?: number;
  minGeneration?: number;
  maxSanity?: number;
  minSanity?: number;
  minBaseCombat?: number;
  minNpcRelation?: { npcId: string; value: number };
  minFactionReputation?: { faction: FactionId; value: number };
  maxFactionReputation?: { faction: FactionId; value: number };
  /** 拒绝杀死过该种族的玩家，或有杀戮气息锁定 */
  forbidKillingAuraRace?: RaceId;
  /** 未接入特性占位标签（Fail-Closed，不得触发替代奖励） */
  pendingFeatureTag?: PendingFeatureTag;
  /** 若不满足条件是否隐藏整个选项（默认显示但锁定并给原因；若是隐藏门槛则不直接暴露未达成详情） */
  hiddenIfUnmet?: boolean;
}

export type CaravanRelationAction =
  | 'trigger_wanted'
  | 'clear_wanted'
  | 'increment_trust'
  | 'grant_discount'
  | 'consume_discount';

export interface EventChoice {
  id: string;
  label: LocalizedText;
  hint?: LocalizedText;
  staminaCost?: number;
  goldCost?: number;
  manaCost?: number;
  isSleepAction?: boolean;
  pendingFeatureTag?: PendingFeatureTag;
  /** 声明该选项合法产出的局内记忆标记（供存档恢复凭据核验） */
  declaredMemoryFlags?: string[];
  /** 声明该选项仅在终局才合法产出的局内记忆标记（活跃局不可伪造） */
  declaredEndingMemoryFlags?: string[];
  /** 声明该选项合法产出的跨周目世界标记（同步进 WorldHistory.worldEventClaims） */
  declaredWorldFlags?: string[];
  condition?: EventChoiceCondition;
  /** 同一选项按当前状态选用不同途径。返回 null 隐藏，展示和正式结算共用。 */
  variant?: (state: GameState, world?: WorldHistory) =>
    Partial<Pick<EventChoice, 'label' | 'hint' | 'condition' | 'manaCost' | 'effect'>> | null;
  /** 多选多时选完本项后不立刻跳走，而是记录已选并可继续选其他项 */
  stayInMultiEvent?: boolean;
  /** 纯数据声明式效果（与 resolve 至少提供其一） */
  effect?: DeclarativeEventEffect;
  resolve?: (state: GameState, world?: WorldHistory, rng?: () => number) => EventResolution;
}

export interface EventResolution {
  narrative: LocalizedText;
  hpDelta?: number;
  maxHpDelta?: number;
  staminaDelta?: number;
  satietyDelta?: number;
  sanityDelta?: number;
  manaDelta?: number;
  goldDelta?: number;
  goldCost?: number;
  manaCost?: number;
  wildsCallDelta?: number;
  baseCombatDelta?: number;
  addItems?: ItemId[];
  removeItems?: ItemId[];
  removeItemsExact?: Array<{ itemId: ItemId; quantity: number }>;
  removeItemGroup?: { itemIds: readonly ItemId[]; totalQuantity: number };
  consumeFireDurability?: number;
  inflictStatuses?: Array<'poisoned' | 'bleeding'>;
  transferCorpseRelicFromNodes?: string[];
  ravenAction?:
    | 'trigger_grudge'
    | 'appease_grudge'
    | 'pawn_memory'
    | 'redeem_memory'
    | 'sign_early_checkout'
    | 'claim_early_checkout';
  caravanAction?: CaravanRelationAction;
  caravanActions?: CaravanRelationAction[];
  orchardAction?: 'grant_gentle' | 'consume_gentle';
  setWeather?: Weather;
  addMemory?: { flag: string; label: LocalizedText };
  addWorldFlags?: string[];
  addModifierId?: string;
  removeModifierId?: string;
  rewardPool?: EventRewardPool;
  unlockSpell?: SpellId;
  grantPoisonSpore?: boolean;
  incrementMushroomFeed?: boolean;
  incrementCursedBladeStudy?: boolean;
  recruitCompanionNpcId?: string;
  dismissCompanion?: boolean;
  npcRelationDelta?: { npcId: string; delta: number };
  factionReputationDelta?: { faction: FactionId; delta: number };
  killNpcId?: string;
  startCombatEnemyId?: string;
  /** 搭配 startCombatEnemyId 使用：标记由玩家主动袭杀/抢劫发起的战斗 */
  playerAssaultCombat?: boolean;
  /** 搭配 startCombatEnemyId 使用：仅在战斗胜利后发放的专属战后奖励（撤退零收益） */
  combatVictoryRewards?: CombatState['combatVictoryRewards'];
  openTradeNpcId?: string;
  lootCorpseId?: string;
  scheduleDelayedEvent?: { eventId: string; delayActions: number; sourceNote: LocalizedText };
  triggerEnding?: EndingType;
}

export type DeclarativeEventEffect = EventResolution;

export interface GameEvent {
  id: string;
  code?: string;
  arc?: EventArcId;
  v3Category?: V3EventCategory;
  weightModel?: EventWeightModel;
  rarity?: NewEventRarity;
  baseWeight?: number;
  title: LocalizedText;
  description: LocalizedText;
  category: 'main' | 'random' | 'conditional' | 'growth' | 'delayed' | 'history';
  selectionMode: 'single' | 'multi';
  artKey: 'clear' | 'fog' | 'blizzard' | 'erin' | 'marrow' | 'beacon';
  npcId?: string;
  poolTags: string[];
  minWildsCall?: number;
  maxWildsCall?: number;
  minSanity?: number;
  maxSanity?: number;
  unique?: boolean;
  repeatPolicy?: EventRepeatPolicy;
  trigger?: EventTriggerCondition;
  pendingFeatureTag?: PendingFeatureTag;
  priority: number;
  /** 是否受低体力防卡档系统加权 */
  providesStaminaRecovery?: boolean;
  weightModifiers?: {
    scaleWithSanity?: boolean;
    boostWithShadowMeld?: boolean;
    boostWhenHasFlag?: { flag: string; multiplier: number };
  };
  condition?: (state: GameState, world?: WorldHistory) => boolean;
  /** 动态描述渲染钩子（用于引用前任死因或跨事件状态提示） */
  renderDescription?: (state: GameState, world: WorldHistory) => LocalizedText;
  choices: EventChoice[];
}

export interface DeltaBadge {
  kind:
    | 'hp'
    | 'stamina'
    | 'satiety'
    | 'sanity'
    | 'mana'
    | 'gold'
    | 'wilds'
    | 'reputation'
    | 'item'
    | 'status'
    | 'memory';
  label: LocalizedText;
  tone: 'positive' | 'negative' | 'amber' | 'neutral';
}

export interface LastOutcome {
  narrative: LocalizedText;
  badges: DeltaBadge[];
  worldRemembered: boolean;
  wasDamage: boolean;
  turnStamp: number;
}

export interface MemoryRecord {
  flag: string;
  label: LocalizedText;
  turn: number;
}

export type GamePhase = 'TITLE' | 'PLAYING' | 'VICTORY' | 'GAME_OVER';
export type EndingType =
  | null
  | 'DEATH_NORMAL'
  | 'DEVOURED_BY_WILDS'
  | 'VICTORY_BEACON'
  | 'VICTORY_COVENANT'
  | 'VICTORY_DAWN_WARDEN'
  | 'VICTORY_VERDANT_CYCLE'
  | 'VICTORY_ABYSSAL_SOVEREIGN'
  | 'VICTORY_ASHEN_LONER';

/**
 * 跨周目遗体记录（仅普通死亡生成；「被荒野吞噬」不生成）
 */
export interface UnknownCorpse {
  id: string;
  nodeId: string;
  generation: number;
  originName: LocalizedText;
  causeOfDeath: LocalizedText;
  /** 新遗体保存实例快照。旧档的 ID 列表只在实际领取时重建。 */
  items: InventoryItem[] | ItemId[];
  /** 已通过单件遗物转移（如 E01）被取走的条目键，保证 items 快照只读不变且不复制 */
  takenItemKeys?: string[];
  looted: boolean;
}

export interface RavenWorldRelation {
  grudgeSeq: number;
  appeasedSeq: number;
  pawnedMemoryGens: number[];
  redeemedMemoryGens: number[];
  earlyCheckoutSignedGens: number[];
  earlyCheckoutClaimedGens: number[];
}

export interface CaravanWorldRelation {
  wantedSeq: number;
  clearedWantedSeq: number;
  trustCount: number;
  discountGrantedGens: number[];
  discountConsumedGens: number[];
}

export interface OrchardWorldRelation {
  gentleGrantedGens: number[];
  gentleConsumedGens: number[];
}

export interface WorldRelations {
  raven: RavenWorldRelation;
  caravan: CaravanWorldRelation;
  orchard: OrchardWorldRelation;
}

export interface PastRunSummary {
  generation: number;
  originName: LocalizedText;
  ending: EndingType;
  turns: number;
  deepestNodeName: LocalizedText;
  notableDeed?: LocalizedText;
}

/**
 * 跨周目永久世界历史（不随角色死亡重置；但新角色不直接继承前代个人声誉）
 */
export interface WorldHistory {
  generation: number;
  storageVersion?: number;
  storageCommitId?: string;
  chartedNodes: Record<string, { discoveredAtGen: number; note: LocalizedText }>;
  corpses: UnknownCorpse[];
  slainUniqueNpcIds: string[];
  historicalNotoriety: number; // 历史恶名，供后代世界叙事感知
  worldFlags: string[];
  completedWorldEvents?: string[];
  worldEventClaims?: Record<string, WorldEventClaim>;
  worldRelations?: WorldRelations;
  /** V0.4.0 E21 回声石碑单槽跨周目仓库（严格转移不复制） */
  echoSteleVaultItem?: InventoryItem | null;
  /** V0.4.0 E20 螳螂神祭坛献祭武器跨周目持久槽（严格转移不复制） */
  altarSacrificedWeapon?: InventoryItem | null;
  /** V0.4.0 E09 羊皮纸残页跨周目接力书写层数（上限 3） */
  parchmentRelayCount?: number;
  pastRuns: PastRunSummary[];
}

export interface GameState {
  phase: GamePhase;
  ending: EndingType;
  generation: number;
  runId?: string;
  storageVersion?: number;
  storageCommitId?: string;
  origin: CharacterOrigin;

  /** 核心生存属性 */
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  satiety: number;
  maxSatiety: number;
  sanity: number;
  maxSanity: number;
  mana: number;
  maxMana: number;
  wildsCall: number;
  baseCombat: number;
  gold: number;

  turn: number;
  weather: Weather;

  /** 地图状态 */
  currentNodeId: string;
  visitedNodeIds: string[];
  /** 本局在节点已做过的调查标记，防止无限刷资源 */
  investigatedNodeIds: string[];

  /** 背包、装备与法术 */
  inventory: InventoryItem[];
  equippedWeaponInstanceId: string | null;
  knownSpells: SpellId[];
  hasToxicSpore: boolean;
  cursedBladeCapApplied?: boolean;

  /** 独立管理的状态体系 */
  statuses: ActiveStatuses;
  modifiers: TimedModifier[];
  flowerLanguage: FlowerLanguageState;

  /** NPC、声誉与同行者 */
  companion: ActiveCompanion | null;
  npcRelations: Record<string, number>;
  factionReputations: Record<FactionId, number>;
  /** 本周目曾杀害过的种族（触发「你身上有杀戮的气息。」） */
  killingAuraRaces: RaceId[];
  slainNpcIdsThisRun: string[];
  /** 仅本局动态生成的非唯一 NPC 名称覆写，避免同一人复活 */
  ephemeralNpcNames: Record<string, LocalizedText>;

  /** 成长与延迟事件 */
  growth: GrowthProgress;
  delayedEvents: DelayedEventEntry[];

  /** 事件、战斗、交易状态 */
  currentEventId: string;
  multiEventPickedChoiceIds: string[];
  seenUniqueEvents: string[];
  completedUniqueEvents: string[];
  /** 本局内的领取范围 -> 实际结算选项，随 run 存读和重置。 */
  eventRewardClaims: Record<string, string>;
  /** 遭遇/展示次数（仅用于统计与叙事展示，不扣减限次或触发冷却；读档恢复不递增） */
  eventSeenCounts?: Record<string, number>;
  /** 完成有效结算次数（用于 limited_per_run 封锁与进度审计，单调不减） */
  eventCompletionCounts?: Record<string, number>;
  /** 各事件最近一次完成有效结算时的回合数（cooldownTurns 计时起点） */
  eventLastCompletedTurn?: Record<string, number>;
  /** 当前事件遭遇序号（每次真正进入事件递增，读档恢复不变） */
  activeEventSeq?: number;
  combat: CombatState | null;
  /** 移动、关闭和成交后递增，防止返回原节点或挂回旧报价。 */
  tradeRevision?: number;
  /** V0.4.0 Phase 2 Batch 3 非战斗探索/经济法术持久状态 */
  explorationSpellEffects?: ExplorationSpellEffects;
  trade: TradeSession | null;
  encounterShop?: EncounterShop;

  /** 叙事记忆与结算 */
  worldMemory: MemoryRecord[];
  lastOutcome: LastOutcome | null;
  lastHighlightedFlag: string | null;
  chronicle: string | null;
  /** 死亡时生成的遗体摘要（若是被荒野吞噬则为 null） */
  generatedCorpse: UnknownCorpse | null;
}
