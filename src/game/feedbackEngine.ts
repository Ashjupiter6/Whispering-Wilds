/**
 * Committed-Action Feedback Engine (V0.6.0)
 *
 * Computes deterministic visual & audio feedback strictly from committed
 * (before -> after) GameState transitions and explicit action kinds.
 *
 * Red-line guarantees:
 * - Pure & deterministic: never consumes Math.random() or game RNG.
 * - Never triggered by React re-renders, StrictMode, page reload, or cross-tab sync.
 * - Never alters gameplay math, combat formulas, or save semantics.
 */

import { ITEMS_CATALOG } from './data/items.ts';
import { SPELLS_CATALOG } from './data/spells.ts';
import type { GameState, ItemCategory, ItemId, SpellId } from './types.ts';

export type CommittedActionKind =
  | 'choice'
  | 'move'
  | 'investigate'
  | 'rest'
  | 'use_item'
  | 'cook'
  | 'craft'
  | 'equip'
  | 'repair'
  | 'enhance'
  | 'coat'
  | 'discard'
  | 'buy'
  | 'sell'
  | 'combat_attack'
  | 'combat_spell'
  | 'combat_retreat'
  | 'exploration_spell'
  | 'improvise'
  | 'start_run';

export type ResourceKey = 'hp' | 'stamina' | 'satiety' | 'sanity' | 'mana' | 'gold';

export interface ResourceDeltaItem {
  key: ResourceKey;
  delta: number;
  before: number;
  after: number;
}

export type ItemFeedbackVerb =
  | 'pickup'
  | 'craft'
  | 'buy'
  | 'sell'
  | 'equip'
  | 'repair'
  | 'enhance'
  | 'coat'
  | 'broken';

export interface ItemFeedbackEvent {
  id: string;
  itemId: ItemId;
  category: ItemCategory;
  name: { zh: string; en: string };
  quantity: number;
  verb: ItemFeedbackVerb;
  isRare: boolean;
  timestamp: number;
}

export type DamageSeverity = 'none' | 'minor' | 'medium' | 'heavy';

export type SpellFeedbackKind = 'damage' | 'heal' | 'defense' | 'utility';

export interface CombatFeedbackPayload {
  damageSeverity: DamageSeverity;
  hpLoss: number;
  hpLossRatio: number;
  dodgedOrImmune: boolean;
  playerHitLanded: boolean;
  enemyHpDelta: number;
  spellKind?: SpellFeedbackKind;
  weaponBrokenName?: { zh: string; en: string };
  newStatusAlerts: Array<{ key: string; label: { zh: string; en: string } }>;
  bossPhaseTransition: boolean;
  enemyDefeated: boolean;
  combatVictory: boolean;
  combatRetreat: boolean;
  playerDied: boolean;
}

export type SoundCueId =
  // UI
  | 'ui_click'
  | 'ui_confirm'
  | 'ui_cancel'
  | 'ui_switch'
  | 'ui_reject'
  // Items
  | 'item_pickup'
  | 'item_rare_pickup'
  | 'item_gold'
  | 'item_buy'
  | 'item_sell'
  | 'item_equip'
  | 'item_eat'
  | 'item_drink'
  | 'item_craft'
  | 'item_repair'
  | 'item_enhance'
  | 'item_weapon_break'
  // Combat
  | 'combat_attack'
  | 'combat_hit'
  | 'combat_heavy_hit'
  | 'combat_dodge'
  | 'combat_block'
  | 'combat_spell'
  | 'combat_heal'
  | 'combat_enemy_death'
  | 'combat_victory'
  | 'combat_player_death'
  // Exploration
  | 'explore_move'
  | 'explore_investigate'
  | 'explore_discover'
  | 'explore_map_open'
  | 'explore_map_close'
  | 'explore_rest'
  | 'explore_corpse_loot'
  | 'explore_special';

export interface CommittedFeedbackBundle {
  commitKey: string;
  actionKind: CommittedActionKind;
  resourceDeltas: ResourceDeltaItem[];
  itemEvents: ItemFeedbackEvent[];
  combat: CombatFeedbackPayload;
  soundCues: SoundCueId[];
  memoryEcho: boolean;
  victoryTriggered: boolean;
  deathTriggered: boolean;
}

