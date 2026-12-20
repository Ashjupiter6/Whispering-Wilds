import { animate } from 'motion/mini';
import { InkMark } from './components/InkStrokes.tsx';
import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Send, Loader2, Sparkles, CheckSquare, Compass, AlertTriangle, RefreshCw, X } from 'lucide-react';
import { buildAmbientPlan } from './game/audio/ambientDirector.ts';
import { audioManager } from './game/audio/audioManager.ts';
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
import {
  computeCommittedFeedback,
  mergeItemFeedbackQueue,
  type CombatFeedbackPayload,
  type CommittedActionKind,
  type CommittedFeedbackBundle,
  type ItemFeedbackEvent,
  type ResourceDeltaItem,
} from './game/feedbackEngine.ts';
import {
  DEFAULT_PRESENTATION_SETTINGS,
  loadPresentationSettings,
  resolveEffectiveVisuals,
  savePresentationSettings,
  type PresentationSettings,
} from './game/presentationSettings.ts';
import { MapDialog } from './components/MapDialog.tsx';
import { BottomNav } from './components/BottomNav.tsx';
import { CombatPanel } from './components/CombatPanel.tsx';
import { EndChronicleCard } from './components/EndChronicleCard.tsx';
import { HudAndMemory, type ActiveTab } from './components/HudAndMemory.tsx';
import { ItemFeedbackToast } from './components/ItemFeedbackToast.tsx';
import { EventChoices } from './components/EventChoices.tsx';
import { resolveNodeSceneArtKey, RichProse, SceneArtwork } from './components/SceneArtwork.tsx';
import { TitleCard } from './components/TitleCard.tsx';
import { TradePanel } from './components/TradePanel.tsx';
import { WildsMap } from './components/WildsMap.tsx';

// 非主屏分页按需懒加载，降低首屏脚本解析压力
const InventoryTab = lazy(() =>
  import('./components/InventoryTab.tsx').then((m) => ({ default: m.InventoryTab }))
);
const CraftingTab = lazy(() =>
  import('./components/CraftingTab.tsx').then((m) => ({ default: m.CraftingTab }))
);
const CharacterTab = lazy(() =>
  import('./components/CharacterTab.tsx').then((m) => ({ default: m.CharacterTab }))
);
const ChronicleTab = lazy(() =>
  import('./components/ChronicleTab.tsx').then((m) => ({ default: m.ChronicleTab }))
);
const SettingsTab = lazy(() =>
  import('./components/SettingsTab.tsx').then((m) => ({ default: m.SettingsTab }))
);

interface PublicStats {
  expeditionsStarted: number;
  survivorsEvacuated: number;
}

interface PendingTerminalCommit {
  state: GameState;
  world: WorldHistory;
  reason?: StorageFailureReason;
}

