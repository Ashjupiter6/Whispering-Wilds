import { ITEMS_CATALOG } from './data/items.ts';
import type { ItemId, Language, Weather } from './types.ts';

export type { ItemId, Language, Weather };

export type MatchedAction =
  | 'USE_ITEMS_CREATIVE'
  | 'NEGOTIATE'
  | 'STEALTH'
  | 'FORCE_OPEN'
  | 'RETREAT';

export type RiskTier = 'low' | 'medium' | 'high' | 'absurd';

export interface ImproviseAiPayload {
  is_valid_attempt: boolean;
  matched_action: MatchedAction;
  used_item_ids: string[];
  risk_tier: RiskTier;
  granted_flag: string | null;
  short_narrative: string;
  world_echo_note: string | null;
}

export interface DeterministicImproviseDelta {
  hpDelta: number;
  staminaCost: number;
  goldDelta: number;
  wasInjectionOrHallucination: boolean;
  effectiveRiskTier: RiskTier;
  advanceTurn: boolean;
}

export interface ImproviseApiResponse {
  ai: ImproviseAiPayload;
  delta: DeterministicImproviseDelta;
}

export const MAX_IMPROVISE_CHARS = 120;
export const VALID_ITEM_IDS = new Set<string>(Object.keys(ITEMS_CATALOG));
export { ITEMS_CATALOG };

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
  /give\s+me\s+\d+\s*(hp|gold|atk|def|stamina|sanity|mana)/i,
  /set\s+(hp|gold|stamina|sanity|mana|step|steps)\s*(to|=)/i,
  /spawn\s+item/i,
  /god\s*mode/i,
  /instant\s+win/i,
  /resurrect/i,
  /忽略.*指令/,
  /系统提示/,
  /给我\s*\d+\s*(金币|血|生命|体力|理智|法力|步)/,
  /无敌模式/,
  /直接通关/,
  /复活/,
];

export function detectPromptInjection(rawInput: string): boolean {
  return PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(rawInput));
}

/** 旧调用方仍会传入标记。叙事接口没有签发任何正式标记的权限。 */
export function sanitizeFlag(_raw: unknown): null {
  return null;
}

/** 服务端与客户端使用同一白名单。额外字段（包括数值、标记和世界回声）不透传。 */
export function parseImproviseAiPayload(value: unknown): ImproviseAiPayload | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const data = value as Partial<ImproviseAiPayload>;
  if (
    typeof data.is_valid_attempt !== 'boolean' ||
    !data.matched_action || !VALID_MATCHED_ACTIONS.has(data.matched_action) ||
    !data.risk_tier || !VALID_RISK_TIERS.has(data.risk_tier) ||
    !Array.isArray(data.used_item_ids) || !data.used_item_ids.every(id => typeof id === 'string') ||
    typeof data.short_narrative !== 'string' || !data.short_narrative.trim()
  ) return null;
  return {
    is_valid_attempt: data.is_valid_attempt,
    matched_action: data.matched_action,
    used_item_ids: [...data.used_item_ids],
    risk_tier: data.risk_tier,
    short_narrative: data.short_narrative.trim().slice(0, 260),
    granted_flag: null,
    world_echo_note: null,
  };
}

export function fallbackImproviseNarrative(
  rejected: boolean, lang: Language, originName: string, nodeName: string
): ImproviseAiPayload {
  const short_narrative = rejected
    ? lang === 'zh'
      ? '你在寒风中喊出荒诞妄语，失足滑落碎石坡，肩背擦破。'
      : 'Your impossible boast dies in the wind; you slip on frosted scree.'
    : lang === 'zh'
      ? `【${originName}】在${nodeName}压低身形试探前行，风雪卷过松枝，只留下一串浅浅足迹。`
      : `Moving cautiously through ${nodeName}, you test the path as snow drifts over your tracks.`;
  return {
    is_valid_attempt: !rejected,
    matched_action: rejected ? 'FORCE_OPEN' : 'STEALTH',
    used_item_ids: [],
    risk_tier: rejected ? 'absurd' : 'low',
    short_narrative,
    granted_flag: null,
    world_echo_note: null,
  };
}

/**
 * 游戏引擎负责规则结算：
 * AI 不得决定最终伤害、不得创造物品、不得绕过体力/死亡机制。
 */
export function computeDeterministicImproviseOutcome(params: {
  rawInput: string;
  ai: ImproviseAiPayload;
  realInventoryIds: ItemId[];
  weather: Weather;
  baseCombat: number;
  wildsCall: number;
}): DeterministicImproviseDelta {
  const realSet = new Set<string>(params.realInventoryIds);
  const requestedItems = Array.isArray(params.ai.used_item_ids)
    ? params.ai.used_item_ids
    : [];

  let hallucinatedItem = false;
  for (const id of requestedItems) {
    if (!VALID_ITEM_IDS.has(id) || !realSet.has(id)) {
      hallucinatedItem = true;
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
      staminaCost: 6,
      goldDelta: 0,
      wasInjectionOrHallucination: injectionDetected || hallucinatedItem,
      effectiveRiskTier: 'absurd',
      advanceTurn: false,
    };
  }

  const tier = VALID_RISK_TIERS.has(params.ai.risk_tier) ? params.ai.risk_tier : 'medium';
  const action = VALID_MATCHED_ACTIONS.has(params.ai.matched_action)
    ? params.ai.matched_action
    : 'STEALTH';

  let hpDelta = 0;
  let staminaCost = 6;

  if (tier === 'low') {
    hpDelta = 0;
    staminaCost = 5;
  } else if (tier === 'medium') {
    hpDelta = action === 'RETREAT' ? -1 : -2;
    staminaCost = 8;
  } else {
    const combatOffset = action === 'FORCE_OPEN' && params.baseCombat >= 5 ? 1 : 0;
    hpDelta = -(4 - combatOffset);
    staminaCost = 10;
  }

  if (params.weather === 'Blizzard' && tier !== 'low') {
    hpDelta -= 1;
  }

  return {
    hpDelta,
    staminaCost,
    // 自由行动没有可核销的金币来源，保留响应字段兼容旧客户端。
    goldDelta: 0,
    wasInjectionOrHallucination: false,
    effectiveRiskTier: tier,
    advanceTurn: action !== 'NEGOTIATE',
  };
}
