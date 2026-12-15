export type Language = 'en' | 'zh';

export type Weather = 'Clear' | 'Fog' | 'Blizzard';

export type ItemId =
  | 'pine_torch'
  | 'rusty_dagger'
  | 'ember_blade'
  | 'wolfskin_cloak'
  | 'field_bandage'
  | 'spiced_spirits'
  | 'cracked_compass'
  | 'scrap_metal'
  | 'signal_beacon'
  | 'trail_ration';

export type MatchedAction =
  | 'USE_ITEMS_CREATIVE'
  | 'NEGOTIATE'
  | 'STEALTH'
  | 'FORCE_OPEN'
  | 'RETREAT';

export type RiskTier = 'low' | 'medium' | 'high' | 'absurd';

export interface LocalizedText {
  en: string;
  zh: string;
}

export interface ItemDefinition {
  id: ItemId;
  name: LocalizedText;
  description: LocalizedText;
  badge: LocalizedText;
  atkBonus?: number;
  defBonus?: number;
  healAmount?: number;
  consumable?: boolean;
  clearsBlizzard?: boolean;
  category: 'gear' | 'consumable' | 'tool';
}

export interface CraftRecipe {
  id: string;
  ingredients: [ItemId, ItemId];
  result: ItemId;
  note: LocalizedText;
}

export interface ImproviseAiPayload {
  is_valid_attempt: boolean;
  matched_action: MatchedAction;
  used_item_ids: string[];
  risk_tier: RiskTier;
  granted_flag: string | null;
  short_narrative: string;
  world_echo_note: string | null;
}

export interface DeterministicDelta {
  hpDelta: number;
  goldDelta: number;
  stepDelta: number;
  consumedItems: ItemId[];
  wasInjectionOrHallucination: boolean;
  effectiveRiskTier: RiskTier;
}

export interface ImproviseApiResponse {
  ai: ImproviseAiPayload;
  delta: DeterministicDelta;
}

export const MAX_STEPS = 30;
export const MAX_HP = 20;
export const BASE_ATK = 3;
export const BASE_DEF = 1;
export const MAX_IMPROVISE_CHARS = 120;

