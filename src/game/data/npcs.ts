import { EXPLORATION_SPELL_CONFIG, REPUTATION_CONFIG, WILDS_CALL_CONFIG } from '../config.ts';
import type {
  EncounterShop,
  EnemyDefinition,
  FactionId,
  GameState,
  ItemId,
  LocalizedText,
  NpcDefinition,
  RaceId,
  TradeItemOffer,
  TradeSession,
  WorldHistory,
} from '../types.ts';
import { getConsumableCaravanDiscountGen, isCaravanWanted } from '../events/worldRelations.ts';
import { ITEMS_CATALOG } from './items.ts';

export const RACE_LABELS: Record<RaceId, LocalizedText> = {
  human: { zh: '人族旅人', en: 'Human' },
  fungoid: { zh: '菌裔', en: 'Fungoid' },
  darkkin: { zh: '暗裔', en: 'Darkkin' },
  frostborn: { zh: '霜裔', en: 'Frostborn' },
  wildfolk: { zh: '荒野灵兽', en: 'Wildfolk' },
};

export const FACTION_LABELS: Record<FactionId, LocalizedText> = {
  wanderers: { zh: '雪原流民', en: 'Wilds Wanderers' },
  mycelium: { zh: '幽谷菌落', en: 'Mycelium Circle' },
  darkkin_court: { zh: '暗裔低语庭', en: 'Darkkin Court' },
  frost_kin: { zh: '北境霜裔', en: 'Frostborn Clan' },
  wild_spirits: { zh: '林野古灵', en: 'Wild Spirits' },
};

/**
 * 统一 NPC 数据库（区分唯一个体与可更替普通个体）
 */
