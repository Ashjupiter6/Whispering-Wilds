import { BLESSING_CURSE_CATALOG } from '../config.ts';
import { ITEMS_CATALOG } from '../data/items.ts';
import { MAP_NODES } from '../data/map.ts';
import { ENEMIES_CATALOG, NPCS_CATALOG } from '../data/npcs.ts';
import { SPELLS_CATALOG } from '../data/spells.ts';
import type { EventChoice, GameEvent, UniqueNpcCondition } from '../types.ts';
import { ARC_MYCELIUM_EVENTS } from './packs/arcMycelium.ts';
import { ARC_RAVEN_TRADE_EVENTS } from './packs/arcRavenTrade.ts';
import { LEGACY_GAME_EVENTS } from './packs/legacyEvents.ts';
import { V030_COMBAT_EVENTS } from './packs/v030Combat.ts';
import { V030_CROSS_RUN_EVENTS } from './packs/v030CrossRun.ts';
import { V030_EXPLORATION_EVENTS } from './packs/v030Exploration.ts';
import { V030_FORAGING_EVENTS } from './packs/v030Foraging.ts';
import { V030_NPC_TRADE_EVENTS } from './packs/v030NpcTrade.ts';
import { V030_RITUAL_EVENTS } from './packs/v030Rituals.ts';
import { V030_SANITY_EVENTS } from './packs/v030Sanity.ts';
import { V030_STORY_CHAIN_EVENTS } from './packs/v030StoryChains.ts';
import { V030_SURVIVAL_CRISIS_EVENTS } from './packs/v030SurvivalCrises.ts';
import { V030_VERY_RARE_EVENTS } from './packs/v030VeryRare.ts';
import { V040_ENDGAME_EVENTS } from './packs/v040EndgameContent.ts';
import { V040_PHASE2_BATCH1_EVENTS } from './packs/v040Phase2Batch1.ts';
import { V040_PHASE2_BATCH2_EVENTS } from './packs/v040Phase2Batch2.ts';
import { V040_PHASE2_BATCH3_EVENTS } from './packs/v040Phase2Batch3.ts';

export interface MemoryFlagSource {
  eventId: string;
  choiceId: string;
  isEndingOnly: boolean;
  isOncePerWorld: boolean;
}

export interface WorldFlagSource {
  eventId: string;
  choiceId: string;
  isOncePerWorld: boolean;
}

// V0.4.0 全部法术与 27 项隔离均已完成依赖补齐并正式接入
const UNINTEGRATED_SPELL_IDS = new Set<string>([]);

const BASE_EVENTS: readonly GameEvent[] = [
  ...LEGACY_GAME_EVENTS,
  ...ARC_MYCELIUM_EVENTS,
  ...ARC_RAVEN_TRADE_EVENTS,
  ...V030_EXPLORATION_EVENTS,
  ...V030_FORAGING_EVENTS,
  ...V030_SURVIVAL_CRISIS_EVENTS,
  ...V030_NPC_TRADE_EVENTS,
  ...V030_COMBAT_EVENTS,
  ...V030_RITUAL_EVENTS,
  ...V030_SANITY_EVENTS,
  ...V030_CROSS_RUN_EVENTS,
  ...V030_STORY_CHAIN_EVENTS,
  ...V030_VERY_RARE_EVENTS,
  ...V040_PHASE2_BATCH1_EVENTS,
  ...V040_PHASE2_BATCH2_EVENTS,
  ...V040_PHASE2_BATCH3_EVENTS,
  ...V040_ENDGAME_EVENTS,
];

export const GAME_EVENTS: GameEvent[] = [...BASE_EVENTS];
export const GAME_EVENTS_MAP: Record<string, GameEvent> = {};

const memoryFlagIndex = new Map<string, MemoryFlagSource[]>();
const worldFlagIndex = new Map<string, WorldFlagSource[]>();

function isOncePerWorldEvent(ev: GameEvent): boolean {
  return ev.repeatPolicy?.scope === 'once_per_world';
}

