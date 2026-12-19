import { GIANT_ELK_FIRST_ANTLER_WORLD_FLAG, WILDS_HEART_SLAIN_WORLD_FLAG } from './config.ts';
import { NPCS_CATALOG, pickEphemeralNpcName, snapshotShop, tradeBelongsToRun } from './data/npcs.ts';
import {
  GAME_EVENTS_MAP,
  getChoiceById,
  getMemoryFlagSources,
  getWorldFlagSources,
} from './events/registry.ts';
import type {
  EventChoice,
  EventRepeatScope,
  GameEvent,
  GameState,
  WorldEventClaim,
  WorldHistory,
} from './types.ts';

/** 统一解析事件重复作用域，禁止依赖隐含约定 */
export function getEventRepeatScope(event: GameEvent): EventRepeatScope {
  if (event.repeatPolicy?.scope) return event.repeatPolicy.scope;
  return event.unique ? 'once_per_run' : 'repeatable';
}

/** 升级前开着的报价仍有余量。动态商队入口由限次领取记录识别，普通商人由事件定义识别。 */
export function recoverOpenShop(state: GameState) {
  const trade = state.trade;
  if (!trade || !tradeBelongsToRun(state)) return undefined;
  const event = GAME_EVENTS_MAP[state.currentEventId];
  const claimed = state.eventRewardClaims[state.currentEventId];
  const choice = event?.choices.find(c => c.effect?.openTradeNpcId === trade.npcId ||
    (c.id === claimed && c.resolve));
  return choice ? snapshotShop(state, trade, choice.id) : undefined;
}

function claimKey(event: GameEvent, nodeId: string, choice: EventChoice): string | undefined {
  const scope = getEventRepeatScope(event);
  if (scope === 'once_per_run') return event.id;
  if (scope === 'once_per_world') return `world:${event.id}`;
  if (choice.stayInMultiEvent) return `${nodeId}:${event.id}:${choice.id}`;
  if (scope === 'once_per_node') return `node:${nodeId}:${event.id}`;
  return undefined;
}

export function uniqueEventClosed(state: GameState, id: string): boolean {
  return state.completedUniqueEvents.includes(id) || Object.hasOwn(state.eventRewardClaims, id);
}

/** 冷却时间严格从最近一次完成有效结算的回合起算 */
export function isEventOnCooldown(state: GameState, event: GameEvent): boolean {
  const cooldown = event.repeatPolicy?.cooldownTurns;
  if (!cooldown || cooldown <= 0) return false;
  const lastTurn = state.eventLastCompletedTurn?.[event.id];
  if (lastTurn === undefined) return false;
  return state.turn - lastTurn < cooldown;
}

/** 按五种作用域检查事件在触发抽取阶段是否已关闭 */
export function isEventClosedForTrigger(
  state: GameState,
  world: WorldHistory,
  event: GameEvent,
  nodeId: string
): boolean {
  const scope = getEventRepeatScope(event);
  switch (scope) {
    case 'once_per_world':
      return Boolean(
        world.completedWorldEvents?.includes(event.id) ||
          world.worldEventClaims?.[event.id] ||
          Object.hasOwn(state.eventRewardClaims, `world:${event.id}`)
      );
    case 'once_per_run':
      return state.seenUniqueEvents.includes(event.id) || uniqueEventClosed(state, event.id);
    case 'once_per_node':
      return Object.hasOwn(state.eventRewardClaims, `node:${nodeId}:${event.id}`);
    case 'limited_per_run': {
      const maxPerRun = Math.max(1, event.repeatPolicy?.maxPerRun ?? 1);
      return (state.eventCompletionCounts?.[event.id] ?? 0) >= maxPerRun;
    }
    case 'repeatable':
    default:
      return false;
  }
}

