import type { GameState, UnknownCorpse, WorldEventClaim, WorldHistory } from './types.ts';
import { ITEMS_CATALOG } from './data/items.ts';
import { SPELLS_CATALOG } from './data/spells.ts';
import {
  isAuthorizedCompletedWorldEvent,
  isAuthorizedMemoryFlag,
  isAuthorizedWorldFlag,
  isValidWorldEventClaim,
  recoverOpenShop,
  restoreEventProgress,
} from './eventProgress.ts';
import {
  createInitialWorldRelations,
  getCorpseItemKey,
  hasWorldRelationsRegression,
  normalizeWorldRelations,
  validateWorldRelations,
} from './events/worldRelations.ts';
import { canAct, isCaravanAssaultTarget } from './actionRules.ts';
import {
  EXPLORATION_SPELL_CONFIG,
  PARCHMENT_RELAY_MAX_STACKS,
  POTION_BUFF_CATALOG,
  POTION_RULES,
  STATUS_CONFIG,
} from './config.ts';
import { buildNpcTradeSession, currentEncounterShop, initialTradeStock, NPCS_CATALOG, tradeBelongsToRun } from './data/npcs.ts';
import { getChoiceById } from './events/registry.ts';

export const RUN_STORAGE_KEY = 'whispering_wilds_run_v01';
export const WORLD_STORAGE_KEY = 'whispering_wilds_world_v01';
export const STORAGE_LOCK_NAME = 'whispering_wilds_storage_lock_v2';

/** 仅在无 WebStorage 的纯 Node 环境使用的内存回退存储 */
const memoryFallback = new Map<string, string>();

let commitSeq = 0;

function nextCommitId(): string {
  commitSeq += 1;
  return `c_${Date.now().toString(36)}_${commitSeq}_${Math.random().toString(36).slice(2, 7)}`;
}

export function resetMemoryStorageForTests(): void {
  memoryFallback.clear();
}

export type StorageFailureReason =
  | 'VERSION_CONFLICT'
  | 'WRITE_FAILED'
  | 'READ_FAILED'
  | 'STORAGE_UNAVAILABLE'
  | 'CORRUPTED_STORAGE'
  | 'LOCK_UNAVAILABLE'
  | 'VERIFY_UNCERTAIN'
  | 'INVALID_STATE';

export type SnapshotStatus =
  | 'OK'
  | 'EMPTY'
  | 'READ_FAILED'
  | 'STORAGE_UNAVAILABLE'
  | 'CORRUPTED'
  | 'MIGRATION_WARNING';

export interface PersistedWorldEnvelope {
  schemaVersion: 2;
  version: number;
  commitId: string;
  hasActiveRun: boolean;
  activeRunId: string | null;
  activeRunGeneration: number | null;
  world: WorldHistory;
}

export interface RunSnapshotSlot {
  version: number;
  commitId: string;
  runId: string;
  state: GameState;
}

export interface PersistedRunEnvelope {
  schemaVersion: 2;
  current: RunSnapshotSlot;
  previous?: RunSnapshotSlot;
  // 仅迁移恢复准备时保留旧 RUN 原文，二次写入故障也不丢失原件。下一次正常保存自然移除。
  legacyRunBackup?: string;
}

export interface StorageSnapshot {
  status: SnapshotStatus;
  version: number;
  commitId: string | null;
  hasActiveRunFlag: boolean;
  activeRunId: string | null;
  activeRunGeneration: number | null;
  isLegacyV1: boolean;
  world: WorldHistory;
  activeRun: GameState | null;
  recovery?: 'MISSING_RUN' | 'DAMAGED_LEGACY_RUN' | 'CLOSED_GENERATION';
  integrityIssue?:
    | 'MISSING_ACTIVE_RUN'
    | 'ORPHAN_RUN'
    | 'CORRUPTED_WORLD'
    | 'CORRUPTED_RUN'
    | 'INCONSISTENT_LEGACY';
  errorDetail?: string;
}

export interface PersistResult {
  ok: boolean;
  version: number;
  commitId: string | null;
  reason?: StorageFailureReason;
  failedTarget?: 'world' | 'run';
  latestSnapshot?: StorageSnapshot;
}

export interface ResetWorldResult {
  ok: boolean;
  version: number;
  commitId: string | null;
  world?: WorldHistory;
  reason?: StorageFailureReason;
  latestSnapshot?: StorageSnapshot;
}

export interface CommitDebugHooks {
  afterCheck?: () => void;
  afterRunPrepare?: () => void;
  afterTerminalWorldWrite?: () => void;
}

export interface CommitOptions {
  mode?: 'NORMAL' | 'RESTART' | 'RECOVER_NEW_RUN';
  expectedReplacedRunId?: string | null;
  debugHooks?: CommitDebugHooks;
}

export interface ResetWorldOptions {
  expectedVersion?: number;
  expectedCommitId?: string | null;
  forceRebuild?: boolean;
  confirmedSnapshot?: StorageSnapshot;
}

export type StorageLockProvider = <T>(fn: () => Promise<T> | T) => Promise<T>;

let customLockProvider: StorageLockProvider | null = null;

export function setStorageLockProvider(provider: StorageLockProvider | null): void {
  customLockProvider = provider;
}

function isBrowserContext(): boolean {
  return typeof window !== 'undefined';
}

function hasExplicitLocalStorageBinding(): boolean {
  return isBrowserContext() || Object.getOwnPropertyDescriptor(globalThis, 'localStorage') !== undefined;
}

type BackendResolution =
  | { kind: 'native'; storage: Storage }
  | { kind: 'memory' }
  | { kind: 'unavailable'; detail: string };

function resolveStorageBackend(): BackendResolution {
  const mustUseNative = hasExplicitLocalStorageBinding();
  try {
    const ls = (globalThis as { localStorage?: Storage }).localStorage;
    if (
      ls &&
      typeof ls.getItem === 'function' &&
      typeof ls.setItem === 'function' &&
      typeof ls.removeItem === 'function'
    ) {
      return { kind: 'native', storage: ls };
    }
    if (mustUseNative) {
      return { kind: 'unavailable', detail: 'localStorage is missing or malformed.' };
    }
    return { kind: 'memory' };
  } catch (err) {
    return {
      kind: 'unavailable',
      detail: err instanceof Error ? err.message : 'localStorage access denied.',
    };
  }
}

type RawReadResult =
  | { ok: true; value: string | null }
  | { ok: false; reason: 'STORAGE_UNAVAILABLE' | 'READ_FAILED'; detail: string };

function readRawStrict(key: string): RawReadResult {
  const backend = resolveStorageBackend();
  if (backend.kind === 'unavailable') {
    return { ok: false, reason: 'STORAGE_UNAVAILABLE', detail: backend.detail };
  }
  if (backend.kind === 'memory') {
    return { ok: true, value: memoryFallback.get(key) ?? null };
  }
  try {
    return { ok: true, value: backend.storage.getItem(key) };
  } catch (err) {
    return {
      ok: false,
      reason: 'READ_FAILED',
      detail: err instanceof Error ? err.message : 'Failed to read storage.',
    };
  }
}

function writeRawStrict(key: string, value: string): void {
  const backend = resolveStorageBackend();
  if (backend.kind === 'unavailable') {
    throw new Error(backend.detail);
  }
  if (backend.kind === 'memory') {
    memoryFallback.set(key, value);
    return;
  }
  backend.storage.setItem(key, value);
}

function removeRawStrict(key: string): void {
  const backend = resolveStorageBackend();
  if (backend.kind === 'unavailable') {
    throw new Error(backend.detail);
  }
  if (backend.kind === 'memory') {
    memoryFallback.delete(key);
    return;
  }
  backend.storage.removeItem(key);
}

export function createInitialWorldHistory(): WorldHistory {
  return {
    generation: 1,
    storageVersion: 0,
    chartedNodes: {
      camp_edge: {
        discoveredAtGen: 1,
        note: { zh: '南缘余烬营地，一切探索的起点', en: 'Southern trailhead where expeditions begin' },
      },
    },
    corpses: [],
    slainUniqueNpcIds: [],
    historicalNotoriety: 0,
    worldFlags: [],
    completedWorldEvents: [],
    worldEventClaims: {},
    worldRelations: createInitialWorldRelations(),
    pastRuns: [],
  };
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function isLocalizedText(val: unknown): val is { zh: string; en: string } {
  return isPlainRecord(val) && typeof val.zh === 'string' && typeof val.en === 'string';
}

function isFiniteNumber(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val);
}

function validRelics(items: unknown): boolean {
  if (!Array.isArray(items)) return false;
  // 旧格式整体为 ID 数组。损坏的新快照不可降级成默认属性的旧物品。
  if (typeof items[0] === 'string') {
    return items.every(id => typeof id === 'string' && Object.hasOwn(ITEMS_CATALOG, id));
  }
  const ids = new Set<string>();
  for (const item of items) {
    if (!isPlainRecord(item) || typeof item.itemId !== 'string' || !Object.hasOwn(ITEMS_CATALOG, item.itemId) ||
        typeof item.instanceId !== 'string' || !item.instanceId || ids.has(item.instanceId) ||
        !isFiniteNumber(item.quantity) || !Number.isInteger(item.quantity) || item.quantity < 1) return false;
    ids.add(item.instanceId);
    const def = ITEMS_CATALOG[item.itemId as keyof typeof ITEMS_CATALOG];
    if (!def.stackable && item.quantity !== 1) return false;
    if (def.maxDurability !== undefined && (!isFiniteNumber(item.durability) || !isFiniteNumber(item.maxDurability))) return false;
    if (def.category === 'weapon' && (!isFiniteNumber(item.enhanceLevel) || !isFiniteNumber(item.uses))) return false;
    if (item.coatingAtkBonus !== undefined && (!isFiniteNumber(item.coatingAtkBonus) || item.coatingAtkBonus < 0)) return false;
    if (item.coatingCombatsLeft !== undefined && (!isFiniteNumber(item.coatingCombatsLeft) || !Number.isInteger(item.coatingCombatsLeft) || item.coatingCombatsLeft < 0)) return false;
    if (item.itemId === 'sugarcane' && (!isFiniteNumber(item.charges) || !isFiniteNumber(item.maxCharges))) return false;
  }
  return true;
}