function rebuildIndexes(): void {
  for (const key of Object.keys(GAME_EVENTS_MAP)) {
    delete GAME_EVENTS_MAP[key];
  }
  memoryFlagIndex.clear();
  worldFlagIndex.clear();

  for (const ev of GAME_EVENTS) {
    GAME_EVENTS_MAP[ev.id] = ev;
    const onceWorld = isOncePerWorldEvent(ev);
    for (const choice of ev.choices) {
      if (choice.pendingFeatureTag || choice.condition?.pendingFeatureTag || ev.pendingFeatureTag) {
        continue;
      }
      for (const flag of choice.declaredMemoryFlags ?? []) {
        const list = memoryFlagIndex.get(flag) ?? [];
        list.push({ eventId: ev.id, choiceId: choice.id, isEndingOnly: false, isOncePerWorld: onceWorld });
        memoryFlagIndex.set(flag, list);
      }
      for (const flag of choice.declaredEndingMemoryFlags ?? []) {
        const list = memoryFlagIndex.get(flag) ?? [];
        list.push({ eventId: ev.id, choiceId: choice.id, isEndingOnly: true, isOncePerWorld: onceWorld });
        memoryFlagIndex.set(flag, list);
      }
      for (const flag of choice.declaredWorldFlags ?? []) {
        const list = worldFlagIndex.get(flag) ?? [];
        list.push({ eventId: ev.id, choiceId: choice.id, isOncePerWorld: onceWorld });
        worldFlagIndex.set(flag, list);
      }
    }
  }
}

rebuildIndexes();

export function getAllEvents(): readonly GameEvent[] {
  return GAME_EVENTS;
}

export function getEventById(eventId: string): GameEvent | undefined {
  return Object.hasOwn(GAME_EVENTS_MAP, eventId) ? GAME_EVENTS_MAP[eventId] : undefined;
}

export function getChoiceById(eventId: string, choiceId: string): EventChoice | undefined {
  const ev = getEventById(eventId);
  return ev?.choices.find((c) => c.id === choiceId);
}

export function getMemoryFlagSources(flag: string): readonly MemoryFlagSource[] {
  return memoryFlagIndex.get(flag) ?? [];
}

export function getWorldFlagSources(flag: string): readonly WorldFlagSource[] {
  return worldFlagIndex.get(flag) ?? [];
}

/**
 * 测试专用：临时注册额外事件并同步索引，返回清理函数恢复生产注册表。
 * 生产运行时严禁调用此方法。
 */
export function registerTemporaryEvents(extraEvents: readonly GameEvent[]): () => void {
  const snapshot = [...GAME_EVENTS];
  const mergedMap = new Map<string, GameEvent>();
  for (const ev of snapshot) mergedMap.set(ev.id, ev);
  for (const ev of extraEvents) mergedMap.set(ev.id, ev);
  GAME_EVENTS.splice(0, GAME_EVENTS.length, ...mergedMap.values());
  rebuildIndexes();
  return () => {
    GAME_EVENTS.splice(0, GAME_EVENTS.length, ...snapshot);
    rebuildIndexes();
  };
}

/**
 * 静态一致性校验器：检查重复 ID、引用合法性与 5 个未接入法术隔离。
 */
