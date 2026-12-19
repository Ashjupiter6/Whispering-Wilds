import type { ItemCategory, Language } from '../../game/types.ts';

export type RegionArtKey =
  | 'pine_forest'
  | 'whispering_cliff'
  | 'ancient_altar'
  | 'mycelium_marsh'
  | 'snow_ridge'
  | 'stag_glade'
  | 'wilds_core';

export type ItemIconKey =
  | 'food_meat'
  | 'food_berry'
  | 'food_mushroom'
  | 'mat_resin'
  | 'mat_metal'
  | 'mat_bone'
  | 'potion_tonic'
  | 'potion_antidote'
  | 'potion_bandage'
  | 'weapon_dagger'
  | 'weapon_spear'
  | 'weapon_axe'
  | 'flower_wild'
  | 'flower_dark'
  | 'spell_tome'
  | 'tool_lantern'
  | 'weapon_cursed'
  | 'weapon_antler'
  | 'weapon_life';

export type NpcPortraitKey = 'erin' | 'marrow';

export type EndingArtKey =
  | 'ending_escape'
  | 'ending_covenant'
  | 'ending_dawn_warden'
  | 'ending_verdant_cycle'
  | 'ending_abyssal_sovereign'
  | 'ending_ashen_loner';

export interface ArtAssetEntry {
  id: string;
  category: 'map' | 'environment' | 'ui' | 'item' | 'npc' | 'ending';
  url: string;
  width: number;
  height: number;
  format: 'webp' | 'svg';
  bytes: number;
  license: 'Original (Whispering Wilds Project)';
  usage: string;
  alt: Record<Language, string>;
}

export const WORLD_MAP_ART: ArtAssetEntry = {
  id: 'world_map',
  category: 'map',
  url: '/src/assets/art/map/world_map.webp',
  width: 1024,
  height: 1024,
  format: 'webp',
  bytes: 327454,
  license: 'Original (Whispering Wilds Project)',
  usage: 'WildsMap.tsx SVG 底层羊皮纸地形图（保留14个动态节点、路线与迷雾层）',
  alt: {
    zh: '古老暗黑奇幻手记风格的荒野羊皮纸地形图，涵盖南麓松林、湿地、断崖、古祭坛、圣林与北方雪脊守望塔',
    en: 'Aged dark-fantasy field-journal parchment terrain map of the Whispering Wilds from southern pinewoods to the northern snow-ridge watchtower',
  },
};