export function validateWorldHistory(raw: unknown): raw is WorldHistory {
  if (!isPlainRecord(raw)) return false;
  if (!isFiniteNumber(raw.generation) || raw.generation < 1 || !Number.isInteger(raw.generation)) {
    return false;
  }
  if (!isPlainRecord(raw.chartedNodes)) return false;
  if (!Array.isArray(raw.corpses)) return false;
  const corpseIds = new Set<string>();
  for (const corpse of raw.corpses) {
    if (!isPlainRecord(corpse)) return false;
    if (
      typeof corpse.id !== 'string' ||
      corpseIds.has(corpse.id) ||
      typeof corpse.nodeId !== 'string' ||
      !isFiniteNumber(corpse.generation) ||
      !validRelics(corpse.items) ||
      typeof corpse.looted !== 'boolean'
    ) {
      return false;
    }
    if (corpse.takenItemKeys !== undefined) {
      if (!Array.isArray(corpse.takenItemKeys)) return false;
      const validKeys = new Set(
        (corpse.items as Array<import('./types.ts').InventoryItem | import('./types.ts').ItemId>).map(
          (it, idx) => getCorpseItemKey(it, idx)
        )
      );
      const seenKeys = new Set<string>();
      for (const k of corpse.takenItemKeys) {
        if (typeof k !== 'string' || seenKeys.has(k) || !validKeys.has(k)) {
          return false;
        }
        seenKeys.add(k);
      }
    }
    corpseIds.add(corpse.id);
  }
  if (!Array.isArray(raw.slainUniqueNpcIds)) return false;
  for (const npcId of raw.slainUniqueNpcIds) {
    if (typeof npcId !== 'string') return false;
  }
  if (!Array.isArray(raw.pastRuns)) return false;
  for (const entry of raw.pastRuns) {
    if (!isPlainRecord(entry)) return false;
    if (!isFiniteNumber(entry.generation) || entry.generation < 1) return false;
    if (!isLocalizedText(entry.originName)) return false;
  }
  if (
    raw.completedWorldEvents !== undefined &&
    (!Array.isArray(raw.completedWorldEvents) ||
      !raw.completedWorldEvents.every((id) => typeof id === 'string'))
  ) {
    return false;
  }
  if (raw.worldEventClaims !== undefined) {
    if (!isPlainRecord(raw.worldEventClaims)) return false;
    for (const claim of Object.values(raw.worldEventClaims)) {
      if (!isPlainRecord(claim)) return false;
      if (
        typeof claim.eventId !== 'string' ||
        typeof claim.choiceId !== 'string' ||
        !isFiniteNumber(claim.generation) ||
        !Number.isInteger(claim.generation) ||
        claim.generation < 1 ||
        !Array.isArray(claim.grantedWorldFlags) ||
        !claim.grantedWorldFlags.every((f) => typeof f === 'string')
      ) {
        return false;
      }
    }
  }
  if (
    raw.worldRelations !== undefined &&
    !validateWorldRelations(
      raw.worldRelations,
      raw.generation,
      raw.pastRuns as WorldHistory['pastRuns']
    )
  ) {
    return false;
  }
  if (raw.echoSteleVaultItem !== undefined && raw.echoSteleVaultItem !== null && !validRelics([raw.echoSteleVaultItem])) {
    return false;
  }
  if (raw.altarSacrificedWeapon !== undefined && raw.altarSacrificedWeapon !== null && !validRelics([raw.altarSacrificedWeapon])) {
    return false;
  }
  if (
    raw.parchmentRelayCount !== undefined &&
    (!isFiniteNumber(raw.parchmentRelayCount) ||
      !Number.isInteger(raw.parchmentRelayCount) ||
      raw.parchmentRelayCount < 0)
  ) {
    return false;
  }
  return true;
}

function validGrowthEntry(entry: unknown, counter: 'studies' | 'feeds'): boolean {
  if (entry === undefined) return true;
  if (!isPlainRecord(entry)) return false;
  const count = entry[counter];
  return (count === undefined || (isFiniteNumber(count) && Number.isSafeInteger(count) && count >= 0)) &&
    (entry.rewarded === undefined || typeof entry.rewarded === 'boolean');
}

function validEncounterShop(shop: unknown): boolean {
  if (shop === undefined) return true;
  if (!isPlainRecord(shop) || typeof shop.runId !== 'string' || !shop.runId ||
      !Number.isSafeInteger(shop.generation) || !Number.isSafeInteger(shop.eventSeq) ||
      (shop.eventSeq as number) < 0 || typeof shop.nodeId !== 'string' ||
      typeof shop.npcId !== 'string' || !Object.hasOwn(NPCS_CATALOG, shop.npcId) ||
      typeof shop.eventId !== 'string' || typeof shop.choiceId !== 'string' ||
      !isPlainRecord(shop.remaining)) return false;
  const npcId = shop.npcId;
  const choice = getChoiceById(shop.eventId, shop.choiceId);
  if (!choice || (!choice.resolve && choice.effect?.openTradeNpcId !== npcId)) return false;
  return Object.entries(shop.remaining).every(([id, count]) => {
    if (!Object.hasOwn(ITEMS_CATALOG, id) || typeof count !== 'number' || !Number.isSafeInteger(count)) return false;
    const limit = initialTradeStock(npcId, id as keyof typeof ITEMS_CATALOG);
    return limit > 0 && count >= 0 && count <= limit;
  });
}

/** 兼容旧档缺项。读取信封和提交候选必须使用相同的标记校验。 */
function validRunHistory(raw: Partial<Record<
  'growth' | 'cursedBladeCapApplied' | 'hasToxicSpore' | 'combat' | 'currentEventId' | 'encounterShop', unknown
>>): boolean {
  if (!validEncounterShop(raw.encounterShop)) return false;
  const { growth, cursedBladeCapApplied, hasToxicSpore, combat } = raw;
  if (cursedBladeCapApplied !== undefined && typeof cursedBladeCapApplied !== 'boolean') return false;
  if (hasToxicSpore !== undefined && typeof hasToxicSpore !== 'boolean') return false;
  if (growth !== undefined && (!isPlainRecord(growth) ||
      !validGrowthEntry(growth.cursedBlade, 'studies') ||
      !validGrowthEntry(growth.talkingMushroom, 'feeds'))) return false;
  if (combat === null || combat === undefined) return true;
  if (!isPlainRecord(combat)) return false;
  if (combat.round !== undefined && (!isFiniteNumber(combat.round) || !Number.isSafeInteger(combat.round) || combat.round < 1)) return false;
  const { hasCastSpell, shadowMeldFreeSpellUsed, initiatedByPlayerAssault } = combat;
  if (initiatedByPlayerAssault !== undefined && typeof initiatedByPlayerAssault !== 'boolean') return false;
  if (initiatedByPlayerAssault === true &&
      !isCaravanAssaultTarget(raw.currentEventId, combat.enemyId, combat.npcId)) return false;
  return (hasCastSpell === undefined || typeof hasCastSpell === 'boolean') &&
    (shadowMeldFreeSpellUsed === undefined || typeof shadowMeldFreeSpellUsed === 'boolean') &&
    !(hasCastSpell === false && shadowMeldFreeSpellUsed === true);
}

export function validateGameState(raw: unknown): raw is GameState {
  if (!isPlainRecord(raw)) return false;
  if (!validRunHistory(raw)) return false;
  if (
    raw.phase !== 'TITLE' &&
    raw.phase !== 'PLAYING' &&
    raw.phase !== 'VICTORY' &&
    raw.phase !== 'GAME_OVER'
  ) {
    return false;
  }
  if (!isFiniteNumber(raw.generation) || raw.generation < 1 || !Number.isInteger(raw.generation)) {
    return false;
  }
  if (!isPlainRecord(raw.origin) || typeof raw.origin.id !== 'string' || !isLocalizedText(raw.origin.name)) {
    return false;
  }
  if (
    !isFiniteNumber(raw.hp) ||
    !isFiniteNumber(raw.maxHp) ||
    !isFiniteNumber(raw.stamina) ||
    !isFiniteNumber(raw.maxStamina) ||
    !isFiniteNumber(raw.satiety) ||
    !isFiniteNumber(raw.sanity) ||
    !isFiniteNumber(raw.mana)
  ) {
    return false;
  }
  if (typeof raw.currentNodeId !== 'string' || !raw.currentNodeId) return false;
  if (!Array.isArray(raw.inventory)) return false;
  for (const item of raw.inventory) {
    if (!isPlainRecord(item) || typeof item.itemId !== 'string' || !isFiniteNumber(item.quantity)) {
      return false;
    }
  }
  if (!isPlainRecord(raw.statuses) || !isPlainRecord(raw.flowerLanguage)) return false;
  for (const ids of [raw.seenUniqueEvents, raw.completedUniqueEvents, raw.multiEventPickedChoiceIds]) {
    if (ids !== undefined && (!Array.isArray(ids) || !ids.every(id => typeof id === 'string'))) return false;
  }
  if (raw.eventRewardClaims !== undefined && (!isPlainRecord(raw.eventRewardClaims) ||
      !Object.values(raw.eventRewardClaims).every(id => typeof id === 'string'))) return false;
  for (const counts of [raw.eventSeenCounts, raw.eventCompletionCounts, raw.eventLastCompletedTurn]) {
    if (counts !== undefined) {
      if (!isPlainRecord(counts)) return false;
      if (
        !Object.values(counts).every(
          (v) => isFiniteNumber(v) && Number.isInteger(v) && (v as number) >= 0
        )
      ) {
        return false;
      }
    }
  }
  if (
    raw.activeEventSeq !== undefined &&
    (!isFiniteNumber(raw.activeEventSeq) || !Number.isInteger(raw.activeEventSeq) || raw.activeEventSeq < 0)
  ) {
    return false;
  }
  return true;
}

function normalizeWorld(raw: WorldHistory, version: number, commitId: string | null): WorldHistory {
  const base = createInitialWorldHistory();
  const prelim: WorldHistory = {
    ...base,
    ...raw,
    storageVersion: version,
    storageCommitId: commitId ?? undefined,
    historicalNotoriety: isFiniteNumber(raw.historicalNotoriety) ? raw.historicalNotoriety : 0,
    echoSteleVaultItem: raw.echoSteleVaultItem ?? null,
    altarSacrificedWeapon: raw.altarSacrificedWeapon ?? null,
    parchmentRelayCount:
      isFiniteNumber(raw.parchmentRelayCount) && Number.isInteger(raw.parchmentRelayCount) && raw.parchmentRelayCount >= 0
        ? Math.min(PARCHMENT_RELAY_MAX_STACKS, raw.parchmentRelayCount)
        : 0,
    worldFlags: [],
    completedWorldEvents: [],
    worldEventClaims: {},
    worldRelations: normalizeWorldRelations(raw.worldRelations),
  };

  // 1. 先按注册表与代际校验 worldEventClaims（绝不信任伪造凭据）
  const validClaims: Record<string, WorldEventClaim> = {};
  if (isPlainRecord(raw.worldEventClaims)) {
    for (const [k, claim] of Object.entries(raw.worldEventClaims)) {
      if (isValidWorldEventClaim(prelim, k, claim)) {
        validClaims[k] = {
          eventId: claim.eventId,
          choiceId: claim.choiceId,
          generation: claim.generation,
          grantedWorldFlags: [...claim.grantedWorldFlags],
        };
      }
    }
  }
  prelim.worldEventClaims = validClaims;

  // 2. 基于合法凭据过滤跨周目唯一完成事件
  const rawCompleted = Array.isArray(raw.completedWorldEvents) ? raw.completedWorldEvents : [];
  prelim.completedWorldEvents = Array.from(
    new Set(
      rawCompleted.filter(
        (id) => typeof id === 'string' && isAuthorizedCompletedWorldEvent(prelim, id)
      )
    )
  );

  // 3. 基于合法凭据独立过滤 worldFlags（不依赖已重置的上一代 GameState）
  const rawFlags = Array.isArray(raw.worldFlags) ? raw.worldFlags : [];
  prelim.worldFlags = Array.from(
    new Set(rawFlags.filter((f) => typeof f === 'string' && isAuthorizedWorldFlag(prelim, f)))
  );

  return prelim;
}

interface ParsedWorldRaw {
  kind: 'v2' | 'v1' | 'corrupted';
  envelope?: PersistedWorldEnvelope;
  errorDetail?: string;
}