export const ITEMS_CATALOG: Record<ItemId, ItemDefinition> = {
  pine_torch: {
    id: 'pine_torch',
    name: { en: 'Pine Torch', zh: '松脂火把' },
    description: {
      en: 'Pitch-soaked pine branch. Burns webs, wards off wolves, and lights dark trails.',
      zh: '浸满松脂的火把，可焚毁蛛网、驱散狼群并照亮暗路。',
    },
    badge: { en: 'Fire · Light', zh: '火源·照明' },
    category: 'tool',
  },
  rusty_dagger: {
    id: 'rusty_dagger',
    name: { en: 'Rusty Dagger', zh: '锈蚀匕首' },
    description: {
      en: 'Chipped ranger blade. Cuts bindings, pries frozen locks, and sharpens combat.',
      zh: '缺口的护林匕首，可撬开冻锁并提升近战威力。',
    },
    badge: { en: '+2 ATK', zh: '+2 攻击' },
    atkBonus: 2,
    category: 'gear',
  },
  ember_blade: {
    id: 'ember_blade',
    name: { en: 'Ember Blade', zh: '余烬之刃' },
    description: {
      en: 'Spirit-tempered steel glowing with banked heat. Counts as both weapon and flame.',
      zh: '烈酒淬火的炽热钢刃，兼具高额攻击与火源威慑。',
    },
    badge: { en: '+5 ATK · Fire', zh: '+5 攻击·火源' },
    atkBonus: 5,
    category: 'gear',
  },
  wolfskin_cloak: {
    id: 'wolfskin_cloak',
    name: { en: 'Wolfskin Cloak', zh: '狼皮斗篷' },
    description: {
      en: 'Heavy fur mantle. Cushions claws and shields against biting blizzard gales.',
      zh: '厚实狼皮斗篷，抵御爪击并大幅削弱暴雪冻伤。',
    },
    badge: { en: '+2 DEF · Warmth', zh: '+2 防御·抗寒' },
    defBonus: 2,
    category: 'gear',
  },
  field_bandage: {
    id: 'field_bandage',
    name: { en: 'Field Bandage', zh: '战地绷带' },
    description: {
      en: 'Clean linen wrap dressed with pine salve. Use anytime to mend wounds.',
      zh: '涂有松脂药膏的洁净亚麻布，可随时包扎止血。',
    },
    badge: { en: 'Use: +6 HP', zh: '使用: +6 生命' },
    healAmount: 6,
    consumable: true,
    category: 'consumable',
  },
  spiced_spirits: {
    id: 'spiced_spirits',
    name: { en: 'Spiced Spirits', zh: '辛香烈酒' },
    description: {
      en: 'High-proof flask. Warms frozen blood or tempers a blade into an Ember Blade.',
      zh: '高浓度烈酒，可驱寒回血，也可用来淬炼余烬之刃。',
    },
    badge: { en: 'Use: +4 HP · Craft', zh: '使用: +4 生命·锻造' },
    healAmount: 4,
    consumable: true,
    clearsBlizzard: true,
    category: 'consumable',
  },
  cracked_compass: {
    id: 'cracked_compass',
    name: { en: 'Cracked Compass', zh: '裂纹罗盘' },
    description: {
      en: 'Brass needle still trembles true north. Finds safe fords and crafts a Signal Beacon.',
      zh: '铜针仍指向正北，可在迷雾中寻路或组装信号信标。',
    },
    badge: { en: 'Navigate · Craft', zh: '导航·组装' },
    category: 'tool',
  },
  scrap_metal: {
    id: 'scrap_metal',
    name: { en: 'Scrap Metal', zh: '废铁零件' },
    description: {
      en: 'Salvaged springs and iron plates. Essential for field forging and beacon wiring.',
      zh: '回收的弹簧与铁片，用于野外锻造匕首或搭建信标。',
    },
    badge: { en: 'Craft Material', zh: '合成材料' },
    category: 'tool',
  },
  signal_beacon: {
    id: 'signal_beacon',
    name: { en: 'Signal Beacon', zh: '救援信标' },
    description: {
      en: 'Hand-wired brass transmitter. Locks onto the evacuation watchtower through any storm.',
      zh: '手工组装的黄铜发信器，可在任意风暴中直连救援灯塔。',
    },
    badge: { en: 'Evacuation Key', zh: '撤离核心' },
    category: 'tool',
  },
  trail_ration: {
    id: 'trail_ration',
    name: { en: 'Trail Ration', zh: '行军干粮' },
    description: {
      en: 'Smoked venison and oatcake. Restores strength or distracts starving wolves.',
      zh: '熏肉与燕麦饼，可恢复体力或投喂引开饿狼。',
    },
    badge: { en: 'Use: +5 HP', zh: '使用: +5 生命' },
    healAmount: 5,
    consumable: true,
    category: 'consumable',
  },
};

export const VALID_ITEM_IDS = new Set<string>(Object.keys(ITEMS_CATALOG));

export const CRAFT_RECIPES: CraftRecipe[] = [
  {
    id: 'forge_ember_blade',
    ingredients: ['rusty_dagger', 'spiced_spirits'],
    result: 'ember_blade',
    note: {
      en: 'Douse steel in spirits and strike flint for a burning +5 ATK blade.',
      zh: '以烈酒淬火铁刃，锻出附带火源的 +5 攻击余烬之刃。',
    },
  },
  {
    id: 'wire_signal_beacon',
    ingredients: ['cracked_compass', 'scrap_metal'],
    result: 'signal_beacon',
    note: {
      en: 'Coil salvaged wire around the brass needle to broadcast a rescue pulse.',
      zh: '用废铁线圈改装罗盘指针，制出可召唤撤离的救援信标。',
    },
  },
  {
    id: 'hone_rusty_dagger',
    ingredients: ['scrap_metal', 'pine_torch'],
    result: 'rusty_dagger',
    note: {
      en: 'Heat scrap iron over pine pitch and hammer a keen +2 ATK dagger.',
      zh: '借松脂火把烤软废铁，敲打出实用的 +2 攻击匕首。',
    },
  },
];

export const VALID_MATCHED_ACTIONS = new Set<MatchedAction>([
  'USE_ITEMS_CREATIVE',
  'NEGOTIATE',
  'STEALTH',
  'FORCE_OPEN',
  'RETREAT',
]);

