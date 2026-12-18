import { NEW_EVENT_SELECTION_CONFIG, RESOURCE_CONFIG, WILDS_CALL_CONFIG } from '../config.ts';
import { MAP_NODES } from '../data/map.ts';
import { NPCS_CATALOG } from '../data/npcs.ts';
import { isEventClosedForTrigger, uniqueEventClosed } from '../eventProgress.ts';
import { computeLegacyEventWeight, evaluateEventEligibility } from './conditions.ts';
import { GAME_EVENTS, GAME_EVENTS_MAP } from './registry.ts';
import { getAvailableCorpseItems } from './worldRelations.ts';
import type { GameEvent, GameState, NewEventRarity, WorldHistory } from '../types.ts';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * 确定性双轨池占比公式：
 * - 仅旧池 (newCount === 0)：返回 0
 * - 仅新池 (legacyCount === 0)：返回 1
 * - 双池共存：clamp((1 - alpha) * beta + alpha * (N / (L + N)), min, max)
 */
export function computeNewPoolShare(legacyCount: number, newCount: number): number {
  if (newCount <= 0) return 0;
  if (legacyCount <= 0) return 1;
  const {
    baseNewPoolShare: beta,
    countSensitivity: alpha,
    minNewPoolShare,
    maxNewPoolShare,
  } = NEW_EVENT_SELECTION_CONFIG;
  const raw = (1 - alpha) * beta + alpha * (newCount / (legacyCount + newCount));
  return clamp(raw, minNewPoolShare, maxNewPoolShare);
}

/**
 * 按当前荒野呼唤值与非空稀有度档位计算确定性桶配额（自动在非空档位间重分配空桶配额）
 */
export function computeRarityShares(
  wildsCall: number,
  activeTiers: readonly NewEventRarity[]
): Record<NewEventRarity, number> {
  const shares: Record<NewEventRarity, number> = {
    common: 0,
    rare: 0,
    very_rare: 0,
  };
  if (activeTiers.length === 0) return shares;

  const t = clamp(wildsCall / WILDS_CALL_CONFIG.maxWildsCall, 0, 1);
  const { rarityBaseWeights, rarityWildsCallShiftAtMax } = NEW_EVENT_SELECTION_CONFIG;

  let activeSum = 0;
  for (const tier of activeTiers) {
    const raw = Math.max(0, rarityBaseWeights[tier] + t * rarityWildsCallShiftAtMax[tier]);
    shares[tier] = raw;
    activeSum += raw;
  }

  if (activeSum <= 0) {
    const equal = 1 / activeTiers.length;
    for (const tier of activeTiers) shares[tier] = equal;
    return shares;
  }

  for (const tier of activeTiers) {
    shares[tier] /= activeSum;
  }
  return shares;
}

function computeRarityEventLocalWeight(
  ev: GameEvent,
  state: GameState,
  world: WorldHistory,
  totalEligibleCount: number
): number {
  let w = Math.max(0.01, ev.baseWeight ?? 1);

  if (ev.id === state.currentEventId && totalEligibleCount > 1) {
    w *= NEW_EVENT_SELECTION_CONFIG.repeatSameEventFactor;
  }
  if (ev.weightModifiers?.scaleWithSanity) {
    w *= 0.6 + (state.sanity / 100) * 1.4;
  }
  if (ev.weightModifiers?.boostWithShadowMeld && state.flowerLanguage.permanent.includes('shadow_meld')) {
    w *= 2.4;
  }
  if (ev.weightModifiers?.boostWhenHasFlag) {
    const { flag, multiplier } = ev.weightModifiers.boostWhenHasFlag;
    const hasFlag =
      world.worldFlags.includes(flag) || state.worldMemory.some((m) => m.flag === flag);
    if (hasFlag) w *= multiplier;
  }
  return w;
}