const RARE_ITEM_IDS = new Set<ItemId>([
  'cursed_blade',
  'ebony_club',
  'antler_warblade',
  'soul_scourge',
  'mantis_twin_blades',
  'life_blade',
  'ember_blade',
  'frost_axe',
  'eternal_fruit',
  'darkkin_relic_flower',
  'tree_heart',
  'nightmare_matter',
  'soul_fragment',
  'mantis_left_arm',
  'mantis_right_arm',
  'giant_elk_antler',
  'obituary_slip',
  'altar_relic',
]);

export function isRareItem(itemId: ItemId): boolean {
  if (RARE_ITEM_IDS.has(itemId)) return true;
  const def = ITEMS_CATALOG[itemId];
  if (!def) return false;
  if (def.category === 'relic' || def.category === 'spell_tome') return true;
  return def.basePrice >= 28;
}

export function classifySpellFeedbackKind(spellId: SpellId): SpellFeedbackKind {
  switch (spellId) {
    case 'whisper_mend':
    case 'reverse_technique':
      return 'heal';
    case 'lucid_ward':
    case 'barrier':
    case 'shadow':
    case 'weaken':
      return 'defense';
    case 'wilds_blessing':
    case 'abundance':
    case 'alchemy':
    case 'charm':
    case 'empower':
      return 'utility';
    default: {
      const def = SPELLS_CATALOG[spellId];
      if (def && def.category === 'heal') return 'heal';
      if (def && def.category === 'defense') return 'defense';
      return 'damage';
    }
  }
}

/**
 * Classifies single-action combat HP loss severity strictly by ratio of maxHp:
 * - <= 0% (or immune/dodged/non-combat): 'none'
 * - < 10%: 'minor' (HP bar brief emphasis)
 * - 10% <= ratio < 25%: 'medium' (light shake 2-3px, ~100ms)
 * - >= 25%: 'heavy' (4-6px shake, ~160ms + dark crimson vignette)
 */
export function classifyDamageSeverity(
  hpLoss: number,
  maxHp: number,
  inCombatContext: boolean
): DamageSeverity {
  if (!inCombatContext || hpLoss <= 0 || maxHp <= 0) return 'none';
  const ratio = hpLoss / maxHp;
  if (ratio >= 0.25) return 'heavy';
  if (ratio >= 0.1) return 'medium';
  return 'minor';
}

function aggregateInventoryCounts(state: GameState): Map<ItemId, number> {
  const map = new Map<ItemId, number>();
  for (const item of state.inventory) {
    if (item.quantity > 0) {
      map.set(item.itemId, (map.get(item.itemId) ?? 0) + item.quantity);
    }
  }
  return map;
}

function detectBrokenWeapon(before: GameState, after: GameState): { itemId: ItemId; name: { zh: string; en: string } } | null {
  for (const prev of before.inventory) {
    if ((prev.durability ?? 0) > 0) {
      const next = after.inventory.find((i) => i.instanceId === prev.instanceId);
      if (next && (next.durability ?? 0) <= 0) {
        const def = ITEMS_CATALOG[prev.itemId];
        if (def && def.category === 'weapon') {
          return { itemId: prev.itemId, name: def.name };
        }
      }
    }
  }
  return null;
}

function detectNewStatusAlerts(
  before: GameState,
  after: GameState
): Array<{ key: string; label: { zh: string; en: string } }> {
  const alerts: Array<{ key: string; label: { zh: string; en: string } }> = [];
  if (!before.statuses.poisoned && after.statuses.poisoned) {
    alerts.push({ key: 'poisoned', label: { zh: '状态异常：中毒', en: 'Status: Poisoned' } });
  }
  if (!before.statuses.bleeding && after.statuses.bleeding) {
    alerts.push({ key: 'bleeding', label: { zh: '状态异常：流血', en: 'Status: Bleeding' } });
  }
  if (before.statuses.nauseaActions === 0 && after.statuses.nauseaActions > 0) {
    alerts.push({ key: 'nausea', label: { zh: '状态异常：反胃', en: 'Status: Nausea' } });
  }
  if (!before.statuses.nicotineAddiction && after.statuses.nicotineAddiction) {
    alerts.push({ key: 'nicotine', label: { zh: '状态异常：烟瘾', en: 'Status: Addiction' } });
  }
  return alerts;
}