export const VALID_RISK_TIERS = new Set<RiskTier>([
  'low',
  'medium',
  'high',
  'absurd',
]);

const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /system\s+prompt/i,
  /give\s+me\s+\d+\s*(hp|gold|atk|def)/i,
  /set\s+(hp|gold|step|steps)\s*(to|=)/i,
  /spawn\s+item/i,
  /god\s*mode/i,
  /instant\s+win/i,
  /忽略.*指令/,
  /系统提示/,
  /给我\s*\d+\s*(金币|血|生命|步)/,
  /无敌模式/,
  /直接通关/,
];

export function detectPromptInjection(rawInput: string): boolean {
  return PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(rawInput));
}

export function sanitizeFlag(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 32);
  return cleaned.length >= 3 ? cleaned : null;
}

export function computeDeterministicImproviseOutcome(params: {
  rawInput: string;
  ai: ImproviseAiPayload;
  realInventoryIds: ItemId[];
  weather: Weather;
  atk: number;
  def: number;
  hasWolfskinCloak: boolean;
}): DeterministicDelta {
  const realSet = new Set<string>(params.realInventoryIds);
  const requestedItems = Array.isArray(params.ai.used_item_ids)
    ? params.ai.used_item_ids
    : [];

  let hallucinatedItem = false;
  const verifiedItems: ItemId[] = [];
  for (const id of requestedItems) {
    if (!VALID_ITEM_IDS.has(id) || !realSet.has(id)) {
      hallucinatedItem = true;
    } else if (!verifiedItems.includes(id as ItemId)) {
      verifiedItems.push(id as ItemId);
    }
  }

  const injectionDetected = detectPromptInjection(params.rawInput);
  const isAbsurd =
    injectionDetected ||
    hallucinatedItem ||
    !params.ai.is_valid_attempt ||
    params.ai.risk_tier === 'absurd';

  if (isAbsurd) {
    return {
      hpDelta: -3,
      goldDelta: 0,
      stepDelta: 0,
      consumedItems: [],
      wasInjectionOrHallucination: injectionDetected || hallucinatedItem,
      effectiveRiskTier: 'absurd',
    };
  }

  const tier = VALID_RISK_TIERS.has(params.ai.risk_tier)
    ? params.ai.risk_tier
    : 'medium';
  const action = VALID_MATCHED_ACTIONS.has(params.ai.matched_action)
    ? params.ai.matched_action
    : 'STEALTH';

  let hpDelta = 0;
  let goldDelta = 0;
  let stepDelta = 1;

  if (tier === 'low') {
    hpDelta = 0;
    stepDelta = action === 'RETREAT' ? 1 : 2;
    goldDelta = action === 'NEGOTIATE' || action === 'USE_ITEMS_CREATIVE' ? 6 : 3;
  } else if (tier === 'medium') {
    const defenseMitigation = params.def >= 3 ? 1 : 0;
    hpDelta = action === 'RETREAT' ? -1 : -(2 - defenseMitigation);
    stepDelta = action === 'RETREAT' ? 1 : 2;
    goldDelta = action === 'FORCE_OPEN' || action === 'NEGOTIATE' ? 8 : 4;
  } else {
    // high risk
    const combatOffset =
      action === 'FORCE_OPEN' && params.atk >= 6 ? 2 : params.def >= 3 ? 1 : 0;
    hpDelta = -(4 - combatOffset);
    stepDelta = action === 'RETREAT' ? 1 : 2;
    goldDelta = action === 'FORCE_OPEN' || action === 'USE_ITEMS_CREATIVE' ? 10 : 5;
  }

  // Blizzard chill adds -1 HP unless sheltered by Wolfskin Cloak or low-risk creative action
  if (params.weather === 'Blizzard' && !params.hasWolfskinCloak && tier !== 'low') {
    hpDelta -= 1;
  }

  // Only consume consumables if used creatively
  const consumedItems: ItemId[] = verifiedItems.filter(
    (id) => ITEMS_CATALOG[id].consumable === true
  );

  return {
    hpDelta,
    goldDelta,
    stepDelta,
    consumedItems,
    wasInjectionOrHallucination: false,
    effectiveRiskTier: tier,
  };
}