export const REGION_ENVIRONMENT_ART: Record<RegionArtKey, ArtAssetEntry> = {
  pine_forest: {
    id: 'env_pine_forest',
    category: 'environment',
    url: '/src/assets/art/environments/env_pine_forest.webp',
    width: 1280,
    height: 720,
    format: 'webp',
    bytes: 209708,
    license: 'Original (Whispering Wilds Project)',
    usage: '松林区域场景插画（营地边缘、霜松猎径、废弃猎屋及晴朗默认场景）',
    alt: {
      zh: '薄雾弥漫的古老暗黑松林小径，远方隐约可见微弱的暖黄营火余烬',
      en: 'Mist-shrouded ancient dark pine forest trail with faint warm ember light in the distance',
    },
  },
  whispering_cliff: {
    id: 'env_whispering_cliff',
    category: 'environment',
    url: '/src/assets/art/environments/env_whispering_cliff.webp',
    width: 1280,
    height: 720,
    format: 'webp',
    bytes: 177922,
    license: 'Original (Whispering Wilds Project)',
    usage: '低语断崖区域场景插画（低语断崖、迷雾洼地及大雾默认场景）',
    alt: {
      zh: '风蚀嶙峋的低语断崖边缘，灰白寒雾翻涌于深谷之上，崖畔立着一盏孤灯',
      en: 'Weathered sheer cliff overlook above a mist-choked abyss with a lone warm lantern on the ledge',
    },
  },
  ancient_altar: {
    id: 'env_ancient_altar',
    category: 'environment',
    url: '/src/assets/art/environments/env_ancient_altar.webp',
    width: 1280,
    height: 720,
    format: 'webp',
    bytes: 171932,
    license: 'Original (Whispering Wilds Project)',
    usage: '古祭坛区域场景插画（古祭坛废墟、白骨界碑、暗裔回廊）',
    alt: {
      zh: '荒野薄雾中的残破石质古祭坛，风化石柱间残留暗红干涸祭痕与微弱烛火',
      en: 'Ruined stone ancient altar in misty highlands with weathered monoliths, dried crimson markings, and faint taper glow',
    },
  },
  mycelium_marsh: {
    id: 'env_mycelium_marsh',
    category: 'environment',
    url: '/src/assets/art/environments/env_mycelium_marsh.webp',
    width: 1280,
    height: 720,
    format: 'webp',
    bytes: 220540,
    license: 'Original (Whispering Wilds Project)',
    usage: '菌湿地区域场景插画（菌毯湿地）',
    alt: {
      zh: '阴沉迷雾笼罩的幽暗菌毯湿地，枯木与苍白菌群间散落微弱琥珀色孢子微光',
      en: 'Fog-bound dark mycelium marshland with gnarled deadwood, pale fungal clusters, and faint amber spore glow',
    },
  },
  snow_ridge: {
    id: 'env_snow_ridge',
    category: 'environment',
    url: '/src/assets/art/environments/env_snow_ridge.webp',
    width: 1280,
    height: 720,
    format: 'webp',
    bytes: 169444,
    license: 'Original (Whispering Wilds Project)',
    usage: '雪脊区域场景插画（嚎风雪脊、雪暴隘口、霜蚀裂谷及暴雪默认场景）',
    alt: {
      zh: '寒风呼啸的高海拔漆黑岩雪山脊，失踪旅人的暗红残旗在灰白风雪中摇曳',
      en: 'Wind-scoured high mountain snow ridge of charcoal rock and drifting snow with a tattered dark-crimson marker banner',
    },
  },
  stag_glade: {
    id: 'env_stag_glade',
    category: 'environment',
    url: '/src/assets/art/environments/env_stag_glade.webp',
    width: 1280,
    height: 720,
    format: 'webp',
    bytes: 219328,
    license: 'Original (Whispering Wilds Project)',
    usage: '鹿林空地区域场景插画（巨鹿圣林）',
    alt: {
      zh: '静谧阴郁的古老鹿林空地，苍白薄雾穿过古松与苔石，远方隐现巨鹿角剪影',
      en: 'Hushed ancient forest clearing veiled in pale mist with a distant silhouette of great stag antlers among pines',
    },
  },
  wilds_core: {
    id: 'env_wilds_core',
    category: 'environment',
    url: '/src/assets/art/environments/env_wilds_core.webp',
    width: 1280,
    height: 720,
    format: 'webp',
    bytes: 178780,
    license: 'Original (Whispering Wilds Project)',
    usage: '荒野核心区域场景插画（荒野核心·守望塔及终局烽火场景）',
    alt: {
      zh: '荒野极北悬崖之巅的残破石质守望塔，风暴雾霭中塔顶燃起暖黄与暗红交织的孤火',
      en: 'Weathered stone watchtower atop the northernmost abyss of the wilds, crowned by a lone amber and crimson signal flame in swirling mist',
    },
  },
};