export function alreadyResolved(state: GameState, choice: EventChoice, world?: WorldHistory): boolean {
  const event = GAME_EVENTS_MAP[state.currentEventId];
  if (!event) return false;
  const scope = getEventRepeatScope(event);
  if (scope === 'once_per_world') {
    if (
      world &&
      (world.completedWorldEvents?.includes(event.id) || Boolean(world.worldEventClaims?.[event.id]))
    ) {
      return true;
    }
    return Object.hasOwn(state.eventRewardClaims, `world:${event.id}`);
  }
  if (scope === 'once_per_run') return uniqueEventClosed(state, event.id);
  if (scope === 'once_per_node') {
    if (Object.hasOwn(state.eventRewardClaims, `node:${state.currentNodeId}:${event.id}`)) {
      return true;
    }
  }
  if (scope === 'limited_per_run') {
    const maxPerRun = Math.max(1, event.repeatPolicy?.maxPerRun ?? 1);
    if ((state.eventCompletionCounts?.[event.id] ?? 0) >= maxPerRun) {
      return true;
    }
  }
  const key = claimKey(event, state.currentNodeId, choice);
  return key !== undefined && Object.hasOwn(state.eventRewardClaims, key);
}

function markSeen(state: GameState, event: GameEvent): string[] {
  const scope = getEventRepeatScope(event);
  return scope === 'once_per_run' && !state.seenUniqueEvents.includes(event.id)
    ? [...state.seenUniqueEvents, event.id]
    : state.seenUniqueEvents;
}

function syncMultiPicked(state: GameState, event: GameEvent | undefined): string[] {
  if (!event) return state.multiEventPickedChoiceIds ?? [];
  return event.choices
    .filter((choice) => choice.stayInMultiEvent && alreadyResolved(state, choice))
    .map((choice) => choice.id);
}

/**
 * 幂等水合事件进度（仅用于读档恢复 / 迁移）：
 * 绝不递增 eventSeenCounts（仅在缺失该事件记录时初始化为 1）或 activeEventSeq。
 */
export function hydrateEventProgress(state: GameState): GameState {
  const event = GAME_EVENTS_MAP[state.currentEventId];
  const claims = { ...(state.eventRewardClaims ?? {}) };
  if (!state.eventRewardClaims && event?.selectionMode === 'multi') {
    for (const choice of event.choices) {
      const key = claimKey(event, state.currentNodeId, choice);
      if (key && state.multiEventPickedChoiceIds?.includes(choice.id)) claims[key] = choice.id;
    }
  }

  const seenCounts = { ...(state.eventSeenCounts ?? {}) };
  if (event && seenCounts[event.id] === undefined) {
    seenCounts[event.id] = 1;
  }

  const hydrated: GameState = {
    ...state,
    seenUniqueEvents: event ? markSeen({ ...state, seenUniqueEvents: state.seenUniqueEvents ?? [] }, event) : state.seenUniqueEvents ?? [],
    completedUniqueEvents: state.completedUniqueEvents ?? [],
    eventRewardClaims: claims,
    eventSeenCounts: seenCounts,
    eventCompletionCounts: { ...(state.eventCompletionCounts ?? {}) },
    eventLastCompletedTurn: { ...(state.eventLastCompletedTurn ?? {}) },
    activeEventSeq: state.activeEventSeq ?? 1,
  };
  return {
    ...hydrated,
    multiEventPickedChoiceIds: syncMultiPicked(hydrated, event),
  };
}

/**
 * 进入或遭遇事件：
 * - reason === 'encounter'（默认）：真正触发/再次遭遇，必然递增 eventSeenCounts 与 activeEventSeq
 * - reason === 'restore'：读档同步，保持幂等绝不递增遭遇次数
 */