function parseWorldRaw(raw: string): ParsedWorldRaw {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!isPlainRecord(parsed)) {
      return { kind: 'corrupted', errorDetail: 'World record is not an object.' };
    }
    if (parsed.schemaVersion === 2) {
      if (
        !isFiniteNumber(parsed.version) ||
        parsed.version < 1 ||
        typeof parsed.commitId !== 'string' ||
        !parsed.commitId ||
        typeof parsed.hasActiveRun !== 'boolean' ||
        !validateWorldHistory(parsed.world)
      ) {
        return { kind: 'corrupted', errorDetail: 'Corrupted V2 world envelope.' };
      }
      const env: PersistedWorldEnvelope = {
        schemaVersion: 2,
        version: parsed.version,
        commitId: parsed.commitId,
        hasActiveRun: parsed.hasActiveRun,
        activeRunId: typeof parsed.activeRunId === 'string' ? parsed.activeRunId : null,
        activeRunGeneration: isFiniteNumber(parsed.activeRunGeneration)
          ? parsed.activeRunGeneration
          : null,
        world: normalizeWorld(parsed.world, parsed.version, parsed.commitId),
      };
      return { kind: 'v2', envelope: env };
    }

    if (validateWorldHistory(parsed)) {
      const legacyVer = isFiniteNumber(parsed.storageVersion) ? parsed.storageVersion : 0;
      const env: PersistedWorldEnvelope = {
        schemaVersion: 2,
        version: legacyVer,
        commitId: 'legacy_v1',
        hasActiveRun: false,
        activeRunId: null,
        activeRunGeneration: null,
        world: normalizeWorld(parsed, legacyVer, 'legacy_v1'),
      };
      return { kind: 'v1', envelope: env };
    }

    return { kind: 'corrupted', errorDetail: 'Unrecognized world schema.' };
  } catch (err) {
    return {
      kind: 'corrupted',
      errorDetail: err instanceof Error ? err.message : 'Invalid world JSON.',
    };
  }
}

function isValidSlotRecord(raw: unknown): raw is RunSnapshotSlot {
  if (!isPlainRecord(raw)) return false;
  return (
    isFiniteNumber(raw.version) &&
    raw.version >= 1 &&
    typeof raw.commitId === 'string' &&
    raw.commitId.length > 0 &&
    typeof raw.runId === 'string' &&
    raw.runId.length > 0 &&
    validateGameState(raw.state)
  );
}

interface ParsedRunRaw {
  kind: 'v2' | 'v1' | 'corrupted';
  current?: RunSnapshotSlot | null;
  previous?: RunSnapshotSlot | null;
  legacyState?: GameState;
  errorDetail?: string;
}

/**
 * 独立校验 current 与 previous，避免损坏的 current 掩盖仍有效的 previous。
 */
function parseRunRaw(raw: string): ParsedRunRaw {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!isPlainRecord(parsed)) {
      return { kind: 'corrupted', errorDetail: 'Run record is not an object.' };
    }
    if (parsed.schemaVersion === 2) {
      const current = isValidSlotRecord(parsed.current) ? parsed.current : null;
      const previous = isValidSlotRecord(parsed.previous) ? parsed.previous : null;
      if (!current && !previous) {
        return { kind: 'corrupted', errorDetail: 'Both current and previous run slots are corrupted.' };
      }
      return { kind: 'v2', current, previous };
    }
    if (validateGameState(parsed)) {
      return { kind: 'v1', legacyState: parsed };
    }
    return { kind: 'corrupted', errorDetail: 'Corrupted run state.' };
  } catch (err) {
    return {
      kind: 'corrupted',
      errorDetail: err instanceof Error ? err.message : 'Invalid run JSON.',
    };
  }
}

function canResumeRun(state: GameState, world: WorldHistory): boolean {
  return canAct(state) && state.generation === world.generation &&
    !world.pastRuns.some(run => run.generation === state.generation) &&
    !world.corpses.some(corpse => corpse.generation === state.generation);
}

// 旧档没有唯一 commitId。只在内存中将确认时读到的原文绑定到这份世界对象。
type RawPair = { world: string | null; run: string | null };
const issueSources = new WeakMap<WorldHistory, RawPair>();

function sameSource(a: RawPair | undefined, b: RawPair | undefined): boolean {
  return !!a && !!b && a.world === b.world && a.run === b.run;
}

export function canRecoverIntoWorld(snap: StorageSnapshot): boolean {
  if (snap.status === 'MIGRATION_WARNING' && snap.isLegacyV1) {
    return (snap.integrityIssue === 'CORRUPTED_RUN' && snap.recovery === 'DAMAGED_LEGACY_RUN') ||
      (snap.integrityIssue === 'INCONSISTENT_LEGACY' && snap.recovery === 'CLOSED_GENERATION');
  }
  return snap.status === 'CORRUPTED' && snap.integrityIssue === 'MISSING_ACTIVE_RUN' &&
    snap.recovery === 'MISSING_RUN' && !snap.isLegacyV1;
}

function recoveryIssue(snap: StorageSnapshot, source: RawPair): StorageSnapshot {
  issueSources.set(snap.world, source);
  if (!source.world || !snap.recovery) return snap;
  const world = snap.world;
  const record = JSON.parse(source.world);
  const raw = snap.isLegacyV1 ? record : record.world;
  // 恢复不得顺便清洗未识别的世界凭据，或把已经终结的世代重新开放。
  if (world.pastRuns.some(r => r.generation >= world.generation) ||
      world.corpses.some(c => c.generation >= world.generation) ||
      new Set(world.pastRuns.map(r => r.generation)).size !== world.pastRuns.length ||
      (raw.worldFlags ?? []).length !== world.worldFlags.length ||
      (raw.completedWorldEvents ?? []).length !== world.completedWorldEvents?.length ||
      Object.keys(raw.worldEventClaims ?? {}).length !== Object.keys(world.worldEventClaims ?? {}).length ||
      !Number.isSafeInteger(snap.version) || snap.version < 0) {
    return { ...snap, recovery: undefined };
  }
  return snap;
}

function damagedLegacyRunOnly(raw: string, generation: number): boolean {
  // 混合信封可能是中断的升级，不得把准备中的新角色或终局证据当成废档。
  try {
    const value = JSON.parse(raw);
    return !isPlainRecord(value) || (value.schemaVersion === undefined &&
      (value.generation === undefined || value.generation === generation) &&
      !value.ending && !value.generatedCorpse && value.phase !== 'GAME_OVER' &&
      value.phase !== 'VICTORY' && !(isFiniteNumber(value.hp) && value.hp <= 0));
  } catch {
    return true;
  }
}

function hasDeathRecord(state: GameState, world: WorldHistory, initialImport = false): boolean {
  if (state.phase !== 'GAME_OVER' || world.generation !== state.generation + 1) return false;
  const runs = world.pastRuns.filter(run => run.generation === state.generation);
  if (runs.length !== 1 || runs[0].ending !== state.ending) return false;
  // 首次导入的混合档可带有同代的旧 ID 列表。运行中的新死亡只生成实例快照。
  const corpses = world.corpses.filter(corpse =>
    corpse.generation === state.generation && !(initialImport && typeof corpse.items[0] === 'string')
  );
  if (state.ending === 'DEVOURED_BY_WILDS') return !state.generatedCorpse && !corpses.length;
  return state.ending === 'DEATH_NORMAL' && state.hp === 0 && corpses.length === 1 &&
    corpses[0].id === state.generatedCorpse?.id && !corpses[0].looted &&
    JSON.stringify(corpses[0].items) === JSON.stringify(state.generatedCorpse.items);
}

// 写入失败或等待 Web Lock 时刷新，仅允许本标签页重试同一份终局。
// 暂存数据不替代已提交世界，版本、角色或提交 ID 改变即失效。
const pendingDeathKey = 'whispering_wilds_pending_death_v1';

export function stagePendingDeath(death: { state: GameState; world: WorldHistory } | null): void {
  try {
    if (death) sessionStorage.setItem(pendingDeathKey, JSON.stringify(death));
    else sessionStorage.removeItem(pendingDeathKey);
  } catch {
    // 会话存储被禁用时，界面仍保留被冻结的内存快照供重试。
  }
}

export function loadPendingDeath(snap: StorageSnapshot): { state: GameState; world: WorldHistory } | null {
  if (snap.status !== 'OK' || !snap.activeRun) return null;
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(pendingDeathKey) ?? 'null');
    if (!isPlainRecord(saved) || !validateGameState(saved.state) || !validateWorldHistory(saved.world)) return null;
    const { state, world } = saved;
    if (state.runId !== snap.activeRunId || state.generation !== snap.activeRun.generation ||
        state.storageVersion !== snap.version || state.storageCommitId !== snap.commitId ||
        world.storageVersion !== snap.version || world.storageCommitId !== snap.commitId ||
        !hasDeathRecord(state, world)) return null;
    return { state, world };
  } catch {
    return null;
  }
}

/**
 * 旧版按节点记录整包搜刮。仅在有本局凭据、节点唯一已搜刮遗体来自上一代、
 * 且对应实例已核销时推断继承。多具遗体或更早世代的单件转移无法确定领取者。
 */
function inheritedFromLastRun(state: GameState, world: WorldHistory, id: 'cursed_blade' | 'toxic_spore_gland') {
  return world.corpses.some(corpse => {
    if (!corpse.looted || corpse.generation !== state.generation - 1) return false;
    const key = `mem:history_unknown_corpse:loot_corpse_pack:looted_corpse_${corpse.nodeId}`;
    if (state.eventRewardClaims[key] !== 'loot_corpse_pack') return false;
    if (world.corpses.some(c => c !== corpse && c.looted && c.nodeId === corpse.nodeId)) return false;
    return corpse.items.some((item, index) =>
      (typeof item === 'string' ? item : item.itemId) === id &&
      corpse.takenItemKeys?.includes(getCorpseItemKey(item, index)));
  });
}

/** 还原本局资格，不重发物品、不重复扣减旧档已结算的理智上限。 */
function restoreGrowth(state: GameState, world: WorldHistory): GameState {
  const blade = state.growth?.cursedBlade;
  const mushroom = state.growth?.talkingMushroom;
  const studies = blade?.studies ?? 0;
  const feeds = mushroom?.feeds ?? 0;
  const claims = state.eventRewardClaims;
  const bladeClaimed = state.cursedBladeCapApplied === true || blade?.rewarded === true ||
    studies >= STATUS_CONFIG.cursedBladeRequiredStudies ||
    claims['mem:growth_cursed_blade:study_cursed_blade:claimed_cursed_blade'] === 'study_cursed_blade' ||
    state.inventory.some(item => item.itemId === 'cursed_blade' && item.quantity > 0) ||
    inheritedFromLastRun(state, world, 'cursed_blade');
  const hasToxicSpore = state.hasToxicSpore === true ||
    state.inventory.some(item => item.itemId === 'toxic_spore_gland' && item.quantity > 0);
  const sporeClaimed = hasToxicSpore || mushroom?.rewarded === true ||
    feeds >= STATUS_CONFIG.mushroomRequiredFeeds ||
    claims['mem:growth_talking_mushroom:feed_raw_meat:mushroom_toxic_spore_earned'] === 'feed_raw_meat' ||
    inheritedFromLastRun(state, world, 'toxic_spore_gland');
  return {
    ...state, hasToxicSpore, cursedBladeCapApplied: bladeClaimed,
    growth: {
      ...state.growth,
      talkingMushroom: { ...mushroom, feeds, rewarded: sporeClaimed },
      cursedBlade: { ...blade, studies, rewarded: bladeClaimed },
    },
  };
}