export const NPCS_CATALOG: Record<string, NpcDefinition> = {
  erin: {
    id: 'erin',
    name: { zh: '艾琳', en: 'Erin' },
    title: { zh: '迷途测绘师', en: 'Lost Cartographer' },
    race: 'human',
    faction: 'wanderers',
    isUnique: true,
    role: 'companion',
    artKey: 'erin',
    description: {
      zh: '握着半卷羊皮纸地图与铜壳罗盘的女测绘师，致力于记下每一寸未曾标注的荒野。',
      en: 'Cartographer clutching rolled parchment and a brass compass, charting the uncharted.',
    },
    companionAbility: 'map_scout',
    abilityDesc: {
      zh: '【测绘师】移动探索体力消耗 -3；协助在迷雾中辨识路线。',
      en: '[Cartographer] -3 Stamina cost on movement and assists route charting.',
    },
    combatEnemyId: 'enemy_npc_erin',
  },
  lin: {
    id: 'lin',
    name: { zh: '林', en: 'Lin' },
    title: { zh: '荒原医师', en: 'Wilds Physician' },
    race: 'human',
    faction: 'wanderers',
    isUnique: true,
    role: 'companion',
    artKey: 'clear',
    description: {
      zh: '背着满包草药与针线的女医师，能以冷敷针灸抑制成瘾冲动。',
      en: 'Healer carrying herbal packs and needles; prevents tobacco addiction while traveling together.',
    },
    companionAbility: 'prevent_nicotine',
    abilityDesc: {
      zh: '【医师】同行时使用「烟草」不会获得烟瘾；可提供医疗物资交易。',
      en: '[Physician] Prevents Nicotine Addiction when using Wild Tobacco; sells medical gear.',
    },
    baseStockIds: [
      'field_bandage',
      'antidote',
      'stamina_tonic',
      'milk_mushroom',
      'minor_health_potion',
      'calming_potion',
      'pine_resin',
      'tough_vine',
      'greater_health_potion',
      'purifying_draught',
    ],
    combatEnemyId: 'enemy_npc_lin',
  },
  kael: {
    id: 'kael',
    name: { zh: '凯德', en: 'Kael' },
    title: { zh: '断矢猎手', en: 'Broken-Arrow Hunter' },
    race: 'human',
    faction: 'wanderers',
    isUnique: true,
    role: 'companion',
    artKey: 'clear',
    description: {
      zh: '面颊带伤的沉默猎手，背着长弓与短矛，在战斗中每回合为你掩护补刀。',
      en: 'Scarred hunter whose spear and bow deal extra damage each combat round.',
    },
    companionAbility: 'combat_assist',
    abilityDesc: {
      zh: '【猎人】每回合战斗额外造成 5 点辅助伤害。',
      en: '[Hunter] Deals +5 assist damage every round in combat.',
    },
    baseStockIds: ['hunter_spear', 'whetstone', 'field_bandage'],
    combatEnemyId: 'enemy_npc_kael',
  },
  marrow: {
    id: 'marrow',
    name: { zh: '马罗', en: 'Marrow' },
    title: { zh: '提灯行商', en: 'Lantern Peddler' },
    race: 'human',
    faction: 'wanderers',
    isUnique: true,
    role: 'merchant',
    artKey: 'marrow',
    description: {
      zh: '提着铜油灯在风雪中游走的精明行商，随身货箱随着荒野呼唤深化而摆出愈发稀有的兵器与法卷。',
      en: 'Shrewd peddler carrying weapons, whetstones, forge stones, and arcane tomes.',
    },
    baseStockIds: [
      'antidote',
      'field_bandage',
      'stamina_tonic',
      'mana_elixir',
      'pine_torch',
      'whetstone',
      'enhance_stone',
      'rusty_dagger',
      'ember_blade',
      'ward_charm',
      'tome_ember_bolt',
      'tome_lucid_ward',
      'tobacco',
      'pine_resin',
      'charcoal',
      'bone_material',
      'minor_health_potion',
      'calming_potion',
      'greater_health_potion',
      'purifying_draught',
      'ironskin_tonic',
      'reinforced_coating',
    ],
    combatEnemyId: 'enemy_npc_marrow',
  },
  nyx: {
    id: 'nyx',
    name: { zh: '尼克斯', en: 'Nyx' },
    title: { zh: '暗裔低语者', en: 'Darkkin Whisperer' },
    race: 'darkkin',
    faction: 'darkkin_court',
    isUnique: true,
    role: 'whisperer',
    artKey: 'fog',
    description: {
      zh: '瞳孔如墨玉般的暗裔使者，唯有理智陷入深渊低谷或携带暗裔印记者才能清晰听见它的言辞。',
      en: 'Darkkin emissary drawn to low-Sanity minds and Shadow-Meld bearers.',
    },
    maxSanity: 45,
    companionAbility: 'darkkin_insight',
    abilityDesc: {
      zh: '【异常同行者】理智低于 35 时调查节点免受低语理智损耗并获得额外暗影发现；解锁部分深渊事件与终局契约选项。',
      en: '[Anomaly Companion] When Sanity < 35, node investigation avoids Sanity loss and yields bonus finds; unlocks certain abyssal & covenant choices.',
    },
    baseStockIds: [
      'tome_abyssal_gaze',
      'mana_elixir',
      'demon_flower',
      'darkkin_relic_flower',
      'enhance_stone',
      'shadow_shard',
      'greater_mana_elixir',
      'moon_dew',
    ],
    combatEnemyId: 'enemy_npc_nyx',
  },
  talking_mushroom: {
    id: 'talking_mushroom',
    name: { zh: '会说话的蘑菇', en: 'Talking Mushroom' },
    title: { zh: '游荡菌株', en: 'Wandering Mycelium' },
    race: 'fungoid',
    faction: 'mycelium',
    isUnique: true,
    role: 'wanderer',
    artKey: 'fog',
    description: {
      zh: '长着微弱人声腔调的硕大伞菌，总在不同的雾林之间挪动，渴望吞食生肉。',
      en: 'A wandering mushroom speaking in wet whispers, hungering for Raw Meat.',
    },
    combatEnemyId: 'enemy_npc_mushroom',
  },
  giant_elk: {
    id: 'giant_elk',
    name: { zh: '荒野巨鹿', en: 'The Giant Elk' },
    title: { zh: '林冠古兽', en: 'Sovereign of Antlers' },
    race: 'wildfolk',
    faction: 'wild_spirits',
    isUnique: true,
    role: 'boss',
    artKey: 'clear',
    description: {
      zh: '双角挂满枯藤与冰凌的庞然神兽，只有击败它才能取得蕴含雄壮之力的麋鹿肉。',
      en: 'Towering antlered boss; the sole source of Giant Elk Meat.',
    },
    combatEnemyId: 'boss_giant_elk',
  },

  // ===== 非唯一可更替普通NPC（死亡后出现新名字个体，绝不复活原死者）=====
  wanderer_peddler: {
    id: 'wanderer_peddler',
    name: { zh: '荒原行商', en: 'Wayfarer Merchant' },
    title: { zh: '雪原货郎', en: 'Trail Tinker' },
    race: 'human',
    faction: 'wanderers',
    isUnique: false,
    role: 'merchant',
    artKey: 'marrow',
    description: {
      zh: '背着破旧行囊在边缘小径谋生的散商，补给有限但随路况变化。',
      en: 'Drifting trail tinker trading basic tools and medicine.',
    },
    baseStockIds: [
      'field_bandage',
      'antidote',
      'pine_torch',
      'whetstone',
      'tome_whisper_mend',
      'yellow_berry',
      'pine_resin',
      'charcoal',
      'tough_vine',
      'boar_hide',
      'bone_material',
      'minor_health_potion',
      'calming_potion',
      'greater_health_potion',
      'purifying_draught',
      'ironskin_tonic',
      'reinforced_coating',
    ],
    combatEnemyId: 'enemy_npc_wanderer',
  },
  frost_scout: {
    id: 'frost_scout',
    name: { zh: '霜裔斥候', en: 'Frostborn Scout' },
    title: { zh: '冰脊巡卫', en: 'Ice-Ridge Watcher' },
    race: 'frostborn',
    faction: 'frost_kin',
    isUnique: false,
    role: 'merchant',
    artKey: 'blizzard',
    description: {
      zh: '身披冰晶骨甲的霜裔游骑兵，对染血之人极度警惕，若交好则愿出售霜铁重器。',
      en: 'Frostborn patrol trading frost axes and spells to respected travelers.',
    },
    baseStockIds: [
      'frost_axe',
      'tome_frost_needle',
      'enhance_stone',
      'stamina_tonic',
      'edelweiss',
      'bone_material',
      'frost_core',
      'frostmarrow_elixir',
    ],
    combatEnemyId: 'enemy_frost_scout',
  },
  fungoid_forager: {
    id: 'fungoid_forager',
    name: { zh: '菌林采者', en: 'Fungoid Gatherer' },
    title: { zh: '孢子行者', en: 'Spore Gatherer' },
    race: 'fungoid',
    faction: 'mycelium',
    isUnique: false,
    role: 'merchant',
    artKey: 'fog',
    description: {
      zh: '浑身覆满湿润苔藓与菌褶的温和采摘者，对菌落声誉良好者敞开交易。',
      en: 'Moss-cloaked fungoid trading antidotes, mushrooms, and botanical oddities.',
    },
    baseStockIds: [
      'antidote',
      'milk_mushroom',
      'chlorophyll_essence',
      'mana_elixir',
      'violet',
      'tough_vine',
      'life_essence',
      'purifying_draught',
      'quietwood_dew',
    ],
    combatEnemyId: 'enemy_fungoid_forager',
  },
  darkkin_drifter: {
    id: 'darkkin_drifter',
    name: { zh: '暗裔流民', en: 'Darkkin Drifter' },
    title: { zh: '影隙行者', en: 'Shadow Drifter' },
    race: 'darkkin',
    faction: 'darkkin_court',
    isUnique: false,
    role: 'merchant',
    artKey: 'fog',
    description: {
      zh: '面覆黑纱的暗裔流浪者，偏爱交易禁忌法卷与奇异花卉。',
      en: 'Veiled Darkkin trading forbidden scrolls and strange blooms.',
    },
    baseStockIds: [
      'tome_abyssal_gaze',
      'mana_elixir',
      'altar_relic',
      'fake_flower',
      'enhance_stone',
      'shadow_shard',
      'greater_mana_elixir',
      'moon_dew',
    ],
    combatEnemyId: 'enemy_darkkin_drifter',
  },
};

