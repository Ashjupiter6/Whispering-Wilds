import { RESOURCE_CONFIG, WILDS_CALL_CONFIG } from '../config.ts';
import { actionStaminaError, canAct } from '../actionRules.ts';
import { ITEMS_CATALOG } from '../data/items.ts';
import { currentEncounterShop, isUniqueNpcSlain, NPCS_CATALOG, RACE_LABELS } from '../data/npcs.ts';
import { SPELLS_CATALOG } from '../data/spells.ts';
import {
  alreadyResolved,
  isEventClosedForTrigger,
  isEventOnCooldown,
  uniqueEventClosed,
} from '../eventProgress.ts';
import { GAME_EVENTS_MAP } from './registry.ts';
import {
  getConsumableGentleOrchardGen,
  getUnredeemedPawnedMemoryGen,
  isCaravanWanted,
  isRavenGrudgeActive,
} from './worldRelations.ts';
import type { EventChoice, GameEvent, GameState, LocalizedText, MapNode, PendingFeatureTag, SpellId, UniqueNpcCondition, WorldHistory } from '../types.ts';

function getPendingFeatureMessage(tag: PendingFeatureTag): LocalizedText {
  if (tag.startsWith('spell:')) {
    return {
      zh: '该法术/能力尚未实装或未经核实，暂不可执行',
      en: 'This spell/ability is pending verification or integration',
    };
  }
  if (tag.startsWith('item:')) {
    return {
      zh: '涉及未注册物品或配方，暂不可执行',
      en: 'Requires unregistered items pending later integration',
    };
  }
  if (tag.startsWith('enemy:')) {
    return {
      zh: '对应敌怪尚未接入战斗系统，暂不可执行',
      en: 'Target enemy encounter is pending integration',
    };
  }
  if (tag.startsWith('status:')) {
    return {
      zh: '对应异常状态尚未实装，暂不可执行',
      en: 'Target status effect is pending integration',
    };
  }
  if (tag.startsWith('companion:')) {
    return {
      zh: '同行者专属分支尚待定稿，暂不可执行',
      en: 'Companion branch is pending final design confirmation',
    };
  }
  return {
    zh: '该分支数值尚待统一平衡定稿，暂不可执行',
    en: 'This branch is awaiting final numeric balance confirmation',
  };
}

function countInventoryItem(state: GameState, itemId: string): number {
  let total = 0;
  for (const entry of state.inventory) {
    if (entry.itemId === itemId && entry.quantity > 0) {
      total += entry.quantity;
    }
  }
  return total;
}

function countInventoryItemGroup(state: GameState, itemIds: readonly string[]): number {
  const idSet = new Set(itemIds);
  let total = 0;
  for (const entry of state.inventory) {
    if (entry.quantity > 0 && idSet.has(entry.itemId)) {
      total += entry.quantity;
    }
  }
  return total;
}

function hasFireSourceWithDurability(state: GameState, minDurability: number): boolean {
  return state.inventory.some((entry) => {
    if (entry.quantity <= 0) return false;
    const def = ITEMS_CATALOG[entry.itemId];
    return Boolean(def?.isFireSource && (entry.durability ?? 0) >= minDurability);
  });
}

/**
 * 校验已掌握法术的特殊使用限制（例如深渊凝视要求理智 < 55），
 * 与战斗面板 combatSpellAvailability 共用同一法术表门槛。
 */
function getSpellSpecialRestrictionError(
  state: GameState,
  requiredSpellsAny: readonly SpellId[]
): LocalizedText | undefined {
  const known = requiredSpellsAny.filter((spellId) => state.knownSpells.includes(spellId));
  if (known.length === 0) return undefined;
  const hasUsableSpell = known.some((spellId) => {
    const maxSanityReq = SPELLS_CATALOG[spellId]?.maxSanityRequirement;
    return maxSanityReq === undefined || state.sanity < maxSanityReq;
  });
  if (hasUsableSpell) return undefined;
  const restricted = known
    .map((spellId) => SPELLS_CATALOG[spellId])
    .find((spell) => spell?.maxSanityRequirement !== undefined);
  if (!restricted || restricted.maxSanityRequirement === undefined) return undefined;
  return {
    zh: `施放「${restricted.name.zh}」需理智 < ${restricted.maxSanityRequirement}`,
    en: `[${restricted.name.en}] requires Sanity < ${restricted.maxSanityRequirement}`,
  };
}