/** a89a75e 记录已购数，QA 记录余量。只在读取时换算一次，已有余量和报价取较小值。 */
function migratePurchasedStock(state: GameState, world: WorldHistory) {
  const legacy = (state as GameState & { encounterTradePurchases?: unknown }).encounterTradePurchases;
  if (legacy === undefined) return;
  Reflect.deleteProperty(state, 'encounterTradePurchases');
  if (!isPlainRecord(legacy) || legacy.eventSeq !== state.activeEventSeq ||
      typeof legacy.npcId !== 'string' || !Object.hasOwn(NPCS_CATALOG, legacy.npcId) ||
      !isPlainRecord(legacy.purchased) || !state.runId || state.combat) return;
  const npcId = legacy.npcId;
  const shop = currentEncounterShop(state) ?? recoverOpenShop({
    ...state, trade: buildNpcTradeSession(npcId, state, world),
  });
  if (!shop || shop.npcId !== npcId) return;
  const remaining = { ...shop.remaining };
  for (const [key, count] of Object.entries(legacy.purchased)) {
    if (!Object.hasOwn(ITEMS_CATALOG, key) || typeof count !== 'number' || !Number.isSafeInteger(count) || count < 1) continue;
    const id = key as keyof typeof ITEMS_CATALOG;
    const limit = initialTradeStock(npcId, id);
    if (limit) remaining[id] = Math.min(remaining[id] ?? limit, Math.max(0, limit - count));
  }
  state.encounterShop = { ...shop, remaining };
  if (state.trade) {
    state.trade = { ...state.trade, offers: state.trade.offers.map(o => ({ ...o, stock: remaining[o.itemId] ?? o.stock })) };
  }
}

/** 老版本将 AI 回声与正式记忆混存。只有本局规则记录支持的标记才能恢复。 */
function restoreActiveRun(saved: GameState, world: WorldHistory): GameState {
  const run = restoreGrowth(restoreEventProgress(saved), world);
  const used = run.flowerLanguage.usedFlowersThisRun;
  const usedFlowersThisRun = Array.isArray(used) ? used : [];
  const state = { ...run, flowerLanguage: { ...run.flowerLanguage, usedFlowersThisRun } };
  const entries = Array.isArray(state.worldMemory) ? state.worldMemory : [];
  const worldMemory = entries.filter(entry => {
    if (!entry || typeof entry.flag !== 'string' || !isLocalizedText(entry.label) ||
        !isFiniteNumber(entry.turn)) return false;
    return isAuthorizedMemoryFlag(state, world, entry.flag);
  });
  const lastHighlightedFlag = worldMemory.some(entry => entry.flag === state.lastHighlightedFlag)
    ? state.lastHighlightedFlag : null;

  // 旧祝福、诅咒按探索行动计时。已注册药效以目录为准，防止错域或超长药效。
  const rawModifiers = Array.isArray(state.modifiers) ? state.modifiers : [];
  const normalizedModifiers = rawModifiers
    .filter((m) => m && typeof m.id === 'string' && Number.isSafeInteger(m.remainingActions) && m.remainingActions > 0)
    .map((m) => {
      const potion = Object.hasOwn(POTION_BUFF_CATALOG, m.id) ? POTION_BUFF_CATALOG[m.id] : undefined;
      return {
        ...m,
        kind: potion?.kind ?? m.kind,
        durationUnit: potion?.durationUnit ?? 'exploration_action',
        remainingActions: potion ? Math.min(m.remainingActions, potion.defaultDuration) : m.remainingActions,
      };
    });

  // V0.4.0 武器涂层字段归一化（缺失按无涂层处理，归 0 时清空涂层加成）
  const normalizedInventory = state.inventory.map((it) => {
    if (it.coatingCombatsLeft === undefined && it.coatingAtkBonus === undefined) return it;
    const active = ITEMS_CATALOG[it.itemId]?.category === 'weapon' &&
      Number.isSafeInteger(it.coatingCombatsLeft) && (it.coatingCombatsLeft ?? 0) > 0 &&
      Number.isSafeInteger(it.coatingAtkBonus) && (it.coatingAtkBonus ?? 0) > 0;
    const left = active ? Math.min(it.coatingCombatsLeft!, POTION_RULES.coatingCombats) : 0;
    const bonus = active ? Math.min(it.coatingAtkBonus!, POTION_RULES.coatingAtkBonus) : 0;
    return { ...it, coatingCombatsLeft: left, coatingAtkBonus: bonus };
  });

  // V0.4.0 战斗回合瞬态字段旧档初始化与数组去重（非战斗态不注入任何战斗字段）
  let normalizedCombat = state.combat;
  if (normalizedCombat) {
    const rawIds = Array.isArray(normalizedCombat.coatedWeaponInstanceIdsThisCombat)
      ? normalizedCombat.coatedWeaponInstanceIdsThisCombat
      : [];
    const coatedIds = Array.from(new Set(rawIds.filter((id): id is string => typeof id === 'string' && id.length > 0)));
    const cleanHitCounts: Record<string, number> = {};
    if (isPlainRecord(normalizedCombat.weaponHitCountsByInstanceId)) {
      for (const [instId, count] of Object.entries(normalizedCombat.weaponHitCountsByInstanceId)) {
        if (typeof count === 'number' && Number.isInteger(count) && count >= 0) {
          cleanHitCounts[instId] = count;
        }
      }
    }
    const safeNonNegInt = (val: unknown): number =>
      typeof val === 'number' && Number.isInteger(val) && val >= 0 ? val : 0;
    const rawUsedSpells = Array.isArray(normalizedCombat.usedOncePerCombatSpellIds)
      ? normalizedCombat.usedOncePerCombatSpellIds
      : [];
    const cleanUsedSpells = Array.from(
      new Set(
        rawUsedSpells.filter(
          (id): id is keyof typeof SPELLS_CATALOG =>
            typeof id === 'string' && Object.hasOwn(SPELLS_CATALOG, id)
        )
      )
    );
    normalizedCombat = {
      ...normalizedCombat,
      round: normalizedCombat.round ?? 1,
      medicineUsedThisRound:
        typeof normalizedCombat.medicineUsedThisRound === 'boolean'
          ? normalizedCombat.medicineUsedThisRound
          : false,
      bloodhoundHealTriggeredThisRound:
        typeof normalizedCombat.bloodhoundHealTriggeredThisRound === 'boolean'
          ? normalizedCombat.bloodhoundHealTriggeredThisRound
          : false,
      coatedWeaponInstanceIdsThisCombat: coatedIds,
      usedCoatedWeaponThisCombat: coatedIds.length > 0,
      enemyCounterCount: safeNonNegInt(normalizedCombat.enemyCounterCount),
      enemySpecialTriggered:
        typeof normalizedCombat.enemySpecialTriggered === 'boolean'
          ? normalizedCombat.enemySpecialTriggered
          : false,
      enemyFirstPhysicalGuardUsed:
        typeof normalizedCombat.enemyFirstPhysicalGuardUsed === 'boolean'
          ? normalizedCombat.enemyFirstPhysicalGuardUsed
          : false,
      enemyWeakenedCountersLeft: safeNonNegInt(normalizedCombat.enemyWeakenedCountersLeft),
      enemyWeakenedReduction: safeNonNegInt(normalizedCombat.enemyWeakenedReduction),
      empowerStrikesLeft: safeNonNegInt(normalizedCombat.empowerStrikesLeft),
      barrierRemaining: safeNonNegInt(normalizedCombat.barrierRemaining),
      enemyBurnedThisRound:
        typeof normalizedCombat.enemyBurnedThisRound === 'boolean'
          ? normalizedCombat.enemyBurnedThisRound
          : false,
      ravenDodgeNextPhysical:
        typeof normalizedCombat.ravenDodgeNextPhysical === 'boolean'
          ? normalizedCombat.ravenDodgeNextPhysical
          : false,
      weaponHitCountsByInstanceId: cleanHitCounts,
      monkeyStolenGold: safeNonNegInt(normalizedCombat.monkeyStolenGold),
      boarKingEnrageTriggered:
        typeof normalizedCombat.boarKingEnrageTriggered === 'boolean'
          ? normalizedCombat.boarKingEnrageTriggered
          : false,
      boarKingNextCounterBonus: safeNonNegInt(normalizedCombat.boarKingNextCounterBonus),
      shadowDodgePending:
        typeof normalizedCombat.shadowDodgePending === 'boolean'
          ? normalizedCombat.shadowDodgePending
          : false,
      enemySkipCounterThisRound:
        typeof normalizedCombat.enemySkipCounterThisRound === 'boolean'
          ? normalizedCombat.enemySkipCounterThisRound
          : false,
      usedOncePerCombatSpellIds: cleanUsedSpells,
    };
  }

  // V0.4.0 Phase 2 Batch 3 探索及经济法术持久状态归一化（兼容旧档缺省）
  const rawExpFx = state.explorationSpellEffects;
  const normalizedExplorationSpellEffects: NonNullable<GameState['explorationSpellEffects']> = {
    wildsBlessingMovesLeft:
      rawExpFx &&
      typeof rawExpFx.wildsBlessingMovesLeft === 'number' &&
      Number.isInteger(rawExpFx.wildsBlessingMovesLeft) &&
      rawExpFx.wildsBlessingMovesLeft >= 0
        ? Math.min(EXPLORATION_SPELL_CONFIG.wildsBlessingMoves, rawExpFx.wildsBlessingMovesLeft)
        : 0,
    abundanceActive: Boolean(rawExpFx?.abundanceActive === true),
    alchemyFreeCraftActive: Boolean(rawExpFx?.alchemyFreeCraftActive === true),
    charmTradeDiscountActive: Boolean(rawExpFx?.charmTradeDiscountActive === true),
  };

  const restored: GameState = {
    ...state,
    inventory: normalizedInventory,
    modifiers: normalizedModifiers,
    combat: normalizedCombat,
    explorationSpellEffects: normalizedExplorationSpellEffects,
    worldMemory,
    lastHighlightedFlag,
  };
  if (restored.lastOutcome?.worldRemembered &&
      !worldMemory.some(entry => entry.turn === restored.lastOutcome?.turnStamp)) {
    restored.lastOutcome = { ...restored.lastOutcome, worldRemembered: false };
  }
  if (restored.trade && !tradeBelongsToRun(restored, world)) restored.trade = null;
  if (restored.encounterShop && !currentEncounterShop(restored)) restored.encounterShop = undefined;
  // 若交易会话声称带魅力九折但角色状态无魅力激活，重建报价防止伪造白嫖（保留库存）
  if (
    restored.trade &&
    restored.trade.charmDiscountActive &&
    !normalizedExplorationSpellEffects.charmTradeDiscountActive &&
    Object.hasOwn(NPCS_CATALOG, restored.trade.npcId)
  ) {
    const stockById = new Map(restored.trade.offers.map((o) => [o.itemId, o.stock]));
    const rebuilt = buildNpcTradeSession(restored.trade.npcId, restored, world);
    restored.trade = {
      ...rebuilt,
      offers: rebuilt.offers.map((o) => ({ ...o, stock: stockById.get(o.itemId) ?? o.stock })),
    };
  }
  // 只重算受伪造敌意影响的拒绝会话，绝不重置正常交易的库存。
  if (restored.trade?.refusedReason && Object.hasOwn(NPCS_CATALOG, restored.trade.npcId) &&
      !usedFlowersThisRun.includes('rafflesia') &&
      entries.some(entry => entry?.flag === 'rafflesia_hostile_all')) {
    restored.trade = buildNpcTradeSession(restored.trade.npcId, restored, world);
  }
  if (restored.trade && !restored.encounterShop) restored.encounterShop = recoverOpenShop(restored);
  migratePurchasedStock(restored, world);
  return restored;
}