const EPHEMERAL_NAME_POOLS: Record<string, LocalizedText[]> = {
  wanderer_peddler: [
    { zh: '货郎维克', en: 'Vick the Tinker' },
    { zh: '背篓老人托马', en: 'Old Toma' },
    { zh: '流民货商伊莎', en: 'Isha the Peddler' },
  ],
  frost_scout: [
    { zh: '霜裔哨兵卡恩', en: 'Frostborn Kaen' },
    { zh: '冰脊巡者斯嘉', en: 'Frostborn Skja' },
    { zh: '寒骨斥候奥尔', en: 'Frostborn Orl' },
  ],
  fungoid_forager: [
    { zh: '菌林采者莫尔', en: 'Fungoid Mor' },
    { zh: '孢囊行者苔丝', en: 'Fungoid Tess' },
    { zh: '伞冠游者努姆', en: 'Fungoid Num' },
  ],
  darkkin_drifter: [
    { zh: '暗裔流民墨影', en: 'Darkkin Shade' },
    { zh: '黑纱行者夜瞳', en: 'Darkkin Vesper' },
    { zh: '影隙客塞斯', en: 'Darkkin Seth' },
  ],
};

export function pickEphemeralNpcName(
  npcId: string,
  generation: number,
  encounterSeq: number,
  previousNameZh?: string
): LocalizedText {
  const npc = NPCS_CATALOG[npcId];
  const pool = EPHEMERAL_NAME_POOLS[npcId];
  if (!pool || pool.length === 0) return npc?.name ?? { zh: npcId, en: npcId };
  let idx = Math.abs(generation + encounterSeq) % pool.length;
  if (previousNameZh && pool.length > 1 && pool[idx].zh === previousNameZh) {
    idx = (idx + 1) % pool.length;
  }
  return pool[idx];
}

export function resolveNpcDisplayName(npcId: string, state: GameState): LocalizedText {
  const npc = NPCS_CATALOG[npcId];
  if (!npc) return { zh: npcId, en: npcId };
  if (npc.isUnique) return npc.name;
  if (state.ephemeralNpcNames[npcId]) {
    return state.ephemeralNpcNames[npcId];
  }
  return pickEphemeralNpcName(npcId, state.generation, state.activeEventSeq ?? 1);
}

/**
 * 统一敌人与可战斗 NPC 数据库
 */
