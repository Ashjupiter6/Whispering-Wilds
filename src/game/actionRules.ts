import {
  BLESSING_CURSE_PARAMS,
  COMPANION_CONFIG,
  EXPLORATION_SPELL_CONFIG,
  POTION_RULES,
} from './config.ts';
import type { GameState, LocalizedText } from './types.ts';

export function canAct(state: GameState): boolean {
  return state.phase === 'PLAYING' && state.hp > 0 && state.ending === null && !state.generatedCorpse;
}

// 伤害发生时立即封闭行动入口。遗体和历史由持有世界快照的 finalizeDeathCheck 统一写入。
export function takeDamage(state: GameState, damage: number): GameState {
  if (!canAct(state)) return state;
  const hp = Math.max(0, state.hp - damage);
  if (hp > 0) return { ...state, hp };
  return { ...state, hp: 0, phase: 'GAME_OVER', ending: 'DEATH_NORMAL', combat: null, trade: null };
}

/** 自卫劫匪复用散商的敌人模板，必须同时核对当前遭遇和 NPC。 */
export function isCaravanAssaultTarget(eventId: unknown, enemyId: unknown, npcId: unknown): boolean {
  return (eventId === 'npc_marrow_encounter' && enemyId === 'enemy_npc_marrow' && npcId === 'marrow') ||
    (eventId === 'npc_wanderer_peddler' && enemyId === 'enemy_npc_wanderer' && npcId === 'wanderer_peddler');
}

export function isSoloShadowMeld(state: GameState): boolean {
  return state.flowerLanguage.permanent.includes('shadow_meld') && !state.companion;
}

/**
 * 统一体力消耗计算（处理轻盈、乏力、测绘师折扣、静林露、荒野祝福、假花「颠倒」与暗裔「融入暗影」）
 */
export function computeEffectiveStaminaCost(
  state: GameState,
  baseCost: number,
  isMove = false
): number {
  if (baseCost <= 0) return 0;
  if (isSoloShadowMeld(state)) return 0;

  let cost = baseCost;
  if (isMove && state.companion?.ability === 'map_scout') {
    cost = Math.max(1, cost - COMPANION_CONFIG.cartographerMoveStaminaDiscount);
  }
  if (isMove && state.modifiers.some((m) => m.id === 'potion_quietwood')) {
    cost = Math.max(1, cost - POTION_RULES.quietwoodMoveStaminaDiscount);
  }
  if (state.modifiers.some((m) => m.id === 'nimble')) {
    cost *= BLESSING_CURSE_PARAMS.nimbleStaminaFactor;
  }
  if (state.modifiers.some((m) => m.id === 'lethargy')) {
    cost *= BLESSING_CURSE_PARAMS.lethargyStaminaFactor;
  }
  let resolved = Math.max(1, Math.round(cost));
  // 荒野祝福：接下来 3 次有效移动体力消耗 -4，最低 0
  if (isMove && (state.explorationSpellEffects?.wildsBlessingMovesLeft ?? 0) > 0) {
    resolved = Math.max(0, resolved - EXPLORATION_SPELL_CONFIG.wildsBlessingMoveDiscount);
  }
  return resolved;
}

export function actionStaminaError(state: GameState, rawCost: number, isMove = false): LocalizedText | undefined {
  if (!Number.isFinite(rawCost) || rawCost < 0) {
    return { zh: '无效的体力消耗', en: 'Invalid stamina cost' };
  }
  const cost = computeEffectiveStaminaCost(state, rawCost, isMove);
  if (state.flowerLanguage.inversionActionsLeft <= 0 && state.stamina < cost) {
    return {
      zh: `体力不足（需 ${cost}，当前 ${state.stamina}）`,
      en: `Not enough Stamina (need ${cost})`,
    };
  }
}