export const ITEM_ICON_ASSETS: Record<ItemIconKey, ArtAssetEntry> = {
  food_meat: {
    id: 'icon_food_meat',
    category: 'item',
    url: '/src/assets/art/items/icon_food_meat.webp',
    width: 256,
    height: 256,
    format: 'webp',
    bytes: 16272,
    license: 'Original (Whispering Wilds Project)',
    usage: '肉类与肉干食物图标（生肉、烤肉、野猪肉、麋鹿肉、雪怪肉等）',
    alt: { zh: '熏烤野味与麻绳捆扎肉干图标', en: 'Smoked game meat and dried jerky icon' },
  },
  food_berry: {
    id: 'icon_food_berry',
    category: 'item',
    url: '/src/assets/art/items/icon_food_berry.webp',
    width: 256,
    height: 256,
    format: 'webp',
    bytes: 9522,
    license: 'Original (Whispering Wilds Project)',
    usage: '浆果、果实与块茎食物图标（各色浆果、未知块茎、永恒果实、甘蔗）',
    alt: { zh: '荒野暗红浆果与块茎图标', en: 'Wild forest berries and tuber icon' },
  },
  food_mushroom: {
    id: 'icon_food_mushroom',
    category: 'item',
    url: '/src/assets/art/items/icon_food_mushroom.webp',
    width: 256,
    height: 256,
    format: 'webp',
    bytes: 11508,
    license: 'Original (Whispering Wilds Project)',
    usage: '菌菇与草本食物图标（松茸、乳菇、叶绿素精华、烟叶）',
    alt: { zh: '林地松茸与荒野菌菇图标', en: 'Wild forest matsutake mushrooms icon' },
  },
  mat_resin: {
    id: 'icon_mat_resin',
    category: 'item',
    url: '/src/assets/art/items/icon_mat_resin.webp',
    width: 256,
    height: 256,
    format: 'webp',
    bytes: 12846,
    license: 'Original (Whispering Wilds Project)',
    usage: '天然与有机材料图标（松脂、木炭、藤蔓、猪皮、强化涂层）',
    alt: { zh: '琥珀松脂与冷木炭材料图标', en: 'Amber pine resin and charcoal material icon' },
  },
  mat_metal: {
    id: 'icon_mat_metal',
    category: 'item',
    url: '/src/assets/art/items/icon_mat_metal.webp',
    width: 256,
    height: 256,
    format: 'webp',
    bytes: 10062,
    license: 'Original (Whispering Wilds Project)',
    usage: '锻造石料、金属零件与工具图标（磨刀石、秘银锻石、废铁、火把、罗盘）',
    alt: { zh: '磨刀石与废铁零件图标', en: 'Whetstone and salvaged scrap metal icon' },
  },
  mat_bone: {
    id: 'icon_mat_bone',
    category: 'item',
    url: '/src/assets/art/items/icon_mat_bone.webp',
    width: 256,
    height: 256,
    format: 'webp',
    bytes: 9314,
    license: 'Original (Whispering Wilds Project)',
    usage: '兽骨、暗影碎片与遗物材料图标（寒地兽骨、暗影碎片、骨符、孢子、古物）',
    alt: { zh: '寒地兽骨与蚀刻黑石碎片图标', en: 'Frostland bone and etched shard icon' },
  },
  potion_tonic: {
    id: 'icon_potion_tonic',
    category: 'item',
    url: '/src/assets/art/items/icon_potion_tonic.webp',
    width: 256,
    height: 256,
    format: 'webp',
    bytes: 11152,
    license: 'Original (Whispering Wilds Project)',
    usage: '琥珀药剂与增益饮剂图标（精力药剂、灵泉药剂及炼金药水）',
    alt: { zh: '暖琥珀色精力与灵泉药剂瓶图标', en: 'Warm amber apothecary tonic phial icon' },
  },
  potion_antidote: {
    id: 'icon_potion_antidote',
    category: 'item',
    url: '/src/assets/art/items/icon_potion_antidote.webp',
    width: 256,
    height: 256,
    format: 'webp',
    bytes: 10788,
    license: 'Original (Whispering Wilds Project)',
    usage: '解毒与净化药瓶图标（草药解毒剂、净化/静林类药剂）',
    alt: { zh: '暗红火漆封口的解毒草药瓶图标', en: 'Wax-sealed herbal antidote bottle icon' },
  },
  potion_bandage: {
    id: 'icon_potion_bandage',
    category: 'item',
    url: '/src/assets/art/items/icon_potion_bandage.webp',
    width: 256,
    height: 256,
    format: 'webp',
    bytes: 11976,
    license: 'Original (Whispering Wilds Project)',
    usage: '外伤包扎与止血用品图标（战地绷带与松脂药膏）',
    alt: { zh: '战地亚麻绷带与铜制药膏盒图标', en: 'Linen field bandage and salve tin icon' },
  },
  weapon_dagger: {
    id: 'icon_weapon_dagger',
    category: 'item',
    url: '/src/assets/art/items/icon_weapon_dagger.webp',
    width: 256,
    height: 256,
    format: 'webp',
    bytes: 6932,
    license: 'Original (Whispering Wilds Project)',
    usage: '匕首与利刃类武器图标（锈蚀匕首、余烬之刃、猎刃、咒刃、仪式匕首、手术刀等）',
    alt: { zh: '锈蚀铁匕首与皮革缠柄短刃图标', en: 'Weathered iron hunting dagger icon' },
  },
  weapon_spear: {
    id: 'icon_weapon_spear',
    category: 'item',
    url: '/src/assets/art/items/icon_weapon_spear.webp',
    width: 256,
    height: 256,
    format: 'webp',
    bytes: 5904,
    license: 'Original (Whispering Wilds Project)',
    usage: '长矛、骨刺与长柄武器图标（猎骨长矛、骨刺、鹿角战刃、荆鞭、噬魂鞭笞者）',
    alt: { zh: '寒地兽骨长矛图标', en: 'Bone-tipped hunting spear icon' },
  },
  weapon_axe: {
    id: 'icon_weapon_axe',
    category: 'item',
    url: '/src/assets/art/items/icon_weapon_axe.webp',
    width: 256,
    height: 256,
    format: 'webp',
    bytes: 5594,
    license: 'Original (Whispering Wilds Project)',
    usage: '战斧与重型钝器武器图标（霜铁战斧、朽木棍、骇人骨棒、黑檀木棒、雪王肾结石）',
    alt: { zh: '霜铁战斧与重型战器图标', en: 'Heavy frostiron battle axe icon' },
  },
  flower_wild: {
    id: 'icon_flower_wild',
    category: 'item',
    url: '/src/assets/art/items/icon_flower_wild.webp',
    width: 256,
    height: 256,
    format: 'webp',
    bytes: 10026,
    license: 'Original (Whispering Wilds Project)',
    usage: '普通荒野花卉与花语植物图标',
    alt: { zh: '压制在灰黑石片上的苍白荒野野花图标', en: 'Pressed pale wildflower botanical icon' },
  },
  flower_dark: {
    id: 'icon_flower_dark',
    category: 'item',
    url: '/src/assets/art/items/icon_flower_dark.webp',
    width: 256,
    height: 256,
    format: 'webp',
    bytes: 15668,
    license: 'Original (Whispering Wilds Project)',
    usage: '事件花卉与暗裔遗种专属图标',
    alt: { zh: '暗红与苍灰花瓣、花蕊泛暖金微光的秘境奇花图标', en: 'Rare dark-crimson and pale-ash event blossom icon' },
  },
  spell_tome: {
    id: 'icon_spell_tome',
    category: 'item',
    url: '/src/assets/art/items/icon_spell_tome.webp',
    width: 256,
    height: 256,
    format: 'webp',
    bytes: 11692,
    license: 'Original (Whispering Wilds Project)',
    usage: '全套法术书、探索法卷与禁忌秘卷图标（20余种法卷复用）',
    alt: { zh: '暗红火漆封口的旧羊皮纸法卷与皮革秘本图标', en: 'Wax-sealed parchment spell scroll and leather grimoire icon' },
  },
  tool_lantern: {
    id: 'icon_tool_lantern',
    category: 'item',
    url: '/src/assets/art/items/icon_tool_lantern.webp',
    width: 256,
    height: 256,
    format: 'webp',
    bytes: 10566,
    license: 'Original (Whispering Wilds Project)',
    usage: '探索工具图标（松脂火把、裂纹罗盘等）',
    alt: { zh: '裂纹旧铜罗盘与燃有余烬的松脂火把图标', en: 'Cracked brass compass and pinewood torch icon' },
  },
  weapon_cursed: {
    id: 'icon_weapon_cursed',
    category: 'item',
    url: '/src/assets/art/items/icon_weapon_cursed.webp',
    width: 256,
    height: 256,
    format: 'webp',
    bytes: 7984,
    license: 'Original (Whispering Wilds Project)',
    usage: '终局诅咒/暗裔仪式兵器专属图标（咒刃、泣血、暗裔仪式刺刀）',
    alt: { zh: '刻有暗红干涸符痕的漆黑曲刃咒剑图标', en: 'Curved black-iron cursed blade etched with dried crimson runes icon' },
  },
  weapon_antler: {
    id: 'icon_weapon_antler',
    category: 'item',
    url: '/src/assets/art/items/icon_weapon_antler.webp',
    width: 256,
    height: 256,
    format: 'webp',
    bytes: 9664,
    license: 'Original (Whispering Wilds Project)',
    usage: '终局巨鹿/异兽秘器专属图标（鹿角战刃、噬魂鞭笞者、螳螂双刃）',
    alt: { zh: '巨鹿古角与锻铁绑扎而成的荒野战刃图标', en: 'Forged iron warblade bound to ancient pale stag antlers icon' },
  },
  weapon_life: {
    id: 'icon_weapon_life',
    category: 'item',
    url: '/src/assets/art/items/icon_weapon_life.webp',
    width: 256,
    height: 256,
    format: 'webp',
    bytes: 7690,
    license: 'Original (Whispering Wilds Project)',
    usage: '终局圣光/余烬利刃专属图标（生命圣刃、余烬之刃）',
    alt: { zh: '剑脊泛起微弱暖琥珀辉光的锻铁长刃图标', en: 'Tempered iron blade inlaid with faint warm amber light along its fuller icon' },
  },
};