function slotMatchesWorld(slot: RunSnapshotSlot, worldEnv: PersistedWorldEnvelope): boolean {
  if (slot.version !== worldEnv.version) return false;
  if (slot.commitId !== worldEnv.commitId) return false;
  if (worldEnv.activeRunId && slot.runId !== worldEnv.activeRunId) return false;
  return canResumeRun(slot.state, worldEnv.world);
}

/**
 * 统一一致快照读取入口：
 * - 双读 world 与 run（若读期间 world 变化则自动重读，消除撕裂与混合快照）
 * - 明确区分 EMPTY / READ_FAILED / STORAGE_UNAVAILABLE / CORRUPTED / MIGRATION_WARNING
 */
export function loadStorageSnapshot(): StorageSnapshot {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const w1 = readRawStrict(WORLD_STORAGE_KEY);
    if (!w1.ok) {
      return {
        status: w1.reason,
        version: 0,
        commitId: null,
        hasActiveRunFlag: false,
        activeRunId: null,
        activeRunGeneration: null,
        isLegacyV1: false,
        world: createInitialWorldHistory(),
        activeRun: null,
        errorDetail: w1.detail,
      };
    }

    const r1 = readRawStrict(RUN_STORAGE_KEY);
    if (!r1.ok) {
      return {
        status: r1.reason,
        version: 0,
        commitId: null,
        hasActiveRunFlag: false,
        activeRunId: null,
        activeRunGeneration: null,
        isLegacyV1: false,
        world: createInitialWorldHistory(),
        activeRun: null,
        errorDetail: r1.detail,
      };
    }

    const w2 = readRawStrict(WORLD_STORAGE_KEY);
    if (!w2.ok) {
      return {
        status: w2.reason,
        version: 0,
        commitId: null,
        hasActiveRunFlag: false,
        activeRunId: null,
        activeRunGeneration: null,
        isLegacyV1: false,
        world: createInitialWorldHistory(),
        activeRun: null,
        errorDetail: w2.detail,
      };
    }

    if (w1.value !== w2.value) {
      continue;
    }

    // 1. 双端均空：明确无存档
    if (w1.value === null && r1.value === null) {
      return {
        status: 'EMPTY',
        version: 0,
        commitId: null,
        hasActiveRunFlag: false,
        activeRunId: null,
        activeRunGeneration: null,
        isLegacyV1: false,
        world: createInitialWorldHistory(),
        activeRun: null,
      };
    }

    const source = { world: w1.value, run: r1.value };
    // 2. 世界丢失但角色存在
    if (w1.value === null && r1.value !== null) {
      return recoveryIssue({
        status: 'CORRUPTED',
        version: 0,
        commitId: null,
        hasActiveRunFlag: false,
        activeRunId: null,
        activeRunGeneration: null,
        isLegacyV1: false,
        world: createInitialWorldHistory(),
        activeRun: null,
        integrityIssue: 'ORPHAN_RUN',
        errorDetail: 'World record is missing while an unanchored run record exists.',
      }, source);
    }

    const parsedWorld = parseWorldRaw(w1.value!);
    if (parsedWorld.kind === 'corrupted' || !parsedWorld.envelope) {
      return recoveryIssue({
        status: 'CORRUPTED',
        version: 0,
        commitId: null,
        hasActiveRunFlag: false,
        activeRunId: null,
        activeRunGeneration: null,
        isLegacyV1: false,
        world: createInitialWorldHistory(),
        activeRun: null,
        integrityIssue: 'CORRUPTED_WORLD',
        errorDetail: parsedWorld.errorDetail,
      }, source);
    }

    const worldEnv = parsedWorld.envelope;

    // 3. 旧版 V0.1 裸 JSON 读取与兼容性校验
    if (parsedWorld.kind === 'v1') {
      if (r1.value === null) {
        return {
          status: 'OK',
          version: worldEnv.version,
          commitId: 'legacy_v1',
          hasActiveRunFlag: false,
          activeRunId: null,
          activeRunGeneration: null,
          isLegacyV1: true,
          world: worldEnv.world,
          activeRun: null,
        };
      }
      const parsedRun = parseRunRaw(r1.value);
      if (parsedRun.kind === 'v1' && parsedRun.legacyState) {
        const legacySt = parsedRun.legacyState;
        if (!canResumeRun(legacySt, worldEnv.world)) {
          const closed = legacySt.generation < worldEnv.world.generation &&
            worldEnv.world.pastRuns.some(r => r.generation === legacySt.generation &&
              (!legacySt.ending || legacySt.ending === r.ending));
          return recoveryIssue({
            status: 'MIGRATION_WARNING',
            recovery: closed ? 'CLOSED_GENERATION' : undefined,
            version: worldEnv.version,
            commitId: 'legacy_v1',
            hasActiveRunFlag: false,
            activeRunId: null,
            activeRunGeneration: null,
            isLegacyV1: true,
            world: worldEnv.world,
            activeRun: null,
            integrityIssue: 'INCONSISTENT_LEGACY',
            errorDetail: 'Legacy V0.1 run and world records do not match.',
          }, source);
        }
        const normalizedRun: GameState = {
          ...restoreActiveRun(legacySt, worldEnv.world),
          runId: legacySt.runId ?? `legacy_run_g${legacySt.generation}`,
          storageVersion: worldEnv.version,
          storageCommitId: 'legacy_v1',
        };
        return {
          status: 'OK',
          version: worldEnv.version,
          commitId: 'legacy_v1',
          hasActiveRunFlag: true,
          activeRunId: normalizedRun.runId ?? null,
          activeRunGeneration: normalizedRun.generation,
          isLegacyV1: true,
          world: worldEnv.world,
          activeRun: normalizedRun,
        };
      }

      return recoveryIssue({
        status: 'MIGRATION_WARNING',
        recovery: damagedLegacyRunOnly(r1.value, worldEnv.world.generation) ? 'DAMAGED_LEGACY_RUN' : undefined,
        version: worldEnv.version,
        commitId: 'legacy_v1',
        hasActiveRunFlag: false,
        activeRunId: null,
        activeRunGeneration: null,
        isLegacyV1: true,
        world: worldEnv.world,
        activeRun: null,
        integrityIssue: 'CORRUPTED_RUN',
        errorDetail: parsedRun.errorDetail ?? 'Corrupted legacy run record.',
      }, source);
    }

    // 4. V2 正式信封读取
    if (!worldEnv.hasActiveRun) {
      return {
        status: 'OK',
        version: worldEnv.version,
        commitId: worldEnv.commitId,
        hasActiveRunFlag: false,
        activeRunId: null,
        activeRunGeneration: null,
        isLegacyV1: false,
        world: worldEnv.world,
        activeRun: null,
      };
    }

    if (r1.value === null) {
      return recoveryIssue({
        status: 'CORRUPTED',
        recovery: worldEnv.activeRunGeneration === worldEnv.world.generation ? 'MISSING_RUN' : undefined,
        version: worldEnv.version,
        commitId: worldEnv.commitId,
        hasActiveRunFlag: true,
        activeRunId: worldEnv.activeRunId,
        activeRunGeneration: worldEnv.activeRunGeneration,
        isLegacyV1: false,
        world: worldEnv.world,
        activeRun: null,
        integrityIssue: 'MISSING_ACTIVE_RUN',
        errorDetail: 'World marks an active run, but RUN storage record is missing.',
      }, source);
    }

    const parsedRun = parseRunRaw(r1.value);
    if (parsedRun.kind === 'corrupted') {
      return recoveryIssue({
        status: 'CORRUPTED',
        version: worldEnv.version,
        commitId: worldEnv.commitId,
        hasActiveRunFlag: true,
        activeRunId: worldEnv.activeRunId,
        activeRunGeneration: worldEnv.activeRunGeneration,
        isLegacyV1: false,
        world: worldEnv.world,
        activeRun: null,
        integrityIssue: 'CORRUPTED_RUN',
        errorDetail: parsedRun.errorDetail,
      }, source);
    }

    const slots: RunSnapshotSlot[] = [];
    if (parsedRun.current) slots.push(parsedRun.current);
    if (parsedRun.previous) slots.push(parsedRun.previous);

    for (const slot of slots) {
      if (slotMatchesWorld(slot, worldEnv)) {
        return {
          status: 'OK',
          version: worldEnv.version,
          commitId: worldEnv.commitId,
          hasActiveRunFlag: true,
          activeRunId: slot.runId,
          activeRunGeneration: slot.state.generation,
          isLegacyV1: false,
          world: worldEnv.world,
          activeRun: {
            ...restoreActiveRun({ ...slot.state, runId: slot.runId }, worldEnv.world),
            runId: slot.runId,
            storageVersion: worldEnv.version,
            storageCommitId: worldEnv.commitId,
          },
        };
      }
    }

    return recoveryIssue({
      status: 'CORRUPTED',
      version: worldEnv.version,
      commitId: worldEnv.commitId,
      hasActiveRunFlag: true,
      activeRunId: worldEnv.activeRunId,
      activeRunGeneration: worldEnv.activeRunGeneration,
      isLegacyV1: false,
      world: worldEnv.world,
      activeRun: null,
      integrityIssue: 'MISSING_ACTIVE_RUN',
      errorDetail: 'No RUN slot matches the committed world version and commitId.',
    }, source);
  }

  return {
    status: 'READ_FAILED',
    version: 0,
    commitId: null,
    hasActiveRunFlag: false,
    activeRunId: null,
    activeRunGeneration: null,
    isLegacyV1: false,
    world: createInitialWorldHistory(),
    activeRun: null,
    errorDetail: 'Concurrent write prevented consistent snapshot read.',
  };
}

export function getCommittedStorageVersion(): number {
  const snap = loadStorageSnapshot();
  return snap.version;
}

export function loadWorldHistory(): WorldHistory {
  return loadStorageSnapshot().world;
}

export function loadActiveRun(): GameState | null {
  const snap = loadStorageSnapshot();
  if (snap.status !== 'OK') return null;
  return snap.activeRun;
}

function samePastRunSummary(
  a: WorldHistory['pastRuns'][number],
  b: WorldHistory['pastRuns'][number]
): boolean {
  return (
    a.generation === b.generation &&
    a.ending === b.ending &&
    a.turns === b.turns &&
    a.originName.zh === b.originName.zh &&
    a.originName.en === b.originName.en
  );
}