export function enterEvent(
  state: GameState,
  eventId: string,
  options?: { reason?: 'encounter' | 'restore' }
): GameState {
  if (options?.reason === 'restore') {
    return hydrateEventProgress({ ...state, currentEventId: eventId });
  }
  const event = GAME_EVENTS_MAP[eventId];
  const prevCounts = state.eventSeenCounts ?? {};
  const nextCounts = {
    ...prevCounts,
    [eventId]: (prevCounts[eventId] ?? 0) + 1,
  };
  const nextSeq = (state.activeEventSeq ?? 0) + 1;
  let nextEphemeralNames = state.ephemeralNpcNames ?? {};
  if (event?.npcId) {
    const npcDef = NPCS_CATALOG[event.npcId];
    if (npcDef && !npcDef.isUnique) {
      nextEphemeralNames = {
        ...nextEphemeralNames,
        [event.npcId]: pickEphemeralNpcName(
          event.npcId,
          state.generation,
          nextSeq,
          nextEphemeralNames[event.npcId]?.zh
        ),
      };
    }
  }
  const nextBase: GameState = {
    ...state,
    currentEventId: eventId,
    seenUniqueEvents: event ? markSeen(state, event) : state.seenUniqueEvents,
    eventSeenCounts: nextCounts,
    eventCompletionCounts: { ...(state.eventCompletionCounts ?? {}) },
    eventLastCompletedTurn: { ...(state.eventLastCompletedTurn ?? {}) },
    activeEventSeq: nextSeq,
    // 同节点也可能重新遭遇相同商人，旧报价不能挂回新遭遇。
    tradeRevision: state.trade || state.encounterShop ? (state.tradeRevision ?? 0) + 1 : state.tradeRevision,
    trade: null,
    encounterShop: undefined,
    ephemeralNpcNames: nextEphemeralNames,
  };
  return {
    ...nextBase,
    multiEventPickedChoiceIds: syncMultiPicked(nextBase, event),
  };
}

/** 保持现有导出，专供纯局内局部写入调用（委托至 recordEventResolution） */
export function recordChoice(state: GameState, event: GameEvent, choice: EventChoice): GameState {
  const key = claimKey(event, state.currentNodeId, choice);
  const scope = getEventRepeatScope(event);
  if (!key && scope !== 'limited_per_run') return state;

  const claims = { ...state.eventRewardClaims };
  if (key) {
    claims[key] = choice.id;
  }
  let completionCounts = state.eventCompletionCounts ?? {};
  if (!choice.stayInMultiEvent) {
    const nextCount = (completionCounts[event.id] ?? 0) + 1;
    completionCounts = { ...completionCounts, [event.id]: nextCount };
    if (scope === 'limited_per_run') {
      claims[`limit:${event.id}:${nextCount}`] = choice.id;
    }
  }
  return {
    ...state,
    seenUniqueEvents: markSeen(state, event),
    completedUniqueEvents:
      scope === 'once_per_run' && !state.completedUniqueEvents.includes(event.id)
        ? [...state.completedUniqueEvents, event.id]
        : state.completedUniqueEvents,
    eventRewardClaims: claims,
    eventCompletionCounts: completionCounts,
    multiEventPickedChoiceIds: choice.stayInMultiEvent
      ? state.multiEventPickedChoiceIds.includes(choice.id)
        ? state.multiEventPickedChoiceIds
        : [...state.multiEventPickedChoiceIds, choice.id]
      : state.multiEventPickedChoiceIds,
  };
}

/**
 * 统一记录事件结算（涵盖五种作用域、冷却起点、局内记忆凭据与跨周目 worldEventClaims）
 */