/**
 * Legacy Compatibility Adapter：
 * 逐行保留原有 24 个事件的资格判定逻辑，确保旧池行为 100% 等价。
 */
export function isLegacyEventEligible(
  ev: GameEvent,
  state: GameState,
  world: WorldHistory,
  node: MapNode | undefined
): boolean {
  if (ev.pendingFeatureTag) return false;
  if (ev.poolTags.includes('delayed_only') || ev.category === 'history') return false;
  if (ev.id === 'main_camp_departure' || ev.id === 'main_wilds_core_finale') return false;
  if (ev.unique && (state.seenUniqueEvents.includes(ev.id) || uniqueEventClosed(state, ev.id))) {
    return false;
  }
  if (ev.minWildsCall !== undefined && state.wildsCall < ev.minWildsCall) return false;
  if (ev.maxWildsCall !== undefined && state.wildsCall > ev.maxWildsCall) return false;
  if (ev.minSanity !== undefined && state.sanity < ev.minSanity) return false;
  if (ev.maxSanity !== undefined && state.sanity > ev.maxSanity) return false;
  if (ev.npcId && isUniqueNpcSlain(ev.npcId, state, world)) return false;
  if (ev.condition && !ev.condition(state, world)) return false;

  const tagMatch = node ? ev.poolTags.some((tag) => node.eventPoolTags.includes(tag)) : true;
  return tagMatch || ev.id === 'growth_talking_mushroom' || ev.id === 'growth_cursed_blade';
}

/**
 * Legacy Compatibility Adapter：
 * 逐行保留原有 24 个事件的权重计算公式。
 */
export function computeLegacyEventWeight(
  ev: GameEvent,
  state: GameState,
  eligibleCount: number,
  options?: { applyAntiSoftlock?: boolean }
): number {
  let w = ev.priority;

  if (state.wildsCall >= WILDS_CALL_CONFIG.highTierCallThreshold) {
    const delta = state.wildsCall - WILDS_CALL_CONFIG.highTierCallThreshold;
    if (ev.priority >= 70) {
      w *= 1 + delta * WILDS_CALL_CONFIG.highTierWeightBonusPerPoint;
    } else {
      w *= Math.max(
        WILDS_CALL_CONFIG.minLowTierWeightFactor,
        1 - delta * WILDS_CALL_CONFIG.lowTierWeightPenaltyPerPoint
      );
    }
  }

  if (ev.id === 'growth_cursed_blade') {
    w *= 0.6 + (state.sanity / 100) * 1.4;
  }

  if (
    state.flowerLanguage.permanent.includes('shadow_meld') &&
    (ev.npcId === 'nyx' || ev.npcId === 'darkkin_drifter')
  ) {
    w *= 2.4;
  }

  if (
    (options?.applyAntiSoftlock ?? true) &&
    state.stamina <= RESOURCE_CONFIG.antiSoftlockStaminaThreshold &&
    ev.providesStaminaRecovery
  ) {
    w *= RESOURCE_CONFIG.antiSoftlockWeightMultiplier;
  }

  if (ev.id === state.currentEventId && eligibleCount > 1) {
    w *= 0.15;
  }

  return w;
}

function isEventCompletedInRunOrWorld(
  state: GameState,
  world: WorldHistory,
  eventId: string
): boolean {
  return (
    state.completedUniqueEvents.includes(eventId) ||
    Object.hasOwn(state.eventRewardClaims, eventId) ||
    (state.eventCompletionCounts?.[eventId] ?? 0) > 0 ||
    Boolean(world.completedWorldEvents?.includes(eventId))
  );
}

function matchesUniqueNpcCondition(
  condition: UniqueNpcCondition,
  state: GameState,
  world?: WorldHistory
): boolean {
  const { requiresSlainUniqueNpcIds, forbidSlainUniqueNpcIds } = condition;
  if (!requiresSlainUniqueNpcIds?.length && !forbidSlainUniqueNpcIds?.length) return true;
  if (!world) return false;
  // 只有世界记录能证明永久死亡。本局已击杀也不能再按存活处理。
  if (requiresSlainUniqueNpcIds?.some(id => !world.slainUniqueNpcIds.includes(id))) return false;
  return !forbidSlainUniqueNpcIds?.some(
    id => world.slainUniqueNpcIds.includes(id) || state.slainNpcIdsThisRun.includes(id)
  );
}