/** 遗体保留死亡时的只读快照。搜刮只允许把 looted 从 false 改为 true，takenItemKeys 只增不减。 */
function hasRelicRegression(previous: WorldHistory, next: WorldHistory): boolean {
  const byId = new Map<string, UnknownCorpse>(next.corpses.map(c => [c.id, c]));
  return previous.corpses.some(old => {
    const current = byId.get(old.id);
    if (
      !current ||
      (old.looted && !current.looted) ||
      current.nodeId !== old.nodeId ||
      current.generation !== old.generation ||
      JSON.stringify(current.items) !== JSON.stringify(old.items)
    ) {
      return true;
    }
    const nextTaken = new Set(current.takenItemKeys ?? []);
    return (old.takenItemKeys ?? []).some((key) => !nextTaken.has(key));
  });
}

function sameWorldClaim(a: WorldEventClaim, b: WorldEventClaim | undefined): boolean {
  if (!b) return false;
  return (
    a.eventId === b.eventId &&
    a.choiceId === b.choiceId &&
    a.generation === b.generation &&
    a.grantedWorldFlags.length === b.grantedWorldFlags.length &&
    a.grantedWorldFlags.every((f, idx) => b.grantedWorldFlags[idx] === f)
  );
}

function hasUnauthorizedWorldClaimsOrFlags(candidateWorld: WorldHistory): boolean {
  for (const [k, claim] of Object.entries(candidateWorld.worldEventClaims ?? {})) {
    if (!isValidWorldEventClaim(candidateWorld, k, claim)) return true;
  }
  for (const id of candidateWorld.completedWorldEvents ?? []) {
    if (!isAuthorizedCompletedWorldEvent(candidateWorld, id)) return true;
  }
  for (const flag of candidateWorld.worldFlags ?? []) {
    if (!isAuthorizedWorldFlag(candidateWorld, flag)) return true;
  }
  return false;
}

function hasSemanticRegression(
  snap: StorageSnapshot,
  candidateState: GameState,
  candidateWorld: WorldHistory,
  mode: CommitOptions['mode']
): boolean {
  const cw = snap.world;

  // 0. 跨周目事件凭据、完成态与 worldFlags 合法性与单调不减保护
  if (hasUnauthorizedWorldClaimsOrFlags(candidateWorld)) return true;
  for (const oldFlag of cw.worldFlags ?? []) {
    if (!candidateWorld.worldFlags.includes(oldFlag)) return true;
  }
  for (const oldEvId of cw.completedWorldEvents ?? []) {
    if (!candidateWorld.completedWorldEvents?.includes(oldEvId)) return true;
  }
  for (const [k, oldClaim] of Object.entries(cw.worldEventClaims ?? {})) {
    if (!sameWorldClaim(oldClaim, candidateWorld.worldEventClaims?.[k])) return true;
  }
  if (hasWorldRelationsRegression(cw, candidateWorld)) return true;

  // 1. 世代、历史条数及历史内容本身不可倒退或篡改
  if (candidateWorld.generation < cw.generation) return true;
  if (candidateWorld.pastRuns.length < cw.pastRuns.length) return true;

  const newPastByGen = new Map<number, WorldHistory['pastRuns'][number]>();
  for (const r of candidateWorld.pastRuns) {
    if (!r || !isFiniteNumber(r.generation)) return true;
    if (newPastByGen.has(r.generation)) return true; // 禁止重复登记同代历史
    newPastByGen.set(r.generation, r);
  }
  for (const oldRun of cw.pastRuns) {
    const matched = newPastByGen.get(oldRun.generation);
    if (!matched || !samePastRunSummary(oldRun, matched)) return true;
  }

  // 2. 唯一 NPC 死亡不可丢失
  for (const slainId of cw.slainUniqueNpcIds) {
    if (!candidateWorld.slainUniqueNpcIds.includes(slainId)) return true;
  }

  // 3. 遗体不可丢失，且已搜刮状态不可回退，遗体物品不得擅自修改
  if (hasRelicRegression(cw, candidateWorld)) return true;

  // 4. PLAYING 分支约束
  if (candidateState.phase === 'PLAYING') {
    // 同一局的领取和完成记录只能追加。显式重开不继承原角色的限次。
    const previous = snap.activeRun;
    if (mode === 'NORMAL' && previous) {
      if ((previous.cursedBladeCapApplied && !candidateState.cursedBladeCapApplied) ||
          (previous.growth.cursedBlade.rewarded && !candidateState.growth?.cursedBlade?.rewarded) ||
          (previous.growth.talkingMushroom.rewarded && !candidateState.growth?.talkingMushroom?.rewarded)) {
        return true;
      }
      // 只有真实推进到新遭遇才能刷新商店或重置战斗施法记录。读档、关店、战斗回合不递增遭遇序号。
      const newEncounter = (candidateState.activeEventSeq ?? 0) > (previous.activeEventSeq ?? 0) &&
        candidateState.turn > previous.turn;
      const priorShop = currentEncounterShop(previous);
      if (priorShop && !newEncounter) {
        const shop = currentEncounterShop(candidateState);
        if (!shop || shop.eventSeq !== priorShop.eventSeq || shop.eventId !== priorShop.eventId ||
            shop.nodeId !== priorShop.nodeId || shop.npcId !== priorShop.npcId ||
            shop.choiceId !== priorShop.choiceId ||
            (candidateState.tradeRevision ?? 0) < (previous.tradeRevision ?? 0) ||
            Object.entries(priorShop.remaining).some(([id, count]) => {
              const remaining = shop.remaining[id as keyof typeof shop.remaining];
              return remaining === undefined || remaining > count;
            })) return true;
        if (candidateState.trade && !tradeBelongsToRun(candidateState, candidateWorld)) return true;
      }
      const prior = previous.combat;
      const current = candidateState.combat;
      if (prior && current) {
        if (!newEncounter && ((prior.initiatedByPlayerAssault === true) !== (current.initiatedByPlayerAssault === true) ||
            (prior.hasCastSpell && !current.hasCastSpell) ||
            (prior.shadowMeldFreeSpellUsed && !current.shadowMeldFreeSpellUsed))) return true;
        if (!newEncounter) {
          // 战斗回合推进必然伴随游戏回合推进。单改 round 不能刷新用药或吸血次数。
          if (!Number.isSafeInteger(current.round) || current.round < 1 || current.round < prior.round ||
              current.round - prior.round > candidateState.turn - previous.turn) return true;
          // 唯一合法的同场原地切怪仅限【荒野之心】一形态击破转二形态（且必须伴随回合推进）；禁止逆向回退或任意换怪。
          const isWildsHeartPhaseShift =
            prior.enemyId === 'boss_wilds_heart_form1' &&
            current.enemyId === 'boss_wilds_heart_form2' &&
            current.round > prior.round;
          if (prior.enemyId !== current.enemyId && !isWildsHeartPhaseShift) return true;
          if (current.round === prior.round &&
              ((prior.medicineUsedThisRound && current.medicineUsedThisRound !== true) ||
               (prior.bloodhoundHealTriggeredThisRound && current.bloodhoundHealTriggeredThisRound !== true))) return true;
          const priorCoated = prior.coatedWeaponInstanceIdsThisCombat ?? [];
          const currentCoated = current.coatedWeaponInstanceIdsThisCombat ?? [];
          if (!Array.isArray(currentCoated) || priorCoated.some((id) => !currentCoated.includes(id))) return true;
          if (
            (!isWildsHeartPhaseShift &&
              ((prior.enemyFirstPhysicalGuardUsed && !current.enemyFirstPhysicalGuardUsed) ||
                (prior.enemySpecialTriggered && !current.enemySpecialTriggered) ||
                (current.enemyCounterCount ?? 0) < (prior.enemyCounterCount ?? 0))) ||
            (prior.boarKingEnrageTriggered && !current.boarKingEnrageTriggered) ||
            (current.monkeyStolenGold ?? 0) < (prior.monkeyStolenGold ?? 0)
          ) {
            return true;
          }
          const priorOnceSpells = prior.usedOncePerCombatSpellIds ?? [];
          const currentOnceSpells = current.usedOncePerCombatSpellIds ?? [];
          if (priorOnceSpells.some((id) => !currentOnceSpells.includes(id))) {
            return true;
          }
          const priorHits = prior.weaponHitCountsByInstanceId ?? {};
          const currentHits = current.weaponHitCountsByInstanceId ?? {};
          for (const [instId, count] of Object.entries(priorHits)) {
            if (typeof count === 'number' && (currentHits[instId] ?? 0) < count) {
              return true;
            }
          }
        }
      }
      if (previous.seenUniqueEvents.some(id => !candidateState.seenUniqueEvents?.includes(id)) ||
          previous.completedUniqueEvents.some(id => !candidateState.completedUniqueEvents?.includes(id)) ||
          Object.entries(previous.eventRewardClaims).some(([key, choice]) =>
            candidateState.eventRewardClaims?.[key] !== choice) ||
          Object.entries(previous.eventCompletionCounts ?? {}).some(([evId, count]) =>
            (candidateState.eventCompletionCounts?.[evId] ?? 0) < count)) return true;
    }
    if (candidateState.hp <= 0 || candidateState.ending !== null) return true;
    if (candidateState.generation !== candidateWorld.generation) return true;
    if (candidateState.generation < cw.generation) return true;
    if (newPastByGen.has(candidateState.generation)) return true;

    if (
      mode === 'NORMAL' &&
      snap.hasActiveRunFlag &&
      snap.activeRunId &&
      snap.activeRunId !== candidateState.runId
    ) {
      return true;
    }
  }

  // 5. 终局分支约束：防止重复登记、未推进代数或盗用他角色终局
  if (candidateState.phase === 'GAME_OVER' || candidateState.phase === 'VICTORY') {
    if (candidateState.ending === null) return true;
    if (candidateWorld.generation !== candidateState.generation + 1) return true;
    if (cw.pastRuns.some((r) => r.generation === candidateState.generation)) return true;
    const addedRun = newPastByGen.get(candidateState.generation);
    if (!addedRun || addedRun.ending !== candidateState.ending) return true;

    if (snap.hasActiveRunFlag) {
      if (candidateState.generation !== cw.generation) return true;
      if (snap.activeRunId && candidateState.runId !== snap.activeRunId) {
        return true;
      }
    }
  }

  return false;
}

function captureAnchorForRollback(snap: StorageSnapshot): {
  slot?: RunSnapshotSlot;
  rawRunBackup?: string;
} {
  if (!snap.hasActiveRunFlag || !snap.activeRun) {
    return {};
  }
  const runRead = readRawStrict(RUN_STORAGE_KEY);
  if (!runRead.ok || runRead.value === null) {
    return {};
  }
  if (snap.isLegacyV1) {
    return {
      slot: {
        version: snap.version,
        commitId: 'legacy_v1',
        runId: snap.activeRun.runId ?? `legacy_run_g${snap.activeRun.generation}`,
        state: snap.activeRun,
      },
      rawRunBackup: runRead.value,
    };
  }
  const parsedRun = parseRunRaw(runRead.value);
  if (parsedRun.kind !== 'v2') return {};
  if (
    parsedRun.current &&
    parsedRun.current.version === snap.version &&
    parsedRun.current.commitId === snap.commitId
  ) {
    return { slot: parsedRun.current };
  }
  if (
    parsedRun.previous &&
    parsedRun.previous.version === snap.version &&
    parsedRun.previous.commitId === snap.commitId
  ) {
    return { slot: parsedRun.previous };
  }
  return {};
}

