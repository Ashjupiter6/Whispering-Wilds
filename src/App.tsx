import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Send, Loader2, Lock, Sparkles, CheckSquare, Compass, AlertTriangle, RefreshCw } from 'lucide-react';
import { wildsAudio } from './game/audio.ts';
import { RESOURCE_CONFIG } from './game/config.ts';
import { GAME_EVENTS_MAP } from './game/data/events.ts';
import { MAP_NODES } from './game/data/map.ts';
import { NPCS_CATALOG, resolveNpcDisplayName } from './game/data/npcs.ts';
import { CHARACTER_ORIGINS, pickOriginForGeneration } from './game/data/origins.ts';
import {
  resolveImproviseResponse,
  applyCoatingToWeapon,
  attemptCombatRetreat,
  attemptCraftRecipe,
  buyFromTradeSessionWithWorld,
  castExplorationSpell,
  checkCombatContinuation,
  closeTradeSession,
  cookFoodWithMethod,
  createNewRun,
  discardInventoryItem,
  dismissCompanion,
  enhanceWeaponWithStone,
  equipWeapon,
  investigateCurrentNode,
  moveToMapNode,
  performCombatAttack,
  performCombatSpell,
  persistRunAndWorldAsync,
  repairWeaponWithWhetstone,
  resolveEventChoice,
  restAtCurrentNode,
  sellItemToTradeSession,
  useSupplyItem,
} from './game/engine.ts';
import { getVisibleEventChoices } from './game/events/conditions.ts';
import { getUiCopy } from './game/i18n.ts';
import { MAX_IMPROVISE_CHARS } from './game/sharedCatalog.ts';
import {
  subscribeStorageSnapshots,
  canRecoverIntoWorld,
  loadStorageSnapshot,
  loadStorageSnapshotAsync,
  loadPendingDeath,
  stagePendingDeath,
  resetWorldHistoryAsync,
  type CommitOptions,
  type StorageFailureReason,
  type StorageSnapshot,
} from './game/storage.ts';
import type { GameState, ItemId, Language, SpellId, WorldHistory } from './game/types.ts';
import { CharacterTab } from './components/CharacterTab.tsx';
import { CombatPanel } from './components/CombatPanel.tsx';
import { EndChronicleCard } from './components/EndChronicleCard.tsx';
import { HudAndMemory, type ActiveTab } from './components/HudAndMemory.tsx';
import { InventoryTab } from './components/InventoryTab.tsx';
import { RichProse, SceneArtwork } from './components/SceneArtwork.tsx';
import { TitleCard } from './components/TitleCard.tsx';
import { TradePanel } from './components/TradePanel.tsx';
import { WildsMap } from './components/WildsMap.tsx';

interface PublicStats {
  expeditionsStarted: number;
  survivorsEvacuated: number;
}

interface PendingTerminalCommit {
  state: GameState;
  world: WorldHistory;
  reason?: StorageFailureReason;
}

function formatFailureMessage(reason: StorageFailureReason | undefined, lang: Language): string {
  if (lang === 'zh') {
    switch (reason) {
      case 'VERSION_CONFLICT':
        return '存档版本冲突：检测到其他标签页已推进或结束了进度，已阻止过期写入并同步最新状态。';
      case 'LOCK_UNAVAILABLE':
        return '当前浏览器不支持跨标签页互斥锁（Web Locks），为避免并发破坏存档已拒绝写入。';
      case 'STORAGE_UNAVAILABLE':
        return '浏览器本地存储不可用，进度无法持久化。刷新页面将丢失未保存进度。';
      case 'READ_FAILED':
        return '读取本地存档失败，为保护已有数据未执行覆盖。请重试读取。';
      case 'CORRUPTED_STORAGE':
        return '存档数据结构异常或双端不匹配，请先在标题页检查或恢复存档。';
      case 'VERIFY_UNCERTAIN':
        return '写入后读回核验异常，结果待确认。请刷新或重试以核对最新存档。';
      default:
        return '存档写入失败，已保留上一份有效存档。当前未保存的变更在刷新后可能丢失。';
    }
  }
  switch (reason) {
    case 'VERSION_CONFLICT':
      return 'Save conflict: another tab updated the world. Synced latest snapshot.';
    case 'LOCK_UNAVAILABLE':
      return 'Cross-tab lock (Web Locks) is unavailable; write blocked to protect save integrity.';
    case 'STORAGE_UNAVAILABLE':
      return 'Local storage is unavailable; progress cannot be persisted.';
    case 'READ_FAILED':
      return 'Failed to read saved data; write aborted to avoid overwriting history.';
    case 'CORRUPTED_STORAGE':
      return 'Save integrity check failed; recover or rebuild from the title screen.';
    case 'VERIFY_UNCERTAIN':
      return 'Post-write verification failed; please retry or reload.';
    default:
      return 'Save write failed; previous consistent snapshot was preserved.';
  }
}