export const NPC_PORTRAIT_ART: Record<NpcPortraitKey, ArtAssetEntry> = {
  erin: {
    id: 'npc_erin',
    category: 'npc',
    url: '/src/assets/art/npcs/npc_erin.webp',
    width: 512,
    height: 512,
    format: 'webp',
    bytes: 64380,
    license: 'Original (Whispering Wilds Project)',
    usage: '迷失制图师·艾琳 NPC 对话与事件肖像（替换旧版素材）',
    alt: {
      zh: '暗黑奇幻手记风格的迷失制图师艾琳肖像，手持旧羊皮纸地图卷轴与黄铜罗盘',
      en: 'Dark-fantasy field-journal portrait of Erin the Lost Cartographer holding a rolled parchment map and brass compass',
    },
  },
  marrow: {
    id: 'npc_marrow',
    category: 'npc',
    url: '/src/assets/art/npcs/npc_marrow.webp',
    width: 512,
    height: 512,
    format: 'webp',
    bytes: 64774,
    license: 'Original (Whispering Wilds Project)',
    usage: '荒野行商·马罗 NPC 对话与交易肖像（替换旧版素材）',
    alt: {
      zh: '暗黑奇幻手记风格的荒野行商马罗肖像，身披风雪旧大衣、高举暖黄黄铜油灯',
      en: 'Dark-fantasy field-journal portrait of Marrow the Peddler holding a warm-amber brass oil lantern in swirling mist',
    },
  },
};

