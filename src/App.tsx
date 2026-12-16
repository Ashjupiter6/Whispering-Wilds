import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Send, Loader2, Lock, Sparkles, CheckSquare, Compass } from 'lucide-react';
import { wildsAudio } from './game/audio.ts';
import { RESOURCE_CONFIG } from './game/config.ts';
import { GAME_EVENTS_MAP } from './game/data/events.ts';
import { MAP_NODES } from './game/data/map.ts';
import { NPCS_CATALOG, resolveNpcDisplayName } from './game/data/npcs.ts';
import { CHARACTER_ORIGINS, pickOriginForGeneration } from './game/data/origins.ts';
import {
  applyAiImproviseOutcome,
  attemptCombatRetreat,
  buyFromTradeSession,
  closeTradeSession,
  cookFoodWithMethod,
  craftFieldRecipe,
  createNewRun,
  discardInventoryItem,
  dismissCompanion,
  enhanceWeaponWithStone,
  equipWeapon,
  evaluateChoiceAvailability,
  investigateCurrentNode,
  moveToMapNode,
  performCombatAttack,
  performCombatSpell,
  persistRunAndWorld,
  repairWeaponWithWhetstone,
  resolveEventChoice,
  restAtCurrentNode,
  sellItemToTradeSession,
  useSupplyItem,
} from './game/engine.ts';
import { getUiCopy } from './game/i18n.ts';
import {
  MAX_IMPROVISE_CHARS,
  type ImproviseApiResponse,
} from './game/sharedCatalog.ts';
import {
  clearActiveRun,
  clearWorldHistory,
  loadActiveRun,
  loadWorldHistory,
  saveWorldHistory,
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

export default function App() {
  const [lang, setLang] = useState<Language>('zh');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('story');

  const [world, setWorld] = useState<WorldHistory>(() => loadWorldHistory());
  const [savedRunPreview, setSavedRunPreview] = useState<GameState | null>(() => {
    const loaded = loadActiveRun();
    return loaded && loaded.phase === 'PLAYING' ? loaded : null;
  });

  const [originIndex, setOriginIndex] = useState<number>(() =>
    Math.max(0, (loadWorldHistory().generation - 1) % CHARACTER_ORIGINS.length)
  );
  const previewOrigin = CHARACTER_ORIGINS[originIndex % CHARACTER_ORIGINS.length];

  const [state, setState] = useState<GameState>(() =>
    createNewRun(loadWorldHistory(), previewOrigin.id, 'TITLE')
  );

  // 行动锁定与提示
  const [improviseInput, setImproviseInput] = useState('');
  const [isComposing, setIsComposing] = useState(false);
  const [isActing, setIsActing] = useState(false);
  const [actionToast, setActionToast] = useState<string | null>(null);

  const [chronicleLoading, setChronicleLoading] = useState(false);
  const [chronicleError, setChronicleError] = useState<string | null>(null);
  const [hitShakeKey, setHitShakeKey] = useState(0);
  const [memoryPulse, setMemoryPulse] = useState(false);

  const [publicStats, setPublicStats] = useState<PublicStats | null>(null);
  const evacuationReportedRef = useRef(false);

  const copy = getUiCopy(lang);
  const currentEvent = GAME_EVENTS_MAP[state.currentEventId] ?? GAME_EVENTS_MAP.main_camp_departure;
  const isLowSanity = state.phase === 'PLAYING' && state.sanity < RESOURCE_CONFIG.lowSanityThreshold;

  useEffect(() => {
    wildsAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  // 自动保存运行中局与跨周目世界历史
  useEffect(() => {
    if (state.phase === 'TITLE') return;
    persistRunAndWorld(state, world);
    if (state.phase === 'PLAYING') {
      setSavedRunPreview(state);
    } else {
      setSavedRunPreview(null);
    }
  }, [state, world]);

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

  const reportPublicStat = useCallback((event: 'start' | 'evacuate') => {
    fetch('/api/stats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: PublicStats | null) => {
        if (d && typeof d.expeditionsStarted === 'number') setPublicStats(d);
      })
      .catch(() => {});
  }, []);

  const fetchChronicle = useCallback(
    async (targetState: GameState, targetLang: Language) => {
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
        setState((prev) => ({ ...prev, chronicle: data.chronicle ?? null }));
      } catch (err) {
        setChronicleError(err instanceof Error ? err.message : copy.improviseError);
      } finally {
        setChronicleLoading(false);
      }
    },
    [copy.improviseError]
  );

  useEffect(() => {
    if (state.phase === 'VICTORY' || state.phase === 'GAME_OVER') {
      if (state.phase === 'VICTORY') {
        wildsAudio.playVictory();
        if (!evacuationReportedRef.current) {
          evacuationReportedRef.current = true;
          reportPublicStat('evacuate');
        }
      } else {
        wildsAudio.playGameOver();
      }
      if (!state.chronicle && !chronicleLoading && !chronicleError) {
        fetchChronicle(state, lang);
      }
    }
  }, [state, chronicleLoading, chronicleError, fetchChronicle, lang, reportPublicStat]);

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

  const applyEngineResult = useCallback(
    (res: { state: GameState; world?: WorldHistory; error?: { zh: string; en: string } }) => {
      if (res.error) {
        setActionToast(res.error[lang]);
        return;
      }
      setActionToast(null);
      if (res.world) setWorld(res.world);
      setState(res.state);
      triggerFeedback(res.state);
    },
    [lang, triggerFeedback]
  );

  const handleStartNew = useCallback(() => {
    wildsAudio.playStep();
    evacuationReportedRef.current = false;
    setActionToast(null);
    setImproviseInput('');
    setChronicleError(null);
    setActiveTab('story');

    const latestWorld = loadWorldHistory();
    setWorld(latestWorld);
    const chosenOrigin =
      state.phase === 'TITLE'
        ? previewOrigin
        : pickOriginForGeneration(latestWorld.generation);
    const fresh = createNewRun(latestWorld, chosenOrigin.id, 'PLAYING');
    setState(fresh);
    reportPublicStat('start');
  }, [previewOrigin, reportPublicStat, state.phase]);

  const handleResume = useCallback(() => {
    if (!savedRunPreview) return;
    wildsAudio.playClick();
    evacuationReportedRef.current = false;
    setActionToast(null);
    setActiveTab('story');
    setState({ ...savedRunPreview, phase: 'PLAYING' });
  }, [savedRunPreview]);

  const handleResetWorld = useCallback(() => {
    const freshWorld = clearWorldHistory();
    clearActiveRun();
    saveWorldHistory(freshWorld);
    setWorld(freshWorld);
    setSavedRunPreview(null);
    setOriginIndex(0);
    setState(createNewRun(freshWorld, CHARACTER_ORIGINS[0].id, 'TITLE'));
  }, []);

  const handleChoiceSelect = useCallback(
    (choiceId: string) => {
      if (isActing || state.phase !== 'PLAYING') return;
      const res = resolveEventChoice(state, world, choiceId);
      applyEngineResult(res);
    },
    [applyEngineResult, isActing, state, world]
  );

  const handleMoveNode = useCallback(
    (nodeId: string) => {
      if (isActing || state.phase !== 'PLAYING') return;
      const res = moveToMapNode(state, world, nodeId);
      applyEngineResult(res);
      if (!res.error) setActiveTab('story');
    },
    [applyEngineResult, isActing, state, world]
  );

  const handleInvestigate = useCallback(() => {
    if (isActing || state.phase !== 'PLAYING') return;
    const res = investigateCurrentNode(state, world);
    applyEngineResult(res);
  }, [applyEngineResult, isActing, state, world]);

  const handleRest = useCallback(() => {
    if (isActing || state.phase !== 'PLAYING') return;
    const res = restAtCurrentNode(state, world);
    applyEngineResult(res);
  }, [applyEngineResult, isActing, state, world]);

  const handleUseItem = useCallback(
    (instanceId: string) => {
      if (isActing || state.phase !== 'PLAYING') return;
      const res = useSupplyItem(state, world, instanceId);
      if (!res.error) wildsAudio.playHeal();
      applyEngineResult(res);
    },
    [applyEngineResult, isActing, state, world]
  );

  const handleCook = useCallback(
    (recipeId: string, method: 'torch' | 'stamina') => {
      if (isActing || state.phase !== 'PLAYING') return;
      const res = cookFoodWithMethod(state, world, recipeId, method);
      if (!res.error) wildsAudio.playCraft();
      applyEngineResult(res);
    },
    [applyEngineResult, isActing, state, world]
  );

  const handleCraft = useCallback(
    (recipeId: string) => {
      if (isActing || state.phase !== 'PLAYING') return;
      wildsAudio.playCraft();
      const next = craftFieldRecipe(state, recipeId);
      setState(next);
    },
    [isActing, state]
  );

  const handleCombatAttack = useCallback(() => {
    if (isActing || !state.combat) return;
    const res = performCombatAttack(state, world);
    applyEngineResult(res);
  }, [applyEngineResult, isActing, state, world]);

  const handleCombatSpell = useCallback(
    (spellId: SpellId) => {
      if (isActing || !state.combat) return;
      const res = performCombatSpell(state, world, spellId);
      applyEngineResult(res);
    },
    [applyEngineResult, isActing, state, world]
  );

  const handleCombatRetreat = useCallback(() => {
    if (isActing || !state.combat) return;
    const res = attemptCombatRetreat(state, world);
    applyEngineResult(res);
  }, [applyEngineResult, isActing, state, world]);

  const handleImproviseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isComposing || isActing || state.phase !== 'PLAYING' || state.combat) return;
    const trimmed = improviseInput.trim();
    if (!trimmed || trimmed.length > MAX_IMPROVISE_CHARS) return;

    wildsAudio.playClick();
    setIsActing(true);
    setActionToast(null);

    try {
      const res = await fetch('/api/improvise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: trimmed,
          eventTitle: currentEvent.title[lang],
          eventDescription: currentEvent.description[lang].replace(/\[\[|\]\]/g, ''),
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

      const data = (await res.json()) as ImproviseApiResponse;
      const applied = applyAiImproviseOutcome(state, world, {
        narrative: data.ai.short_narrative,
        riskTier: data.delta.effectiveRiskTier,
        hpDelta: data.delta.hpDelta,
        staminaCost: data.delta.staminaCost,
        goldDelta: data.delta.goldDelta,
        grantedFlag: data.ai.granted_flag,
        worldEchoNote: data.ai.world_echo_note,
        advanceTurn: data.delta.advanceTurn,
      });
      setImproviseInput('');
      applyEngineResult(applied);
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
            hasSavedRun={savedRunPreview !== null}
            savedOriginName={savedRunPreview ? savedRunPreview.origin.name[lang] : null}
            savedTurn={savedRunPreview ? savedRunPreview.turn : null}
            previewOrigin={previewOrigin}
            world={world}
            onToggleLang={() => setLang((p) => (p === 'zh' ? 'en' : 'zh'))}
            onToggleSound={() => setSoundEnabled((s) => !s)}
            onRerollOrigin={() => setOriginIndex((i) => (i + 1) % CHARACTER_ORIGINS.length)}
            onStartNew={handleStartNew}
            onResume={handleResume}
            onResetWorld={handleResetWorld}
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
              <div className="border-b border-[#8f2424]/25 bg-[#8f2424]/10 px-4 py-2 font-ledger text-xs text-[#7d1b1b]">
                {actionToast}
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
                onPlayAgain={handleStartNew}
              />
            ) : activeTab === 'map' ? (
              <WildsMap
                lang={lang}
                state={state}
                world={world}
                isBusy={isActing || state.combat !== null}
                onMoveNode={handleMoveNode}
                onInvestigate={handleInvestigate}
                onRest={handleRest}
              />
            ) : activeTab === 'inventory' ? (
              <InventoryTab
                lang={lang}
                state={state}
                onUseItem={handleUseItem}
                onEquipWeapon={(id) => setState((prev) => equipWeapon(prev, id))}
                onRepairWeapon={(id) => applyEngineResult(repairWeaponWithWhetstone(state, id))}
                onEnhanceWeapon={(id) => applyEngineResult(enhanceWeaponWithStone(state, id))}
                onDiscardItem={(id) => setState((prev) => discardInventoryItem(prev, id))}
                onCook={handleCook}
                onCraft={handleCraft}
              />
            ) : activeTab === 'character' ? (
              <CharacterTab
                lang={lang}
                state={state}
                world={world}
                onDismissCompanion={() => setState((prev) => dismissCompanion(prev))}
              />
            ) : (
              /* 主剧情与交互界面 */
              <div className="flex flex-col gap-3.5 px-4 py-4">
                {/* 最近行动反馈 */}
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

                {/* 战斗界面 或 交易界面 或 当前事件卡片 */}
                {state.combat ? (
                  <CombatPanel
                    lang={lang}
                    state={state}
                    isBusy={isActing}
                    onPhysicalAttack={handleCombatAttack}
                    onCastSpell={handleCombatSpell}
                    onRetreat={handleCombatRetreat}
                    onOpenInventory={() => setActiveTab('inventory')}
                  />
                ) : state.trade ? (
                  <TradePanel
                    lang={lang}
                    state={state}
                    onBuy={(itemId: ItemId) => applyEngineResult(buyFromTradeSession(state, itemId))}
                    onSell={(instanceId: string) => setState((prev) => sellItemToTradeSession(prev, instanceId))}
                    onClose={() => setState((prev) => closeTradeSession(prev))}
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
                            <RichProse text={currentEvent.description[lang]} />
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
                            <RichProse text={currentEvent.description[lang]} />
                          </p>
                        </div>
                      </>
                    )}

                    {/* 事件选项列表 */}
                    <div className="flex flex-col gap-2">
                      {currentEvent.choices.map((choice, idx) => {
                        const av = evaluateChoiceAvailability(choice, state);
                        if (!av.visible) return null;
                        const disabled = isActing || Boolean(av.disabledReason);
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
                              {idx + 1}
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

                    {/* 快捷切换至地图推进路线 */}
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

                    {/* AI 自由行动区（带加载防重入） */}
                    <form onSubmit={handleImproviseSubmit} className="border-t border-[#241911]/12 pt-3">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={improviseInput}
                          maxLength={MAX_IMPROVISE_CHARS}
                          disabled={isActing}
                          onChange={(e) => setImproviseInput(e.target.value)}
                          onCompositionStart={() => setIsComposing(true)}
                          onCompositionEnd={() => setIsComposing(false)}
                          placeholder={copy.improvisePlaceholder}
                          className="min-w-0 flex-1 rounded-[4px] border border-[#241911]/25 bg-[#fbf6e8] px-3 py-2 text-sm text-[#241911] placeholder:text-[#7c6551] focus:border-[#a85412] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={isActing || !improviseInput.trim()}
                          className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-[4px] px-3.5 py-2 font-ledger text-xs font-semibold ${
                            isActing || !improviseInput.trim()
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
