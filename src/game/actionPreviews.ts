import { actionStaminaError, computeEffectiveStaminaCost } from './actionRules.ts';
import { currentEncounterShop } from './data/npcs.ts';
import { applyStaminaSpend } from './engine.ts';
import { resolveChoiceEffect } from './events/resolver.ts';
import type { EventChoice, GameEvent, GameState, WorldHistory } from './types.ts';

/** If blocked show the requirement, otherwise the actual change after caps and discounts. */
export function previewSpend(state: GameState, rawCost: number, move = false) {
  const error = actionStaminaError(state, rawCost, move);
  const next = error ? state : applyStaminaSpend(state, rawCost, move);
  const delta = error ? -computeEffectiveStaminaCost(state, rawCost, move) : next.stamina - state.stamina;
  return { next, error, delta };
}

export function previewChoice(state: GameState, world: WorldHistory, event: GameEvent, choice: EventChoice) {
  if (currentEncounterShop(state)?.choiceId === choice.id) return { delta: null, unmet: false };
  const raw = choice.staminaCost ?? 0;
  const { next, delta } = previewSpend(state, raw);
  // Only the deterministic finale branches may be inspected. Never sample a random encounter.
  const finale = event.id === 'main_wilds_core_finale' && !!choice.declaredEndingMemoryFlags?.length;
  const unmet = finale && !state.statuses.randomizeNextChoice &&
    !resolveChoiceEffect(event, choice, next, world, () => {
      throw new Error('Finale preview requires deterministic choices');
    }).triggerEnding;
  return { delta: raw ? delta : null, unmet };
}