export const ENDING_ART: Record<EndingArtKey, ArtAssetEntry> = {
  ending_escape: {
    id: 'ending_escape',
    category: 'ending',
    url: '/src/assets/art/endings/ending_escape.webp',
    width: 1280,
    height: 720,
    format: 'webp',
    bytes: 129068,
    license: 'Original (Whispering Wilds Project)',
    usage: '结局「烽火生还」专属头图（VICTORY_ESCAPE 及默认胜利结局）',
    alt: {
      zh: '极北守望塔顶燃起暖琥珀色求救烽火，灰白雾霭远方浮现救援马队的剪影',
      en: 'Northern stone watchtower ablaze with a warm amber rescue beacon as distant relief silhouettes emerge through pale fog',
    },
  },
  ending_covenant: {
    id: 'ending_covenant',
    category: 'ending',
    url: '/src/assets/art/endings/ending_covenant.webp',
    width: 1280,
    height: 720,
    format: 'webp',
    bytes: 139916,
    license: 'Original (Whispering Wilds Project)',
    usage: '结局「永夜契约」专属头图（VICTORY_COVENANT）',
    alt: {
      zh: '荒野永夜微光下，旅人立于低语古石环之中，与苍白雾影缔结古老契约',
      en: 'Lone traveler standing within ancient rune-carved standing stones under pale eternal dusk, bound by covenant to the mist',
    },
  },
  ending_dawn_warden: {
    id: 'ending_dawn_warden',
    category: 'ending',
    url: '/src/assets/art/endings/ending_dawn_warden.webp',
    width: 1280,
    height: 720,
    format: 'webp',
    bytes: 139800,
    license: 'Original (Whispering Wilds Project)',
    usage: '结局「破晓守望」专属头图（VICTORY_DAWN_WARDEN）',
    alt: {
      zh: '守望塔微明破晓时分，一缕低沉的暖金晨光刺穿厚重灰云与荒野寒雾',
      en: 'First muted amber ray of dawn breaking through heavy charcoal clouds above the silent watchtower battlements',
    },
  },
  ending_verdant_cycle: {
    id: 'ending_verdant_cycle',
    category: 'ending',
    url: '/src/assets/art/endings/ending_verdant_cycle.webp',
    width: 1280,
    height: 720,
    format: 'webp',
    bytes: 192788,
    license: 'Original (Whispering Wilds Project)',
    usage: '结局「翠影循环」专属头图（VICTORY_VERDANT_CYCLE）',
    alt: {
      zh: '薄雾深林中的古老石坛被褪色苔藤与苍白野花温柔覆盖，远处巨鹿影迹沉静守护',
      en: 'Ancient forest stone shrine overgrown with weathered vines and pale blossoms beneath the distant silhouette of the great stag',
    },
  },
  ending_abyssal_sovereign: {
    id: 'ending_abyssal_sovereign',
    category: 'ending',
    url: '/src/assets/art/endings/ending_abyssal_sovereign.webp',
    width: 1280,
    height: 720,
    format: 'webp',
    bytes: 146246,
    license: 'Original (Whispering Wilds Project)',
    usage: '结局「深渊王座」专属头图（VICTORY_ABYSSAL_SOVEREIGN）',
    alt: {
      zh: '荒野核心黑石断裂王座之上暗红余烬盘旋，披风旅人俯瞰群峰雾海',
      en: 'Shattered dark-basalt throne atop the wilds core wreathed in subtle crimson embers as a cloaked figure overlooks the sea of mist',
    },
  },
  ending_ashen_loner: {
    id: 'ending_ashen_loner',
    category: 'ending',
    url: '/src/assets/art/endings/ending_ashen_loner.webp',
    width: 1280,
    height: 720,
    format: 'webp',
    bytes: 151998,
    license: 'Original (Whispering Wilds Project)',
    usage: '结局「灰烬孤行」专属头图（VICTORY_ASHEN_LONER）',
    alt: {
      zh: '苍白雪烬与迷雾交织的荒野山脊上，独行旅人提着一盏微弱暖黄孤灯远去',
      en: 'Solitary traveler carrying a faint warm lantern walking away along an ash-strewn misty ridge toward the fading horizon',
    },
  },
};