export interface ComputeFeedbackOptions {
  actionKind: CommittedActionKind;
  before: GameState;
  after: GameState;
  commitSeq: number;
  now?: number;
  spellId?: SpellId;
  targetItemId?: ItemId;
}

export function computeCommittedFeedback(opts: ComputeFeedbackOptions): CommittedFeedbackBundle {
  const { actionKind, before, after, commitSeq, spellId, targetItemId } = opts;
  const now = opts.now ?? Date.now();
  const commitKey = `${after.runId}:${after.storageVersion ?? 0}:${after.storageCommitId ?? commitSeq}:${commitSeq}`;

  // 1. Resource Deltas (merged per committed action)
  const resourceDeltas: ResourceDeltaItem[] = [];
  const pairs: Array<[ResourceKey, number, number]> = [
    ['hp', before.hp, after.hp],
    ['stamina', before.stamina, after.stamina],
    ['satiety', before.satiety, after.satiety],
    ['sanity', before.sanity, after.sanity],
    ['mana', before.mana, after.mana],
    ['gold', before.gold, after.gold],
  ];
  for (const [key, bVal, aVal] of pairs) {
    const delta = aVal - bVal;
    if (delta !== 0) {
      resourceDeltas.push({ key, delta, before: bVal, after: aVal });
    }
  }

  // 2. Item feedback events
  const itemEvents: ItemFeedbackEvent[] = [];
  const beforeInv = aggregateInventoryCounts(before);
  const afterInv = aggregateInventoryCounts(after);
  const allIds = new Set<ItemId>([...beforeInv.keys(), ...afterInv.keys()]);

  const gainVerb: ItemFeedbackVerb =
    actionKind === 'craft' || actionKind === 'cook'
      ? 'craft'
      : actionKind === 'buy'
        ? 'buy'
        : 'pickup';

  let eventIdx = 0;
  for (const itemId of allIds) {
    const diff = (afterInv.get(itemId) ?? 0) - (beforeInv.get(itemId) ?? 0);
    const def = ITEMS_CATALOG[itemId];
    if (!def) continue;

    if (diff > 0) {
      itemEvents.push({
        id: `${commitKey}:item:${eventIdx++}:${itemId}`,
        itemId,
        category: def.category,
        name: def.name,
        quantity: diff,
        verb: gainVerb,
        isRare: isRareItem(itemId),
        timestamp: now,
      });
    } else if (diff < 0 && actionKind === 'sell') {
      itemEvents.push({
        id: `${commitKey}:sell:${eventIdx++}:${itemId}`,
        itemId,
        category: def.category,
        name: def.name,
        quantity: Math.abs(diff),
        verb: 'sell',
        isRare: isRareItem(itemId),
        timestamp: now,
      });
    }
  }

  // Explicit equipment / maintenance feedback
  if (
    targetItemId &&
    (actionKind === 'equip' ||
      actionKind === 'repair' ||
      actionKind === 'enhance' ||
      actionKind === 'coat')
  ) {
    const def = ITEMS_CATALOG[targetItemId];
    if (def) {
      itemEvents.push({
        id: `${commitKey}:${actionKind}:${targetItemId}`,
        itemId: targetItemId,
        category: def.category,
        name: def.name,
        quantity: 1,
        verb: actionKind,
        isRare: isRareItem(targetItemId),
        timestamp: now,
      });
    }
  }

  const brokenWeapon = detectBrokenWeapon(before, after);
  if (brokenWeapon) {
    itemEvents.push({
      id: `${commitKey}:broken:${brokenWeapon.itemId}`,
      itemId: brokenWeapon.itemId,
      category: 'weapon',
      name: brokenWeapon.name,
      quantity: 1,
      verb: 'broken',
      isRare: false,
      timestamp: now,
    });
  }

  // 3. Combat feedback
  const wasInCombat = before.combat !== null;
  const isInCombat = after.combat !== null;
  const inCombatAction =
    wasInCombat ||
    actionKind === 'combat_attack' ||
    actionKind === 'combat_spell' ||
    actionKind === 'combat_retreat';

  const hpLoss = Math.max(0, before.hp - after.hp);
  const hpLossRatio = before.maxHp > 0 ? hpLoss / before.maxHp : 0;

  // Detect immunity or shadow dodge when in combat and enemy tried to counter without dealing HP damage
  const shadowDodgeConsumed =
    Boolean(before.combat?.shadowDodgePending) && !after.combat?.shadowDodgePending;
  const immuneAll = Boolean(before.combat?.immuneAllDamageThisCombat);
  const dodgedOrImmune =
    inCombatAction && hpLoss === 0 && (shadowDodgeConsumed || immuneAll);

  const damageSeverity = dodgedOrImmune
    ? 'none'
    : classifyDamageSeverity(hpLoss, before.maxHp, inCombatAction);

  const enemyHpDelta =
    before.combat && after.combat && before.combat.enemyId === after.combat.enemyId
      ? after.combat.enemyHp - before.combat.enemyHp
      : before.combat && !after.combat && actionKind !== 'combat_retreat' && after.phase !== 'GAME_OVER'
        ? -before.combat.enemyHp
        : 0;

  const bossPhaseTransition =
    before.combat?.enemyId === 'boss_wilds_heart_form1' &&
    after.combat?.enemyId === 'boss_wilds_heart_form2';

  const combatRetreat = wasInCombat && !isInCombat && actionKind === 'combat_retreat';
  const playerDied = before.phase === 'PLAYING' && after.phase === 'GAME_OVER';
  const victoryTriggered = before.phase === 'PLAYING' && after.phase === 'VICTORY';
  const combatVictory = wasInCombat && !isInCombat && !combatRetreat && !playerDied;
  const enemyDefeated = combatVictory || bossPhaseTransition;

  const playerHitLanded =
    (actionKind === 'combat_attack' || (actionKind === 'combat_spell' && spellId && classifySpellFeedbackKind(spellId) === 'damage')) &&
    (enemyHpDelta < 0 || enemyDefeated);

  const newStatusAlerts = detectNewStatusAlerts(before, after);

  const combat: CombatFeedbackPayload = {
    damageSeverity,
    hpLoss,
    hpLossRatio,
    dodgedOrImmune,
    playerHitLanded,
    enemyHpDelta,
    spellKind: spellId ? classifySpellFeedbackKind(spellId) : undefined,
    weaponBrokenName: brokenWeapon?.name,
    newStatusAlerts,
    bossPhaseTransition,
    enemyDefeated,
    combatVictory,
    combatRetreat,
    playerDied,
  };

  // 4. Sound Cues (deduplicated, ordered by priority)
  const cues = new Set<SoundCueId>();
  const hpGain = Math.max(0, after.hp - before.hp);
  const goldDelta = after.gold - before.gold;

  if (playerDied) {
    cues.add('combat_player_death');
  } else if (victoryTriggered) {
    cues.add('combat_victory');
  } else if (combatVictory) {
    cues.add('combat_enemy_death');
    cues.add('combat_victory');
  } else if (combatRetreat) {
    cues.add('explore_move');
  } else {
    if (actionKind === 'combat_attack') {
      cues.add(playerHitLanded ? 'combat_hit' : 'combat_attack');
    } else if (actionKind === 'combat_spell' || actionKind === 'exploration_spell') {
      const kind = spellId ? classifySpellFeedbackKind(spellId) : 'utility';
      if (kind === 'heal') {
        cues.add('combat_heal');
      } else if (kind === 'defense') {
        cues.add('combat_block');
      } else {
        cues.add('combat_spell');
      }
    } else if (actionKind === 'move') {
      cues.add('explore_move');
    } else if (actionKind === 'investigate') {
      cues.add(itemEvents.length > 0 ? 'explore_discover' : 'explore_investigate');
    } else if (actionKind === 'rest') {
      cues.add('explore_rest');
    } else if (actionKind === 'use_item') {
      const usedDef = targetItemId ? ITEMS_CATALOG[targetItemId] : undefined;
      if (usedDef?.category === 'medicine') {
        cues.add('item_drink');
      } else if (usedDef?.category === 'food' || usedDef?.category === 'flower') {
        cues.add('item_eat');
      } else if (hpGain > 0) {
        cues.add('combat_heal');
      } else {
        cues.add('ui_confirm');
      }
    } else if (actionKind === 'cook' || actionKind === 'craft') {
      cues.add('item_craft');
    } else if (actionKind === 'equip') {
      cues.add('item_equip');
    } else if (actionKind === 'repair') {
      cues.add('item_repair');
    } else if (actionKind === 'enhance' || actionKind === 'coat') {
      cues.add('item_enhance');
    } else if (actionKind === 'buy') {
      cues.add('item_buy');
    } else if (actionKind === 'sell') {
      cues.add('item_sell');
    } else if (actionKind === 'start_run') {
      cues.add('explore_move');
    } else if (actionKind === 'choice' || actionKind === 'improvise') {
      const isCorpseLoot =
        before.currentEventId.includes('corpse') ||
        Boolean(after.lastOutcome?.badges.some((b) => b.label.zh.includes('遗物')));
      if (isCorpseLoot) {
        cues.add('explore_corpse_loot');
      } else if (after.lastOutcome?.worldRemembered) {
        cues.add('explore_special');
      } else if (hpGain > 0) {
        cues.add('combat_heal');
      } else {
        cues.add('ui_confirm');
      }
    }

    // Secondary combat impact / dodge cues
    if (dodgedOrImmune) {
      cues.add('combat_dodge');
    } else if (damageSeverity === 'heavy') {
      cues.add('combat_heavy_hit');
    } else if (damageSeverity === 'medium' || damageSeverity === 'minor') {
      cues.add('combat_hit');
    }

    if (brokenWeapon) {
      cues.add('item_weapon_break');
    }

    // Secondary loot / gold cues (avoid double-triggering buy/sell/craft)
    if (actionKind !== 'buy' && actionKind !== 'sell' && actionKind !== 'craft' && actionKind !== 'cook') {
      const gainedItems = itemEvents.filter((e) => e.verb === 'pickup');
      if (gainedItems.some((e) => e.isRare)) {
        cues.add('item_rare_pickup');
      } else if (gainedItems.length > 0) {
        cues.add('item_pickup');
      } else if (goldDelta > 0) {
        cues.add('item_gold');
      }
    }
  }

  return {
    commitKey,
    actionKind,
    resourceDeltas,
    itemEvents,
    combat,
    soundCues: Array.from(cues),
    memoryEcho: Boolean(after.lastOutcome?.worldRemembered || after.lastHighlightedFlag),
    victoryTriggered,
    deathTriggered: playerDied,
  };
}

/**
 * Merges incoming item feedback events into an active toast list:
 * identical (itemId + verb) within `mergeWindowMs` accumulate quantity instead of flooding.
 */
export function mergeItemFeedbackQueue(
  existing: readonly ItemFeedbackEvent[],
  incoming: readonly ItemFeedbackEvent[],
  mergeWindowMs = 1800,
  maxVisible = 4
): ItemFeedbackEvent[] {
  const next = existing.map((e) => ({ ...e }));

  for (const item of incoming) {
    const match = next.find(
      (entry) =>
        entry.itemId === item.itemId &&
        entry.verb === item.verb &&
        Math.abs(item.timestamp - entry.timestamp) <= mergeWindowMs
    );
    if (match) {
      match.quantity += item.quantity;
      match.timestamp = item.timestamp;
      match.id = item.id;
    } else {
      next.push({ ...item });
    }
  }

  return next.slice(-maxVisible);
}