export default function App() {
  const [lang, setLang] = useState<Language>('zh');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('story');

  const [initialSnap] = useState<StorageSnapshot>(() => loadStorageSnapshot());
  const [initialDeath] = useState(() => loadPendingDeath(initialSnap));
  const [snapshot, setSnapshot] = useState<StorageSnapshot>(initialSnap);
  const [world, setWorld] = useState<WorldHistory>(initialDeath?.world ?? initialSnap.world);
  const [savedRunPreview, setSavedRunPreview] = useState<GameState | null>(initialSnap.activeRun);

  const [originIndex, setOriginIndex] = useState<number>(() =>
    Math.max(0, (initialSnap.world.generation - 1) % CHARACTER_ORIGINS.length)
  );
  const previewOrigin = CHARACTER_ORIGINS[originIndex % CHARACTER_ORIGINS.length];

  const [state, setState] = useState<GameState>(() =>
    initialDeath?.state ?? createNewRun(initialSnap.world, previewOrigin.id, 'TITLE')
  );

  // 行动、持久化与待提交终局状态
  const [improviseInput, setImproviseInput] = useState('');
  const [isComposing, setIsComposing] = useState(false);
  const [isActing, setIsActing] = useState(false);
  const [actionToast, setActionToast] = useState<string | null>(() => {
    if (initialSnap.status === 'READ_FAILED' || initialSnap.status === 'STORAGE_UNAVAILABLE') {
      return formatFailureMessage(initialSnap.status, 'zh');
    }
    return null;
  });
  const [mapOutcome, setMapOutcome] = useState<GameState['lastOutcome']>(null);
  const [pendingTerminal, setPendingTerminal] = useState<PendingTerminalCommit | null>(initialDeath);

  const [chronicleLoading, setChronicleLoading] = useState(false);
  const [chronicleError, setChronicleError] = useState<string | null>(null);
  const [hitShakeKey, setHitShakeKey] = useState(0);
  const [memoryPulse, setMemoryPulse] = useState(false);

  const [publicStats, setPublicStats] = useState<PublicStats | null>(null);
  const evacuationReportedRef = useRef(false);

  // 并发与异步响应归属防护
  const isPersistingRef = useRef(false);
  const chronicleReqSeqRef = useRef(0);
  const latestSessionRef = useRef({
    phase: state.phase,
    runId: state.runId,
    generation: state.generation,
    version: state.storageVersion ?? 0,
    commitId: state.storageCommitId ?? null,
  });

  latestSessionRef.current = {
    phase: state.phase,
    runId: state.runId,
    generation: state.generation,
    version: state.storageVersion ?? 0,
    commitId: state.storageCommitId ?? null,
  };

  const copy = getUiCopy(lang);
  const currentEvent = GAME_EVENTS_MAP[state.currentEventId] ?? GAME_EVENTS_MAP.main_camp_departure;
  const isLowSanity = state.phase === 'PLAYING' && state.sanity < RESOURCE_CONFIG.lowSanityThreshold;

  useEffect(() => {
    wildsAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  const invalidatePendingChronicle = useCallback(() => {
    chronicleReqSeqRef.current += 1;
    setChronicleLoading(false);
    setChronicleError(null);
  }, []);

  /**
   * 整体同步来自单一快照（绝不出现旧角色 + 新世界混合快照）
   */
  const applyLoadedSnapshot = useCallback(
    (snap: StorageSnapshot, toastMessage?: string) => {
      invalidatePendingChronicle();
      const death = loadPendingDeath(snap);
      if (death) {
        setSnapshot(snap);
        setPendingTerminal(death);
        setState(death.state);
        setWorld(death.world);
        return;
      }
      setPendingTerminal(null);
      setSnapshot(snap);
      setWorld(snap.world);
      setSavedRunPreview(snap.status === 'OK' ? snap.activeRun : null);

      setState((prev) => {
        if (prev.phase === 'TITLE') {
          return createNewRun(snap.world, previewOrigin.id, 'TITLE');
        }
        if (snap.status === 'OK' && snap.activeRun) {
          return snap.activeRun;
        }
        return createNewRun(snap.world, undefined, 'TITLE');
      });

      if (toastMessage) {
        setActionToast(toastMessage);
      } else if (snap.status !== 'OK' && snap.status !== 'EMPTY') {
        setActionToast(
          formatFailureMessage(
            snap.status === 'CORRUPTED' || snap.status === 'MIGRATION_WARNING'
              ? 'CORRUPTED_STORAGE'
              : snap.status,
            lang
          )
        );
      }
    },
    [invalidatePendingChronicle, lang, previewOrigin.id]
  );

  // 多标签页 localStorage 同步监听：仅在已提交世界版本/commitId 真实变化时整体刷新
  useEffect(() => {
    return subscribeStorageSnapshots((snap) => {
      if (isPersistingRef.current) return;
      const local = latestSessionRef.current;

      // 忽略他页 Phase 1 prepare RUN 但尚未提交 WORLD 的中间状态
      if (
        snap.status === 'OK' &&
        snap.version === local.version &&
        snap.commitId === local.commitId
      ) {
        return;
      }

      if (snap.status !== 'OK' && snap.status !== 'EMPTY') {
        applyLoadedSnapshot(snap);
        return;
      }

      if (local.phase === 'TITLE') {
        setActionToast(null);
        setSnapshot(snap);
        setWorld(snap.world);
        setSavedRunPreview(snap.activeRun);
        setState(createNewRun(snap.world, previewOrigin.id, 'TITLE'));
        return;
      }

      applyLoadedSnapshot(
        snap,
        lang === 'zh'
          ? '检测到其他标签页已更新存档或完成终局结算，已同步最新一致状态。'
          : 'Synced latest committed snapshot updated in another tab.'
      );
    });
  }, [applyLoadedSnapshot, lang, previewOrigin.id]);

  useEffect(() => {
    let active = true;
    fetch('/api/stats')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: PublicStats | null) => {
        if (active && d && typeof d.expeditionsStarted === 'number') {
          setPublicStats(d);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const lastStartStatReportAtRef = useRef(0);
  const statBackoffUntilRef = useRef(0);

  const reportPublicStat = useCallback((event: 'start' | 'evacuate') => {
    const now = Date.now();
    if (now < statBackoffUntilRef.current) return;
    if (event === 'start' && now - lastStartStatReportAtRef.current < 5_000) return;
    if (event === 'start') lastStartStatReportAtRef.current = now;
    fetch('/api/stats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event }),
    })
      .then((r) => {
        if (r.status === 429) {
          statBackoffUntilRef.current = Date.now() + 60_000;
          return null;
        }
        return r.ok ? r.json() : null;
      })
      .then((d: (PublicStats & { rateLimited?: boolean }) | null) => {
        if (d?.rateLimited) {
          statBackoffUntilRef.current = Date.now() + 60_000;
        }
        if (d && typeof d.expeditionsStarted === 'number') setPublicStats(d);
      })
      .catch(() => {});
  }, []);

  const fetchChronicle = useCallback(
    async (targetState: GameState, targetLang: Language) => {
      const reqSeq = ++chronicleReqSeqRef.current;
      const expectedRunId = targetState.runId;
      const expectedGen = targetState.generation;
      const expectedPhase = targetState.phase;

      setChronicleLoading(true);
      setChronicleError(null);
      try {
        const res = await fetch('/api/chronicle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ending: targetState.ending,
            turns: targetState.turn,
            gold: targetState.gold,
            generation: targetState.generation,
            originName: targetState.origin.name[targetLang],
            nodeName: MAP_NODES[targetState.currentNodeId]?.name[targetLang] ?? targetState.currentNodeId,
            deeds: targetState.worldMemory.map((m) => m.label[targetLang]),
            lang: targetLang,
          }),
        });
        const data = (await res.json()) as { chronicle?: string };
        const cur = latestSessionRef.current;
        if (
          chronicleReqSeqRef.current !== reqSeq ||
          cur.runId !== expectedRunId ||
          cur.generation !== expectedGen ||
          cur.phase !== expectedPhase
        ) {
          return;
        }
        setState((prev) => {
          if (
            prev.runId !== expectedRunId ||
            prev.generation !== expectedGen ||
            prev.phase !== expectedPhase
          ) {
            return prev;
          }
          return { ...prev, chronicle: data.chronicle ?? null };
        });
      } catch (err) {
        const cur = latestSessionRef.current;
        if (
          chronicleReqSeqRef.current !== reqSeq ||
          cur.runId !== expectedRunId ||
          cur.generation !== expectedGen ||
          cur.phase !== expectedPhase
        ) {
          return;
        }
        setChronicleError(err instanceof Error ? err.message : copy.improviseError);
      } finally {
        if (chronicleReqSeqRef.current === reqSeq) {
          setChronicleLoading(false);
        }
      }
    },
    [copy.improviseError]
  );

  useEffect(() => {
    if (
      (state.phase === 'VICTORY' || state.phase === 'GAME_OVER') &&
      pendingTerminal === null &&
      !state.chronicle &&
      !chronicleLoading &&
      !chronicleError
    ) {
      if (state.phase === 'VICTORY') {
        wildsAudio.playVictory();
        if (!evacuationReportedRef.current) {
          evacuationReportedRef.current = true;
          reportPublicStat('evacuate');
        }
      } else {
        wildsAudio.playGameOver();
      }
      fetchChronicle(state, lang);
    }
  }, [state, pendingTerminal, chronicleLoading, chronicleError, fetchChronicle, lang, reportPublicStat]);

  const triggerFeedback = useCallback((next: GameState) => {
    if (next.lastOutcome?.wasDamage) {
      wildsAudio.playDamage();
      setHitShakeKey((k) => k + 1);
    } else if (next.lastOutcome?.worldRemembered) {
      wildsAudio.playMemoryEcho();
    } else {
      wildsAudio.playStep();
    }
    if (next.lastOutcome?.worldRemembered || next.lastHighlightedFlag) {
      setMemoryPulse(true);
      window.setTimeout(() => setMemoryPulse(false), 1800);
    }
  }, []);

  /**
   * 统一异步持锁提交会话：
   * - 提交成功才更新 React 界面状态并触发反馈
   * - 版本冲突自动整体同步最新快照并中止旧操作
   * - 终局写入失败保留 pendingTerminal 允许安全重试同一次结算
   */
  const commitSessionAsync = useCallback(
    async (
      nextState: GameState,
      nextWorld: WorldHistory,
      options?: CommitOptions
    ): Promise<boolean> => {
      if (isPersistingRef.current) return false;
      isPersistingRef.current = true;
      setIsActing(true);

      try {
        if (nextState.phase === 'GAME_OVER') stagePendingDeath({ state: nextState, world: nextWorld });
        const res = await persistRunAndWorldAsync(nextState, nextWorld, options);
        if (!res.ok) {
          const latestSnap = res.latestSnapshot ?? loadStorageSnapshot();
          if (res.reason === 'VERSION_CONFLICT') {
            applyLoadedSnapshot(latestSnap, formatFailureMessage(res.reason, lang));
            return false;
          }
          setSnapshot(latestSnap);
          const msg = formatFailureMessage(res.reason, lang);
          setActionToast(msg);
          if (nextState.phase === 'GAME_OVER' || nextState.phase === 'VICTORY') {
            setPendingTerminal({ state: nextState, world: nextWorld, reason: res.reason });
            if (nextState.phase === 'GAME_OVER') {
              setState(nextState);
              setWorld(nextWorld);
            }
          }
          return false;
        }

        if (nextState.phase === 'GAME_OVER') stagePendingDeath(null);
        setPendingTerminal(null);
        setActionToast(null);
        const committedSnap = res.latestSnapshot ?? loadStorageSnapshot();
        const committedWorld: WorldHistory = {
          ...nextWorld,
          storageVersion: res.version,
          storageCommitId: res.commitId ?? undefined,
        };
        const committedState: GameState = {
          ...nextState,
          // 重开时存档层会签发新的 runId，下一次领奖必须使用提交后的身份。
          runId: committedSnap.activeRunId ?? nextState.runId,
          storageVersion: res.version,
          storageCommitId: res.commitId ?? undefined,
        };

        setSnapshot(committedSnap);
        setWorld(committedWorld);
        setState(committedState);
        setSavedRunPreview(committedState.phase === 'PLAYING' ? committedState : null);
        return true;
      } finally {
        isPersistingRef.current = false;
        setIsActing(false);
      }
    },
    [applyLoadedSnapshot, lang]
  );

  // 继续游戏和跨标签页同步载入旧档后，在开放操作前统一检查战斗及野外困局。
  useLayoutEffect(() => {
    if (state.phase !== 'PLAYING' || pendingTerminal || isActing) return;
    const checked = checkCombatContinuation(state, world);
    if (checked.state.phase === 'GAME_OVER') void commitSessionAsync(checked.state, checked.world);
  }, [state, world, pendingTerminal, isActing, commitSessionAsync]);

  const applyEngineResult = useCallback(
    async (res: { state: GameState; world?: WorldHistory; error?: { zh: string; en: string } }) => {
      if (pendingTerminal) {
        setActionToast(
          lang === 'zh' ? '请先完成或重试当前的终局保存。' : 'Resolve pending terminal save first.'
        );
        return false;
      }
      if (res.error) {
        setActionToast(res.error[lang]);
        return false;
      }
      // 只返回角色的装备、丢弃等操作也可能用掉最后一条出路，须与终局一次提交。
      const next = checkCombatContinuation(res.state, res.world ?? world);
      const ok = await commitSessionAsync(next.state, next.world);
      if (ok) {
        triggerFeedback(next.state);
      }
      return ok;
    },
    [commitSessionAsync, lang, pendingTerminal, triggerFeedback, world]
  );

  const commitCharacterChange = useCallback(async (next: GameState) => {
    const checked = checkCombatContinuation(next, world);
    const ok = await commitSessionAsync(checked.state, checked.world);
    return ok && checked.state.phase === 'PLAYING';
  }, [commitSessionAsync, world]);

  const handleStartNew = useCallback(async () => {
    if (isPersistingRef.current || pendingTerminal) return;
    invalidatePendingChronicle();
    evacuationReportedRef.current = false;
    setActionToast(null);
    setImproviseInput('');
    setActiveTab('story');

    const latestSnap = await loadStorageSnapshotAsync();
    if (latestSnap.status !== 'OK' && latestSnap.status !== 'EMPTY') {
      applyLoadedSnapshot(latestSnap);
      return;
    }

    // 游戏内点击“重开”前若另一标签页已更新或切换了进度，先拦截并同步最新状态
    if (state.phase === 'PLAYING') {
      const localVer = state.storageVersion ?? 0;
      const localCommit = state.storageCommitId ?? null;
      if (latestSnap.version !== localVer || (localCommit && latestSnap.commitId !== localCommit)) {
        applyLoadedSnapshot(latestSnap, formatFailureMessage('VERSION_CONFLICT', lang));
        return;
      }
    }

    const chosenOrigin =
      state.phase === 'TITLE'
        ? previewOrigin
        : pickOriginForGeneration(latestSnap.world.generation);
    const fresh = createNewRun(latestSnap.world, chosenOrigin.id, 'PLAYING');

    const options: CommitOptions = latestSnap.hasActiveRunFlag
      ? { mode: 'RESTART', expectedReplacedRunId: latestSnap.activeRunId }
      : { mode: 'NORMAL' };

    const ok = await commitSessionAsync(fresh, latestSnap.world, options);
    if (ok) {
      wildsAudio.playStep();
      reportPublicStat('start');
    }
  }, [
    applyLoadedSnapshot,
    commitSessionAsync,
    invalidatePendingChronicle,
    lang,
    pendingTerminal,
    previewOrigin,
    reportPublicStat,
    state.phase,
    state.storageCommitId,
    state.storageVersion,
  ]);

  /** 结局后点击「继承世界历史·第 N 代启程」先回到标题页预览并允许切换出身，再开启新周目（不破坏跨代遗产） */
  const handleReturnToTitleAfterEnding = useCallback(async () => {
    if (isPersistingRef.current || pendingTerminal) return;
    invalidatePendingChronicle();
    wildsAudio.playClick();
    evacuationReportedRef.current = false;
    setActionToast(null);
    setMapOutcome(null);
    setActiveTab('story');
    const latestSnap = await loadStorageSnapshotAsync();
    setSnapshot(latestSnap);
    setWorld(latestSnap.world);
    setSavedRunPreview(latestSnap.status === 'OK' ? latestSnap.activeRun : null);
    const suggestedOrigin = pickOriginForGeneration(latestSnap.world.generation);
    const nextIdx = Math.max(0, CHARACTER_ORIGINS.findIndex((o) => o.id === suggestedOrigin.id));
    setOriginIndex(nextIdx);
    setState(createNewRun(latestSnap.world, CHARACTER_ORIGINS[nextIdx].id, 'TITLE'));
  }, [invalidatePendingChronicle, pendingTerminal]);

  const handleResume = useCallback(async () => {
    if (isPersistingRef.current) return;
    invalidatePendingChronicle();
    const latestSnap = await loadStorageSnapshotAsync();
    setSnapshot(latestSnap);
    setWorld(latestSnap.world);
    setSavedRunPreview(latestSnap.status === 'OK' ? latestSnap.activeRun : null);

    if (latestSnap.status !== 'OK' || loadPendingDeath(latestSnap)) {
      applyLoadedSnapshot(latestSnap);
      return;
    }
    if (!latestSnap.activeRun) {
      setActionToast(
        lang === 'zh'
          ? '该角色已结束或在其他标签页完成结算，请以新身份开启下一代远征。'
          : 'No active run available; start a new generation.'
      );
      return;
    }
    wildsAudio.playClick();
    evacuationReportedRef.current = false;
    setActionToast(null);
    setActiveTab('story');
    setState({ ...latestSnap.activeRun, phase: 'PLAYING' });
  }, [applyLoadedSnapshot, invalidatePendingChronicle, lang]);

  const handleResetWorld = useCallback(async () => {
    if (isPersistingRef.current) return;
    isPersistingRef.current = true;
    setIsActing(true);
    try {
      const latestSnap = await loadStorageSnapshotAsync();
      const res = await resetWorldHistoryAsync({
        expectedVersion: latestSnap.version,
        expectedCommitId: latestSnap.commitId,
      });
      if (!res.ok || !res.world) {
        if (res.reason === 'VERSION_CONFLICT' && res.latestSnapshot) {
          applyLoadedSnapshot(res.latestSnapshot, formatFailureMessage('VERSION_CONFLICT', lang));
        } else {
          setActionToast(formatFailureMessage(res.reason, lang));
        }
        return;
      }
      invalidatePendingChronicle();
      setPendingTerminal(null);
      setActionToast(null);
      const refreshed = loadStorageSnapshot();
      setSnapshot(refreshed);
      setWorld(res.world);
      setSavedRunPreview(null);
      setOriginIndex(0);
      setState(createNewRun(res.world, CHARACTER_ORIGINS[0].id, 'TITLE'));
    } finally {
      isPersistingRef.current = false;
      setIsActing(false);
    }
  }, [applyLoadedSnapshot, invalidatePendingChronicle, lang]);

  const handleRetryLoad = useCallback(async () => {
    if (isPersistingRef.current) return;
    const snap = await loadStorageSnapshotAsync();
    applyLoadedSnapshot(
      snap,
      snap.status === 'OK' || snap.status === 'EMPTY'
        ? lang === 'zh'
          ? '已重新读取最新存档。'
          : 'Reloaded storage snapshot.'
        : undefined
    );
  }, [applyLoadedSnapshot, lang]);

  const handleRecoverNewRun = useCallback(async () => {
    if (isPersistingRef.current || !canRecoverIntoWorld(snapshot)) return;
    invalidatePendingChronicle();
    // 传递玩家确认的世界。存档层在排他锁内复核双键原文，不能改用他页的新快照。
    const fresh = createNewRun(snapshot.world, previewOrigin.id, 'PLAYING');
    const ok = await commitSessionAsync(fresh, snapshot.world, { mode: 'RECOVER_NEW_RUN' });
    if (ok) {
      setActiveTab('story');
      wildsAudio.playStep();
      reportPublicStat('start');
    }
  }, [commitSessionAsync, invalidatePendingChronicle, previewOrigin.id, reportPublicStat, snapshot]);

  const handleForceRebuildWorld = useCallback(async () => {
    if (isPersistingRef.current) return;
    isPersistingRef.current = true;
    setIsActing(true);
    try {
      const res = await resetWorldHistoryAsync({ forceRebuild: true, confirmedSnapshot: snapshot });
      if (!res.ok || !res.world) {
        applyLoadedSnapshot(res.latestSnapshot ?? loadStorageSnapshot(), formatFailureMessage(res.reason, lang));
        return;
      }
      invalidatePendingChronicle();
      setPendingTerminal(null);
      setActionToast(
        lang === 'zh' ? '已确认清空并重建全新第 1 代世界。' : 'World rebuilt cleanly at Generation 1.'
      );
      const refreshed = loadStorageSnapshot();
      setSnapshot(refreshed);
      setWorld(res.world);
      setSavedRunPreview(null);
      setOriginIndex(0);
      setState(createNewRun(res.world, CHARACTER_ORIGINS[0].id, 'TITLE'));
    } finally {
      isPersistingRef.current = false;
      setIsActing(false);
    }
  }, [applyLoadedSnapshot, invalidatePendingChronicle, lang, snapshot]);

  const handleRetryPendingTerminal = useCallback(async () => {
    if (!pendingTerminal || isPersistingRef.current) return;
    await commitSessionAsync(pendingTerminal.state, pendingTerminal.world);
  }, [commitSessionAsync, pendingTerminal]);

  const handleAbandonPendingTerminal = useCallback(async () => {
    if (pendingTerminal?.state.phase === 'GAME_OVER') return;
    const snap = await loadStorageSnapshotAsync();
    applyLoadedSnapshot(
      snap,
      lang === 'zh' ? '已放弃未持久化的终局结果并恢复上次有效存档。' : 'Reloaded last saved state.'
    );
  }, [applyLoadedSnapshot, lang, pendingTerminal]);

  const handleChoiceSelect = useCallback(
    async (choiceId: string) => {
      if (isActing || state.phase !== 'PLAYING' || pendingTerminal) return;
      const res = resolveEventChoice(state, world, choiceId);
      await applyEngineResult(res);
    },
    [applyEngineResult, isActing, pendingTerminal, state, world]
  );

  const handleMoveNode = useCallback(
    async (nodeId: string) => {
      if (isActing || state.phase !== 'PLAYING' || pendingTerminal) return;
      const res = moveToMapNode(state, world, nodeId);
      const ok = await applyEngineResult(res);
      if (ok) setActiveTab('story');
    },
    [applyEngineResult, isActing, pendingTerminal, state, world]
  );

  const handleInvestigate = useCallback(async () => {
    if (isActing || state.phase !== 'PLAYING' || pendingTerminal) return;
    const res = investigateCurrentNode(state, world);
    const ok = await applyEngineResult(res);
    if (ok && res.state.phase === 'PLAYING' && res.state.lastOutcome) {
      setMapOutcome(res.state.lastOutcome);
    }
  }, [applyEngineResult, isActing, pendingTerminal, state, world]);

  const handleRest = useCallback(async () => {
    if (isActing || state.phase !== 'PLAYING' || pendingTerminal) return;
    const res = restAtCurrentNode(state, world);
    const ok = await applyEngineResult(res);
    if (ok && res.state.phase === 'PLAYING' && res.state.lastOutcome) {
      setMapOutcome(res.state.lastOutcome);
    }
  }, [applyEngineResult, isActing, pendingTerminal, state, world]);

  const handleUseItem = useCallback(
    async (instanceId: string) => {
      if (isActing || state.phase !== 'PLAYING' || pendingTerminal) return;
      const res = useSupplyItem(state, world, instanceId);
      const ok = await applyEngineResult(res);
      if (ok && res.state.phase === 'PLAYING') wildsAudio.playHeal();
    },
    [applyEngineResult, isActing, pendingTerminal, state, world]
  );

  const handleCook = useCallback(
    async (recipeId: string, method: 'torch' | 'stamina') => {
      if (isActing || state.phase !== 'PLAYING' || pendingTerminal) return;
      const res = cookFoodWithMethod(state, world, recipeId, method);
      const ok = await applyEngineResult(res);
      if (ok && res.state.phase === 'PLAYING') wildsAudio.playCraft();
    },
    [applyEngineResult, isActing, pendingTerminal, state, world]
  );

  const handleCraft = useCallback(
    async (recipeId: string) => {
      if (isActing || state.phase !== 'PLAYING' || pendingTerminal) return;
      const res = attemptCraftRecipe(state, world, recipeId);
      const ok = await applyEngineResult(res);
      if (ok && res.state.phase === 'PLAYING') wildsAudio.playCraft();
    },
    [applyEngineResult, isActing, pendingTerminal, state, world]
  );

  const handleCombatAttack = useCallback(async () => {
    if (isActing || !state.combat || pendingTerminal) return;
    const res = performCombatAttack(state, world);
    await applyEngineResult(res);
  }, [applyEngineResult, isActing, pendingTerminal, state, world]);

  const handleCombatSpell = useCallback(
    async (spellId: SpellId) => {
      if (isActing || !state.combat || pendingTerminal) return;
      const res = performCombatSpell(state, world, spellId);
      await applyEngineResult(res);
    },
    [applyEngineResult, isActing, pendingTerminal, state, world]
  );

  const handleCombatRetreat = useCallback(async () => {
    if (isActing || !state.combat || pendingTerminal) return;
    const res = attemptCombatRetreat(state, world);
    await applyEngineResult(res);
  }, [applyEngineResult, isActing, pendingTerminal, state, world]);

  const handleImproviseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isComposing || isActing || state.phase !== 'PLAYING' || state.combat || pendingTerminal) {
      return;
    }
    const trimmed = improviseInput.trim();
    if (!trimmed || trimmed.length > MAX_IMPROVISE_CHARS) return;

    wildsAudio.playClick();
    setIsActing(true);
    setActionToast(null);
    const submitRunId = state.runId;
    const submitVer = state.storageVersion ?? 0;

    try {
      const res = await fetch('/api/improvise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: trimmed,
          eventTitle: currentEvent.title[lang],
          eventDescription: (
            currentEvent.renderDescription
              ? currentEvent.renderDescription(state, world)
              : currentEvent.description
          )[lang].replace(/\[\[|\]\]/g, ''),
          nodeName: MAP_NODES[state.currentNodeId]?.name[lang] ?? state.currentNodeId,
          originName: state.origin.name[lang],
          companionName: state.companion ? state.companion.name[lang] : '无',
          wildsCall: state.wildsCall,
          sanity: state.sanity,
          baseCombat: state.baseCombat,
          weather: state.weather,
          inventoryIds: Array.from(new Set(state.inventory.map((i) => i.itemId))),
          worldMemoryFlags: state.worldMemory.map((m) => m.flag),
          lang,
        }),
      });

      if (res.status === 429) {
        setActionToast(copy.rateLimitError);
        return;
      }
      if (!res.ok) {
        setActionToast(copy.improviseError);
        return;
      }

      const data: unknown = await res.json();
      const cur = latestSessionRef.current;
      if (cur.runId !== submitRunId || cur.version !== submitVer || cur.phase !== 'PLAYING') {
        setActionToast(formatFailureMessage('VERSION_CONFLICT', lang));
        return;
      }
      const applied = resolveImproviseResponse(state, world, trimmed, data);
      if (await applyEngineResult(applied)) setImproviseInput('');
    } catch {
      setActionToast(copy.improviseError);
    } finally {
      setIsActing(false);
    }
  };

  const npcMeta = currentEvent.npcId ? NPCS_CATALOG[currentEvent.npcId] : undefined;
  const npcDisplayName = currentEvent.npcId
    ? resolveNpcDisplayName(currentEvent.npcId, state)
    : null;

  const freezeActions = isActing || pendingTerminal !== null;

  return (
    <div className="flex min-h-dvh flex-col items-center justify-between px-3 py-4 sm:py-6">
      <main
        key={hitShakeKey > 0 ? `shake-${hitShakeKey}` : 'folio'}
        className={`parchment-sheet w-full max-w-[740px] overflow-hidden rounded-[6px] border border-[#241911]/30 ${
          isLowSanity ? 'parchment-sheet-low-sanity' : ''
        } ${hitShakeKey > 0 ? 'animate-hit-shake' : ''}`}
      >
        {state.phase === 'TITLE' ? (
          <TitleCard
            lang={lang}
            soundEnabled={soundEnabled}
            isBusy={isActing}
            snapshot={snapshot}
            hasSavedRun={savedRunPreview !== null}
            savedOriginName={savedRunPreview ? savedRunPreview.origin.name[lang] : null}
            savedTurn={savedRunPreview ? savedRunPreview.turn : null}
            previewOrigin={previewOrigin}
            world={world}
            notice={actionToast}
            onToggleLang={() => setLang((p) => (p === 'zh' ? 'en' : 'zh'))}
            onToggleSound={() => setSoundEnabled((s) => !s)}
            onRerollOrigin={() => setOriginIndex((i) => (i + 1) % CHARACTER_ORIGINS.length)}
            onStartNew={handleStartNew}
            onResume={handleResume}
            onResetWorld={handleResetWorld}
            onRetryLoad={handleRetryLoad}
            onRecoverNewRun={handleRecoverNewRun}
            onForceRebuildWorld={handleForceRebuildWorld}
          />
        ) : (
          <>
            <HudAndMemory
              lang={lang}
              soundEnabled={soundEnabled}
              activeTab={activeTab}
              state={state}
              worldRememberedPulse={memoryPulse}
              onSelectTab={(tab) => {
                wildsAudio.playClick();
                setActiveTab(tab);
              }}
              onToggleLang={() => setLang((p) => (p === 'zh' ? 'en' : 'zh'))}
              onToggleSound={() => setSoundEnabled((s) => !s)}
              onRestart={handleStartNew}
            />

            {actionToast && (
              <div
                role="alert"
                className="border-b border-[#8f2424]/25 bg-[#8f2424]/10 px-4 py-2 font-ledger text-xs text-[#7d1b1b]"
              >
                {actionToast}
              </div>
            )}

            {/* 待提交终局冻结横幅：阻止继续冒险并允许重试同一次结算 */}
            {pendingTerminal && (
              <div
                role="alert"
                className="flex flex-col gap-2 border-b border-[#8f2424]/45 bg-[#f7e7e4] px-4 py-3 text-xs text-[#5d1515]"
              >
                <div className="flex items-center gap-1.5 font-display text-sm font-bold">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    {lang === 'zh'
                      ? '终局结算尚未写入存档（冒险已暂停）'
                      : 'Terminal outcome pending persistence (actions paused)'}
                  </span>
                </div>
                <p className="leading-relaxed">
                  {pendingTerminal.state.phase === 'GAME_OVER'
                    ? lang === 'zh'
                      ? '角色已死亡。请保持本页打开并重试保存，避免丢失死亡记录与遗体。'
                      : 'This character has died. Keep this tab open and retry saving the death record.'
                    : lang === 'zh'
                    ? '本次终局未能持久化，刷新页面可能回到上一个已保存状态。请重试保存同一份终局结果，或重新加载已保存存档。'
                    : 'Refreshing now may revert to the previous saved state. Retry saving this terminal result or reload the last saved snapshot.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isActing}
                    onClick={handleRetryPendingTerminal}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-[3px] bg-[#8f2424] px-3 py-1 font-ledger text-[11px] font-semibold text-[#fdf8ec] hover:bg-[#731c1c]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{lang === 'zh' ? '重试保存终局' : 'Retry Terminal Save'}</span>
                  </button>
                  {pendingTerminal.state.phase !== 'GAME_OVER' && <button
                    type="button"
                    disabled={isActing}
                    onClick={handleAbandonPendingTerminal}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-[3px] border border-[#241911]/25 bg-[#f8f0dc] px-3 py-1 font-ledger text-[11px] font-semibold text-[#241911] hover:bg-[#ebdec0]"
                  >
                    <span>{lang === 'zh' ? '重新读取上次有效存档' : 'Reload Last Valid Save'}</span>
                  </button>}
                </div>
              </div>
            )}

            {state.phase === 'VICTORY' || state.phase === 'GAME_OVER' ? (
              <EndChronicleCard
                lang={lang}
                state={state}
                world={world}
                chronicleLoading={chronicleLoading}
                chronicleError={chronicleError}
                onRetryChronicle={() => fetchChronicle(state, lang)}
                onPlayAgain={handleReturnToTitleAfterEnding}
              />
            ) : activeTab === 'map' ? (
              <WildsMap
                lang={lang}
                state={state}
                world={world}
                isBusy={freezeActions || state.combat !== null}
                mapOutcome={mapOutcome}
                onDismissOutcome={() => setMapOutcome(null)}
                onMoveNode={(targetId) => {
                  setMapOutcome(null);
                  void handleMoveNode(targetId);
                }}
                onInvestigate={handleInvestigate}
                onRest={handleRest}
              />
            ) : activeTab === 'inventory' ? (
              <InventoryTab
                lang={lang}
                state={state}
                onUseItem={handleUseItem}
                onEquipWeapon={(id) => {
                  if (!freezeActions) commitCharacterChange(equipWeapon(state, id));
                }}
                onRepairWeapon={(id) => {
                  if (!freezeActions) applyEngineResult(repairWeaponWithWhetstone(state, id));
                }}
                onEnhanceWeapon={(id) => {
                  if (!freezeActions) applyEngineResult(enhanceWeaponWithStone(state, id));
                }}
                onCoatWeapon={(id) => {
                  if (!freezeActions) applyEngineResult(applyCoatingToWeapon(state, id));
                }}
                onDiscardItem={(id) => {
                  if (!freezeActions) commitCharacterChange(discardInventoryItem(state, id));
                }}
                onCook={handleCook}
                onCraft={handleCraft}
              />
            ) : activeTab === 'character' ? (
              <CharacterTab
                lang={lang}
                state={state}
                world={world}
                onDismissCompanion={() => {
                  if (!freezeActions) commitCharacterChange(dismissCompanion(state));
                }}
                onCastExplorationSpell={(spellId) => {
                  if (!freezeActions) {
                    const res = castExplorationSpell(state, world, spellId);
                    void applyEngineResult(res);
                  }
                }}
              />
            ) : (
              <div className="flex flex-col gap-3.5 px-4 py-4">
                {state.lastOutcome && (
                  <section
                    key={state.lastOutcome.turnStamp}
                    className="animate-card-reveal rounded-[4px] border border-[#241911]/15 bg-[#ebe0c5]/80 px-3.5 py-2.5"
                    aria-live="polite"
                  >
                    <p className="text-[13.5px] leading-relaxed text-[#35261a]">
                      <RichProse text={state.lastOutcome.narrative[lang]} />
                    </p>
                    {state.lastOutcome.badges.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {state.lastOutcome.badges.map((badge, i) => (
                          <span
                            key={`${badge.kind}-${i}`}
                            className={`rounded-[2px] border px-1.5 py-0.5 font-ledger text-[10.5px] font-semibold ${
                              badge.tone === 'positive'
                                ? 'border-[#285935]/30 bg-[#285935]/10 text-[#1f4a2a]'
                                : badge.tone === 'negative'
                                  ? 'border-[#8f2424]/35 bg-[#8f2424]/10 text-[#851d1d]'
                                  : badge.tone === 'amber'
                                    ? 'border-[#a85412]/35 bg-[#a85412]/12 text-[#853e0a]'
                                    : 'border-[#241911]/18 bg-[#f4ead2] text-[#4d3b2b]'
                            }`}
                          >
                            {badge.label[lang]}
                          </span>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {state.combat ? (
                  <CombatPanel
                    lang={lang}
                    state={state}
                    isBusy={freezeActions}
                    onPhysicalAttack={handleCombatAttack}
                    onCastSpell={handleCombatSpell}
                    onRetreat={handleCombatRetreat}
                    onOpenInventory={() => setActiveTab('inventory')}
                  />
                ) : state.trade ? (
                  <TradePanel
                    lang={lang}
                    state={state}
                    world={world}
                    onBuy={(itemId: ItemId) => {
                      if (!freezeActions) applyEngineResult(buyFromTradeSessionWithWorld(state, world, itemId));
                    }}
                    onSell={(instanceId: string) => {
                      if (!freezeActions) commitCharacterChange(sellItemToTradeSession(state, instanceId, world));
                    }}
                    onClose={() => {
                      if (!freezeActions) commitCharacterChange(closeTradeSession(state));
                    }}
                  />
                ) : (
                  <article className="animate-card-reveal flex flex-col gap-3">
                    {npcMeta ? (
                      <div className="flex items-start gap-3.5 rounded-[4px] border border-[#241911]/15 bg-[#efe4ca]/75 p-3">
                        <SceneArtwork artKey={npcMeta.artKey} portrait />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-ledger text-[10px] font-semibold uppercase text-[#a85412]">
                              {npcMeta.isUnique
                                ? lang === 'zh'
                                  ? '唯一人物'
                                  : 'Unique NPC'
                                : lang === 'zh'
                                  ? '荒野过客'
                                  : 'Wanderer'}
                            </span>
                            <span className="font-ledger text-[10px] text-[#65503e]">
                              {npcMeta.title[lang]}
                            </span>
                          </div>
                          <h2 className="mt-0.5 font-display text-lg font-bold text-[#241911]">
                            {npcDisplayName?.[lang] ?? currentEvent.title[lang]}
                          </h2>
                          <p className="mt-1 text-[14px] leading-relaxed text-[#2f2218]">
                            <RichProse
                              text={
                                (currentEvent.renderDescription
                                  ? currentEvent.renderDescription(state, world)
                                  : currentEvent.description)[lang]
                              }
                            />
                          </p>
                        </div>
                      </div>
                    ) : (
                      <>
                        <SceneArtwork artKey={currentEvent.artKey} compact />
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h2 className="font-display text-xl font-bold text-[#241911]">
                              {currentEvent.title[lang]}
                            </h2>
                            {currentEvent.selectionMode === 'multi' && (
                              <span className="inline-flex items-center gap-1 rounded-[2px] bg-[#285935]/12 px-2 py-0.5 font-ledger text-[10px] font-semibold text-[#1f4a2a]">
                                <CheckSquare className="h-3 w-3" />
                                {lang === 'zh' ? '多选多探索事件' : 'Multi-Choice Node'}
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 text-[14.5px] leading-relaxed text-[#2f2218]">
                            <RichProse
                              text={
                                (currentEvent.renderDescription
                                  ? currentEvent.renderDescription(state, world)
                                  : currentEvent.description)[lang]
                              }
                            />
                          </p>
                        </div>
                      </>
                    )}

                    <div className="flex flex-col gap-2">
                      {getVisibleEventChoices(currentEvent, state, world).map(
                        ({ choice, displayIndex, availability: av }) => {
                          const disabled = freezeActions || Boolean(av.disabledReason);
                          const pickedBefore = state.multiEventPickedChoiceIds.includes(choice.id);
                          return (
                            <button
                              key={choice.id}
                              type="button"
                              disabled={disabled}
                              onClick={() => handleChoiceSelect(choice.id)}
                              className={`flex items-start gap-2.5 rounded-[4px] border px-3.5 py-2.5 text-left transition-colors ${
                                disabled
                                  ? 'cursor-not-allowed border-[#241911]/12 bg-[#e8dcc0] opacity-70'
                                  : 'border-[#241911]/22 bg-[#f8f0dc] hover:border-[#a85412]/60 hover:bg-[#f2e4c4]'
                              }`}
                            >
                              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[2px] bg-[#241911] font-ledger text-[11px] font-semibold text-[#f4ead2]">
                                {displayIndex}
                              </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-display text-[14.5px] font-semibold text-[#241911]">
                                  {choice.label[lang]}
                                </span>
                                {pickedBefore && (
                                  <span className="font-ledger text-[10px] text-[#285935]">
                                    ✓ {lang === 'zh' ? '已执行过' : 'Done'}
                                  </span>
                                )}
                              </div>
                              {av.disabledReason ? (
                                <p className="mt-0.5 flex items-center gap-1 font-ledger text-[11px] font-semibold text-[#8f2424]">
                                  <Lock className="h-3 w-3" />
                                  <span>{av.disabledReason[lang]}</span>
                                </p>
                              ) : (
                                choice.hint && (
                                  <p className="mt-0.5 font-ledger text-[11px] text-[#65503e]">
                                    {choice.hint[lang]}
                                  </p>
                                )
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between border-t border-[#241911]/12 pt-2">
                      <button
                        type="button"
                        onClick={() => setActiveTab('map')}
                        className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#a85412]/35 bg-[#a85412]/10 px-3 py-1.5 font-ledger text-xs font-semibold text-[#853e0a] hover:bg-[#a85412]/18"
                      >
                        <Compass className="h-3.5 w-3.5" />
                        <span>{lang === 'zh' ? '打开羊皮纸地图选择下个节点' : 'Open Map to Travel'}</span>
                      </button>
                      {state.statuses.randomizeNextChoice && (
                        <span className="font-ledger text-[11px] font-semibold text-[#6d3a7c]">
                          {lang === 'zh' ? '※ 黑浆果生效：下次选择将随机触发' : '※ Black Berry: Next choice random'}
                        </span>
                      )}
                    </div>

                    <form onSubmit={handleImproviseSubmit} className="border-t border-[#241911]/12 pt-3">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={improviseInput}
                          maxLength={MAX_IMPROVISE_CHARS}
                          disabled={freezeActions}
                          onChange={(e) => setImproviseInput(e.target.value)}
                          onCompositionStart={() => setIsComposing(true)}
                          onCompositionEnd={() => setIsComposing(false)}
                          placeholder={copy.improvisePlaceholder}
                          className="min-w-0 flex-1 rounded-[4px] border border-[#241911]/25 bg-[#fbf6e8] px-3 py-2 text-sm text-[#241911] placeholder:text-[#7c6551] focus:border-[#a85412] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={freezeActions || !improviseInput.trim()}
                          className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-[4px] px-3.5 py-2 font-ledger text-xs font-semibold ${
                            freezeActions || !improviseInput.trim()
                              ? 'cursor-not-allowed bg-[#dfd0ae] text-[#65503e]'
                              : 'bg-[#241911] text-[#f4ead2] hover:bg-[#38271b]'
                          }`}
                        >
                          {isActing ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              <span>{copy.improviseThinking}</span>
                            </>
                          ) : (
                            <>
                              <Send className="h-3.5 w-3.5" />
                              <span>{copy.improviseSend}</span>
                            </>
                          )}
                        </button>
                      </div>
                      <div className="mt-1 flex items-center justify-between font-ledger text-[10.5px] text-[#65503e]">
                        <span className="inline-flex items-center gap-1">
                          <Sparkles className="h-3 w-3 text-[#a85412]" />
                          {copy.improviseHint}
                        </span>
                        <span>
                          {improviseInput.length}/{MAX_IMPROVISE_CHARS}
                        </span>
                      </div>
                    </form>
                  </article>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {publicStats && (
        <footer className="mt-3 text-center font-ledger text-[11px] text-[#d6c5a3]/70">
          {copy.footerExpeditions}: {publicStats.expeditionsStarted} · {copy.footerEvacuated}:{' '}
          {publicStats.survivorsEvacuated}
        </footer>
      )}
    </div>
  );
}