export const ENEMIES_CATALOG: Record<string, EnemyDefinition> = {
  snow_wolf: {
    id: 'snow_wolf',
    tier: 'normal',
    name: { zh: '雪原饥狼', en: 'Starving Snow Wolf' },
    description: { zh: '毛皮结冰的饥饿灰狼，爪牙锋利且动作迅捷。', en: 'Gaunt frost-coated wolf lunging from the drifts.' },
    race: 'wildfolk',
    faction: 'wild_spirits',
    baseHp: 18,
    baseAtk: 4,
    goldReward: 8,
    lootItems: ['raw_meat'],
    supplementalLoot: { tierShare: 1 / 2, items: ['bone_material'] },
    escapeAllowed: true,
  },
  wild_boar: {
    id: 'wild_boar',
    tier: 'normal',
    name: { zh: '狂暴霜獠野猪', en: 'Frost-Tusk Wild Boar' },
    description: { zh: '皮糙肉厚的雪原野猪，撞击凶猛，击败可得野猪肉。', en: 'Armored mountain boar yielding Wild Boar Meat.' },
    race: 'wildfolk',
    faction: 'wild_spirits',
    baseHp: 24,
    baseAtk: 5,
    goldReward: 10,
    guaranteedDrop: 'boar_meat',
    supplementalLoot: { tierShare: 1, items: ['boar_hide'] },
    escapeAllowed: true,
  },
  hunting_yeti: {
    id: 'hunting_yeti',
    tier: 'elite',
    name: { zh: '狂怒雪人', en: 'Enraged Yeti' },
    description: { zh: '循着同类血肉或雪绒花气息追来的巨型雪怪，双拳如砸落的冰岩。', en: 'Colossal Yeti drawn by Yeti flesh or Edelweiss scent.' },
    race: 'frostborn',
    faction: 'frost_kin',
    baseHp: 34,
    baseAtk: 7,
    goldReward: 18,
    guaranteedDrop: 'yeti_meat',
    lootItems: ['enhance_stone'],
    supplementalLoot: { tierShare: 2 / 3, items: ['frost_core', 'bone_material'] },
    escapeAllowed: true,
  },
  boss_giant_elk: {
    id: 'boss_giant_elk',
    tier: 'boss',
    name: { zh: 'BOSS · 荒野巨鹿', en: 'BOSS · The Giant Elk' },
    description: { zh: '冠绝群林的古神级巨鹿，每次冲撞都震落树梢积雪。击败它可获得唯一掉落「麋鹿肉」。', en: 'Ancient sovereign of the wilds. Drops Giant Elk Meat upon defeat.' },
    race: 'wildfolk',
    faction: 'wild_spirits',
    npcId: 'giant_elk',
    isUniqueNpc: true,
    isBoss: true,
    baseHp: 56,
    baseAtk: 8,
    goldReward: 38,
    guaranteedDrop: 'elk_meat',
    lootItems: ['ward_charm', 'enhance_stone'],
    escapeAllowed: true,
  },
  enemy_frost_scout: {
    id: 'enemy_frost_scout',
    tier: 'elite',
    name: { zh: '敌对霜裔斥候', en: 'Hostile Frostborn Scout' },
    description: { zh: '举起霜铁战斧拦路的霜裔战士，对你的杀意毫不掩饰。', en: 'Frostborn warrior barring the gorge with a frostiron axe.' },
    race: 'frostborn',
    faction: 'frost_kin',
    npcId: 'frost_scout',
    isUniqueNpc: false,
    baseHp: 28,
    baseAtk: 6,
    goldReward: 16,
    lootItems: ['whetstone', 'frost_axe'],
    supplementalLoot: { tierShare: 3 / 6, items: ['frost_core', 'frost_core', 'frostmarrow_elixir'] },
    escapeAllowed: true,
  },
  enemy_fungoid_forager: {
    id: 'enemy_fungoid_forager',
    tier: 'normal',
    name: { zh: '狂躁菌林采者', en: 'Agitated Fungoid' },
    description: { zh: '喷吐麻痹孢子的菌裔战士。', en: 'Fungoid releasing stinging spores in self-defense.' },
    race: 'fungoid',
    faction: 'mycelium',
    npcId: 'fungoid_forager',
    isUniqueNpc: false,
    baseHp: 24,
    baseAtk: 5,
    goldReward: 14,
    lootItems: ['milk_mushroom', 'antidote'],
    supplementalLoot: { tierShare: 2 / 4, items: ['life_essence', 'tough_vine'] },
    escapeAllowed: true,
  },
  enemy_darkkin_drifter: {
    id: 'enemy_darkkin_drifter',
    tier: 'elite',
    name: { zh: '暗裔影卫', en: 'Darkkin Shadowblade' },
    description: { zh: '从黑雾中现身的暗裔死士，刃尖缠绕精神寒意。', en: 'Veiled Darkkin assailant striking from cold mist.' },
    race: 'darkkin',
    faction: 'darkkin_court',
    npcId: 'darkkin_drifter',
    isUniqueNpc: false,
    baseHp: 30,
    baseAtk: 7,
    goldReward: 20,
    lootItems: ['tome_abyssal_gaze', 'mana_elixir'],
    supplementalLoot: { tierShare: 3 / 6, items: ['shadow_shard', 'shadow_shard', 'moon_dew'] },
    escapeAllowed: true,
  },
  enemy_npc_erin: {
    id: 'enemy_npc_erin',
    tier: 'unique_npc',
    name: { zh: '测绘师艾琳（敌对）', en: 'Erin the Cartographer (Hostile)' },
    description: { zh: '被逼入绝境的测绘师拔出防身短刃。', en: 'Cornered cartographer drawing her ranger blade.' },
    race: 'human',
    faction: 'wanderers',
    npcId: 'erin',
    isUniqueNpc: true,
    baseHp: 24,
    baseAtk: 5,
    goldReward: 24,
    guaranteedDrop: 'cracked_compass',
    escapeAllowed: true,
  },
  enemy_npc_lin: {
    id: 'enemy_npc_lin',
    tier: 'unique_npc',
    name: { zh: '医师林（敌对）', en: 'Lin the Physician (Hostile)' },
    description: { zh: '荒原医师握紧手术银刀自卫。', en: 'The physician defends herself with a surgical blade.' },
    race: 'human',
    faction: 'wanderers',
    npcId: 'lin',
    isUniqueNpc: true,
    baseHp: 26,
    baseAtk: 5,
    goldReward: 22,
    guaranteedDrop: 'antidote',
    lootItems: ['field_bandage'],
    supplementalLoot: { tierShare: 1 / 2, items: ['purifying_draught'] },
    escapeAllowed: true,
  },
  enemy_npc_kael: {
    id: 'enemy_npc_kael',
    tier: 'unique_npc',
    name: { zh: '猎手凯德（敌对）', en: 'Kael the Hunter (Hostile)' },
    description: { zh: '经验丰富的断矢猎手，长矛刺击极准。', en: 'Seasoned hunter striking back with deadly precision.' },
    race: 'human',
    faction: 'wanderers',
    npcId: 'kael',
    isUniqueNpc: true,
    baseHp: 32,
    baseAtk: 7,
    goldReward: 25,
    guaranteedDrop: 'hunter_spear',
    escapeAllowed: true,
  },
  enemy_npc_marrow: {
    id: 'enemy_npc_marrow',
    tier: 'unique_npc',
    name: { zh: '行商马罗（敌对）', en: 'Marrow the Peddler (Hostile)' },
    description: { zh: '油灯行商掀翻货箱，抽出藏在斗篷下的钢刃。', en: 'The peddler overturns his crate and draws concealed steel.' },
    race: 'human',
    faction: 'wanderers',
    npcId: 'marrow',
    isUniqueNpc: true,
    baseHp: 30,
    baseAtk: 6,
    goldReward: 42,
    guaranteedDrop: 'enhance_stone',
    lootItems: ['whetstone', 'field_bandage'],
    supplementalLoot: { tierShare: 1 / 3, items: ['reinforced_coating'] },
    escapeAllowed: true,
  },
  enemy_npc_nyx: {
    id: 'enemy_npc_nyx',
    tier: 'unique_npc',
    name: { zh: '尼克斯（敌对）', en: 'Nyx (Hostile)' },
    description: { zh: '暗裔低语者撕开幽影帷幕，发动精神冲击。', en: 'The Darkkin emissary lashes out with psychic shadows.' },
    race: 'darkkin',
    faction: 'darkkin_court',
    npcId: 'nyx',
    isUniqueNpc: true,
    baseHp: 36,
    baseAtk: 8,
    goldReward: 34,
    guaranteedDrop: 'tome_abyssal_gaze',
    escapeAllowed: true,
  },
  enemy_npc_mushroom: {
    id: 'enemy_npc_mushroom',
    tier: 'unique_npc',
    name: { zh: '狂怒巨菇', en: 'Furious Mycelium' },
    description: { zh: '被激怒的会说话蘑菇喷出浓烈毒雾。', en: 'Provoked Talking Mushroom spewing toxic clouds.' },
    race: 'fungoid',
    faction: 'mycelium',
    npcId: 'talking_mushroom',
    isUniqueNpc: true,
    baseHp: 28,
    baseAtk: 6,
    goldReward: 15,
    guaranteedDrop: 'milk_mushroom',
    escapeAllowed: true,
  },
  enemy_npc_wanderer: {
    id: 'enemy_npc_wanderer',
    tier: 'normal',
    name: { zh: '绝望行商', en: 'Desperate Peddler' },
    description: { zh: '拔出匕首拼死抵抗的雪原流民货商。', en: 'Trail tinker fighting desperately with a dagger.' },
    race: 'human',
    faction: 'wanderers',
    npcId: 'wanderer_peddler',
    isUniqueNpc: false,
    baseHp: 22,
    baseAtk: 5,
    goldReward: 22,
    guaranteedDrop: 'field_bandage',
    escapeAllowed: true,
  },
  // ===== V0.4.0 Phase 2 Batch 1 新增 4 种原型敌人 =====
  bird_flock: {
    id: 'bird_flock',
    tier: 'normal',
    name: { zh: '鸟群', en: 'Wild Bird Flock' },
    description: {
      zh: '栖于霜松枯枝的饥饿寒鸦与林雀群，首次反击时会俯冲啄夺你的干粮。',
      en: 'A hungry flock of frost-crows and finches; their first counterattack snatches rations (-3 Satiety).',
    },
    baseHp: 14,
    baseAtk: 3,
    goldReward: 7,
    lootItems: ['red_berry', 'blue_berry'],
    escapeAllowed: true,
  },
  skeleton_swordsman: {
    id: 'skeleton_swordsman',
    tier: 'normal',
    name: { zh: '骷髅剑士', en: 'Skeleton Swordsman' },
    description: {
      zh: '游荡于白骨界碑与古祭坛的残甲骸骨，起手举盾招架首个普攻（伤害 -3，最低 1，法术与骨刺可绕过）。',
      en: 'Ruin-bound skeletal fighter whose opening guard reduces your first physical hit by 3 (min 1; spells & Bone Spike bypass).',
    },
    baseHp: 22,
    baseAtk: 5,
    goldReward: 12,
    lootItems: ['whetstone', 'rusty_dagger'],
    bonusMaterialDrop: { itemId: 'bone_material', chance: 0.45 },
    escapeAllowed: true,
  },
  bloodhound: {
    id: 'bloodhound',
    tier: 'elite',
    name: { zh: '血犬', en: 'Bloodhound' },
    description: {
      zh: '潜伏于霜蚀裂谷的凶戾赤瞳猎犬，第二次反击将撕裂伤口施加「流血」（每场至多一次）。',
      en: 'Ferocious crimson-eyed hound prowling the gorge; its second counterattack inflicts Bleeding (once per combat).',
    },
    baseHp: 32,
    baseAtk: 6,
    goldReward: 18,
    lootItems: ['field_bandage', 'stamina_tonic'],
    bonusMaterialDrop: { itemId: 'life_essence', chance: 0.20 },
    escapeAllowed: true,
  },
  thorn_bush: {
    id: 'thorn_bush',
    tier: 'elite',
    name: { zh: '荆棘丛', en: 'Thorn Bush' },
    description: {
      zh: '缠绕松径的活体毒刺丛，近战每次命中均反伤 1 点生命（致死一击或装备荆鞭可免除）。',
      en: 'Living bramble thicket lining the pine trail; deals 1 melee thorns damage per non-lethal hit (prevented by Thorn Whip).',
    },
    baseHp: 23,
    baseAtk: 2,
    goldReward: 12,
    lootItems: ['red_berry'],
    bonusMaterialDrop: { itemId: 'tough_vine', chance: 0.60 },
    escapeAllowed: true,
  },
  // ===== V0.4.0 Phase 2 Batch 2 新增 6 种原型敌人 =====
  monkey: {
    id: 'monkey',
    tier: 'normal',
    name: { zh: '猴子', en: 'Wild Monkey' },
    description: {
      zh: '林缘树梢上鬼祟机敏的荒野野猴，首次反击会顺手藏起至多 3 枚金币（胜利归还，撤退损失）。',
      en: 'Nimble forest-edge monkey whose first counterattack stashes up to 3 Gold (returned on win, lost on retreat).',
    },
    baseHp: 16,
    baseAtk: 3,
    goldReward: 8,
    lootItems: ['yellow_berry', 'sugarcane'],
    escapeAllowed: true,
  },
  darkkin_imp: {
    id: 'darkkin_imp',
    tier: 'normal',
    name: { zh: '暗裔小鬼', en: 'Darkkin Imp' },
    description: {
      zh: '低语断崖间游荡的阴影小鬼：反击无视常规防御减伤（不穿透鬼魅/影子/屏障/乏力），且每次反击额外损失 2 理智。',
      en: 'Rift-born Darkkin imp: counters pierce standard defense reductions (not Phantom/Shadow/Barrier/Weaken) and drain -2 Sanity.',
    },
    baseHp: 19,
    baseAtk: 4,
    goldReward: 13,
    lootItems: ['mana_elixir'],
    bonusMaterialDrop: { itemId: 'shadow_shard', chance: 0.25 },
    ignoresDefense: true,
    escapeAllowed: true,
  },
  darkkin_blade_fiend: {
    id: 'darkkin_blade_fiend',
    tier: 'elite',
    name: { zh: '暗裔剑魔', en: 'Darkkin Blade Fiend' },
    description: {
      zh: '暗裔回廊的漆黑持剑魔物：反击无视常规防御减伤，且每逢第三次反击额外斩落 4 点理智。',
      en: 'Obsidian-bladed fiend of the Darkkin Cloister: counters pierce standard defense reductions and every 3rd counter drains -4 Sanity.',
    },
    baseHp: 34,
    baseAtk: 7,
    goldReward: 22,
    lootItems: ['whetstone', 'mana_elixir'],
    bonusMaterialDrop: { itemId: 'shadow_shard', chance: 0.45 },
    ignoresDefense: true,
    escapeAllowed: true,
  },
  pillbug: {
    id: 'pillbug',
    tier: 'elite',
    name: { zh: '西瓜虫', en: 'Giant Pillbug' },
    description: {
      zh: '菌毯湿地重甲巨虫：偶数回合缩壳使普攻伤害减半（向上取整），法术不受影响。',
      en: 'Armored marsh pillbug: curls up on even rounds, halving physical strike damage (rounded up); spells bypass.',
    },
    baseHp: 27,
    baseAtk: 5,
    goldReward: 15,
    lootItems: ['milk_mushroom'],
    bonusMaterialDrop: { itemId: 'bone_material', chance: 0.35 },
    escapeAllowed: true,
  },
  boar_king: {
    id: 'boar_king',
    tier: 'elite',
    name: { zh: '野猪王', en: 'Wild Boar King' },
    description: {
      zh: '雄踞深林的巨獠野猪首领：首次生命跌至半血及以下时狂怒蓄力，下一次反击基础攻击 +3。',
      en: 'Colossal tusked boar sovereign: the first time it drops to half HP or below, its next counter gains +3 base ATK.',
    },
    baseHp: 40,
    baseAtk: 7,
    goldReward: 21,
    guaranteedDrop: 'boar_meat',
    lootItems: ['whetstone'],
    bonusMaterialDrop: { itemId: 'boar_hide', chance: 0.60 },
    escapeAllowed: true,
  },
  snow_king: {
    id: 'snow_king',
    tier: 'elite',
    name: { zh: '雪王', en: 'The Snow King' },
    description: {
      zh: '盘踞嚎风雪脊与雪暴隘口的古霜巨王：每第三次反击释放寒潮额外抽干 6 点体力。',
      en: 'Ancient frost monarch of the howling ridges: every 3rd counterattack drains an extra 6 Stamina.',
    },
    baseHp: 46,
    baseAtk: 8,
    goldReward: 28,
    lootItems: ['stamina_tonic'],
    bonusMaterialDrop: { itemId: 'frost_core', chance: 0.45 },
    escapeAllowed: true,
  },
  // ===== V0.4.0 终局敌人、稀有怪、BOSS 与最终 BOSS 双形态 =====
  mantis_god: {
    id: 'mantis_god',
    tier: 'elite',
    name: { zh: '精英 · 螳螂神', en: 'Elite · Mantis God' },
    description: {
      zh: '盘踞蜕壳祭坛的巨型螳螂神裔：每第 2 次反击发动双镰连斩（追加 50% 向上取整伤害）并施加「流血」；击败保底掉落螳螂神双臂组件之一。',
      en: 'Towering scythe-bearing predator of the Molting Altar: every 2nd counter performs a twin slash (+50% rounded up) and inflicts Bleeding; guarantees a Mantis Scythe arm.',
    },
    race: 'wildfolk',
    faction: 'wild_spirits',
    baseHp: 52,
    baseAtk: 9,
    goldReward: 34,
    lootItems: ['enhance_stone', 'reinforced_coating'],
    supplementalLoot: { tierShare: 0.25, items: ['mantis_left_arm', 'mantis_right_arm'] },
    bonusMaterialDrop: { itemId: 'mantis_right_arm', chance: 0.45 },
    escapeAllowed: true,
  },
  omniscience_skull: {
    id: 'omniscience_skull',
    tier: 'elite',
    name: { zh: '稀有 · 全知头骨', en: 'Rare · Omniscient Skull' },
    description: {
      zh: '低语古迹中漂浮的全知白骨：无视常规防御，每次反击侵蚀 3 点理智；每第 3 次反击施展「裂魂凝视」（+5 伤，高理智 ≥50 或屏障/影子可化解）。',
      en: 'Floating prophetic skull: pierces standard defense, drains -3 Sanity per counter, and every 3rd counter casts Soul Shear (+5 dmg, negated by Sanity >= 50 or Barrier/Shadow).',
    },
    baseHp: 44,
    baseAtk: 7,
    goldReward: 32,
    guaranteedDrop: 'soul_fragment',
    lootItems: ['tome_dark_erosion', 'moon_dew'],
    bonusMaterialDrop: { itemId: 'shadow_shard', chance: 0.50 },
    ignoresDefense: true,
    escapeAllowed: true,
  },
  boss_raven: {
    id: 'boss_raven',
    tier: 'boss',
    isBoss: true,
    name: { zh: 'BOSS · 失物渡鸦', en: 'BOSS · The Raven' },
    description: {
      zh: '掌管荒野失物与讣告的巨型寒鸦主宰：奇数次反击啄夺 4 饱食与 2 理智，每第 3 次反击后振翼闪避下一次普攻（普攻减半，法术可直击）。',
      en: 'Colossal sovereign of lost wares and obituaries: odd counters snatch -4 Satiety & -2 Sanity; every 3rd counter triggers a wing-dodge halving your next physical strike (spells bypass).',
    },
    baseHp: 62,
    baseAtk: 9,
    goldReward: 46,
    guaranteedDrop: 'soul_fragment',
    lootItems: ['tome_shadow', 'reinforced_coating'],
    bonusMaterialDrop: { itemId: 'shadow_shard', chance: 0.65 },
    escapeAllowed: true,
  },
  boss_treant: {
    id: 'boss_treant',
    tier: 'boss',
    isBoss: true,
    name: { zh: 'BOSS · 枯荣古树人', en: 'BOSS · Ancient Treant' },
    description: {
      zh: '深根于古林的参天巨树守护者：每次反击后再生 +6 生命（本回合受到火焰伤害或「生命」圣刃命中时阻断再生）；击败保底掉落「树心」。',
      en: 'Colossal forest guardian: regenerates +6 HP after each counter unless burned by fire or struck by [Life] this round; guarantees [Heart of the Treant].',
    },
    race: 'wildfolk',
    faction: 'wild_spirits',
    baseHp: 74,
    baseAtk: 8,
    goldReward: 50,
    guaranteedDrop: 'tree_heart',
    lootItems: ['life_essence', 'greater_health_potion'],
    bonusMaterialDrop: { itemId: 'pine_resin', chance: 0.80 },
    escapeAllowed: true,
  },
  boss_shadow_lord: {
    id: 'boss_shadow_lord',
    tier: 'boss',
    isBoss: true,
    name: { zh: 'BOSS · 暗影大人', en: 'BOSS · The Shadow Lord' },
    description: {
      zh: '暗影茶席的无面主宰：反击无视常规防御并侵蚀 3 点理智，若玩家理智低于 40 则每第 2 次反击额外 +2 攻；击败保底掉落「梦魇物质」。',
      en: 'Faceless sovereign of the silent tea: pierces standard defense, drains -3 Sanity per counter, and gains +2 ATK on every 2nd counter if Sanity < 40; guarantees [Nightmare Matter].',
    },
    race: 'darkkin',
    faction: 'darkkin_court',
    baseHp: 68,
    baseAtk: 10,
    goldReward: 54,
    guaranteedDrop: 'nightmare_matter',
    lootItems: ['tome_abyssal_gaze', 'moon_dew'],
    bonusMaterialDrop: { itemId: 'soul_fragment', chance: 0.55 },
    ignoresDefense: true,
    escapeAllowed: true,
  },
  boss_wilds_heart_form1: {
    id: 'boss_wilds_heart_form1',
    tier: 'boss',
    isBoss: true,
    name: { zh: '最终 BOSS · 荒野之心（第一形态·永冻巨骸）', en: 'FINAL BOSS · Heart of Wilds (Phase I: Frozen Vessel)' },
    description: {
      zh: '守望塔底苏醒的荒野巨骸：偶数回合凝结永冻外骸使普攻减半（法术、火焰与终局破壳武器可穿透），每第 3 次反击抽干 5 体力与 3 理智；击碎外骸后将蜕变为第二形态！',
      en: 'Awakened permafrost vessel beneath the Watchtower: halves physical hits on even rounds (bypassed by spells/fire/endgame piercers) and drains -5 Stamina & -3 Sanity every 3rd counter. Shattering it triggers Phase II!',
    },
    baseHp: 68,
    baseAtk: 8,
    goldReward: 0,
    escapeAllowed: true,
  },
  boss_wilds_heart_form2: {
    id: 'boss_wilds_heart_form2',
    tier: 'boss',
    isBoss: true,
    name: { zh: '最终 BOSS · 荒野之心（第二形态·低语真核）', en: 'FINAL BOSS · Heart of Wilds (Phase II: Whispering Core)' },
    description: {
      zh: '外骸碎裂后露出的搏动真核：无视常规防御，每次反击侵蚀 3 点理智；每第 2 次反击再生 +5 生命（火焰法术、余烬之刃、「生命」圣刃或「龙吟四海」可阻断）。',
      en: 'Exposed pulsing core of the Wilds: pierces standard defense, drains -3 Sanity per counter, and regenerates +5 HP every 2nd counter unless burned by fire, [Life], or [Dragon Roar].',
    },
    baseHp: 58,
    baseAtk: 9,
    goldReward: 80,
    guaranteedDrop: 'tree_heart',
    lootItems: ['nightmare_matter', 'soul_fragment'],
    ignoresDefense: true,
    escapeAllowed: true,
  },
};