function matchesCommitBase(snap: StorageSnapshot, base: Pick<WorldHistory, 'storageVersion' | 'storageCommitId'>) {
  if (snap.status === 'EMPTY') {
    return (base.storageVersion ?? 0) === 0 && base.storageCommitId === undefined;
  }
  if (base.storageVersion !== snap.version) return false;
  if (snap.isLegacyV1) return base.storageCommitId === 'legacy_v1';
  return !!snap.commitId && base.storageCommitId === snap.commitId;
}

function matchesWorldAnchor(raw: string, snap: StorageSnapshot) {
  const { envelope } = parseWorldRaw(raw);
  return envelope?.version === snap.version && envelope.commitId === snap.commitId;
}

function sourceStillMatches(source: RawPair, expectedRun = source.run): boolean {
  const world = readRawStrict(WORLD_STORAGE_KEY);
  const run = readRawStrict(RUN_STORAGE_KEY);
  return world.ok && run.ok && world.value === source.world && run.value === expectedRun;
}

function commitRunAndWorldCore(
  state: GameState,
  world: WorldHistory,
  options: CommitOptions = {}
): PersistResult {
  const mode = options.mode ?? 'NORMAL';
  const snap = loadStorageSnapshot();

  if (snap.status === 'READ_FAILED' || snap.status === 'STORAGE_UNAVAILABLE') {
    return {
      ok: false,
      version: snap.version,
      commitId: snap.commitId,
      reason: snap.status,
      latestSnapshot: snap,
    };
  }

  const recovery = mode === 'RECOVER_NEW_RUN';
  const source = issueSources.get(snap.world);
  if (recovery && !sameSource(issueSources.get(world), source)) {
    return { ok: false, version: snap.version, commitId: snap.commitId, reason: 'VERSION_CONFLICT', latestSnapshot: snap };
  }
  if (recovery ? !canRecoverIntoWorld(snap) : snap.status === 'CORRUPTED' || snap.status === 'MIGRATION_WARNING') {
    return { ok: false, version: snap.version, commitId: snap.commitId, reason: 'CORRUPTED_STORAGE', latestSnapshot: snap };
  }
  if (recovery && (state.phase !== 'PLAYING' || !validateGameState(state) ||
      JSON.stringify(world) !== JSON.stringify(snap.world))) {
    return { ok: false, version: snap.version, commitId: snap.commitId, reason: 'INVALID_STATE', latestSnapshot: snap };
  }

  if (state.phase === 'TITLE' || !validRunHistory(state)) {
    return {
      ok: false,
      version: snap.version,
      commitId: snap.commitId,
      reason: 'INVALID_STATE',
      latestSnapshot: snap,
    };
  }

  if (!matchesCommitBase(snap, state) || !matchesCommitBase(snap, world)) {
    return { ok: false, version: snap.version, commitId: snap.commitId, reason: 'VERSION_CONFLICT', latestSnapshot: snap };
  }

  // 主动重开：确认期间若另一页已更换或结束了原角色，则拒绝覆盖
  if (mode === 'RESTART' && snap.hasActiveRunFlag) {
    if (options.expectedReplacedRunId && options.expectedReplacedRunId !== snap.activeRunId) {
      return {
        ok: false,
        version: snap.version,
        commitId: snap.commitId,
        reason: 'VERSION_CONFLICT',
        latestSnapshot: snap,
      };
    }
  }

  if (!validateWorldHistory(world) || hasUnauthorizedWorldClaimsOrFlags(world)) {
    return { ok: false, version: snap.version, commitId: snap.commitId, reason: 'INVALID_STATE', latestSnapshot: snap };
  }
  if (snap.status !== 'EMPTY' && hasSemanticRegression(snap, state, world, mode)) {
    return {
      ok: false,
      version: snap.version,
      commitId: snap.commitId,
      reason: 'VERSION_CONFLICT',
      latestSnapshot: snap,
    };
  }

  if ((state.phase === 'PLAYING' && !canResumeRun(state, world)) ||
      (state.phase === 'GAME_OVER' && !hasDeathRecord(state, world, snap.status === 'EMPTY'))) {
    return {
      ok: false,
      version: snap.version,
      commitId: snap.commitId,
      reason: 'VERSION_CONFLICT',
      latestSnapshot: snap,
    };
  }

  // 若世界已有活动角色且非重开/恢复，必须能读到合法回滚锚点（§4 Row 2）
  const rollbackAnchor =
    state.phase === 'PLAYING' && snap.hasActiveRunFlag && mode !== 'RECOVER_NEW_RUN'
      ? captureAnchorForRollback(snap)
      : {};
  if (
    state.phase === 'PLAYING' &&
    snap.hasActiveRunFlag &&
    mode === 'NORMAL' &&
    !rollbackAnchor.slot
  ) {
    return {
      ok: false,
      version: snap.version,
      commitId: snap.commitId,
      reason: 'CORRUPTED_STORAGE',
      latestSnapshot: snap,
    };
  }

  // 调试暂停点：检查完毕、写入之前
  options.debugHooks?.afterCheck?.();

  const nextVersion = snap.version + 1;
  const commitId = nextCommitId();
  const runId =
    mode === 'RESTART' || mode === 'RECOVER_NEW_RUN'
      ? `run_g${state.generation}_${commitId}`
      : state.runId ?? `run_g${state.generation}_${commitId}`;

  const nextWorld: WorldHistory = {
    ...world,
    storageVersion: nextVersion,
    storageCommitId: commitId,
  };
  const nextState: GameState = {
    ...state,
    runId,
    trade: mode === 'NORMAL' ? state.trade : null,
    encounterShop: mode === 'NORMAL' ? state.encounterShop : undefined,
    storageVersion: nextVersion,
    storageCommitId: commitId,
  };

  if (nextState.phase === 'PLAYING') {
    if (source && !sourceStillMatches(source)) {
      return { ok: false, version: snap.version, commitId: snap.commitId, reason: 'VERSION_CONFLICT', latestSnapshot: loadStorageSnapshot() };
    }
    const nextRunEnvelope: PersistedRunEnvelope = {
      schemaVersion: 2,
      current: {
        version: nextVersion,
        commitId,
        runId,
        state: nextState,
      },
      previous: rollbackAnchor.slot,
      legacyRunBackup: source?.run ?? undefined,
    };

    // Phase 1: Prepare RUN
    let prepared: string;
    try {
      prepared = JSON.stringify(nextRunEnvelope);
      writeRawStrict(RUN_STORAGE_KEY, prepared);
    } catch {
      return {
        ok: false,
        version: snap.version,
        commitId: snap.commitId,
        reason: 'WRITE_FAILED',
        failedTarget: 'run',
        latestSnapshot: loadStorageSnapshot(),
      };
    }

    // 调试暂停点：Prepare 之后、Commit WORLD 之前
    options.debugHooks?.afterRunPrepare?.();
    if (source && !sourceStillMatches(source, prepared)) {
      return { ok: false, version: snap.version, commitId: snap.commitId, reason: 'VERSION_CONFLICT', latestSnapshot: loadStorageSnapshot() };
    }

    const nextWorldEnvelope: PersistedWorldEnvelope = {
      schemaVersion: 2,
      version: nextVersion,
      commitId,
      hasActiveRun: true,
      activeRunId: runId,
      activeRunGeneration: nextState.generation,
      world: nextWorld,
    };

    // Phase 2: Atomic Commit WORLD
    try {
      writeRawStrict(WORLD_STORAGE_KEY, JSON.stringify(nextWorldEnvelope));
    } catch {
      // 受控回滚：先读当前 WORLD 与 RUN，确认存储仍属于本提交准备态且未被人推进，才清理本次准备
      const nowWorld = readRawStrict(WORLD_STORAGE_KEY);
      const nowRun = readRawStrict(RUN_STORAGE_KEY);
      const worldUnchanged = nowWorld.ok && (source
        ? nowWorld.value === source.world
        : nowWorld.value === null
          ? snap.status === 'EMPTY'
          : matchesWorldAnchor(nowWorld.value, snap));
      const runIsMine = nowRun.ok && nowRun.value === prepared;

      if (worldUnchanged && runIsMine) {
        try {
          const originalRun = source?.run ?? rollbackAnchor.rawRunBackup;
          if (originalRun !== undefined) {
            writeRawStrict(RUN_STORAGE_KEY, originalRun);
          } else if (rollbackAnchor.slot) {
            writeRawStrict(
              RUN_STORAGE_KEY,
              JSON.stringify({
                schemaVersion: 2,
                current: rollbackAnchor.slot,
              } satisfies PersistedRunEnvelope)
            );
          } else {
            removeRawStrict(RUN_STORAGE_KEY);
          }
        } catch {
          // 双重故障不能宣称已恢复。迁移原件仍在准备信封中，不启用未提交角色。
          return { ok: false, version: snap.version, commitId: snap.commitId,
            reason: 'VERIFY_UNCERTAIN', failedTarget: 'world', latestSnapshot: loadStorageSnapshot() };
        }
      }

      return {
        ok: false,
        version: snap.version,
        commitId: snap.commitId,
        reason: 'WRITE_FAILED',
        failedTarget: 'world',
        latestSnapshot: loadStorageSnapshot(),
      };
    }

    // 双端读回核验
    const verifySnap = loadStorageSnapshot();
    if (verifySnap.status === 'READ_FAILED' || verifySnap.status === 'STORAGE_UNAVAILABLE') {
      return {
        ok: false,
        version: nextVersion,
        commitId,
        reason: 'VERIFY_UNCERTAIN',
        latestSnapshot: verifySnap,
      };
    }
    if (
      verifySnap.status !== 'OK' ||
      verifySnap.version !== nextVersion ||
      verifySnap.commitId !== commitId ||
      !verifySnap.activeRun ||
      verifySnap.activeRun.runId !== runId
    ) {
      return {
        ok: false,
        version: verifySnap.version,
        commitId: verifySnap.commitId,
        reason: 'VERSION_CONFLICT',
        latestSnapshot: verifySnap,
      };
    }

    return { ok: true, version: nextVersion, commitId, latestSnapshot: verifySnap };
  }

  // 终局分支（GAME_OVER / VICTORY）
  const terminalEnvelope: PersistedWorldEnvelope = {
    schemaVersion: 2,
    version: nextVersion,
    commitId,
    hasActiveRun: false,
    activeRunId: null,
    activeRunGeneration: null,
    world: nextWorld,
  };

  try {
    writeRawStrict(WORLD_STORAGE_KEY, JSON.stringify(terminalEnvelope));
  } catch {
    return {
      ok: false,
      version: snap.version,
      commitId: snap.commitId,
      reason: 'WRITE_FAILED',
      failedTarget: 'world',
      latestSnapshot: loadStorageSnapshot(),
    };
  }

  // 调试暂停点：终局 WORLD 已提交、删除旧 RUN 之前
  options.debugHooks?.afterTerminalWorldWrite?.();

  // 受控删除旧 RUN：必须先核验 WORLD 仍属于本次终局提交，避免误删他页已创建的新一代 RUN（T-05）
  const postWorldRead = readRawStrict(WORLD_STORAGE_KEY);
  if (postWorldRead.ok && postWorldRead.value !== null) {
    const pw = parseWorldRaw(postWorldRead.value);
    if (pw.envelope?.commitId === commitId && pw.envelope.version === nextVersion) {
      const postRunRead = readRawStrict(RUN_STORAGE_KEY);
      let safeToDeleteRun = true;
      if (postRunRead.ok && postRunRead.value !== null) {
        const pr = parseRunRaw(postRunRead.value);
        if (
          pr.kind === 'v2' &&
          pr.current &&
          (pr.current.version > nextVersion || pr.current.state.generation > state.generation)
        ) {
          safeToDeleteRun = false;
        }
      }
      if (safeToDeleteRun) {
        try {
          removeRawStrict(RUN_STORAGE_KEY);
        } catch {
          // 旧 RUN 删除失败不影响已原子提交的终局世界
        }
      }
    }
  }

  const finalSnap = loadStorageSnapshot();
  if (finalSnap.status === 'READ_FAILED' || finalSnap.status === 'STORAGE_UNAVAILABLE') {
    return {
      ok: false,
      version: nextVersion,
      commitId,
      reason: 'VERIFY_UNCERTAIN',
      latestSnapshot: finalSnap,
    };
  }
  if (finalSnap.version !== nextVersion || finalSnap.commitId !== commitId) {
    return {
      ok: false,
      version: finalSnap.version,
      commitId: finalSnap.commitId,
      reason: 'VERSION_CONFLICT',
      latestSnapshot: finalSnap,
    };
  }

  return { ok: true, version: nextVersion, commitId, latestSnapshot: finalSnap };
}