export function recordEventResolution(
  state: GameState,
  world: WorldHistory,
  event: GameEvent,
  choice: EventChoice,
  meta: {
    completedTurn: number;
    grantedMemoryFlag?: string;
    grantedWorldFlags?: string[];
  }
): { state: GameState; world: WorldHistory } {
  const scope = getEventRepeatScope(event);
  let nextState = recordChoice(state, event, choice);
  let nextWorld = world;

  const claims = { ...nextState.eventRewardClaims };
  if (meta.grantedMemoryFlag && scope === 'repeatable') {
    claims[`mem:${event.id}:${choice.id}:${meta.grantedMemoryFlag}`] = choice.id;
  }

  let nextLastCompleted = nextState.eventLastCompletedTurn ?? {};
  if (!choice.stayInMultiEvent) {
    nextLastCompleted = {
      ...nextLastCompleted,
      [event.id]: meta.completedTurn,
    };
  }
  nextState = {
    ...nextState,
    eventRewardClaims: claims,
    eventLastCompletedTurn: nextLastCompleted,
  };

  // 只允许登记在 choice.declaredWorldFlags 中明确声明的世界标记
  const allowedWorldFlags = new Set(choice.declaredWorldFlags ?? []);
  const grantedWorldFlags = Array.from(
    new Set((meta.grantedWorldFlags ?? []).filter((f) => allowedWorldFlags.has(f)))
  );

  if (scope === 'once_per_world' && !choice.stayInMultiEvent) {
    const existingClaim = nextWorld.worldEventClaims?.[event.id];
    const nextWorldClaims: Record<string, WorldEventClaim> = {
      ...(nextWorld.worldEventClaims ?? {}),
      [event.id]: existingClaim ?? {
        eventId: event.id,
        choiceId: choice.id,
        generation: state.generation,
        grantedWorldFlags,
      },
    };
    const nextCompletedWorld = nextWorld.completedWorldEvents?.includes(event.id)
      ? nextWorld.completedWorldEvents
      : [...(nextWorld.completedWorldEvents ?? []), event.id];
    const mergedWorldFlags = Array.from(new Set([...nextWorld.worldFlags, ...grantedWorldFlags]));
    nextWorld = {
      ...nextWorld,
      completedWorldEvents: nextCompletedWorld,
      worldEventClaims: nextWorldClaims,
      worldFlags: mergedWorldFlags,
    };
  } else if (grantedWorldFlags.length > 0) {
    const nextWorldClaims: Record<string, WorldEventClaim> = {
      ...(nextWorld.worldEventClaims ?? {}),
    };
    for (const flag of grantedWorldFlags) {
      const flagClaimKey = `flag:${event.id}:${choice.id}:${flag}`;
      if (!Object.hasOwn(nextWorldClaims, flagClaimKey)) {
        nextWorldClaims[flagClaimKey] = {
          eventId: event.id,
          choiceId: choice.id,
          generation: state.generation,
          grantedWorldFlags: [flag],
        };
      }
    }
    const mergedWorldFlags = Array.from(new Set([...nextWorld.worldFlags, ...grantedWorldFlags]));
    nextWorld = {
      ...nextWorld,
      worldEventClaims: nextWorldClaims,
      worldFlags: mergedWorldFlags,
    };
  }

  return { state: nextState, world: nextWorld };
}

/**
 * 检验一条局内记忆标记是否拥有权威来源凭据（供 storage.ts restoreActiveRun 调用）
 */
export function isAuthorizedMemoryFlag(
  state: GameState,
  world: WorldHistory,
  flag: string
): boolean {
  // 1. 内置非事件来源校验（完全保持既有 V0.2.1 H-09 语义，并支持终局 Boss 击杀记忆）
  switch (flag) {
    case 'rafflesia_hostile_all':
      return state.flowerLanguage.usedFlowersThisRun.includes('rafflesia');
    case 'mushroom_toxic_spore_earned':
      return state.growth?.talkingMushroom?.rewarded === true;
    case 'claimed_cursed_blade':
      return state.growth?.cursedBlade?.rewarded === true;
    case 'defeated_wilds_heart_boss':
      return world.worldFlags.includes(WILDS_HEART_SLAIN_WORLD_FLAG);
    default:
      if (world.corpses.some((c) => c.looted && flag === `looted_corpse_${c.nodeId}`)) {
        return true;
      }
  }

  // 2. 声明式事件记忆凭据校验（自动覆盖所有注册事件）
  const sources = getMemoryFlagSources(flag);
  if (sources.length === 0) return false;

  const claims = state.eventRewardClaims ?? {};
  for (const src of sources) {
    if (src.isEndingOnly && state.phase === 'PLAYING') {
      continue;
    }
    if (src.isOncePerWorld) {
      const worldClaim = world.worldEventClaims?.[src.eventId];
      if (
        (worldClaim && worldClaim.choiceId === src.choiceId) ||
        claims[`world:${src.eventId}`] === src.choiceId
      ) {
        return true;
      }
      continue;
    }

    if (claims[src.eventId] === src.choiceId) return true;
    if (claims[`mem:${src.eventId}:${src.choiceId}:${flag}`] === src.choiceId) return true;
    for (const [k, claimedChoice] of Object.entries(claims)) {
      if (claimedChoice !== src.choiceId) continue;
      if (k.startsWith('node:') && k.endsWith(`:${src.eventId}`)) return true;
      if (k.startsWith(`limit:${src.eventId}:`)) return true;
      if (k.endsWith(`:${src.eventId}:${src.choiceId}`)) return true;
    }
  }

  return false;
}