/** 唯一 NPC 的本局击杀和世界永久死亡均有效。普通行商可以由新个体接替。 */
export function isUniqueNpcSlain(npcId: string, state: GameState, world?: WorldHistory): boolean {
  return NPCS_CATALOG[npcId]?.isUnique === true &&
    (state.slainNpcIdsThisRun?.includes(npcId) === true || world?.slainUniqueNpcIds.includes(npcId) === true);
}

export function currentEncounterShop(state: GameState): EncounterShop | undefined {
  const shop = state.encounterShop;
  return shop && shop.runId === state.runId && shop.generation === state.generation &&
    shop.nodeId === state.currentNodeId && shop.eventId === state.currentEventId &&
    shop.eventSeq === (state.activeEventSeq ?? 1) ? shop : undefined;
}

export function snapshotShop(state: GameState, trade: TradeSession, choiceId: string): EncounterShop {
  return {
    runId: trade.runId, generation: trade.generation, nodeId: trade.nodeId,
    eventId: state.currentEventId, eventSeq: state.activeEventSeq ?? 1, npcId: trade.npcId, choiceId,
    remaining: Object.fromEntries(trade.offers.map(o => [o.itemId, o.stock])),
  };
}

export function initialTradeStock(npcId: string, itemId: ItemId): number {
  return tradeStockIds(npcId).includes(itemId) ? (ITEMS_CATALOG[itemId].stackable ? 2 : 1) : 0;
}

