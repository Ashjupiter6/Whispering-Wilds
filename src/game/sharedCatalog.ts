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
  let goldDelta = 0;

  if (tier === 'low') {
    hpDelta = 0;
    staminaCost = 5;
    goldDelta = action === 'NEGOTIATE' || action === 'USE_ITEMS_CREATIVE' ? 5 : 2;
  } else if (tier === 'medium') {
    hpDelta = action === 'RETREAT' ? -1 : -2;
    staminaCost = 8;
    goldDelta = action === 'FORCE_OPEN' || action === 'NEGOTIATE' ? 7 : 4;
  } else {
    const combatOffset = action === 'FORCE_OPEN' && params.baseCombat >= 5 ? 1 : 0;
    hpDelta = -(4 - combatOffset);
    staminaCost = 10;
    goldDelta = 8;
  }

  if (params.weather === 'Blizzard' && tier !== 'low') {
    hpDelta -= 1;
  }

  return {
    hpDelta,
    staminaCost,
    goldDelta,
    wasInjectionOrHallucination: false,
    effectiveRiskTier: tier,
    advanceTurn: action !== 'NEGOTIATE',
  };
}