function rollWeighted<T extends { w: number }>(
  items: readonly T[],
  rng: () => number
): T {
  const totalW = items.reduce((acc, item) => acc + item.w, 0);
  let roll = rng() * totalW;
  for (const entry of items) {
    roll -= entry.w;
    if (roll <= 0) return entry;
  }
  return items[0];
}

/**
 * 统一事件选择器：
 * 1. 严格保留 4 级高优先通道（玫瑰友好NPC / 到期延迟事件 / 未搜刮遗体 / 固定主线节点）
 * 2. 无新事件候选时走纯旧池快路径，保证与改造前 100% 等价
 * 3. 双池共存时执行确定性双轨归一化 + 低体力防卡档全局重归一化
 */
export function selectNextEvent(
  state: GameState,
  world: WorldHistory,
  nodeId: string,
  rng: () => number = Math.random,
  options?: { eventsOverride?: readonly GameEvent[] }
): { eventId: string; state: GameState } {
  let nextState = state;
  const node = MAP_NODES[nodeId];
  const eventSource = options?.eventsOverride ?? GAME_EVENTS;
  const eventMap = options?.eventsOverride
    ? Object.fromEntries(eventSource.map((ev) => [ev.id, ev]))
    : GAME_EVENTS_MAP;

  // 1. 玫瑰花语「魅力四射」：下一次行动被替换为随机友好 NPC
  if (nextState.flowerLanguage.oneShot.replaceNextActionWithFriendlyNpc) {
    nextState = {
      ...nextState,
      flowerLanguage: {
        ...nextState.flowerLanguage,
        oneShot: {
          ...nextState.flowerLanguage.oneShot,
          replaceNextActionWithFriendlyNpc: false,
        },
      },
    };
    const friendlyNpcEvents = [
      'npc_erin_encounter',
      'npc_lin_encounter',
      'npc_kael_encounter',
      'npc_marrow_encounter',
    ].filter((evId) => {
      const npcId = eventMap[evId]?.npcId;
      return (
        !npcId ||
        (!world.slainUniqueNpcIds.includes(npcId) && !nextState.slainNpcIdsThisRun.includes(npcId))
      );
    });
    if (friendlyNpcEvents.length > 0) {
      const picked = friendlyNpcEvents[Math.floor(rng() * friendlyNpcEvents.length)];
      return { eventId: picked, state: nextState };
    }
  }

  // 2. 延迟触发事件到期（补齐唯一 NPC 存活、forbidSlainUniqueNpcIds 与事件 condition 校验）
  while (true) {
    const dueDelayed = nextState.delayedEvents.find((d) => d.remainingActions <= 0);
    if (!dueDelayed) break;
    nextState = {
      ...nextState,
      delayedEvents: nextState.delayedEvents.filter((d) => d.id !== dueDelayed.id),
    };
    const delayedEv = eventMap[dueDelayed.eventId];
    if (!delayedEv || isEventClosedForTrigger(nextState, world, delayedEv, nodeId)) {
      continue;
    }
    const isUniqueNpcSlain = (id: string) =>
      world.slainUniqueNpcIds.includes(id) || nextState.slainNpcIdsThisRun.includes(id);
    if (delayedEv.npcId && NPCS_CATALOG[delayedEv.npcId]?.isUnique && isUniqueNpcSlain(delayedEv.npcId)) {
      continue;
    }
    if (delayedEv.trigger?.forbidSlainUniqueNpcIds?.some((id) => isUniqueNpcSlain(id))) {
      continue;
    }
    if (delayedEv.condition && !delayedEv.condition(nextState, world)) {
      continue;
    }
    return { eventId: dueDelayed.eventId, state: nextState };
  }

  // 3. 跨周目未知遗体事件（排除已搜刮或已被单件转移清空的遗体）
  const unlootedCorpse = world.corpses.find(
    (c) => c.nodeId === nodeId && getAvailableCorpseItems(c).length > 0
  );
  if (unlootedCorpse && nextState.currentEventId !== 'history_unknown_corpse') {
    return { eventId: 'history_unknown_corpse', state: nextState };
  }

  // 4. 固定主线节点事件
  if (node?.mainStoryEventId) {
    if (
      nodeId === 'wilds_core' ||
      (!nextState.seenUniqueEvents.includes(node.mainStoryEventId) &&
        !uniqueEventClosed(nextState, node.mainStoryEventId))
    ) {
      return { eventId: node.mainStoryEventId, state: nextState };
    }
  }

  // 5. 统一资格过滤并拆分为 legacyPool 与 rarityPool
  const eligible = eventSource.filter((ev) => evaluateEventEligibility(ev, nextState, world, node));
  if (eligible.length === 0) {
    return { eventId: 'event_forgotten_supply_cache', state: nextState };
  }

  const legacyPool = eligible.filter((ev) => (ev.weightModel ?? 'legacy') === 'legacy');
  const rarityPool = eligible.filter((ev) => ev.weightModel === 'rarity');

  // 纯旧池快路径：100% 保持原算法、原遍历顺序与单次 rng() 消耗等价
  if (rarityPool.length === 0) {
    const weighted = legacyPool.map((ev) => ({
      ev,
      w: computeLegacyEventWeight(ev, nextState, legacyPool.length, { applyAntiSoftlock: true }),
    }));
    return { eventId: rollWeighted(weighted, rng).ev.id, state: nextState };
  }

  // 双轨协调路径
  const newShare = computeNewPoolShare(legacyPool.length, rarityPool.length);
  const legacyShare = 1 - newShare;
  const combined: Array<{ ev: GameEvent; w: number }> = [];

  if (legacyPool.length > 0 && legacyShare > 0) {
    const rawLegacy = legacyPool.map((ev) => ({
      ev,
      w: computeLegacyEventWeight(ev, nextState, eligible.length, { applyAntiSoftlock: false }),
    }));
    const legacyTotal = rawLegacy.reduce((acc, item) => acc + item.w, 0);
    for (const item of rawLegacy) {
      combined.push({
        ev: item.ev,
        w: legacyTotal > 0 ? (item.w / legacyTotal) * legacyShare : legacyShare / legacyPool.length,
      });
    }
  }

  if (rarityPool.length > 0 && newShare > 0) {
    const buckets: Record<NewEventRarity, GameEvent[]> = {
      common: [],
      rare: [],
      very_rare: [],
    };
    for (const ev of rarityPool) {
      const tier = ev.rarity ?? 'common';
      buckets[tier].push(ev);
    }
    const activeTiers = (['common', 'rare', 'very_rare'] as NewEventRarity[]).filter(
      (tier) => buckets[tier].length > 0
    );
    const tierShares = computeRarityShares(nextState.wildsCall, activeTiers);

    for (const tier of activeTiers) {
      const tierEvents = buckets[tier];
      const tierMass = tierShares[tier] * newShare;
      const locals = tierEvents.map((ev) => ({
        ev,
        w: computeRarityEventLocalWeight(ev, nextState, world, eligible.length),
      }));
      const localTotal = locals.reduce((acc, item) => acc + item.w, 0);
      for (const item of locals) {
        combined.push({
          ev: item.ev,
          w: localTotal > 0 ? (item.w / localTotal) * tierMass : tierMass / tierEvents.length,
        });
      }
    }
  }

  // 全局防卡档：低体力时统一对两池所有可恢复体力事件抬升权重并重归一化
  const applyAntiSoftlock =
    nextState.stamina <= RESOURCE_CONFIG.antiSoftlockStaminaThreshold &&
    combined.some((item) => item.ev.providesStaminaRecovery);

  const finalWeights = combined.map((item) => ({
    ev: item.ev,
    w:
      applyAntiSoftlock && item.ev.providesStaminaRecovery
        ? item.w * RESOURCE_CONFIG.antiSoftlockWeightMultiplier
        : item.w,
  }));

  return { eventId: rollWeighted(finalWeights, rng).ev.id, state: nextState };
}