/**
 * 新事件声明式事件级条件评估器（用于 weightModel === 'rarity'）
 */
export function isDeclarativeEventEligible(
  ev: GameEvent,
  state: GameState,
  world: WorldHistory,
  node: MapNode | undefined
): boolean {
  if (ev.pendingFeatureTag) return false;
  if (ev.poolTags.includes('delayed_only') || ev.category === 'history' || ev.category === 'main') {
    return false;
  }
  if (isEventClosedForTrigger(state, world, ev, node?.id ?? state.currentNodeId)) return false;
  if (isEventOnCooldown(state, ev)) return false;

  if (ev.npcId && isUniqueNpcSlain(ev.npcId, state, world)) return false;

  const trig = ev.trigger;
  const currentNodeId = node?.id ?? state.currentNodeId;
  if (trig?.allowedNodeIds && !trig.allowedNodeIds.includes(currentNodeId)) return false;
  if (trig?.excludedNodeIds && trig.excludedNodeIds.includes(currentNodeId)) return false;

  const tagMatch = node ? ev.poolTags.some((tag) => node.eventPoolTags.includes(tag)) : true;
  if (!tagMatch) return false;

  const minWilds = trig?.minWildsCall ?? ev.minWildsCall;
  const maxWilds = trig?.maxWildsCall ?? ev.maxWildsCall;
  if (minWilds !== undefined && state.wildsCall < minWilds) return false;
  if (maxWilds !== undefined && state.wildsCall > maxWilds) return false;

  const minSan = trig?.minSanity ?? ev.minSanity;
  const maxSan = trig?.maxSanity ?? ev.maxSanity;
  if (minSan !== undefined && state.sanity < minSan) return false;
  if (maxSan !== undefined && state.sanity > maxSan) return false;

  if (trig) {
    if (trig.minGeneration !== undefined && state.generation < trig.minGeneration) return false;
    if (trig.maxGeneration !== undefined && state.generation > trig.maxGeneration) return false;
    if (trig.minPastRuns !== undefined && world.pastRuns.length < trig.minPastRuns) return false;
    if (trig.requiresAnyCorpse && world.corpses.length === 0) return false;

    if (!matchesUniqueNpcCondition(trig, state, world)) return false;

    if (
      trig.minFactionReputation &&
      (state.factionReputations[trig.minFactionReputation.faction] ?? 0) <
        trig.minFactionReputation.value
    ) {
      return false;
    }
    if (
      trig.maxFactionReputation &&
      (state.factionReputations[trig.maxFactionReputation.faction] ?? 0) >
        trig.maxFactionReputation.value
    ) {
      return false;
    }
    if (
      trig.requiredKillingAuraRace &&
      !state.killingAuraRaces.includes(trig.requiredKillingAuraRace)
    ) {
      return false;
    }
    if (trig.forbidKillingAuraRace && state.killingAuraRaces.includes(trig.forbidKillingAuraRace)) {
      return false;
    }

    if (
      trig.requiredCompletedEventsAll?.some((id) => !isEventCompletedInRunOrWorld(state, world, id))
    ) {
      return false;
    }

    const worldFlags = new Set(world.worldFlags);
    if (trig.requiredWorldFlagsAll?.some((f) => !worldFlags.has(f))) return false;
    if (trig.excludedWorldFlagsAny?.some((f) => worldFlags.has(f))) return false;

    const runFlags = new Set(state.worldMemory.map((m) => m.flag));
    if (trig.requiredRunFlagsAll?.some((f) => !runFlags.has(f))) return false;
    if (trig.excludedRunFlagsAny?.some((f) => runFlags.has(f))) return false;

    if (
      trig.requiredItemsAny &&
      !trig.requiredItemsAny.some((id) =>
        state.inventory.some((entry) => entry.itemId === id && entry.quantity > 0)
      )
    ) {
      return false;
    }
    if (
      trig.requiredSpellsAny &&
      !trig.requiredSpellsAny.some((spellId) => state.knownSpells.includes(spellId))
    ) {
      return false;
    }
    if (trig.requiredCompanionNpcId && state.companion?.npcId !== trig.requiredCompanionNpcId) {
      return false;
    }
    if (trig.customPredicate && !trig.customPredicate(state, world)) {
      return false;
    }
  }

  if (ev.condition && !ev.condition(state, world)) return false;
  return true;
}