export function validateEventRegistry(events: readonly GameEvent[] = GAME_EVENTS): string[] {
  const errors: string[] = [];
  const seenEventIds = new Set<string>();

  function validateUniqueNpcCondition(condition: UniqueNpcCondition, source: string) {
    for (const npcId of [
      ...(condition.requiresSlainUniqueNpcIds ?? []),
      ...(condition.forbidSlainUniqueNpcIds ?? []),
    ]) {
      if (!Object.hasOwn(NPCS_CATALOG, npcId)) {
        errors.push(`${source} references unknown npcId: ${npcId}`);
      } else if (!NPCS_CATALOG[npcId].isUnique) {
        errors.push(`${source} references non-unique npcId: ${npcId}`);
      }
    }
  }

  for (const ev of events) {
    if (!ev.id || typeof ev.id !== 'string') {
      errors.push('Event missing valid string id.');
      continue;
    }
    if (seenEventIds.has(ev.id)) {
      errors.push(`Duplicate event id: ${ev.id}`);
    }
    seenEventIds.add(ev.id);

    if (ev.weightModel === 'rarity' && !ev.rarity) {
      errors.push(`Event ${ev.id} uses rarity weightModel without rarity field.`);
    }

    if (ev.repeatPolicy?.scope === 'limited_per_run') {
      const max = ev.repeatPolicy.maxPerRun;
      if (!Number.isInteger(max) || (max ?? 0) <= 0) {
        errors.push(`Event ${ev.id} with limited_per_run requires positive integer maxPerRun.`);
      }
    }

    if (ev.repeatPolicy?.cooldownTurns !== undefined) {
      if (!Number.isInteger(ev.repeatPolicy.cooldownTurns) || ev.repeatPolicy.cooldownTurns < 0) {
        errors.push(`Event ${ev.id} has invalid cooldownTurns.`);
      }
    }

    if (ev.npcId && !Object.hasOwn(NPCS_CATALOG, ev.npcId)) {
      errors.push(`Event ${ev.id} references unknown npcId: ${ev.npcId}`);
    }

    const trig = ev.trigger;
    if (trig) {
      for (const nid of [...(trig.allowedNodeIds ?? []), ...(trig.excludedNodeIds ?? [])]) {
        if (!Object.hasOwn(MAP_NODES, nid)) {
          errors.push(`Event ${ev.id} trigger references unknown nodeId: ${nid}`);
        }
      }
      for (const itemId of trig.requiredItemsAny ?? []) {
        if (!Object.hasOwn(ITEMS_CATALOG, itemId)) {
          errors.push(`Event ${ev.id} trigger references unknown itemId: ${itemId}`);
        }
      }
      for (const spellId of trig.requiredSpellsAny ?? []) {
        if (UNINTEGRATED_SPELL_IDS.has(spellId) || !Object.hasOwn(SPELLS_CATALOG, spellId)) {
          errors.push(`Event ${ev.id} trigger references unintegrated/unknown spell: ${spellId}`);
        }
      }
      validateUniqueNpcCondition(trig, `Event ${ev.id} trigger`);
      if (trig.requiredCompanionNpcId && !Object.hasOwn(NPCS_CATALOG, trig.requiredCompanionNpcId)) {
        errors.push(`Event ${ev.id} trigger references unknown npcId: ${trig.requiredCompanionNpcId}`);
      }
    }

    if (!Array.isArray(ev.choices) || ev.choices.length === 0) {
      errors.push(`Event ${ev.id} has no choices.`);
      continue;
    }

    const seenChoiceIds = new Set<string>();
    if (!ev.title?.zh?.trim() || !ev.title?.en?.trim()) {
      errors.push(`Event ${ev.id} missing bilingual title.`);
    }
    if (!ev.description?.zh?.trim() || !ev.description?.en?.trim()) {
      errors.push(`Event ${ev.id} missing bilingual description.`);
    }
    if (
      ev.weightModel === 'rarity' &&
      !ev.poolTags.includes('delayed_only') &&
      trig?.allowedNodeIds &&
      trig.allowedNodeIds.length > 0
    ) {
      const hasReachableTag = trig.allowedNodeIds.some((nid) => {
        const node = MAP_NODES[nid];
        return node && ev.poolTags.some((tag) => node.eventPoolTags.includes(tag));
      });
      if (!hasReachableTag) {
        errors.push(`Event ${ev.id} has no overlap between poolTags and allowedNodeIds.`);
      }
    }

    for (const ch of ev.choices) {
      if (!ch.id || typeof ch.id !== 'string') {
        errors.push(`Event ${ev.id} has choice with invalid id.`);
        continue;
      }
      if (!ch.label?.zh?.trim() || !ch.label?.en?.trim()) {
        errors.push(`Event ${ev.id}.${ch.id} missing bilingual label.`);
      }
      if (seenChoiceIds.has(ch.id)) {
        errors.push(`Event ${ev.id} has duplicate choice id: ${ch.id}`);
      }
      seenChoiceIds.add(ch.id);

      const isPending = Boolean(ch.pendingFeatureTag || ch.condition?.pendingFeatureTag || ev.pendingFeatureTag);
      if (!isPending && typeof ch.resolve !== 'function' && !ch.effect) {
        errors.push(`Event ${ev.id} choice ${ch.id} missing both resolve and effect.`);
      }

      if (ch.condition) {
        validateUniqueNpcCondition(ch.condition, `Event ${ev.id}.${ch.id}`);
        for (const itemId of ch.condition.requiredItemsAny ?? []) {
          if (!Object.hasOwn(ITEMS_CATALOG, itemId)) {
            errors.push(`Event ${ev.id}.${ch.id} references unknown itemId: ${itemId}`);
          }
        }
        for (const req of ch.condition.requiredItemsAll ?? []) {
          if (!Object.hasOwn(ITEMS_CATALOG, req.itemId)) {
            errors.push(`Event ${ev.id}.${ch.id} requiredItemsAll references unknown itemId: ${req.itemId}`);
          }
          if (!Number.isInteger(req.quantity) || req.quantity <= 0) {
            errors.push(`Event ${ev.id}.${ch.id} requiredItemsAll has invalid quantity for ${req.itemId}`);
          }
        }
        for (const itemId of ch.condition.requiredItemGroup?.itemIds ?? []) {
          if (!Object.hasOwn(ITEMS_CATALOG, itemId)) {
            errors.push(`Event ${ev.id}.${ch.id} requiredItemGroup references unknown itemId: ${itemId}`);
          }
        }
        for (const spellId of ch.condition.requiredSpellsAny ?? []) {
          if (UNINTEGRATED_SPELL_IDS.has(spellId) || !Object.hasOwn(SPELLS_CATALOG, spellId)) {
            errors.push(`Event ${ev.id}.${ch.id} references unintegrated/unknown spell: ${spellId}`);
          }
        }
        if (
          ch.condition.requiredCompanionNpcId &&
          !Object.hasOwn(NPCS_CATALOG, ch.condition.requiredCompanionNpcId)
        ) {
          errors.push(
            `Event ${ev.id}.${ch.id} references unknown companion: ${ch.condition.requiredCompanionNpcId}`
          );
        }
      }

      if (ch.effect) {
        for (const itemId of [...(ch.effect.addItems ?? []), ...(ch.effect.removeItems ?? [])]) {
          if (!Object.hasOwn(ITEMS_CATALOG, itemId)) {
            errors.push(`Event ${ev.id}.${ch.id} effect references unknown itemId: ${itemId}`);
          }
        }
        for (const req of ch.effect.removeItemsExact ?? []) {
          if (!Object.hasOwn(ITEMS_CATALOG, req.itemId)) {
            errors.push(`Event ${ev.id}.${ch.id} removeItemsExact references unknown itemId: ${req.itemId}`);
          }
        }
        for (const itemId of ch.effect.removeItemGroup?.itemIds ?? []) {
          if (!Object.hasOwn(ITEMS_CATALOG, itemId)) {
            errors.push(`Event ${ev.id}.${ch.id} removeItemGroup references unknown itemId: ${itemId}`);
          }
        }
        for (const statusId of ch.effect.inflictStatuses ?? []) {
          if (statusId !== 'poisoned' && statusId !== 'bleeding') {
            errors.push(`Event ${ev.id}.${ch.id} inflictStatuses references unsupported status: ${statusId}`);
          }
        }
        for (const nodeId of ch.effect.transferCorpseRelicFromNodes ?? []) {
          if (!Object.hasOwn(MAP_NODES, nodeId)) {
            errors.push(`Event ${ev.id}.${ch.id} transferCorpseRelicFromNodes references unknown nodeId: ${nodeId}`);
          }
        }
        if (ch.effect.startCombatEnemyId && !Object.hasOwn(ENEMIES_CATALOG, ch.effect.startCombatEnemyId)) {
          errors.push(
            `Event ${ev.id}.${ch.id} effect references unknown enemyId: ${ch.effect.startCombatEnemyId}`
          );
        }
        if (
          ch.effect.unlockSpell &&
          (UNINTEGRATED_SPELL_IDS.has(ch.effect.unlockSpell) ||
            !Object.hasOwn(SPELLS_CATALOG, ch.effect.unlockSpell))
        ) {
          errors.push(
            `Event ${ev.id}.${ch.id} effect references unintegrated/unknown spell: ${ch.effect.unlockSpell}`
          );
        }
        if (
          ch.effect.addModifierId &&
          !Object.hasOwn(BLESSING_CURSE_CATALOG, ch.effect.addModifierId)
        ) {
          errors.push(
            `Event ${ev.id}.${ch.id} effect references unknown modifier: ${ch.effect.addModifierId}`
          );
        }
        if (
          ch.effect.removeModifierId &&
          !Object.hasOwn(BLESSING_CURSE_CATALOG, ch.effect.removeModifierId)
        ) {
          errors.push(
            `Event ${ev.id}.${ch.id} effect references unknown modifier: ${ch.effect.removeModifierId}`
          );
        }
        if (ch.effect.openTradeNpcId && !Object.hasOwn(NPCS_CATALOG, ch.effect.openTradeNpcId)) {
          errors.push(`Event ${ev.id}.${ch.id} effect references unknown openTradeNpcId: ${ch.effect.openTradeNpcId}`);
        }
        if (ch.effect.recruitCompanionNpcId && !Object.hasOwn(NPCS_CATALOG, ch.effect.recruitCompanionNpcId)) {
          errors.push(`Event ${ev.id}.${ch.id} effect references unknown recruitCompanionNpcId: ${ch.effect.recruitCompanionNpcId}`);
        }
        if (
          ev.weightModel === 'rarity' &&
          !isPending &&
          ch.effect.addMemory &&
          !(ch.declaredMemoryFlags ?? []).includes(ch.effect.addMemory.flag) &&
          !(ch.declaredEndingMemoryFlags ?? []).includes(ch.effect.addMemory.flag)
        ) {
          errors.push(`Event ${ev.id}.${ch.id} addMemory flag ${ch.effect.addMemory.flag} is not declared.`);
        }
        if (ev.weightModel === 'rarity' && !isPending && ch.effect.addWorldFlags) {
          const declaredW = new Set(ch.declaredWorldFlags ?? []);
          for (const wf of ch.effect.addWorldFlags) {
            if (!declaredW.has(wf)) {
              errors.push(`Event ${ev.id}.${ch.id} addWorldFlag ${wf} is not declared.`);
            }
          }
        }
        if (ch.effect.rewardPool) {
          for (const entry of ch.effect.rewardPool.entries) {
            if (entry.itemId && !Object.hasOwn(ITEMS_CATALOG, entry.itemId)) {
              errors.push(`Event ${ev.id}.${ch.id} rewardPool references unknown itemId: ${entry.itemId}`);
            }
            if (entry.addModifierId && !Object.hasOwn(BLESSING_CURSE_CATALOG, entry.addModifierId)) {
              errors.push(
                `Event ${ev.id}.${ch.id} rewardPool references unknown modifier: ${entry.addModifierId}`
              );
            }
          }
        }
      }
    }
  }

  // 跨事件引用检查（延迟事件目标与前置已完成事件）
  for (const ev of events) {
    for (const reqId of ev.trigger?.requiredCompletedEventsAll ?? []) {
      if (!seenEventIds.has(reqId)) {
        errors.push(`Event ${ev.id} trigger.requiredCompletedEventsAll references unknown eventId: ${reqId}`);
      }
    }
    for (const ch of ev.choices) {
      const delayedTarget = ch.effect?.scheduleDelayedEvent?.eventId;
      if (delayedTarget && !seenEventIds.has(delayedTarget)) {
        errors.push(`Event ${ev.id}.${ch.id} scheduleDelayedEvent references unknown eventId: ${delayedTarget}`);
      }
    }
  }

  return errors;
}
