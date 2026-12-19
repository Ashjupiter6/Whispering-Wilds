import type { Language } from '../../game/types.ts';

export type RegionArtKey =
  | 'pine_forest'
  | 'whispering_cliff'
  | 'ancient_altar'
  | 'mycelium_marsh'
  | 'snow_ridge'
  | 'stag_glade'
  | 'wilds_core';

export interface ArtAssetEntry {
  id: string;
  category: 'map' | 'environment' | 'ui' | 'item';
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