const EXACT_ITEM_ICON_MAP: Record<string, ItemIconKey> = {
  // Food
  raw_meat: 'food_meat',
  cooked_meat: 'food_meat',
  elk_meat: 'food_meat',
  cooked_elk_meat: 'food_meat',
  boar_meat: 'food_meat',
  cooked_boar_meat: 'food_meat',
  yeti_meat: 'food_meat',
  own_flesh: 'food_meat',
  red_berry: 'food_berry',
  blue_berry: 'food_berry',
  purple_berry: 'food_berry',
  black_berry: 'food_berry',
  yellow_berry: 'food_berry',
  unknown_tuber: 'food_berry',
  eternal_fruit: 'food_berry',
  sugarcane: 'food_berry',
  milk_mushroom: 'food_mushroom',
  matsutake: 'food_mushroom',
  chlorophyll_essence: 'food_mushroom',
  tobacco: 'food_mushroom',
  // Materials & Tools
  pine_resin: 'mat_resin',
  charcoal: 'mat_resin',
  tough_vine: 'mat_resin',
  boar_hide: 'mat_resin',
  reinforced_coating: 'mat_resin',
  scrap_metal: 'mat_metal',
  whetstone: 'mat_metal',
  enhance_stone: 'mat_metal',
  pine_torch: 'tool_lantern',
  cracked_compass: 'tool_lantern',
  darkkin_relic_flower: 'flower_dark',
  bone_material: 'mat_bone',
  shadow_shard: 'mat_bone',
  ward_charm: 'mat_bone',
  toxic_spore_gland: 'mat_bone',
  altar_relic: 'mat_bone',
  // Potions & Medicine
  field_bandage: 'potion_bandage',
  antidote: 'potion_antidote',
  stamina_tonic: 'potion_tonic',
  mana_elixir: 'potion_tonic',
  // Weapons
  rusty_dagger: 'weapon_dagger',
  ember_blade: 'weapon_life',
  cursed_blade: 'weapon_cursed',
  hunter_blade: 'weapon_dagger',
  ritual_dagger: 'weapon_dagger',
  scalpel: 'weapon_dagger',
  weeping_blood: 'weapon_cursed',
  dark_ritual_bayonet: 'weapon_cursed',
  mantis_twin_blades: 'weapon_antler',
  life_blade: 'weapon_life',
  hunter_spear: 'weapon_spear',
  bone_spike: 'weapon_spear',
  thorn_whip: 'weapon_spear',
  antler_warblade: 'weapon_antler',
  soul_scourge: 'weapon_antler',
  frost_axe: 'weapon_axe',
  rotten_club: 'weapon_axe',
  grim_bone_club: 'weapon_axe',
  ebony_club: 'weapon_axe',
  snow_king_stone: 'weapon_axe',
};

