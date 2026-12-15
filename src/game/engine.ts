import {
  BASE_ATK,
  BASE_DEF,
  CRAFT_RECIPES,
  ITEMS_CATALOG,
  MAX_HP,
  MAX_STEPS,
  sanitizeFlag,
  type ImproviseApiResponse,
  type ItemId,
  type Language,
  type LocalizedText,
  type Weather,
} from './sharedCatalog.ts';
import {
  SURVIVAL_EVENTS,
  hasItem,
  type EventChoice,
  type EventContext,
  type MemoryRecord,
  type SurvivalEvent,
} from './events.ts';

export type GamePhase = 'TITLE' | 'PLAYING' | 'VICTORY' | 'GAME_OVER';

export type EndingType =
  | null
  | 'GAME_OVER_HP'
  | 'VICTORY_BEACON'
  | 'VICTORY_SECRET_ERIN'
  | 'VICTORY_SECRET_MARROW';

export interface DeltaBadge {
  kind: 'hp' | 'gold' | 'step' | 'item_add' | 'item_remove' | 'memory' | 'risk';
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

export interface GameState {
  phase: GamePhase;
  ending: EndingType;
  hp: number;
  maxHp: number;
  gold: number;
  step: number;
  turn: number;
  weather: Weather;
  inventory: Partial<Record<ItemId, number>>;
  worldMemory: MemoryRecord[];
  seenEvents: string[];
  currentEventId: string;
  lastOutcome: LastOutcome | null;
  lastHighlightedFlag: string | null;
  chronicle: string | null;
}

const SAVE_STORAGE_KEY = 'whispering_wilds_save_v1';

export function getComputedStats(state: GameState): {
  atk: number;
  def: number;
  weaponBonus: number;
  armorBonus: number;
} {
  let weaponBonus = 0;
  let armorBonus = 0;

  if (hasItem(state.inventory, 'ember_blade')) {
    weaponBonus = ITEMS_CATALOG.ember_blade.atkBonus ?? 5;
  } else if (hasItem(state.inventory, 'rusty_dagger')) {
    weaponBonus = ITEMS_CATALOG.rusty_dagger.atkBonus ?? 2;
  }

  if (hasItem(state.inventory, 'wolfskin_cloak')) {
    armorBonus = ITEMS_CATALOG.wolfskin_cloak.defBonus ?? 2;
  }

  return {
    atk: BASE_ATK + weaponBonus,
    def: BASE_DEF + armorBonus,
    weaponBonus,
    armorBonus,
  };
}

export function getInventoryItemIds(inv: Partial<Record<ItemId, number>>): ItemId[] {
  return (Object.keys(inv) as ItemId[]).filter((id) => (inv[id] ?? 0) > 0);
}

export function buildEventContext(state: GameState): EventContext {
  const { atk, def } = getComputedStats(state);
  return {
    hp: state.hp,
    atk,
    def,
    gold: state.gold,
    step: state.step,
    weather: state.weather,
    inventory: state.inventory,
    flags: new Set(state.worldMemory.map((m) => m.flag)),
  };
}

export function createNewRun(phase: GamePhase = 'PLAYING'): GameState {
  return {
    phase,
    ending: null,
    hp: MAX_HP,
    maxHp: MAX_HP,
    gold: 10,
    step: 0,
    turn: 0,
    weather: 'Clear',
    inventory: {
      field_bandage: 1,
      trail_ration: 1,
    },
    worldMemory: [],
    seenEvents: ['trailhead_wake'],
    currentEventId: 'trailhead_wake',
    lastOutcome: null,
    lastHighlightedFlag: null,
    chronicle: null,
  };
}

export function getEventById(id: string): SurvivalEvent {
  return (
    SURVIVAL_EVENTS.find((ev) => ev.id === id) ??
    SURVIVAL_EVENTS[SURVIVAL_EVENTS.length - 1]
  );
}

export function getAvailableChoices(
  event: SurvivalEvent,
  state: GameState
): Array<{ choice: EventChoice; unlockedByItem?: ItemId; disabledReason?: LocalizedText }> {
  const ctx = buildEventContext(state);
  const results: Array<{
    choice: EventChoice;
    unlockedByItem?: ItemId;
    disabledReason?: LocalizedText;
  }> = [];

  for (const choice of event.choices) {
    if (choice.requiredFlagsAny && choice.requiredFlagsAny.length > 0) {
      const hasFlag = choice.requiredFlagsAny.some((f) => ctx.flags.has(f));
      if (!hasFlag) continue;
    }

    if (choice.excludedFlagsAny && choice.excludedFlagsAny.length > 0) {
      const excluded = choice.excludedFlagsAny.some((f) => ctx.flags.has(f));
      if (excluded) continue;
    }

    let unlockedByItem: ItemId | undefined;
    if (choice.requiredItemsAny && choice.requiredItemsAny.length > 0) {
      const matched = choice.requiredItemsAny.find((id) => hasItem(state.inventory, id));
      if (!matched) continue;
      unlockedByItem = matched;
    }

    let disabledReason: LocalizedText | undefined;
    if (choice.minGold !== undefined && state.gold < choice.minGold) {
      disabledReason = {
        en: `Need ${choice.minGold} Gold`,
        zh: `需要 ${choice.minGold} 金币`,
      };
    }

    results.push({ choice, unlockedByItem, disabledReason });
  }

  return results;
}

export function pickNextEventId(state: GameState): string {
  if (state.step >= MAX_STEPS) {
    return 'rescue_beacon_gate';
  }

  const ctx = buildEventContext(state);
  const seen = new Set(state.seenEvents);

  // Check Step 28-29 Secret Shortcut first
  const shortcut = SURVIVAL_EVENTS.find((e) => e.id === 'secret_shortcut_pass');
  if (
    shortcut &&
    !seen.has(shortcut.id) &&
    state.step >= shortcut.minStep &&
    state.step <= shortcut.maxStep &&
    (!shortcut.condition || shortcut.condition(ctx))
  ) {
    return shortcut.id;
  }

  // Filter eligible events for current step
  const eligible = SURVIVAL_EVENTS.filter((ev) => {
    if (ev.id === 'rescue_beacon_gate' || ev.id === 'secret_shortcut_pass') return false;
    if (ev.unique && seen.has(ev.id)) return false;
    if (state.step < ev.minStep || state.step > ev.maxStep) return false;
    if (ev.condition && !ev.condition(ctx)) return false;
    if (ev.id === state.currentEventId && ev.unique) return false;
    return true;
  });

  if (eligible.length === 0) {
    return 'storm_ravine_crossing';
  }

  // Prefer high-priority unique NPC/story beats, otherwise pick deterministic-feeling varied unique events
  const sorted = [...eligible].sort((a, b) => (b.priority ?? 50) - (a.priority ?? 50));
  const topPriority = sorted[0].priority ?? 50;
  const topPool = sorted.filter((e) => (e.priority ?? 50) >= topPriority - 10);
  const index = (state.turn * 7 + state.step * 3 + state.gold) % topPool.length;
  return topPool[index].id;
}

function mutateInventory(
  inv: Partial<Record<ItemId, number>>,
  addItems?: ItemId[],
  removeItems?: ItemId[]
): Partial<Record<ItemId, number>> {
  const next: Partial<Record<ItemId, number>> = { ...inv };
  if (removeItems) {
    for (const id of removeItems) {
      const current = next[id] ?? 0;
      if (current <= 1) {
        delete next[id];
      } else {
        next[id] = current - 1;
      }
    }
  }
  if (addItems) {
    for (const id of addItems) {
      next[id] = (next[id] ?? 0) + 1;
    }
  }
  return next;
}

function rotateWeatherIfUnset(step: number, current: Weather, flags: Set<string>): Weather {
  if (flags.has('desecrated_cairn') && step % 3 === 0) return 'Blizzard';
  if (step >= 22 && step % 4 === 0) return 'Blizzard';
  if (step % 5 === 0) return 'Fog';
  if (step % 7 === 0) return 'Clear';
  return current;
}

export function applyFixedChoice(state: GameState, choiceId: string): GameState {
  const event = getEventById(state.currentEventId);
  const choice = event.choices.find((c) => c.id === choiceId);
  if (!choice) return state;

  const ctx = buildEventContext(state);
  if (choice.minGold !== undefined && state.gold < choice.minGold) {
    return state;
  }

  const outcome = choice.resolve(ctx);
  const nextTurn = state.turn + 1;
  const hpDelta = outcome.hpDelta ?? 0;
  const goldDelta = outcome.goldDelta ?? 0;
  const stepDelta = outcome.stepDelta ?? 0;

  const nextHp = Math.max(0, Math.min(state.maxHp, state.hp + hpDelta));
  const nextGold = Math.max(0, state.gold + goldDelta);
  const nextStep = Math.min(MAX_STEPS, state.step + stepDelta);
  const nextInventory = mutateInventory(
    state.inventory,
    outcome.addItems,
    outcome.removeItems
  );

  const nextMemory = [...state.worldMemory];
  if (
    outcome.addMemory &&
    !nextMemory.some((m) => m.flag === outcome.addMemory?.flag)
  ) {
    nextMemory.push({
      flag: outcome.addMemory.flag,
      label: outcome.addMemory.label,
      step: nextStep,
    });
  }

  const badges: DeltaBadge[] = [];
  if (hpDelta !== 0) {
    badges.push({
      kind: 'hp',
      label: {
        en: `${hpDelta > 0 ? '+' : ''}${hpDelta} HP`,
        zh: `${hpDelta > 0 ? '+' : ''}${hpDelta} 生命`,
      },
      tone: hpDelta > 0 ? 'positive' : 'negative',
    });
  }
  if (goldDelta !== 0) {
    badges.push({
      kind: 'gold',
      label: {
        en: `${goldDelta > 0 ? '+' : ''}${goldDelta} Gold`,
        zh: `${goldDelta > 0 ? '+' : ''}${goldDelta} 金币`,
      },
      tone: goldDelta > 0 ? 'amber' : 'neutral',
    });
  }
  if (outcome.addItems) {
    for (const id of outcome.addItems) {
      const def = ITEMS_CATALOG[id];
      badges.push({
        kind: 'item_add',
        label: { en: `+${def.name.en}`, zh: `+${def.name.zh}` },
        tone: 'positive',
      });
    }
  }
  if (outcome.removeItems) {
    for (const id of outcome.removeItems) {
      const def = ITEMS_CATALOG[id];
      badges.push({
        kind: 'item_remove',
        label: { en: `-${def.name.en}`, zh: `-${def.name.zh}` },
        tone: 'neutral',
      });
    }
  }
  if (stepDelta > 0 && !outcome.ending) {
    badges.push({
      kind: 'step',
      label: { en: `+${stepDelta} Steps`, zh: `+${stepDelta} 步` },
      tone: 'neutral',
    });
  }
  const worldRemembered = Boolean(outcome.triggeredMemoryFlag || outcome.addMemory);
  if (outcome.triggeredMemoryFlag) {
    badges.push({
      kind: 'memory',
      label: { en: 'World Remembered', zh: '世界已铭记' },
      tone: 'amber',
    });
  }

  const nextFlags = new Set(nextMemory.map((m) => m.flag));
  const nextWeather =
    outcome.setWeather ?? rotateWeatherIfUnset(nextStep, state.weather, nextFlags);

  let nextPhase: GamePhase = 'PLAYING';
  let nextEnding: EndingType = null;

  if (nextHp <= 0) {
    nextPhase = 'GAME_OVER';
    nextEnding = 'GAME_OVER_HP';
  } else if (outcome.ending) {
    nextPhase = 'VICTORY';
    nextEnding = outcome.ending;
  }

  const interimState: GameState = {
    ...state,
    phase: nextPhase,
    ending: nextEnding,
    hp: nextHp,
    gold: nextGold,
    step: nextStep,
    turn: nextTurn,
    weather: nextWeather,
    inventory: nextInventory,
    worldMemory: nextMemory,
    lastHighlightedFlag:
      outcome.triggeredMemoryFlag ?? outcome.addMemory?.flag ?? null,
    lastOutcome: {
      narrative: outcome.narrative,
      badges,
      worldRemembered: Boolean(outcome.triggeredMemoryFlag),
      wasDamage: hpDelta < 0,
      turnStamp: nextTurn,
    },
  };

  if (nextPhase !== 'PLAYING') {
    return interimState;
  }

  const nextEventId = pickNextEventId(interimState);
  return {
    ...interimState,
    currentEventId: nextEventId,
    seenEvents: interimState.seenEvents.includes(nextEventId)
      ? interimState.seenEvents
      : [...interimState.seenEvents, nextEventId],
  };
}

export function applyImprovisedResponse(
  state: GameState,
  response: ImproviseApiResponse,
  lang: Language
): GameState {
  const { ai, delta } = response;
  const nextTurn = state.turn + 1;
  const nextHp = Math.max(0, Math.min(state.maxHp, state.hp + delta.hpDelta));
  const nextGold = Math.max(0, state.gold + delta.goldDelta);
  const nextStep = Math.min(MAX_STEPS, state.step + delta.stepDelta);
  const nextInventory = mutateInventory(
    state.inventory,
    undefined,
    delta.consumedItems
  );

  const nextMemory = [...state.worldMemory];
  const grantedFlag = delta.wasInjectionOrHallucination
    ? null
    : sanitizeFlag(ai.granted_flag);
  let addedMemoryFlag: string | null = null;

  if (
    grantedFlag &&
    ai.world_echo_note &&
    !nextMemory.some((m) => m.flag === grantedFlag)
  ) {
    const noteText = ai.world_echo_note.trim().slice(0, 60);
    if (noteText) {
      nextMemory.push({
        flag: grantedFlag,
        label: { en: noteText, zh: noteText },
        step: nextStep,
      });
      addedMemoryFlag = grantedFlag;
    }
  }

  const badges: DeltaBadge[] = [];
  if (delta.hpDelta !== 0) {
    badges.push({
      kind: 'hp',
      label: {
        en: `${delta.hpDelta > 0 ? '+' : ''}${delta.hpDelta} HP`,
        zh: `${delta.hpDelta > 0 ? '+' : ''}${delta.hpDelta} 生命`,
      },
      tone: delta.hpDelta > 0 ? 'positive' : 'negative',
    });
  }
  if (delta.goldDelta !== 0) {
    badges.push({
      kind: 'gold',
      label: {
        en: `+${delta.goldDelta} Gold`,
        zh: `+${delta.goldDelta} 金币`,
      },
      tone: 'amber',
    });
  }
  if (delta.consumedItems.length > 0) {
    for (const id of delta.consumedItems) {
      const def = ITEMS_CATALOG[id];
      badges.push({
        kind: 'item_remove',
        label: { en: `-${def.name.en}`, zh: `-${def.name.zh}` },
        tone: 'neutral',
      });
    }
  }
  if (delta.stepDelta > 0) {
    badges.push({
      kind: 'step',
      label: { en: `+${delta.stepDelta} Steps`, zh: `+${delta.stepDelta} 步` },
      tone: 'neutral',
    });
  }
  if (addedMemoryFlag) {
    badges.push({
      kind: 'memory',
      label: { en: 'World Remembered', zh: '世界已铭记' },
      tone: 'amber',
    });
  }

  let nextPhase: GamePhase = 'PLAYING';
  let nextEnding: EndingType = null;
  if (nextHp <= 0) {
    nextPhase = 'GAME_OVER';
    nextEnding = 'GAME_OVER_HP';
  } else if (
    state.currentEventId === 'rescue_beacon_gate' &&
    delta.effectiveRiskTier !== 'absurd' &&
    delta.stepDelta > 0
  ) {
    nextPhase = 'VICTORY';
    nextEnding = 'VICTORY_BEACON';
  }

  const narrativeText =
    ai.short_narrative?.trim() ||
    (lang === 'zh'
      ? '寒风卷过松林，你的举动在雪地上留下回响。'
      : 'Wind sweeps through the pines as your improvisation echoes across the snow.');

  const interim: GameState = {
    ...state,
    phase: nextPhase,
    ending: nextEnding,
    hp: nextHp,
    gold: nextGold,
    step: nextStep,
    turn: nextTurn,
    inventory: nextInventory,
    worldMemory: nextMemory,
    lastHighlightedFlag: addedMemoryFlag,
    lastOutcome: {
      narrative: { en: narrativeText, zh: narrativeText },
      badges,
      worldRemembered: Boolean(addedMemoryFlag),
      wasDamage: delta.hpDelta < 0,
      turnStamp: nextTurn,
    },
  };

  if (nextPhase !== 'PLAYING') {
    return interim;
  }

  // Advance to a new event only if the action actually moved forward
  if (delta.stepDelta > 0) {
    const nextEventId = pickNextEventId(interim);
    return {
      ...interim,
      currentEventId: nextEventId,
      seenEvents: interim.seenEvents.includes(nextEventId)
        ? interim.seenEvents
        : [...interim.seenEvents, nextEventId],
    };
  }

  return interim;
}

export function useConsumableItem(state: GameState, itemId: ItemId): GameState {
  const def = ITEMS_CATALOG[itemId];
  if (!def || !def.consumable || !hasItem(state.inventory, itemId)) {
    return state;
  }

  const heal = def.healAmount ?? 0;
  const actualHeal = Math.min(state.maxHp - state.hp, heal);
  const nextHp = Math.min(state.maxHp, state.hp + heal);
  const nextInventory = mutateInventory(state.inventory, undefined, [itemId]);
  const nextWeather =
    def.clearsBlizzard && state.weather === 'Blizzard' ? 'Fog' : state.weather;

  return {
    ...state,
    hp: nextHp,
    weather: nextWeather,
    inventory: nextInventory,
    lastOutcome: {
      narrative: {
        en: `You use [[${def.name.en}]], steadying your breath and restoring +${actualHeal} HP.`,
        zh: `你使用了[[${def.name.zh}]]，气息渐稳，恢复了 +${actualHeal} 生命。`,
      },
      badges: [
        {
          kind: 'hp',
          label: { en: `+${actualHeal} HP`, zh: `+${actualHeal} 生命` },
          tone: 'positive',
        },
        {
          kind: 'item_remove',
          label: { en: `-${def.name.en}`, zh: `-${def.name.zh}` },
          tone: 'neutral',
        },
      ],
      worldRemembered: false,
      wasDamage: false,
      turnStamp: state.turn + 1,
    },
  };
}

export function craftItemRecipe(state: GameState, recipeId: string): GameState {
  const recipe = CRAFT_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return state;

  const [ingA, ingB] = recipe.ingredients;
  if (!hasItem(state.inventory, ingA) || !hasItem(state.inventory, ingB)) {
    return state;
  }

  const nextInventory = mutateInventory(state.inventory, [recipe.result], [ingA, ingB]);
  const resultDef = ITEMS_CATALOG[recipe.result];

  return {
    ...state,
    inventory: nextInventory,
    lastOutcome: {
      narrative: {
        en: `Working swiftly by ember-light, you craft [[${resultDef.name.en}]] and secure it to your belt.`,
        zh: `你在微光下将材料拼合锻造，制成了[[${resultDef.name.zh}]]。`,
      },
      badges: [
        {
          kind: 'item_add',
          label: { en: `+${resultDef.name.en}`, zh: `+${resultDef.name.zh}` },
          tone: 'positive',
        },
      ],
      worldRemembered: false,
      wasDamage: false,
      turnStamp: state.turn + 1,
    },
  };
}

export function saveGameState(state: GameState): void {
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function loadSavedGameState(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (
      typeof parsed.hp !== 'number' ||
      typeof parsed.step !== 'number' ||
      typeof parsed.currentEventId !== 'string' ||
      !parsed.inventory
    ) {
      return null;
    }
    return {
      ...createNewRun('PLAYING'),
      ...parsed,
    } as GameState;
  } catch {
    return null;
  }
}

export function clearSavedGameState(): void {
  try {
    localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