/** 统一事件触发资格路由（原有事件强制走兼容适配器） */
export function evaluateEventEligibility(
  ev: GameEvent,
  state: GameState,
  world: WorldHistory,
  node: MapNode | undefined
): boolean {
  if ((ev.weightModel ?? 'legacy') === 'legacy') {
    return isLegacyEventEligible(ev, state, world, node);
  }
  return isDeclarativeEventEligible(ev, state, world, node);
}

/**
 * 校验某事件选项是否满足条件、是否隐藏、锁定原因（隐藏条件不泄密）
 */
export function evaluateChoiceAvailability(
  choice: EventChoice,
  state: GameState,
  world?: WorldHistory
): { visible: boolean; disabledReason?: LocalizedText } {
  return evaluateEventChoice(choice, state, world).availability;
}

export function evaluateEventChoice(source: EventChoice, state: GameState, world?: WorldHistory) {
  const variant = source.variant?.(state, world);
  const choice = variant ? { ...source, ...variant, variant: undefined } : source;
  const availability = variant === null
    ? { visible: false }
    : checkChoice(choice, state, world, source.condition?.pendingFeatureTag);
  return { choice, availability };
}

function checkChoice(
  choice: EventChoice, state: GameState, world?: WorldHistory, sourceTag?: PendingFeatureTag
): { visible: boolean; disabledReason?: LocalizedText } {
  if (!canAct(state)) return { visible: false };
  const cond = choice.condition;
  const activeEvent = GAME_EVENTS_MAP[state.currentEventId];
  const shop = currentEncounterShop(state);
  const reopening = shop && shop.choiceId === choice.id;
  const merchant = reopening ? shop.npcId : choice.effect?.openTradeNpcId;
  if (merchant && isUniqueNpcSlain(merchant, state, world)) return { visible: false };

  // Fail-Closed：未接入法术、未核实机制及待平衡特性绝不向玩家展示，且后端严格拦截
  const pendingTag = choice.pendingFeatureTag ?? sourceTag ?? cond?.pendingFeatureTag ?? activeEvent?.pendingFeatureTag;
  if (pendingTag) {
    return {
      visible: false,
      disabledReason: getPendingFeatureMessage(pendingTag),
    };
  }

  const runFlags = new Set(state.worldMemory.map((m) => m.flag));
  const worldFlags = new Set(world?.worldFlags ?? []);

  if (cond) {
    if (!matchesUniqueNpcCondition(cond, state, world)) return { visible: false };
    const reqRunFlags = [...(cond.requiredFlagsAll ?? []), ...(cond.requiredRunFlagsAll ?? [])];
    const excRunFlags = [...(cond.excludedFlagsAny ?? []), ...(cond.excludedRunFlagsAny ?? [])];
    if (reqRunFlags.some((f) => !runFlags.has(f))) {
      return { visible: false };
    }
    if (excRunFlags.some((f) => runFlags.has(f))) {
      return { visible: false };
    }
    if (cond.requiredWorldFlagsAll && (!world || cond.requiredWorldFlagsAll.some((f) => !worldFlags.has(f)))) {
      return { visible: false };
    }
    if (cond.excludedWorldFlagsAny && world && cond.excludedWorldFlagsAny.some((f) => worldFlags.has(f))) {
      return { visible: false };
    }

    if (cond.hiddenIfUnmet) {
      if (cond.maxSanity !== undefined && state.sanity > cond.maxSanity) {
        return { visible: false };
      }
      if (cond.minSanity !== undefined && state.sanity < cond.minSanity) {
        return { visible: false };
      }
      if (cond.minWildsCall !== undefined && state.wildsCall < cond.minWildsCall) {
        return { visible: false };
      }
      if (cond.maxWildsCall !== undefined && state.wildsCall > cond.maxWildsCall) {
        return { visible: false };
      }
      if (cond.minGeneration !== undefined && state.generation < cond.minGeneration) {
        return { visible: false };
      }
      if (
        cond.requiredItemsAny &&
        !cond.requiredItemsAny.some((id) => state.inventory.some((i) => i.itemId === id && i.quantity > 0))
      ) {
        return { visible: false };
      }
      if (
        cond.requiredItemsAll &&
        cond.requiredItemsAll.some((req) => countInventoryItem(state, req.itemId) < req.quantity)
      ) {
        return { visible: false };
      }
      if (
        cond.requiredItemGroup &&
        countInventoryItemGroup(state, cond.requiredItemGroup.itemIds) < cond.requiredItemGroup.totalQuantity
      ) {
        return { visible: false };
      }
      if (
        cond.requireFireSourceDurability !== undefined &&
        !hasFireSourceWithDurability(state, cond.requireFireSourceDurability)
      ) {
        return { visible: false };
      }
      if (cond.requireRavenGrudge && !isRavenGrudgeActive(world)) {
        return { visible: false };
      }
      if (cond.forbidRavenGrudge && isRavenGrudgeActive(world)) {
        return { visible: false };
      }
      if (cond.requireCaravanWanted && !isCaravanWanted(world)) {
        return { visible: false };
      }
      if (cond.forbidCaravanWanted && isCaravanWanted(world)) {
        return { visible: false };
      }
      if (
        cond.requireUnredeemedPawnedMemory &&
        getUnredeemedPawnedMemoryGen(world, state.generation) === null
      ) {
        return { visible: false };
      }
      if (
        cond.requireUnconsumedGentleOrchard &&
        getConsumableGentleOrchardGen(world, state.generation) === null
      ) {
        return { visible: false };
      }
      if (
        cond.requiredSpellsAny &&
        (!cond.requiredSpellsAny.some((spellId) => state.knownSpells.includes(spellId)) ||
          Boolean(getSpellSpecialRestrictionError(state, cond.requiredSpellsAny)))
      ) {
        return { visible: false };
      }
      if (cond.requiredCompanionNpcId && state.companion?.npcId !== cond.requiredCompanionNpcId) {
        return { visible: false };
      }
    }

    if (cond.requireRavenGrudge && !isRavenGrudgeActive(world)) {
      return {
        visible: true,
        disabledReason: { zh: '渡鸦目前并未对你记仇', en: 'The Raven holds no active grudge' },
      };
    }
    if (cond.forbidRavenGrudge && isRavenGrudgeActive(world)) {
      return {
        visible: true,
        disabledReason: {
          zh: '【乌鸦的记仇】生效中，渡鸦拒绝和平交谈',
          en: '[Raven Grudge] active: the Raven refuses peaceful trade',
        },
      };
    }
    if (cond.requireCaravanWanted && !isCaravanWanted(world)) {
      return {
        visible: true,
        disabledReason: { zh: '当前未被商队通缉', en: 'Caravan is not currently hostile/wanted' },
      };
    }
    if (cond.forbidCaravanWanted && isCaravanWanted(world)) {
      return {
        visible: true,
        disabledReason: { zh: '处于【商队通缉】状态', en: 'Blocked by [Caravan Wanted] status' },
      };
    }
    if (
      cond.requireUnredeemedPawnedMemory &&
      getUnredeemedPawnedMemoryGen(world, state.generation) === null
    ) {
      return {
        visible: true,
        disabledReason: { zh: '没有可赎回的前任典当记忆', en: 'No pawned memory available to redeem' },
      };
    }
    if (
      cond.requireUnconsumedGentleOrchard &&
      getConsumableGentleOrchardGen(world, state.generation) === null
    ) {
      return {
        visible: true,
        disabledReason: { zh: '当前未生效「温和果园」标记', en: 'No active Gentle Orchard state' },
      };
    }

    if (cond.forbidKillingAuraRace && state.killingAuraRaces.includes(cond.forbidKillingAuraRace)) {
      return {
        visible: true,
        disabledReason: {
          zh: `你身上有针对${RACE_LABELS[cond.forbidKillingAuraRace].zh}的杀戮气息`,
          en: `Blocked by killing aura (${RACE_LABELS[cond.forbidKillingAuraRace].en})`,
        },
      };
    }

    if (
      cond.minFactionReputation &&
      (state.factionReputations[cond.minFactionReputation.faction] ?? 0) <
        cond.minFactionReputation.value
    ) {
      if (cond.hiddenIfUnmet) return { visible: false };
      return {
        visible: true,
        disabledReason: { zh: '阵营声誉不足', en: 'Insufficient faction reputation' },
      };
    }

    if (
      cond.maxFactionReputation &&
      (state.factionReputations[cond.maxFactionReputation.faction] ?? 0) >
        cond.maxFactionReputation.value
    ) {
      return {
        visible: true,
        disabledReason: { zh: '阵营声誉过高', en: 'Faction reputation too high' },
      };
    }

    if (
      cond.minNpcRelation &&
      (state.npcRelations[cond.minNpcRelation.npcId] ?? 0) < cond.minNpcRelation.value
    ) {
      return {
        visible: true,
        disabledReason: { zh: 'NPC 关系不足', en: 'Insufficient NPC relation' },
      };
    }

    if (cond.requiredCompanionNpcId && state.companion?.npcId !== cond.requiredCompanionNpcId) {
      const compName = NPCS_CATALOG[cond.requiredCompanionNpcId]?.name;
      return {
        visible: true,
        disabledReason: {
          zh: `需要同行者: ${compName?.zh ?? cond.requiredCompanionNpcId}`,
          en: `Requires companion: ${compName?.en ?? cond.requiredCompanionNpcId}`,
        },
      };
    }

    if (
      cond.requiredItemsAny &&
      !cond.requiredItemsAny.some((id) => state.inventory.some((i) => i.itemId === id && i.quantity > 0))
    ) {
      const namesZh = cond.requiredItemsAny.map((id) => ITEMS_CATALOG[id].name.zh).join(' / ');
      const namesEn = cond.requiredItemsAny.map((id) => ITEMS_CATALOG[id].name.en).join(' / ');
      return {
        visible: true,
        disabledReason: { zh: `需要: ${namesZh}`, en: `Requires: ${namesEn}` },
      };
    }

    if (cond.requiredItemsAll) {
      const missing = cond.requiredItemsAll.find(
        (req) => countInventoryItem(state, req.itemId) < req.quantity
      );
      if (missing) {
        const def = ITEMS_CATALOG[missing.itemId];
        return {
          visible: true,
          disabledReason: {
            zh: `需要 ${missing.quantity} 份 ${def.name.zh}`,
            en: `Requires ${missing.quantity}× ${def.name.en}`,
          },
        };
      }
    }

    if (
      cond.requiredItemGroup &&
      countInventoryItemGroup(state, cond.requiredItemGroup.itemIds) < cond.requiredItemGroup.totalQuantity
    ) {
      return {
        visible: true,
        disabledReason: {
          zh: `需要 ${cond.requiredItemGroup.totalQuantity} 份${cond.requiredItemGroup.label.zh}`,
          en: `Requires ${cond.requiredItemGroup.totalQuantity}× ${cond.requiredItemGroup.label.en}`,
        },
      };
    }

    if (
      cond.requireFireSourceDurability !== undefined &&
      !hasFireSourceWithDurability(state, cond.requireFireSourceDurability)
    ) {
      return {
        visible: true,
        disabledReason: {
          zh: `需要耐久至少为 ${cond.requireFireSourceDurability} 的火源`,
          en: `Requires a fire source with >= ${cond.requireFireSourceDurability} durability`,
        },
      };
    }

    if (
      cond.requiredSpellsAny &&
      !cond.requiredSpellsAny.some((spellId) => state.knownSpells.includes(spellId))
    ) {
      const namesZh = cond.requiredSpellsAny.map((id) => SPELLS_CATALOG[id]?.name.zh ?? id).join(' / ');
      const namesEn = cond.requiredSpellsAny.map((id) => SPELLS_CATALOG[id]?.name.en ?? id).join(' / ');
      return {
        visible: true,
        disabledReason: { zh: `需掌握法术: ${namesZh}`, en: `Requires spell: ${namesEn}` },
      };
    }

    if (cond.requiredSpellsAny) {
      const spellRestrictionErr = getSpellSpecialRestrictionError(state, cond.requiredSpellsAny);
      if (spellRestrictionErr) {
        return {
          visible: true,
          disabledReason: spellRestrictionErr,
        };
      }
    }

    if (cond.minHp !== undefined && state.hp <= cond.minHp) {
      return {
        visible: true,
        disabledReason: {
          zh: `生命值过低（需 > ${cond.minHp}）`,
          en: `HP too low (need > ${cond.minHp})`,
        },
      };
    }

    if (cond.minBaseCombat !== undefined && state.baseCombat < cond.minBaseCombat) {
      return {
        visible: true,
        disabledReason: {
          zh: `基础战斗力不足（需 >= ${cond.minBaseCombat}）`,
          en: `Base combat too low (need >= ${cond.minBaseCombat})`,
        },
      };
    }

    if (cond.minWildsCall !== undefined && state.wildsCall < cond.minWildsCall) {
      return {
        visible: true,
        disabledReason: {
          zh: `荒野呼唤不足（需 >= ${cond.minWildsCall}）`,
          en: `Wilds Call too low (need >= ${cond.minWildsCall})`,
        },
      };
    }

    if (cond.maxWildsCall !== undefined && state.wildsCall > cond.maxWildsCall) {
      return {
        visible: true,
        disabledReason: {
          zh: `荒野呼唤过高（需 <= ${cond.maxWildsCall}）`,
          en: `Wilds Call too high (need <= ${cond.maxWildsCall})`,
        },
      };
    }

    if (cond.minGeneration !== undefined && state.generation < cond.minGeneration) {
      return {
        visible: true,
        disabledReason: {
          zh: `需在第 ${cond.minGeneration} 周目及之后触发`,
          en: `Requires Generation >= ${cond.minGeneration}`,
        },
      };
    }

    if (cond.minSanity !== undefined && state.sanity < cond.minSanity) {
      return {
        visible: true,
        disabledReason: {
          zh: `理智过低（需 >= ${cond.minSanity}）`,
          en: `Sanity too low (need >= ${cond.minSanity})`,
        },
      };
    }

    if (cond.maxSanity !== undefined && state.sanity > cond.maxSanity) {
      return {
        visible: true,
        disabledReason: {
          zh: `理智过高（需 <= ${cond.maxSanity}）`,
          en: `Sanity too high (need <= ${cond.maxSanity})`,
        },
      };
    }
  }

  const requiredGold = Math.max(cond?.minGold ?? 0, choice.goldCost ?? 0, choice.effect?.goldCost ?? 0);
  if (requiredGold > 0 && state.gold < requiredGold) {
    return {
      visible: true,
      disabledReason: { zh: `需要 ${requiredGold} 金币`, en: `Need ${requiredGold} Gold` },
    };
  }

  const requiredMana = Math.max(cond?.minMana ?? 0, choice.manaCost ?? 0, choice.effect?.manaCost ?? 0);
  if (requiredMana > 0 && state.mana < requiredMana) {
    return {
      visible: true,
      disabledReason: { zh: `法力不足（需 ${requiredMana}）`, en: `Need ${requiredMana} Mana` },
    };
  }

  // 限次遭遇只允许重新查看已选商店，不重领事件奖励或开放其他分支。
  if (alreadyResolved(state, choice, world) &&
      !(reopening && state.eventRewardClaims[state.currentEventId] === choice.id)) {
    return { visible: true, disabledReason: { zh: '本周目已领取', en: 'Already claimed this run' } };
  }

  if (choice.isSleepAction && state.sanity < RESOURCE_CONFIG.lowSanityThreshold) {
    return {
      visible: true,
      disabledReason: {
        zh: `低理智(${state.sanity}<${RESOURCE_CONFIG.lowSanityThreshold})无法正常入眠`,
        en: `Low Sanity (<${RESOURCE_CONFIG.lowSanityThreshold}): cannot sleep`,
      },
    };
  }

  if (cond?.minStamina !== undefined && state.stamina < cond.minStamina) {
    return {
      visible: true,
      disabledReason: {
        zh: `体力不足（需 ${cond.minStamina}，当前 ${state.stamina}）`,
        en: `Not enough Stamina (need ${cond.minStamina})`,
      },
    };
  }

  const disabledReason = actionStaminaError(state, choice.staminaCost ?? 0);
  return disabledReason ? { visible: true, disabledReason } : { visible: true };
}

/**
 * 过滤可见选项并从 1 开始连续编号（消除隐藏选项造成的跳号）
 */
export function getVisibleEventChoices(
  event: GameEvent,
  state: GameState,
  world?: WorldHistory
): Array<{
  choice: EventChoice;
  displayIndex: number;
  availability: { visible: boolean; disabledReason?: LocalizedText };
}> {
  const result: Array<{
    choice: EventChoice;
    displayIndex: number;
    availability: { visible: boolean; disabledReason?: LocalizedText };
  }> = [];
  let displayIndex = 1;
  const shop = currentEncounterShop(state);
  for (const source of event.choices) {
    const { choice, availability } = evaluateEventChoice(source, state, world);
    if (!availability.visible) continue;
    const shown = shop?.eventId === event.id && shop.choiceId === choice.id
      ? { ...choice, hint: {
          zh: '查看本次交易的剩余库存，不补货，不推进回合',
          en: 'View remaining stock. No restock or turn cost.',
        } }
      : choice;
    result.push({ choice: shown, displayIndex, availability });
    displayIndex += 1;
  }
  return result;
}