export function resolveItemIconKey(
  itemId: string,
  category?: ItemCategory | string
): ItemIconKey | undefined {
  if (itemId in EXACT_ITEM_ICON_MAP) {
    return EXACT_ITEM_ICON_MAP[itemId];
  }
  if (category === 'weapon') return 'weapon_dagger';
  if (category === 'food') return 'food_berry';
  if (category === 'medicine') {
    if (itemId.includes('purify') || itemId.includes('antidote') || itemId.includes('quiet') || itemId.includes('dew')) {
      return 'potion_antidote';
    }
    if (itemId.includes('bandage')) return 'potion_bandage';
    return 'potion_tonic';
  }
  if (category === 'material') return 'mat_bone';
  if (category === 'tool') return 'tool_lantern';
  if (category === 'relic') return 'mat_bone';
  if (category === 'flower') return itemId.includes('relic') || itemId.includes('dark') ? 'flower_dark' : 'flower_wild';
  if (category === 'spell_tome') return 'spell_tome';
  return undefined;
}

export const NODE_TO_REGION_ART: Record<string, RegionArtKey> = {
  camp_edge: 'pine_forest',
  pine_trail: 'pine_forest',
  hunter_cabin: 'pine_forest',
  mist_hollow: 'whispering_cliff',
  whisper_rift: 'whispering_cliff',
  bone_cairn: 'ancient_altar',
  old_altar: 'ancient_altar',
  dark_cloister: 'ancient_altar',
  fungal_bog: 'mycelium_marsh',
  howling_ridge: 'snow_ridge',
  blizzard_pass: 'snow_ridge',
  frost_gorge: 'snow_ridge',
  elk_glade: 'stag_glade',
  wilds_core: 'wilds_core',
};

export const UI_ART_ASSETS = {
  parchmentGrain: '/src/assets/art/ui/parchment_grain.svg',
  inkDivider: '/src/assets/art/ui/ink_divider.svg',
  waxSeal: '/src/assets/art/ui/wax_seal.svg',
  buttonOrnament: '/src/assets/art/ui/button_ornament.svg',
  mapPin: '/src/assets/art/ui/map_pin.svg',
} as const;

export function resolveRegionArtKeyForNode(nodeId?: string): RegionArtKey | undefined {
  if (!nodeId) return undefined;
  return NODE_TO_REGION_ART[nodeId];
}

export function resolveEndingArtKey(
  ending: string | null | undefined,
  isVictory: boolean
): EndingArtKey | 'blizzard' {
  if (!isVictory) return 'blizzard';
  switch (ending) {
    case 'VICTORY_COVENANT':
      return 'ending_covenant';
    case 'VICTORY_DAWN_WARDEN':
      return 'ending_dawn_warden';
    case 'VICTORY_VERDANT_CYCLE':
      return 'ending_verdant_cycle';
    case 'VICTORY_ABYSSAL_SOVEREIGN':
      return 'ending_abyssal_sovereign';
    case 'VICTORY_ASHEN_LONER':
      return 'ending_ashen_loner';
    default:
      return 'ending_escape';
  }
}