function tradeStockIds(npcId: string): ItemId[] {
  return NPCS_CATALOG[npcId].baseStockIds ?? ['field_bandage', 'antidote', 'whetstone'];
}

/**
 * 动态生成 NPC 交易会话：商品池与价格随 NPC 身份、种族、阵营声誉、杀戮气息与荒野呼唤变化
 */
export function buildNpcTradeSession(
  npcId: string,
  state: GameState,
  world?: WorldHistory
): TradeSession {
  const npc = NPCS_CATALOG[npcId];
  const displayName = resolveNpcDisplayName(npcId, state);
  const owner = {
    nodeId: state.currentNodeId, runId: state.runId ?? '', generation: state.generation,
    revision: state.tradeRevision ?? 0,
  };
  const factionRep = state.factionReputations[npc.faction] ?? 0;
  const npcRel = state.npcRelations[npcId] ?? 0;
  const hasRafflesiaHostility = state.flowerLanguage.usedFlowersThisRun.includes('rafflesia');
  const hasShadowMeldHostility =
    state.flowerLanguage.permanent.includes('shadow_meld') && npc.race !== 'darkkin';
  const hasKillingAura = state.killingAuraRaces.includes(npc.race);

  let refusedReason: LocalizedText | undefined;
  if (isUniqueNpcSlain(npcId, state, world)) {
    refusedReason = {
      zh: `${displayName.zh}已死亡，无法交易。`,
      en: `${displayName.en} is dead. Trade is unavailable.`,
    };
  } else if (hasKillingAura) {
    refusedReason = {
      zh: `你身上带着针对${RACE_LABELS[npc.race].zh}的杀戮气息，${displayName.zh}冷冷收起货箱拒绝与你交易！`,
      en: `Sensing killing aura against ${RACE_LABELS[npc.race].en}, ${displayName.en} refuses to trade!`,
    };
  } else if (hasShadowMeldHostility) {
    refusedReason = {
      zh: `你身上的暗裔「融入暗影」花语令异族警惕万分，${displayName.zh}拒绝交易。`,
      en: `Your Darkkin Shadow Meld alienates other races; ${displayName.en} refuses trade.`,
    };
  } else if (hasRafflesiaHostility || factionRep <= REPUTATION_CONFIG.hostileReputationThreshold || npcRel <= -20) {
    refusedReason = {
      zh: `${displayName.zh}对你充满敌意与厌恶，拒绝任何交易往来。`,
      en: `${displayName.en} is hostile toward you and refuses all trade.`,
    };
  }

  if (refusedReason) {
    return {
      ...owner,
      npcId,
      npcName: displayName,
      race: npc.race,
      faction: npc.faction,
      refusedReason,
      offers: [],
    };
  }

  const basePriceFactor =
    factionRep >= REPUTATION_CONFIG.friendlyReputationThreshold || npcRel >= 20
      ? REPUTATION_CONFIG.friendlyPriceFactor
      : factionRep < 0
        ? REPUTATION_CONFIG.waryPriceFactor
        : 1.0;

  let priceFactor = basePriceFactor;
  let firstItemDiscountActive = false;
  let charmDiscountActive = false;
  let caravanWantedSurcharge = false;
  if (world && (npcId === 'wanderer_peddler' || npcId === 'marrow')) {
    if (isCaravanWanted(world)) {
      priceFactor *= 2;
      caravanWantedSurcharge = true;
    } else if (getConsumableCaravanDiscountGen(world, state.generation) !== null) {
      firstItemDiscountActive = true;
      priceFactor *= REPUTATION_CONFIG.friendlyPriceFactor;
    }
  }
  // 魅力法术首件九折：非敌对且未遭通缉时生效；与现有更优折扣（商路八五折/友好声誉八五折）择优不叠加，且不白白消耗魅力
  if (
    !caravanWantedSurcharge &&
    !firstItemDiscountActive &&
    basePriceFactor >= EXPLORATION_SPELL_CONFIG.charmTradePriceFactor &&
    state.explorationSpellEffects?.charmTradeDiscountActive
  ) {
    charmDiscountActive = true;
    priceFactor *= EXPLORATION_SPELL_CONFIG.charmTradePriceFactor;
  }

  const baseList = tradeStockIds(npcId);
  const shop = currentEncounterShop(state);
  const offers: TradeItemOffer[] = [];
  const call30Items = new Set<ItemId>([
    'greater_health_potion',
    'greater_calming_potion',
    'greater_mana_elixir',
    'purifying_draught',
    'ironskin_tonic',
    'reinforced_coating',
    'frost_core',
    'life_essence',
    'shadow_shard',
  ]);
  const call35Items = new Set<ItemId>([
    'frostmarrow_elixir',
    'quietwood_dew',
    'moon_dew',
  ]);

  for (const itemId of baseList) {
    const def = ITEMS_CATALOG[itemId];
    // 高阶货物随荒野呼唤解锁
    if (
      (itemId === 'ember_blade' || itemId === 'frost_axe' || itemId === 'enhance_stone') &&
      state.wildsCall < WILDS_CALL_CONFIG.highTierCallThreshold &&
      npcId !== 'frost_scout'
    ) {
      continue;
    }
    if (call30Items.has(itemId) && state.wildsCall < WILDS_CALL_CONFIG.highTierCallThreshold) {
      continue;
    }
    if (call35Items.has(itemId) && state.wildsCall < 35) {
      continue;
    }
    if (itemId === 'tome_abyssal_gaze' && state.sanity >= 60 && npc.race !== 'darkkin') {
      continue;
    }
    const price = Math.max(2, Math.round(def.basePrice * priceFactor));
    const originalPrice =
      firstItemDiscountActive || charmDiscountActive || caravanWantedSurcharge
        ? Math.max(2, Math.round(def.basePrice * basePriceFactor))
        : undefined;
    offers.push({
      itemId,
      price,
      ...(originalPrice !== undefined ? { originalPrice } : {}),
      stock: (shop?.npcId === npcId ? shop.remaining[itemId] : undefined) ?? initialTradeStock(npcId, itemId),
    });
  }

  return {
    ...owner,
    npcId,
    npcName: displayName,
    race: npc.race,
    faction: npc.faction,
    offers,
    ...(firstItemDiscountActive ? { firstItemDiscountActive: true } : {}),
    ...(charmDiscountActive ? { charmDiscountActive: true } : {}),
    ...(caravanWantedSurcharge ? { caravanWantedSurcharge: true } : {}),
  };
}

/** 读档与交易入口共用。旧会话缺少来源时不能推定它属于当前节点。 */
export function tradeBelongsToRun(state: GameState, world?: WorldHistory): boolean {
  const trade = state.trade;
  const shop = currentEncounterShop(state);
  return !!trade && !state.combat && !!state.runId && trade.runId === state.runId &&
    trade.generation === state.generation && trade.nodeId === state.currentNodeId &&
    (!state.encounterShop || shop?.npcId === trade.npcId) &&
    Number.isSafeInteger(trade.revision) && trade.revision >= 0 && trade.revision === (state.tradeRevision ?? 0) &&
    Object.hasOwn(NPCS_CATALOG, trade.npcId) && Array.isArray(trade.offers) &&
    trade.offers.every(offer => offer && Object.hasOwn(ITEMS_CATALOG, offer.itemId) &&
      Number.isSafeInteger(offer.price) && offer.price > 0 && Number.isSafeInteger(offer.stock) && offer.stock >= 0 &&
      (!shop || (shop.remaining[offer.itemId] ?? initialTradeStock(trade.npcId, offer.itemId)) === offer.stock)) &&
    (!world || world.generation === state.generation) && !isUniqueNpcSlain(trade.npcId, state, world);
}