interface ActionFeedbackMeta {
  actionKind: CommittedActionKind;
  spellId?: SpellId;
  targetItemId?: ItemId;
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
  const [presentation, setPresentation] = useState<PresentationSettings>(() =>
    loadPresentationSettings()
  );
  const [systemReduce, setSystemReduce] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setSystemReduce(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const visuals = resolveEffectiveVisuals(presentation, systemReduce);
  const soundEnabled = !presentation.muted && presentation.masterVolume > 0;
  const reducedMotion = presentation.reducedMotion;
  const [activeTab, setActiveTab] = useState<ActiveTab>('adventure');
  const [mobileMapOpen, setMobileMapOpen] = useState(false);
  const closeMobileMap = useCallback(() => {
    audioManager.playCue('explore_map_close');
    setMobileMapOpen(false);
  }, []);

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
  const [shakeMode, setShakeMode] = useState<'none' | 'light' | 'heavy'>('none');
  const [heavyVignetteKey, setHeavyVignetteKey] = useState(0);
  const [hpBarEmphasis, setHpBarEmphasis] = useState(false);
  const [memoryPulse, setMemoryPulse] = useState(false);
  const [resourceDeltas, setResourceDeltas] = useState<ResourceDeltaItem[]>([]);
  const [resourceDeltaStamp, setResourceDeltaStamp] = useState(0);
  const [itemToasts, setItemToasts] = useState<ItemFeedbackEvent[]>([]);
  const [combatFeedback, setCombatFeedback] = useState<CombatFeedbackPayload | null>(null);
  const [combatFeedbackStamp, setCombatFeedbackStamp] = useState(0);
  const [combatEndBanner, setCombatEndBanner] = useState<'victory' | 'retreat' | null>(null);
  const [justDied, setJustDied] = useState(false);
  const feedbackSeqRef = useRef(0);
  const lastShakeAtRef = useRef(0);
  const resourceTimerRef = useRef<number | null>(null);
  const hpEmphasisTimerRef = useRef<number | null>(null);
  const combatBannerTimerRef = useRef<number | null>(null);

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
    audioManager.attachBrowserLifecycle();
  }, []);

  useEffect(() => {
    audioManager.syncFromSettings(presentation);
  }, [
    presentation.masterVolume,
    presentation.uiVolume,
    presentation.combatVolume,
    presentation.ambientVolume,
    presentation.muted,
  ]);

  // Batch 4: 7 类区域/天气环境音 1.5–3s 交叉淡入淡出与荒野呼唤压迫感调制
  useEffect(() => {
    const plan = buildAmbientPlan(state);
    audioManager.transitionAmbient(plan.scene, {
      intensityMultiplier: plan.intensityMultiplier,
      crossfadeMs: plan.crossfadeMs,
    });
  }, [state.phase, state.currentNodeId, state.weather, state.wildsCall, state.sanity]);

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  }, [lang]);

  useEffect(() => {
    document.documentElement.dataset.reducedMotion = visuals.effectiveReducedMotion ? 'true' : 'false';
    document.documentElement.dataset.uiAnimations = visuals.animationsEnabled ? 'true' : 'false';
    document.documentElement.dataset.textOnly = presentation.textOnlyMode ? 'true' : 'false';
    savePresentationSettings(presentation);
  }, [presentation, visuals.animationsEnabled, visuals.effectiveReducedMotion]);

  const dismissItemToast = useCallback((id: string) => {
    setItemToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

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
      setResourceDeltas([]);
      setItemToasts([]);
      setShakeMode('none');
      setHeavyVignetteKey(0);
      setHpBarEmphasis(false);
      setCombatFeedback(null);
      setCombatEndBanner(null);
      setJustDied(false);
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
      if (state.phase === 'VICTORY' && !evacuationReportedRef.current) {
        evacuationReportedRef.current = true;
        reportPublicStat('evacuate');
      }
      fetchChronicle(state, lang);
    }
  }, [state, pendingTerminal, chronicleLoading, chronicleError, fetchChronicle, lang, reportPublicStat]);

  const dispatchCommittedFeedback = useCallback(
    (bundle: CommittedFeedbackBundle) => {
      try {
        // 1. Resource delta highlight
        if (visuals.resourceFeedbackEnabled && bundle.resourceDeltas.length > 0) {
          const stamp = ++feedbackSeqRef.current;
          setResourceDeltas(bundle.resourceDeltas);
          setResourceDeltaStamp(stamp);
          if (resourceTimerRef.current !== null) window.clearTimeout(resourceTimerRef.current);
          resourceTimerRef.current = window.setTimeout(() => {
            setResourceDeltas([]);
          }, 1600);
        }

        // 2. Item feedback toast stack (merged within 1800ms)
        if (visuals.itemNotificationsEnabled && bundle.itemEvents.length > 0) {
          setItemToasts((prev) => mergeItemFeedbackQueue(prev, bundle.itemEvents));
          for (const ev of bundle.itemEvents) {
            const evId = ev.id;
            window.setTimeout(() => {
              setItemToasts((prev) => prev.filter((item) => item.id !== evId));
            }, 3200);
          }
        }

        // 3. Combat feedback & damage severity (never stacked, never triggered on 0 dmg / immune / non-combat)
        const nowMs = Date.now();
        const canShake = nowMs - lastShakeAtRef.current >= 220;
        if (bundle.combat.damageSeverity === 'minor') {
          setHpBarEmphasis(true);
          if (hpEmphasisTimerRef.current !== null) window.clearTimeout(hpEmphasisTimerRef.current);
          hpEmphasisTimerRef.current = window.setTimeout(() => setHpBarEmphasis(false), 450);
        } else if (bundle.combat.damageSeverity === 'medium') {
          setHpBarEmphasis(true);
          if (hpEmphasisTimerRef.current !== null) window.clearTimeout(hpEmphasisTimerRef.current);
          hpEmphasisTimerRef.current = window.setTimeout(() => setHpBarEmphasis(false), 500);
          if (visuals.effectiveHitShake !== 'off' && canShake) {
            lastShakeAtRef.current = nowMs;
            setShakeMode('light');
          }
        } else if (bundle.combat.damageSeverity === 'heavy') {
          setHpBarEmphasis(true);
          if (hpEmphasisTimerRef.current !== null) window.clearTimeout(hpEmphasisTimerRef.current);
          hpEmphasisTimerRef.current = window.setTimeout(() => setHpBarEmphasis(false), 600);
          if (visuals.effectiveHitShake === 'standard' && canShake) {
            lastShakeAtRef.current = nowMs;
            setShakeMode('heavy');
            setHeavyVignetteKey((k) => k + 1);
          } else if (visuals.effectiveHitShake === 'light' && canShake) {
            lastShakeAtRef.current = nowMs;
            setShakeMode('light');
          }
        }

        // Inline pure-text combat feedback (hit, spell type, broken weapon, status, BOSS phase)
        const hasCombatSignal =
          bundle.combat.playerHitLanded ||
          bundle.combat.enemyHpDelta < 0 ||
          bundle.combat.dodgedOrImmune ||
          Boolean(bundle.combat.spellKind) ||
          Boolean(bundle.combat.weaponBrokenName) ||
          bundle.combat.newStatusAlerts.length > 0 ||
          bundle.combat.bossPhaseTransition;
        if (hasCombatSignal) {
          setCombatFeedback(bundle.combat);
          setCombatFeedbackStamp(++feedbackSeqRef.current);
        } else {
          setCombatFeedback(null);
        }

        // Independent victory / retreat / death transition feedback
        if (bundle.combat.combatVictory) {
          setCombatEndBanner('victory');
          if (combatBannerTimerRef.current !== null) window.clearTimeout(combatBannerTimerRef.current);
          combatBannerTimerRef.current = window.setTimeout(() => setCombatEndBanner(null), 2600);
        } else if (bundle.combat.combatRetreat) {
          setCombatEndBanner('retreat');
          if (combatBannerTimerRef.current !== null) window.clearTimeout(combatBannerTimerRef.current);
          combatBannerTimerRef.current = window.setTimeout(() => setCombatEndBanner(null), 2400);
        } else {
          setCombatEndBanner(null);
        }
        setJustDied(bundle.deathTriggered);

        // 4. Memory echo pulse
        if (bundle.memoryEcho) {
          setMemoryPulse(true);
          window.setTimeout(() => setMemoryPulse(false), 1800);
        }

        // 5. Unified Howler AudioManager cues (deduplicated per commitKey, throttled & voice-capped)
        for (const cue of bundle.soundCues) {
          audioManager.playCue(cue, { dedupeKey: bundle.commitKey });
        }
      } catch {
        // Red-line #10: presentation failures must never block game progression
      }
    },
    [visuals.effectiveHitShake, visuals.itemNotificationsEnabled, visuals.resourceFeedbackEnabled]
  );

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
          audioManager.playCue('ui_reject');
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
    async (
      res: { state: GameState; world?: WorldHistory; error?: { zh: string; en: string } },
      meta: ActionFeedbackMeta = { actionKind: 'choice' }
    ) => {
      if (pendingTerminal) {
        setActionToast(
          lang === 'zh' ? '请先完成或重试当前的终局保存。' : 'Resolve pending terminal save first.'
        );
        return false;
      }
      if (res.error) {
        audioManager.playCue('ui_reject');
        setActionToast(res.error[lang]);
        return false;
      }
      const beforeState = state;
      const next = checkCombatContinuation(res.state, res.world ?? world);
      const ok = await commitSessionAsync(next.state, next.world);
      if (ok) {
        const bundle = computeCommittedFeedback({
          actionKind: meta.actionKind,
          before: beforeState,
          after: next.state,
          commitSeq: ++feedbackSeqRef.current,
          spellId: meta.spellId,
          targetItemId: meta.targetItemId,
        });
        dispatchCommittedFeedback(bundle);
      }
      return ok;
    },
    [commitSessionAsync, dispatchCommittedFeedback, lang, pendingTerminal, state, world]
  );

  const commitCharacterChange = useCallback(
    async (next: GameState, meta?: ActionFeedbackMeta) => {
      const beforeState = state;
      const checked = checkCombatContinuation(next, world);
      const ok = await commitSessionAsync(checked.state, checked.world);
      if (ok && meta) {
        const bundle = computeCommittedFeedback({
          actionKind: meta.actionKind,
          before: beforeState,
          after: checked.state,
          commitSeq: ++feedbackSeqRef.current,
          spellId: meta.spellId,
          targetItemId: meta.targetItemId,
        });
        dispatchCommittedFeedback(bundle);
      }
      return ok && checked.state.phase === 'PLAYING';
    },
    [commitSessionAsync, dispatchCommittedFeedback, state, world]
  );

  const handleStartNew = useCallback(async () => {
    if (isPersistingRef.current || pendingTerminal) return;
    invalidatePendingChronicle();
    evacuationReportedRef.current = false;
    setActionToast(null);
    setImproviseInput('');
    setMobileMapOpen(false);
    setActiveTab('adventure');

    const latestSnap = await loadStorageSnapshotAsync();
    if (latestSnap.status !== 'OK' && latestSnap.status !== 'EMPTY') {
      applyLoadedSnapshot(latestSnap);
      return;
    }

    if (state.phase === 'TITLE' && (
      latestSnap.version !== snapshot.version || latestSnap.commitId !== snapshot.commitId ||
      latestSnap.activeRunId !== snapshot.activeRunId || latestSnap.hasActiveRunFlag !== snapshot.hasActiveRunFlag ||
      latestSnap.world.generation !== snapshot.world.generation
    )) {
      audioManager.playCue('ui_reject');
      applyLoadedSnapshot(latestSnap, formatFailureMessage('VERSION_CONFLICT', lang));
      return;
    }

    if (state.phase === 'PLAYING') {
      const localVer = state.storageVersion ?? 0;
      const localCommit = state.storageCommitId ?? null;
      if (latestSnap.version !== localVer || (localCommit && latestSnap.commitId !== localCommit)) {
        audioManager.playCue('ui_reject');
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
      audioManager.playCue('ui_confirm');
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
    snapshot,
    state.phase,
    state.storageCommitId,
    state.storageVersion,
  ]);

  /** 结局后或设置中返回标题页（保留已存档进度与跨代遗产） */
  const handleReturnToTitle = useCallback(async () => {
    if (isPersistingRef.current || pendingTerminal) return;
    invalidatePendingChronicle();
    audioManager.playCue('ui_cancel');
    evacuationReportedRef.current = false;
    setActionToast(null);
    setMapOutcome(null);
    setMobileMapOpen(false);
    setActiveTab('adventure');
    const latestSnap = await loadStorageSnapshotAsync();
    setSnapshot(latestSnap);
    setWorld(latestSnap.world);
    setSavedRunPreview(latestSnap.status === 'OK' ? latestSnap.activeRun : null);
    const suggestedOrigin = pickOriginForGeneration(latestSnap.world.generation);
    const nextIdx = Math.max(
      0,
      CHARACTER_ORIGINS.findIndex((o) => o.id === suggestedOrigin.id)
    );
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
    audioManager.playCue('ui_confirm');
    evacuationReportedRef.current = false;
    setActionToast(null);
    setMobileMapOpen(false);
    setActiveTab('adventure');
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
      setMobileMapOpen(false);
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
    const fresh = createNewRun(snapshot.world, previewOrigin.id, 'PLAYING');
    const ok = await commitSessionAsync(fresh, snapshot.world, { mode: 'RECOVER_NEW_RUN' });
    if (ok) {
      setActiveTab('adventure');
      audioManager.playCue('ui_confirm');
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
        applyLoadedSnapshot(
          res.latestSnapshot ?? loadStorageSnapshot(),
          formatFailureMessage(res.reason, lang)
        );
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
      await applyEngineResult(res, { actionKind: 'choice' });
    },
    [applyEngineResult, isActing, pendingTerminal, state, world]
  );

  const handleMoveNode = useCallback(
    async (nodeId: string) => {
      if (isActing || state.phase !== 'PLAYING' || pendingTerminal) return;
      setMapOutcome(null);
      const res = moveToMapNode(state, world, nodeId);
      const ok = await applyEngineResult(res, { actionKind: 'move' });
      if (ok) {
        setActiveTab('adventure');
        setMobileMapOpen(false);
      }
    },
    [applyEngineResult, isActing, pendingTerminal, state, world]
  );

  const handleInvestigate = useCallback(async () => {
    if (isActing || state.phase !== 'PLAYING' || pendingTerminal) return;
    const res = investigateCurrentNode(state, world);
    const ok = await applyEngineResult(res, { actionKind: 'investigate' });
    if (ok && res.state.phase === 'PLAYING' && res.state.lastOutcome) {
      setMapOutcome(res.state.lastOutcome);
    }
  }, [applyEngineResult, isActing, pendingTerminal, state, world]);

  const handleRest = useCallback(async () => {
    if (isActing || state.phase !== 'PLAYING' || pendingTerminal) return;
    const res = restAtCurrentNode(state, world);
    const ok = await applyEngineResult(res, { actionKind: 'rest' });
    if (ok && res.state.phase === 'PLAYING' && res.state.lastOutcome) {
      setMapOutcome(res.state.lastOutcome);
    }
  }, [applyEngineResult, isActing, pendingTerminal, state, world]);

  const handleUseItem = useCallback(
    async (instanceId: string) => {
      if (isActing || state.phase !== 'PLAYING' || pendingTerminal) return;
      const target = state.inventory.find((i) => i.instanceId === instanceId);
      const res = useSupplyItem(state, world, instanceId);
      await applyEngineResult(res, { actionKind: 'use_item', targetItemId: target?.itemId });
    },
    [applyEngineResult, isActing, pendingTerminal, state, world]
  );

  const handleCook = useCallback(
    async (recipeId: string, method: 'torch' | 'stamina') => {
      if (isActing || state.phase !== 'PLAYING' || pendingTerminal) return;
      const res = cookFoodWithMethod(state, world, recipeId, method);
      await applyEngineResult(res, { actionKind: 'cook' });
    },
    [applyEngineResult, isActing, pendingTerminal, state, world]
  );

  const handleCraft = useCallback(
    async (recipeId: string) => {
      if (isActing || state.phase !== 'PLAYING' || pendingTerminal) return;
      const res = attemptCraftRecipe(state, world, recipeId);
      await applyEngineResult(res, { actionKind: 'craft' });
    },
    [applyEngineResult, isActing, pendingTerminal, state, world]
  );

  const handleCombatAttack = useCallback(async () => {
    if (isActing || !state.combat || pendingTerminal) return;
    const res = performCombatAttack(state, world);
    await applyEngineResult(res, { actionKind: 'combat_attack' });
  }, [applyEngineResult, isActing, pendingTerminal, state, world]);

  const handleCombatSpell = useCallback(
    async (spellId: SpellId) => {
      if (isActing || !state.combat || pendingTerminal) return;
      const res = performCombatSpell(state, world, spellId);
      await applyEngineResult(res, { actionKind: 'combat_spell', spellId });
    },
    [applyEngineResult, isActing, pendingTerminal, state, world]
  );

  const handleCombatRetreat = useCallback(async () => {
    if (isActing || !state.combat || pendingTerminal) return;
    const res = attemptCombatRetreat(state, world);
    await applyEngineResult(res, { actionKind: 'combat_retreat' });
  }, [applyEngineResult, isActing, pendingTerminal, state, world]);

  const handleImproviseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isComposing || isActing || state.phase !== 'PLAYING' || state.combat || pendingTerminal) {
      return;
    }
    const trimmed = improviseInput.trim();
    if (!trimmed || trimmed.length > MAX_IMPROVISE_CHARS) return;

    audioManager.playCue('ui_click');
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
  const currentNode = MAP_NODES[state.currentNodeId];
  const freezeActions = isActing || pendingTerminal !== null;

  const dismissMapOutcome = useCallback(() => setMapOutcome(null), []);
  const mapProps = {
    lang, state, world, mapOutcome, isBusy: freezeActions || state.combat !== null,
    artworkVisible: visuals.artworkVisible,
    textOnlyMode: presentation.textOnlyMode,
    onDismissOutcome: dismissMapOutcome, onMoveNode: handleMoveNode,
    onInvestigate: handleInvestigate, onRest: handleRest,
  };

  const previousTab = useRef(activeTab);
  const contentRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (previousTab.current === activeTab) return;
    previousTab.current = activeTab;
    const battle = document.getElementById('text-combat');
    (battle ?? contentRef.current)?.focus({ preventScroll: true });
    if (battle) battle.scrollIntoView({ block: 'start' });
    else window.scrollTo(0, 0);
  }, [activeTab]);

  useLayoutEffect(() => {
    const page = contentRef.current;
    if (!page || state.phase !== 'PLAYING' || !visuals.animationsEnabled) return;
    const turn = animate(page, { opacity: [0.74, 1] }, { duration: .23, ease: 'easeOut' });
    return () => turn.cancel();
  }, [activeTab, state.phase, visuals.animationsEnabled]);

  const tabLoadingFallback = (
    <div className="flex min-h-[260px] items-center justify-center gap-2 font-ledger text-xs text-mist-mid">
      <Loader2 className="h-4 w-4 animate-spin text-gold-base" />
      <span>{lang === 'zh' ? '正在展开卷册…' : 'Unfolding ledger...'}</span>
    </div>
  );

  return (
    <div className="flex min-h-dvh flex-col items-center justify-between px-2 py-2 sm:px-4 sm:py-4">
      {/* Non-blocking item notification stack */}
      <ItemFeedbackToast
        lang={lang}
        items={itemToasts}
        animationsEnabled={visuals.animationsEnabled}
        artworkVisible={visuals.artworkVisible}
        onDismiss={dismissItemToast}
      />

      {/* Brief dark crimson edge vignette on heavy combat hits (>= 25% maxHp) */}
      {heavyVignetteKey > 0 && visuals.effectiveHitShake === 'standard' && (
        <div
          key={heavyVignetteKey}
          aria-hidden="true"
          onAnimationEnd={() => setHeavyVignetteKey(0)}
          className="animate-heavy-vignette pointer-events-none fixed inset-0 z-30"
          style={{
            boxShadow: 'inset 0 0 72px rgba(154, 52, 42, 0.42)',
          }}
        />
      )}

      <main
        data-sanity={isLowSanity
          ? state.sanity < RESOURCE_CONFIG.cannibalSanityThreshold ? 'critical' : 'low'
          : 'steady'}
        data-art={visuals.artworkVisible}
        onAnimationEnd={(e) => {
          if (e.animationName === 'hitShakeLight' || e.animationName === 'hitShakeHeavy') {
            setShakeMode('none');
          }
        }}
        className={`ink-stage flex w-full max-w-[1220px] flex-1 flex-col rounded-[2px] ${
          isLowSanity ? 'ink-stage-low-sanity' : ''
        } ${
          shakeMode === 'heavy'
            ? 'animate-hit-shake-heavy'
            : shakeMode === 'light'
              ? 'animate-hit-shake-light'
              : ''
        }`}
      >
        {state.phase === 'TITLE' ? (
          <TitleCard
            lang={lang}
            soundEnabled={soundEnabled}
            reducedMotion={reducedMotion}
            artworkVisible={visuals.artworkVisible}
            textOnlyMode={presentation.textOnlyMode}
            isBusy={isActing}
            snapshot={snapshot}
            hasSavedRun={savedRunPreview !== null}
            savedOriginName={savedRunPreview ? savedRunPreview.origin.name[lang] : null}
            savedTurn={savedRunPreview ? savedRunPreview.turn : null}
            previewOrigin={previewOrigin}
            world={world}
            notice={actionToast}
            onToggleLang={() => setLang((p) => (p === 'zh' ? 'en' : 'zh'))}
            onToggleSound={() => setPresentation((p) => ({ ...p, muted: !p.muted }))}
            onToggleTextOnly={() =>
              setPresentation((p) => ({ ...p, textOnlyMode: !p.textOnlyMode }))
            }
            onToggleReducedMotion={() =>
              setPresentation((p) => ({
                ...p,
                reducedMotion: !p.reducedMotion,
                uiAnimations: p.reducedMotion,
                hitShake: p.reducedMotion ? 'standard' : 'off',
              }))
            }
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
              state={state}
              worldRememberedPulse={memoryPulse}
              showMobileMapToggle={state.phase === 'PLAYING'}
              resourceDeltas={resourceDeltas}
              resourceDeltaStamp={resourceDeltaStamp}
              resourceFeedbackEnabled={visuals.resourceFeedbackEnabled}
              animationsEnabled={visuals.animationsEnabled}
              hpBarEmphasis={hpBarEmphasis}
              onOpenMobileMap={() => {
                audioManager.playCue('explore_map_open');
                setMobileMapOpen(true);
              }}
            />

            {actionToast && (
              <div
                role="alert"
                className="border-b border-[#b4433a]/40 bg-[#2a1715] px-4 py-2 font-ledger text-xs text-[#f0b9b4]"
              >
                {actionToast}
              </div>
            )}

            {/* 待提交终局冻结横幅：阻止继续冒险并允许重试同一次结算 */}
            {pendingTerminal && (
              <div
                role="alert"
                className="flex flex-col gap-2 border-b border-[#b4433a]/50 bg-[#281614] px-4 py-3 text-xs text-[#f2cbc7]"
              >
                <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#f7d8d5]">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#d46960]" />
                  <span>
                    {lang === 'zh'
                      ? '终局结算尚未写入存档（冒险已暂停）'
                      : 'Terminal outcome pending persistence (actions paused)'}
                  </span>
                </div>
                <p className="leading-relaxed text-[#e6c3bf]">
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
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-[2px] bg-[#9c2f28] px-3 py-1 font-ledger text-[11px] font-semibold text-[#fdf8ec] hover:bg-[#822620]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{lang === 'zh' ? '重试保存终局' : 'Retry Terminal Save'}</span>
                  </button>
                  {pendingTerminal.state.phase !== 'GAME_OVER' && (
                    <button
                      type="button"
                      disabled={isActing}
                      onClick={handleAbandonPendingTerminal}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-[2px] border border-gold-base/35 bg-paper-ink px-3 py-1 font-ledger text-[11px] font-semibold text-[#f3ece0] hover:border-gold-base/65"
                    >
                      <span>{lang === 'zh' ? '重新读取上次有效存档' : 'Reload Last Valid Save'}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {isActing && (
              <p role="status" className="px-4 py-2 text-xs text-gold-bright">
                {lang === 'zh' ? '正在处理行动，请稍候…' : 'Resolving action, please wait…'}
              </p>
            )}
            {/* 主内容区 */}
            <div data-page={activeTab} ref={contentRef} tabIndex={-1} className="min-w-0 flex-1">
              {state.phase === 'VICTORY' || state.phase === 'GAME_OVER' ? (
                <EndChronicleCard
                  lang={lang}
                  state={state}
                  world={world}
                  chronicleLoading={chronicleLoading}
                  chronicleError={chronicleError}
                  onRetryChronicle={() => fetchChronicle(state, lang)}
                  onPlayAgain={handleReturnToTitle}
                  artworkVisible={visuals.artworkVisible}
                  animationsEnabled={visuals.animationsEnabled}
                  showDeathTransition={justDied}
                />
              ) : activeTab === 'adventure' ? (
                /* 概念图核心布局：左 ~60% 冒险剧情/纯文字战斗，右 ~40% 羊皮纸荒野舆图 */
                <div className="grid min-h-[580px] grid-cols-1 lg:grid-cols-12">
                  {/* 左侧 ~60%：环境、剧情、行动选项与纯文字战斗 */}
                  <section className="journal-page flex min-w-0 flex-col gap-4 border-b border-gold-base/15 p-4 sm:p-6 lg:col-span-7 lg:border-b-0 lg:border-r">
                    {state.lastOutcome && (
                      <section
                        key={state.lastOutcome.turnStamp}
                        className="journal-result animate-ink-reveal rounded-[2px] border border-gold-base/22 bg-[#1c1915]/90 px-4 py-3"
                        aria-live="polite"
                      >
                        <p className="text-[13.5px] leading-relaxed text-[#ddd6c8]">
                          <RichProse text={state.lastOutcome.narrative[lang]} tone="dark" />
                        </p>
                        {state.lastOutcome.badges.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {state.lastOutcome.badges.map((badge, i) => (
                              <span
                                key={`${badge.kind}-${i}`}
                                className={`rounded-[2px] border px-2 py-0.5 font-ledger text-[10.5px] font-medium ${
                                  badge.tone === 'positive'
                                    ? 'border-gold-base/45 bg-gold-base/12 text-gold-bright'
                                    : badge.tone === 'negative'
                                      ? 'border-[#b4433a]/45 bg-[#b4433a]/14 text-[#e89890]'
                                      : badge.tone === 'amber'
                                        ? 'border-gold-base/35 bg-[#2a2319] text-[#dfc38e]'
                                        : 'border-gold-base/18 bg-[#161411] text-[#b8b0a2]'
                                }`}
                              >
                                {badge.label[lang]}
                              </span>
                            ))}
                          </div>
                        )}
                      </section>
                    )}

                    {combatEndBanner && !state.combat && (
                      <div
                        role="status"
                        aria-live="polite"
                        className={`rounded-[2px] border px-3.5 py-2 font-display text-xs font-semibold tracking-wide ${
                          combatEndBanner === 'victory'
                            ? 'border-gold-bright/55 bg-gold-base/14 text-gold-bright'
                            : 'border-mist-mid/40 bg-[#1e1b17] text-mist-light'
                        }`}
                      >
                        {combatEndBanner === 'victory'
                          ? lang === 'zh'
                            ? '✦ 战斗胜利 · 敌手已倒下'
                            : '✦ Victory · Enemy Defeated'
                          : lang === 'zh'
                            ? '↪ 撤退成功 · 已脱离战局'
                            : '↪ Retreated Safely'}
                      </div>
                    )}

                    {state.combat ? (
                      /* 硬约束：战斗严格在原冒险区域内以纯文字呈现，禁止图形战斗/敌人立绘/动画 */
                      <CombatPanel
                        lang={lang}
                        state={state}
                        isBusy={freezeActions}
                        onPhysicalAttack={handleCombatAttack}
                        onCastSpell={handleCombatSpell}
                        onRetreat={handleCombatRetreat}
                        onOpenInventory={() => setActiveTab('inventory')}
                        combatFeedback={combatFeedback}
                        combatFeedbackStamp={combatFeedbackStamp}
                        animationsEnabled={visuals.animationsEnabled}
                      />
                    ) : state.trade ? (
                      <TradePanel
                        artworkVisible={visuals.artworkVisible}
                        lang={lang}
                        state={state}
                        world={world}
                        onBuy={(itemId: ItemId) => {
                          if (!freezeActions) {
                            void applyEngineResult(buyFromTradeSessionWithWorld(state, world, itemId), {
                              actionKind: 'buy',
                              targetItemId: itemId,
                            });
                          }
                        }}
                        onSell={(instanceId: string) => {
                          if (!freezeActions) {
                            const sold = state.inventory.find((i) => i.instanceId === instanceId);
                            void commitCharacterChange(sellItemToTradeSession(state, instanceId, world), {
                              actionKind: 'sell',
                              targetItemId: sold?.itemId,
                            });
                          }
                        }}
                        onClose={() => {
                          if (!freezeActions) {
                            audioManager.playCue('ui_cancel');
                            void commitCharacterChange(closeTradeSession(state));
                          }
                        }}
                      />
                    ) : (
                      <article className="journal-entry flex flex-col gap-4">
                        {npcMeta ? (
                          <div className="flex flex-col gap-3 rounded-[2px] border border-gold-base/24 bg-[#1c1915] p-4 sm:flex-row sm:items-start">
                            {visuals.artworkVisible && (
                              <SceneArtwork artKey={npcMeta.artKey} lang={lang} portrait />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 font-ledger text-[11px]">
                                <span className="rounded-[2px] border border-gold-base/35 bg-gold-base/10 px-1.5 py-0.5 text-gold-bright">
                                  {npcMeta.isUnique
                                    ? lang === 'zh'
                                      ? '唯一人物'
                                      : 'Unique NPC'
                                    : lang === 'zh'
                                      ? '荒野过客'
                                      : 'Wanderer'}
                                </span>
                                <span className="text-mist-mid">{npcMeta.title[lang]}</span>
                              </div>
                              <h2 className="mt-1 font-display text-2xl font-bold text-paper-light">
                                {npcDisplayName?.[lang] ?? currentEvent.title[lang]}
                              </h2>
                              <p className="mt-2 text-[14.5px] leading-[1.8] text-[#dcd5c7]">
                                <RichProse
                                  text={
                                    (currentEvent.renderDescription
                                      ? currentEvent.renderDescription(state, world)
                                      : currentEvent.description)[lang]
                                  }
                                  tone="dark"
                                />
                              </p>
                            </div>
                          </div>
                        ) : (
                          <div className="journal-scene flex flex-col">
                            {visuals.artworkVisible && (
                              <SceneArtwork
                                artKey={resolveNodeSceneArtKey(state.currentNodeId, state.weather, currentEvent.artKey)}
                                lang={lang}
                                hero
                              />
                            )}
                            <div
                              className={`relative z-10 px-1 ${
                                visuals.artworkVisible ? 'journal-caption' : 'pt-1'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="journal-dateline text-xs tracking-[0.1em] text-gold-bright">
                                  {isLowSanity && <InkMark kind="ring" />}
                                  {lang === 'zh'
                                    ? `第 ${state.generation} 代 · 第 ${state.turn} 日${currentNode ? ` · ${currentNode.name.zh}` : ''}`
                                    : `Gen ${state.generation} · Day ${state.turn}${currentNode ? ` · ${currentNode.name.en}` : ''}`}
                                </span>
                                {currentEvent.selectionMode === 'multi' && (
                                  <span className="inline-flex items-center gap-1 rounded-[2px] border border-gold-base/35 bg-[#161411]/90 px-2 py-0.5 font-ledger text-[10.5px] text-gold-bright">
                                    <CheckSquare className="h-3 w-3" />
                                    {lang === 'zh' ? '多选探索' : 'Multi-Choice'}
                                  </span>
                                )}
                              </div>
                              <h2 className="mt-1 font-display text-2xl font-bold tracking-wide text-paper-light sm:text-3xl">
                                {currentEvent.title[lang]}
                                {isLowSanity && <InkMark kind={state.sanity < RESOURCE_CONFIG.cannibalSanityThreshold ? 'scratch' : 'line'} />}
                              </h2>
                              <p className="mt-2.5 text-[15px] leading-[1.85] text-[#e2dcd0]">
                                <RichProse
                                  text={
                                    (currentEvent.renderDescription
                                      ? currentEvent.renderDescription(state, world)
                                      : currentEvent.description)[lang]
                                  }
                                  tone="dark"
                                />
                              </p>
                            </div>
                          </div>
                        )}

                        {/* 编号菱形行动选项（匹配概念图） */}
                        <div className="flex flex-col gap-2">
                          <EventChoices
                            currentEvent={currentEvent}
                            state={state}
                            world={world}
                            lang={lang}
                            freezeActions={freezeActions}
                            handleChoiceSelect={handleChoiceSelect}
                          />
                        </div>

                        {/* 移动端快速唤起羊皮纸地图 + 黑浆果随机提示 */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 lg:has-[button:only-child]:hidden">
                          <button
                            type="button"
                            onClick={() => {
                              audioManager.playCue('explore_map_open');
                              setMobileMapOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-[2px] border border-gold-base/35 bg-paper-ink px-3 py-1.5 font-ledger text-xs font-medium text-gold-bright transition-colors hover:border-gold-base/65 lg:hidden"
                          >
                            <Compass className="h-3.5 w-3.5" />
                            <span>{copy.openMap}</span>
                          </button>

                          {state.statuses.randomizeNextChoice && (
                            <span className="font-ledger text-[11px] font-medium text-[#c5a4d6]">
                              {lang === 'zh'
                                ? '※ 黑浆果生效：下次选择将随机触发'
                                : '※ Black Berry: Next choice random'}
                            </span>
                          )}
                        </div>

                        {/* 自由即兴行动输入框 */}
                        <form
                          onSubmit={handleImproviseSubmit}
                          className="border-t border-gold-base/18 pt-3.5"
                        >
                          <div className="flex gap-2">
                            <label className="improvise-field">
                              <input
                                type="text"
                                value={improviseInput}
                                maxLength={MAX_IMPROVISE_CHARS}
                                disabled={freezeActions}
                                onChange={(e) => setImproviseInput(e.target.value)}
                                onCompositionStart={() => setIsComposing(true)}
                                onCompositionEnd={() => setIsComposing(false)}
                                aria-label={copy.improvisePlaceholder}
                                placeholder={copy.improvisePlaceholder}
                                className="min-w-0 flex-1 rounded-[2px] border border-gold-base/28 bg-ink-void px-3.5 py-2 text-sm text-[#f3ece0] placeholder:text-[#7e776b] focus:border-gold-base/70 focus:outline-none"
                              />
                              <span aria-hidden="true">{copy.improvisePlaceholder}</span>
                            </label>
                            <button
                              type="submit"
                              disabled={freezeActions || !improviseInput.trim()}
                              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-[2px] px-3.5 py-2 font-ledger text-xs font-semibold transition-colors ${
                                freezeActions || !improviseInput.trim()
                                  ? 'cursor-not-allowed border border-gold-base/15 bg-[#1d1a16] text-[#6d675c]'
                                  : 'border border-gold-base/60 bg-gold-base text-[#171410] hover:bg-[#d8b87d]'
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
                          <div className="mt-1.5 flex items-center justify-between font-ledger text-[10.5px] text-[#8c8578]">
                            <span className="inline-flex items-center gap-1">
                              <Sparkles className="h-3 w-3 text-gold-base" />
                              {!improviseInput.trim() && (lang === 'zh' ? '输入行动后可发送。' : 'Enter an action to send. ')}{copy.improviseHint}
                            </span>
                            <span>
                              {improviseInput.length}/{MAX_IMPROVISE_CHARS}
                            </span>
                          </div>
                        </form>
                      </article>
                    )}
                  </section>

                  {/* 右侧 ~40%：桌面常驻羊皮纸荒野舆图 */}
                  <aside className="journal-atlas hidden bg-[#131210] p-4 lg:col-span-5 lg:block">
                    <WildsMap {...mapProps} />
                  </aside>
                </div>
              ) : (
                <Suspense fallback={tabLoadingFallback}>
                  {activeTab === 'inventory' ? (
                    <InventoryTab
                      lang={lang}
                      state={state}
                      showEmbeddedCrafting={false}
                      artworkVisible={visuals.artworkVisible}
                      onReturnToCombat={() => setActiveTab('adventure')}
                      onUseItem={(id) => void handleUseItem(id)}
                      onEquipWeapon={(id) => {
                        if (!freezeActions) {
                          const target = state.inventory.find((i) => i.instanceId === id);
                          void commitCharacterChange(equipWeapon(state, id), {
                            actionKind: 'equip',
                            targetItemId: target?.itemId,
                          });
                        }
                      }}
                      onRepairWeapon={(id) => {
                        if (!freezeActions) {
                          const target = state.inventory.find((i) => i.instanceId === id);
                          void applyEngineResult(repairWeaponWithWhetstone(state, id), {
                            actionKind: 'repair',
                            targetItemId: target?.itemId,
                          });
                        }
                      }}
                      onEnhanceWeapon={(id) => {
                        if (!freezeActions) {
                          const target = state.inventory.find((i) => i.instanceId === id);
                          void applyEngineResult(enhanceWeaponWithStone(state, id), {
                            actionKind: 'enhance',
                            targetItemId: target?.itemId,
                          });
                        }
                      }}
                      onCoatWeapon={(id) => {
                        if (!freezeActions) {
                          const target = state.inventory.find((i) => i.instanceId === id);
                          void applyEngineResult(applyCoatingToWeapon(state, id), {
                            actionKind: 'coat',
                            targetItemId: target?.itemId,
                          });
                        }
                      }}
                      onDiscardItem={(id) => {
                        if (!freezeActions) {
                          void commitCharacterChange(discardInventoryItem(state, id), {
                            actionKind: 'discard',
                          });
                        }
                      }}
                    />
                  ) : activeTab === 'crafting' ? (
                    <CraftingTab
                      lang={lang}
                      state={state}
                      artworkVisible={visuals.artworkVisible}
                      onCook={(recipeId, method) => void handleCook(recipeId, method)}
                      onCraft={(recipeId) => void handleCraft(recipeId)}
                    />
                  ) : activeTab === 'character' ? (
                    <CharacterTab
                      lang={lang}
                      state={state}
                      onDismissCompanion={() => {
                        if (!freezeActions) void commitCharacterChange(dismissCompanion(state));
                      }}
                      onCastExplorationSpell={(spellId) => {
                        if (!freezeActions) {
                          const res = castExplorationSpell(state, world, spellId);
                          void applyEngineResult(res, {
                            actionKind: 'exploration_spell',
                            spellId,
                          });
                        }
                      }}
                    />
                  ) : activeTab === 'chronicle' ? (
                    <ChronicleTab lang={lang} state={state} world={world} />
                  ) : (
                    <SettingsTab
                      snapshot={snapshot}
                      lang={lang}
                      presentation={presentation}
                      systemPrefersReducedMotion={visuals.systemPrefersReducedMotion}
                      isBusy={freezeActions}
                      onToggleLang={() => setLang((p) => (p === 'zh' ? 'en' : 'zh'))}
                      onUpdatePresentation={(patch) =>
                        setPresentation((p) => ({ ...p, ...patch }))
                      }
                      onResetPresentation={() => setPresentation({ ...DEFAULT_PRESENTATION_SETTINGS })}
                      onRestart={() => void handleStartNew()}
                      onReturnToTitle={() => void handleReturnToTitle()}
                      onResetWorld={() => void handleResetWorld()}
                    />
                  )}
                </Suspense>
              )}
            </div>

            {/* 底部六栏主导航（仅冒险进行中展示） */}
            {state.phase === 'PLAYING' && (
              <BottomNav
                lang={lang}
                activeTab={activeTab}
                inventoryCount={state.inventory.length}
                onSelectTab={(tab) => {
                  if (tab !== activeTab) {
                    audioManager.playCue('ui_switch');
                  }
                  setMobileMapOpen(false);
                  setActiveTab(tab);
                }}
              />
            )}

            {/* 平板 / 手机端羊皮纸地图抽屉 */}
            {state.phase === 'PLAYING' && mobileMapOpen && (
              <MapDialog title={copy.mapTitle} onDismiss={closeMobileMap}>
                <div className="relative max-h-[92dvh] w-full max-w-[540px] overflow-y-auto rounded-[2px] border border-gold-base/35 bg-[#161411] p-3">
                  <div className="sticky top-0 z-10 mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-gold-base/20 bg-[#161411] pb-2">
                    <span className="font-display text-sm font-bold text-[#f3ece0]">
                      {copy.mapTitle}
                    </span>
                    <button
                      type="button"
                      onClick={closeMobileMap}
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-[2px] border border-gold-base/30 bg-paper-ink px-2.5 py-1 font-ledger text-xs text-[#e7dfd1]"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>{copy.closeMap}</span>
                    </button>
                  </div>
                  <WildsMap {...mapProps} compact />
                </div>
              </MapDialog>
            )}
          </>
        )}
      </main>

      {publicStats && (
        <footer className="mt-2.5 text-center font-ledger text-[11px] text-mist-mid/75">
          {copy.footerExpeditions}: {publicStats.expeditionsStarted} · {copy.footerEvacuated}:{' '}
          {publicStats.survivorsEvacuated}
        </footer>
      )}
    </div>
  );
}