export function commitRunAndWorld(
  state: GameState,
  world: WorldHistory,
  options?: CommitOptions
): PersistResult {
  return commitRunAndWorldCore(state, world, options);
}

async function withStorageLock<T>(
  task: () => Promise<T> | T
): Promise<{ locked: true; result: T } | { locked: false }> {
  if (customLockProvider) {
    const result = await customLockProvider(task);
    return { locked: true, result };
  }
  const navLocks = (globalThis as { navigator?: { locks?: { request?: Function } } }).navigator?.locks;
  if (navLocks && typeof navLocks.request === 'function') {
    const result = (await navLocks.request(
      STORAGE_LOCK_NAME,
      { mode: 'exclusive' },
      async () => await task()
    )) as T;
    return { locked: true, result };
  }
  // 浏览器环境明确不支持 Web Locks 时，禁止退回无锁竞争写入
  if (isBrowserContext()) {
    return { locked: false };
  }
  const result = await task();
  return { locked: true, result };
}

export async function loadStorageSnapshotAsync(): Promise<StorageSnapshot> {
  const locked = await withStorageLock(() => loadStorageSnapshot());
  if (!locked.locked) {
    return loadStorageSnapshot();
  }
  return locked.result;
}

export function subscribeStorageSnapshots(onSnapshot: (snap: StorageSnapshot) => void, target: EventTarget = window) {
  // 两个键的通知分开发送。与写入共用同一把锁，丢弃已过时或已卸载的读请求。
  let sequence = 0;
  const onStorage = async (event: Event) => {
    const key = (event as StorageEvent).key;
    if (key !== WORLD_STORAGE_KEY && key !== RUN_STORAGE_KEY && key !== null) return;
    const request = ++sequence;
    const snapshot = await loadStorageSnapshotAsync();
    if (request === sequence) onSnapshot(snapshot);
  };
  target.addEventListener('storage', onStorage);
  return () => {
    sequence++;
    target.removeEventListener('storage', onStorage);
  };
}

export async function commitRunAndWorldAsync(
  state: GameState,
  world: WorldHistory,
  options?: CommitOptions
): Promise<PersistResult> {
  const locked = await withStorageLock(() => commitRunAndWorldCore(state, world, options));
  if (!locked.locked) {
    const snap = loadStorageSnapshot();
    return {
      ok: false,
      version: snap.version,
      commitId: snap.commitId,
      reason: 'LOCK_UNAVAILABLE',
      latestSnapshot: snap,
    };
  }
  return locked.result;
}

function resetWorldHistoryCore(options: ResetWorldOptions = {}): ResetWorldResult {
  const snap = loadStorageSnapshot();
  if (snap.status === 'READ_FAILED' || snap.status === 'STORAGE_UNAVAILABLE') {
    return {
      ok: false,
      version: snap.version,
      commitId: snap.commitId,
      reason: snap.status,
      latestSnapshot: snap,
    };
  }

  if (options.confirmedSnapshot && !sameSource(issueSources.get(options.confirmedSnapshot.world), issueSources.get(snap.world))) {
    return { ok: false, version: snap.version, commitId: snap.commitId, reason: 'VERSION_CONFLICT', latestSnapshot: snap };
  }
  if (!options.forceRebuild && options.expectedVersion !== undefined) {
    if (options.expectedVersion !== snap.version) {
      return {
        ok: false,
        version: snap.version,
        commitId: snap.commitId,
        reason: 'VERSION_CONFLICT',
        latestSnapshot: snap,
      };
    }
    if (
      options.expectedCommitId &&
      snap.commitId &&
      options.expectedCommitId !== snap.commitId
    ) {
      return {
        ok: false,
        version: snap.version,
        commitId: snap.commitId,
        reason: 'VERSION_CONFLICT',
        latestSnapshot: snap,
      };
    }
  }

  const nextVersion = snap.version + 1;
  const commitId = nextCommitId();
  const fresh: WorldHistory = {
    ...createInitialWorldHistory(),
    storageVersion: nextVersion,
    storageCommitId: commitId,
  };
  const envelope: PersistedWorldEnvelope = {
    schemaVersion: 2,
    version: nextVersion,
    commitId,
    hasActiveRun: false,
    activeRunId: null,
    activeRunGeneration: null,
    world: fresh,
  };

  try {
    writeRawStrict(WORLD_STORAGE_KEY, JSON.stringify(envelope));
  } catch {
    // 重置世界写入失败，绝不删除 RUN_STORAGE_KEY
    return {
      ok: false,
      version: snap.version,
      commitId: snap.commitId,
      reason: 'WRITE_FAILED',
      latestSnapshot: loadStorageSnapshot(),
    };
  }

  // 确认世界确实是我们这次写入的 commitId 后再清理旧 RUN
  const postRead = readRawStrict(WORLD_STORAGE_KEY);
  if (postRead.ok && postRead.value !== null) {
    const pw = parseWorldRaw(postRead.value);
    if (pw.envelope?.commitId === commitId && pw.envelope.version === nextVersion) {
      try {
        removeRawStrict(RUN_STORAGE_KEY);
      } catch {
        // 世界已无活动角色，旧 RUN 删除失败不会恢复旧数据
      }
    }
  }

  return {
    ok: true,
    version: nextVersion,
    commitId,
    world: fresh,
    latestSnapshot: loadStorageSnapshot(),
  };
}

export function resetWorldHistory(options?: ResetWorldOptions): ResetWorldResult {
  return resetWorldHistoryCore(options);
}

export async function resetWorldHistoryAsync(
  options?: ResetWorldOptions
): Promise<ResetWorldResult> {
  const locked = await withStorageLock(() => resetWorldHistoryCore(options));
  if (!locked.locked) {
    const snap = loadStorageSnapshot();
    return {
      ok: false,
      version: snap.version,
      commitId: snap.commitId,
      reason: 'LOCK_UNAVAILABLE',
      latestSnapshot: snap,
    };
  }
  return locked.result;
}

export function clearWorldHistory(): WorldHistory {
  const res = resetWorldHistoryCore({ forceRebuild: true });
  return res.world ?? createInitialWorldHistory();
}

/**
 * 安全化的向后兼容导出：全部走统一事务与版本校验，不再允许单端升版破坏双键一致性
 */
export function saveWorldHistory(world: WorldHistory): PersistResult {
  const snap = loadStorageSnapshot();
  if (snap.status === 'READ_FAILED' || snap.status === 'STORAGE_UNAVAILABLE') {
    return { ok: false, version: snap.version, commitId: snap.commitId, reason: snap.status };
  }
  if (snap.status !== 'EMPTY' && snap.status !== 'OK') {
    return { ok: false, version: snap.version, commitId: snap.commitId, reason: 'CORRUPTED_STORAGE' };
  }
  if (snap.hasActiveRunFlag && snap.activeRun) {
    return commitRunAndWorldCore(snap.activeRun, world);
  }
  if (!validateWorldHistory(world)) {
    return { ok: false, version: snap.version, commitId: snap.commitId, reason: 'INVALID_STATE' };
  }
  if (!matchesCommitBase(snap, world) || hasRelicRegression(snap.world, world)) {
    return { ok: false, version: snap.version, commitId: snap.commitId, reason: 'VERSION_CONFLICT' };
  }
  const nextVersion = snap.version + 1;
  const commitId = nextCommitId();
  const nextWorld: WorldHistory = {
    ...world,
    storageVersion: nextVersion,
    storageCommitId: commitId,
  };
  try {
    writeRawStrict(
      WORLD_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 2,
        version: nextVersion,
        commitId,
        hasActiveRun: false,
        activeRunId: null,
        activeRunGeneration: null,
        world: nextWorld,
      } satisfies PersistedWorldEnvelope)
    );
    return { ok: true, version: nextVersion, commitId };
  } catch {
    return {
      ok: false,
      version: snap.version,
      commitId: snap.commitId,
      reason: 'WRITE_FAILED',
      failedTarget: 'world',
    };
  }
}

export function saveActiveRun(state: GameState): PersistResult {
  const snap = loadStorageSnapshot();
  if (snap.status === 'READ_FAILED' || snap.status === 'STORAGE_UNAVAILABLE') {
    return { ok: false, version: snap.version, commitId: snap.commitId, reason: snap.status };
  }
  return commitRunAndWorldCore(state, snap.world);
}

export function clearActiveRun(): PersistResult {
  const snap = loadStorageSnapshot();
  if (snap.status === 'READ_FAILED' || snap.status === 'STORAGE_UNAVAILABLE') {
    return { ok: false, version: snap.version, commitId: snap.commitId, reason: snap.status };
  }
  if (snap.status !== 'EMPTY' && snap.status !== 'OK') {
    return { ok: false, version: snap.version, commitId: snap.commitId, reason: 'CORRUPTED_STORAGE' };
  }
  if (!snap.hasActiveRunFlag) {
    return { ok: true, version: snap.version, commitId: snap.commitId };
  }
  const nextVersion = snap.version + 1;
  const commitId = nextCommitId();
  const nextWorld: WorldHistory = {
    ...snap.world,
    storageVersion: nextVersion,
    storageCommitId: commitId,
  };
  try {
    writeRawStrict(
      WORLD_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 2,
        version: nextVersion,
        commitId,
        hasActiveRun: false,
        activeRunId: null,
        activeRunGeneration: null,
        world: nextWorld,
      } satisfies PersistedWorldEnvelope)
    );
  } catch {
    return {
      ok: false,
      version: snap.version,
      commitId: snap.commitId,
      reason: 'WRITE_FAILED',
      failedTarget: 'world',
    };
  }
  const postRead = readRawStrict(WORLD_STORAGE_KEY);
  if (postRead.ok && postRead.value !== null) {
    const pw = parseWorldRaw(postRead.value);
    if (pw.envelope?.commitId === commitId) {
      try {
        removeRawStrict(RUN_STORAGE_KEY);
      } catch {
        // 忽略清理失败
      }
    }
  }
  return { ok: true, version: nextVersion, commitId };
}