/**
 * 校验单条 WorldEventClaim 是否在注册表与世代边界内合法（不依赖 GameState）
 */
export function isValidWorldEventClaim(
  world: WorldHistory,
  claimKeyStr: string,
  claim: unknown
): claim is WorldEventClaim {
  if (!claim || typeof claim !== 'object' || Array.isArray(claim)) return false;
  const c = claim as Partial<WorldEventClaim>;
  if (typeof c.eventId !== 'string' || typeof c.choiceId !== 'string') return false;
  if (!Number.isInteger(c.generation) || (c.generation ?? 0) < 1 || (c.generation ?? 0) > world.generation) {
    return false;
  }
  if (!Array.isArray(c.grantedWorldFlags) || !c.grantedWorldFlags.every((f) => typeof f === 'string')) {
    return false;
  }

  const ev = GAME_EVENTS_MAP[c.eventId];
  const ch = getChoiceById(c.eventId, c.choiceId);
  if (!ev || !ch) return false;
  if (ev.pendingFeatureTag || ch.pendingFeatureTag || ch.condition?.pendingFeatureTag) return false;

  const declared = new Set(ch.declaredWorldFlags ?? []);
  if (c.grantedWorldFlags.some((f) => !declared.has(f))) return false;

  const scope = getEventRepeatScope(ev);
  if (scope === 'once_per_world') {
    return claimKeyStr === c.eventId;
  }
  if (c.grantedWorldFlags.length !== 1) return false;
  return claimKeyStr === `flag:${c.eventId}:${c.choiceId}:${c.grantedWorldFlags[0]}`;
}

/**
 * 校验跨周目唯一事件完成记录是否具备有效 WorldEventClaim（不依赖 GameState）
 */
export function isAuthorizedCompletedWorldEvent(world: WorldHistory, eventId: string): boolean {
  const ev = GAME_EVENTS_MAP[eventId];
  if (!ev || getEventRepeatScope(ev) !== 'once_per_world') return false;
  const claim = world.worldEventClaims?.[eventId];
  return isValidWorldEventClaim(world, eventId, claim);
}

/**
 * 独立于 GameState 校验 WorldHistory.worldFlags 中某个世界标记的合法来源
 */
export function isAuthorizedWorldFlag(world: WorldHistory, flag: string): boolean {
  if (flag === GIANT_ELK_FIRST_ANTLER_WORLD_FLAG) {
    return Array.isArray(world.slainUniqueNpcIds) && world.slainUniqueNpcIds.includes('giant_elk');
  }
  if (flag === WILDS_HEART_SLAIN_WORLD_FLAG) {
    return true;
  }
  const sources = getWorldFlagSources(flag);
  if (sources.length === 0) return false;
  const claims = world.worldEventClaims;
  if (!claims || typeof claims !== 'object') return false;

  for (const [k, claim] of Object.entries(claims)) {
    if (!isValidWorldEventClaim(world, k, claim)) continue;
    if (!claim.grantedWorldFlags.includes(flag)) continue;
    const matchedSource = sources.some(
      (s) => s.eventId === claim.eventId && s.choiceId === claim.choiceId
    );
    if (!matchedSource) continue;
    const ev = GAME_EVENTS_MAP[claim.eventId];
    if (ev && getEventRepeatScope(ev) === 'once_per_world') {
      if (!world.completedWorldEvents?.includes(claim.eventId)) continue;
    }
    return true;
  }
  return false;
}

/** 兼容裸 JSON 和已有双信封。旧档只能证明当前采集点的已选项，已见不等于已领。 */
export function restoreEventProgress(state: GameState): GameState {
  return hydrateEventProgress(state);
}
