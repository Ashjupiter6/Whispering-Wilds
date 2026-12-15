import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Send, Sparkles, Loader2, Feather } from 'lucide-react';
import {
  ITEMS_CATALOG,
  MAX_IMPROVISE_CHARS,
  type ImproviseApiResponse,
  type ItemId,
  type Language,
} from './game/sharedCatalog.ts';
import {
  applyFixedChoice,
  applyImprovisedResponse,
  clearSavedGameState,
  craftItemRecipe,
  createNewRun,
  getAvailableChoices,
  getComputedStats,
  getEventById,
  getInventoryItemIds,
  loadSavedGameState,
  saveGameState,
  useConsumableItem,
  type GameState,
} from './game/engine.ts';
import { getUiCopy } from './game/i18n.ts';
import { wildsAudio } from './game/audio.ts';
import { TitleCard } from './components/TitleCard.tsx';
import { HudAndMemory, type ActiveTab } from './components/HudAndMemory.tsx';
import { InventoryTab } from './components/InventoryTab.tsx';
import { CharacterTab } from './components/CharacterTab.tsx';
import { EndChronicleCard } from './components/EndChronicleCard.tsx';
import {
  RichProse,
  SceneArtwork,
  resolveSceneArtKey,
} from './components/SceneArtwork.tsx';

interface PublicStats {
  expeditionsStarted: number;
  survivorsEvacuated: number;
}

export default function App() {
  const [lang, setLang] = useState<Language>('en');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('story');

  const [savedRunPreview, setSavedRunPreview] = useState<GameState | null>(() => {
    const loaded = loadSavedGameState();
    return loaded && loaded.phase === 'PLAYING' ? loaded : null;
  });

  const [state, setState] = useState<GameState>(() => createNewRun('TITLE'));

  // Free-text improvisation state
  const [improviseInput, setImproviseInput] = useState('');
  const [isComposing, setIsComposing] = useState(false);
  const [isSubmittingAi, setIsSubmittingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Chronicle generation state
  const [chronicleLoading, setChronicleLoading] = useState(false);
  const [chronicleError, setChronicleError] = useState<string | null>(null);

  // Visual feedback states
  const [hitShakeKey, setHitShakeKey] = useState(0);
  const [memoryPulse, setMemoryPulse] = useState(false);

  // Public expedition counters
  const [publicStats, setPublicStats] = useState<PublicStats | null>(null);
  const evacuationReportedRef = useRef(false);

  const copy = getUiCopy(lang);
  const stats = getComputedStats(state);
  const currentEvent = getEventById(state.currentEventId);
  const availableChoices = getAvailableChoices(currentEvent, state);
  const inventoryTotalCount = Object.values(state.inventory).reduce(
    (sum, n) => sum + (n ?? 0),
    0
  );

  // Sync audio mute state
  useEffect(() => {
    wildsAudio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  // Auto-save active run to localStorage
  useEffect(() => {
    if (state.phase === 'PLAYING') {
      saveGameState(state);
      setSavedRunPreview(state);
    } else if (state.phase === 'VICTORY' || state.phase === 'GAME_OVER') {
      clearSavedGameState();
      setSavedRunPreview(null);
    }
  }, [state]);

  // Fetch initial public telemetry counters
  useEffect(() => {
    let active = true;
    fetch('/api/stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PublicStats | null) => {
        if (active && data && typeof data.expeditionsStarted === 'number') {
          setPublicStats(data);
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
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PublicStats | null) => {
        if (data && typeof data.expeditionsStarted === 'number') {
          setPublicStats(data);
        }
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
            step: targetState.step,
            gold: targetState.gold,
            deeds: targetState.worldMemory.map((m) => m.label[targetLang]),
            items: getInventoryItemIds(targetState.inventory).map(
              (id) => ITEMS_CATALOG[id].name[targetLang]
            ),
            lang: targetLang,
          }),
        });
        if (!res.ok) {
          throw new Error(
            res.status === 429 ? getUiCopy(targetLang).rateLimitError : getUiCopy(targetLang).improviseError
          );
        }
        const data = (await res.json()) as { chronicle?: string };
        if (!data.chronicle) {
          throw new Error(getUiCopy(targetLang).improviseError);
        }
        setState((prev) => ({ ...prev, chronicle: data.chronicle ?? null }));
      } catch (err) {
        setChronicleError(
          err instanceof Error ? err.message : getUiCopy(targetLang).improviseError
        );
      } finally {
        setChronicleLoading(false);
      }
    },
    []
  );

  // Trigger chronicle & evacuation telemetry when run concludes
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
  }, [
    state.phase,
    state.chronicle,
    chronicleLoading,
    chronicleError,
    fetchChronicle,
    lang,
    reportPublicStat,
    state,
  ]);

  const triggerOutcomeFeedback = useCallback((next: GameState) => {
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

  const handleStartNew = useCallback(() => {
    wildsAudio.playStep();
    evacuationReportedRef.current = false;
    setAiError(null);
    setImproviseInput('');
    setChronicleError(null);
    setActiveTab('story');
    const fresh = createNewRun('PLAYING');
    setState(fresh);
    reportPublicStat('start');
  }, [reportPublicStat]);

  const handleResume = useCallback(() => {
    if (!savedRunPreview) return;
    wildsAudio.playClick();
    evacuationReportedRef.current = false;
    setAiError(null);
    setActiveTab('story');
    setState({ ...savedRunPreview, phase: 'PLAYING' });
  }, [savedRunPreview]);

  const handleChoiceSelect = useCallback(
    (choiceId: string) => {
      if (isSubmittingAi || state.phase !== 'PLAYING') return;
      setAiError(null);
      const next = applyFixedChoice(state, choiceId);
      setState(next);
      triggerOutcomeFeedback(next);
    },
    [isSubmittingAi, state, triggerOutcomeFeedback]
  );

  // Number key shortcuts 1-4 for fast story choices when not typing
  useEffect(() => {
    if (state.phase !== 'PLAYING' || activeTab !== 'story') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < availableChoices.length) {
        const entry = availableChoices[idx];
        if (!entry.disabledReason) {
          e.preventDefault();
          handleChoiceSelect(entry.choice.id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state.phase, activeTab, availableChoices, handleChoiceSelect]);

  const handleUseItem = useCallback(
    (itemId: ItemId) => {
      wildsAudio.playHeal();
      setState((prev) => useConsumableItem(prev, itemId));
    },
    []
  );

  const handleCraft = useCallback((recipeId: string) => {
    wildsAudio.playCraft();
    setState((prev) => craftItemRecipe(prev, recipeId));
  }, []);

  const handleImproviseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isComposing || isSubmittingAi || state.phase !== 'PLAYING') return;

    const trimmed = improviseInput.trim();
    if (!trimmed || trimmed.length > MAX_IMPROVISE_CHARS) return;

    wildsAudio.playClick();
    setIsSubmittingAi(true);
    setAiError(null);

    try {
      const res = await fetch('/api/improvise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: trimmed,
          eventId: currentEvent.id,
          eventTitle: currentEvent.title[lang],
          eventDescription: currentEvent.description[lang].replace(/\[\[|\]\]/g, ''),
          step: state.step,
          weather: state.weather,
          atk: stats.atk,
          def: stats.def,
          inventoryIds: getInventoryItemIds(state.inventory),
          worldMemoryFlags: state.worldMemory.map((m) => m.flag),
          lang,
        }),
      });

      if (res.status === 429) {
        setAiError(copy.rateLimitError);
        return;
      }
      if (!res.ok) {
        setAiError(copy.improviseError);
        return;
      }

      const data = (await res.json()) as ImproviseApiResponse;
      const next = applyImprovisedResponse(state, data, lang);
      setState(next);
      setImproviseInput('');
      triggerOutcomeFeedback(next);
    } catch {
      setAiError(copy.improviseError);
    } finally {
      setIsSubmittingAi(false);
    }
  };

  const handleToggleLang = () => {
    wildsAudio.playClick();
    setLang((prev) => (prev === 'en' ? 'zh' : 'en'));
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    wildsAudio.setEnabled(next);
    if (next) wildsAudio.playClick();
  };

  const sceneArtKey = resolveSceneArtKey(state.weather, currentEvent.artOverride);
  const isNpcScene = currentEvent.npc === 'erin' || currentEvent.npc === 'marrow';

  return (
    <div className="flex min-h-dvh flex-col items-center justify-between px-3 py-4 sm:py-6">
      {/* Main Centered Parchment Folio Card (max-width 480px) */}
      <main
        key={hitShakeKey > 0 ? `shake-${hitShakeKey}` : 'folio'}
        className={`parchment-sheet w-full max-w-[480px] overflow-hidden rounded-[6px] border border-[#241911]/30 ${
          hitShakeKey > 0 ? 'animate-hit-shake' : ''
        }`}
      >
        {state.phase === 'TITLE' ? (
          <TitleCard
            lang={lang}
            soundEnabled={soundEnabled}
            savedStep={savedRunPreview ? savedRunPreview.step : null}
            onToggleLang={handleToggleLang}
            onToggleSound={handleToggleSound}
            onStartNew={handleStartNew}
            onResume={handleResume}
          />
        ) : (
          <>
            <HudAndMemory
              lang={lang}
              soundEnabled={soundEnabled}
              activeTab={activeTab}
              hp={state.hp}
              maxHp={state.maxHp}
              atk={stats.atk}
              def={stats.def}
              gold={state.gold}
              step={state.step}
              weather={state.weather}
              worldMemory={state.worldMemory}
              highlightedFlag={state.lastHighlightedFlag}
              worldRememberedPulse={memoryPulse}
              inventoryCount={inventoryTotalCount}
              onSelectTab={(tab) => {
                wildsAudio.playClick();
                setActiveTab(tab);
              }}
              onToggleLang={handleToggleLang}
              onToggleSound={handleToggleSound}
              onRestart={handleStartNew}
            />

            {state.phase === 'VICTORY' || state.phase === 'GAME_OVER' ? (
              <EndChronicleCard
                lang={lang}
                state={state}
                chronicleLoading={chronicleLoading}
                chronicleError={chronicleError}
                onRetryChronicle={() => fetchChronicle(state, lang)}
                onPlayAgain={handleStartNew}
              />
            ) : activeTab === 'inventory' ? (
              <InventoryTab
                lang={lang}
                hp={state.hp}
                maxHp={state.maxHp}
                inventory={state.inventory}
                onUseItem={handleUseItem}
                onCraft={handleCraft}
              />
            ) : activeTab === 'character' ? (
              <CharacterTab lang={lang} state={state} />
            ) : (
              /* STORY TAB */
              <div className="flex flex-col gap-3.5 px-4 py-4">
                {/* Recent Turn Outcome Recap */}
                {state.lastOutcome && (
                  <section
                    key={state.lastOutcome.turnStamp}
                    className="animate-card-reveal rounded-[4px] border border-[#241911]/15 bg-[#ebe0c5]/75 px-3.5 py-2.5"
                    aria-live="polite"
                  >
                    <p className="text-[13.5px] leading-relaxed text-[#35261a]">
                      <RichProse text={state.lastOutcome.narrative[lang]} />
                    </p>
                    {state.lastOutcome.badges.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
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

                {/* Active Encounter Card */}
                <article
                  key={`${currentEvent.id}-${state.turn}`}
                  className="animate-card-reveal flex flex-col gap-3"
                >
                  {isNpcScene ? (
                    <div className="flex items-start gap-3.5 rounded-[4px] border border-[#241911]/15 bg-[#f7efdc]/90 p-3">
                      <SceneArtwork artKey={sceneArtKey} portrait />
                      <div className="min-w-0 flex-1">
                        <h2 className="font-display text-lg font-bold leading-snug text-[#241911] [text-wrap:balance]">
                          {currentEvent.title[lang]}
                        </h2>
                        <p className="mt-1.5 text-[14.5px] leading-relaxed text-[#241911]">
                          <RichProse text={currentEvent.description[lang]} />
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <SceneArtwork artKey={sceneArtKey} compact />
                      <div>
                        <h2 className="font-display text-xl font-bold leading-snug text-[#241911] [text-wrap:balance]">
                          {currentEvent.title[lang]}
                        </h2>
                        <p className="mt-1.5 text-[15px] leading-relaxed text-[#241911]">
                          <RichProse text={currentEvent.description[lang]} />
                        </p>
                      </div>
                    </>
                  )}
                </article>

                {/* Instant Deterministic Choice Cards */}
                <div className="flex flex-col gap-2">
                  {availableChoices.map(({ choice, unlockedByItem, disabledReason }, index) => {
                    const isSpecial = Boolean(unlockedByItem || choice.isMemoryChoice);
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        disabled={Boolean(disabledReason) || isSubmittingAi}
                        onClick={() => handleChoiceSelect(choice.id)}
                        className={`group flex min-h-[48px] w-full flex-col items-start gap-1 rounded-[4px] border px-3.5 py-2.5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#a85412] ${
                          disabledReason
                            ? 'cursor-not-allowed border-[#241911]/12 bg-[#eadec1]/60 opacity-60'
                            : isSpecial
                              ? 'border-[#a85412]/45 bg-[#f8efe0] hover:border-[#a85412] hover:bg-[#f2e2c4] active:scale-[0.995]'
                              : 'border-[#241911]/20 bg-[#f6ecd7] hover:border-[#241911]/45 hover:bg-[#ede0c1] active:scale-[0.995]'
                        }`}
                      >
                        <div className="flex w-full items-baseline justify-between gap-2">
                          <span className="text-[14px] font-semibold leading-snug text-[#241911]">
                            <span className="mr-1.5 font-ledger text-xs text-[#65503e]">
                              {index + 1}.
                            </span>
                            {choice.label[lang]}
                          </span>

                          {unlockedByItem && (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-[2px] border border-[#a85412]/35 bg-[#a85412]/10 px-1.5 py-0.5 font-ledger text-[10px] font-semibold text-[#853e0a]">
                              <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                              <span>{ITEMS_CATALOG[unlockedByItem].name[lang]}</span>
                            </span>
                          )}

                          {!unlockedByItem && choice.isMemoryChoice && (
                            <span className="shrink-0 rounded-[2px] border border-[#a85412]/35 bg-[#a85412]/10 px-1.5 py-0.5 font-ledger text-[10px] font-semibold text-[#853e0a]">
                              {copy.memoryBranch}
                            </span>
                          )}
                        </div>

                        {(choice.hint || disabledReason) && (
                          <span className="font-ledger text-[11px] text-[#65503e]">
                            {disabledReason ? disabledReason[lang] : choice.hint?.[lang]}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Single-line Gemini AI Improvisation & NPC Talk Form */}
                <form
                  onSubmit={handleImproviseSubmit}
                  className="mt-1 border-t border-[#241911]/14 pt-3"
                >
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Feather
                        className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#65503e]"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={improviseInput}
                        maxLength={MAX_IMPROVISE_CHARS}
                        disabled={isSubmittingAi}
                        onChange={(e) => {
                          setImproviseInput(e.target.value.slice(0, MAX_IMPROVISE_CHARS));
                          if (aiError) setAiError(null);
                        }}
                        onCompositionStart={() => setIsComposing(true)}
                        onCompositionEnd={() => setIsComposing(false)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && (isComposing || e.nativeEvent.isComposing)) {
                            e.preventDefault();
                          }
                        }}
                        placeholder={copy.improvisePlaceholder}
                        aria-label={copy.improvisePlaceholder}
                        className="min-h-[44px] w-full rounded-[4px] border border-[#241911]/25 bg-[#faf4e4] py-2 pl-8 pr-3 text-[13.5px] text-[#241911] placeholder:text-[#7c6652] focus:border-[#a85412] focus:outline-none disabled:opacity-60"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmittingAi || improviseInput.trim().length === 0}
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[4px] bg-[#241911] px-3.5 font-ledger text-xs font-semibold text-[#f4ead2] transition-colors hover:bg-[#3a291d] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-[#a85412]"
                    >
                      {isSubmittingAi ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{copy.improviseSend}</span>
                    </button>
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-2 font-ledger text-[10.5px]">
                    <span className={aiError ? 'text-[#8f2424]' : 'text-[#65503e]'}>
                      {isSubmittingAi
                        ? copy.improviseThinking
                        : aiError ?? copy.improviseHint}
                    </span>
                    <span
                      className={`shrink-0 ${
                        improviseInput.length >= MAX_IMPROVISE_CHARS
                          ? 'font-semibold text-[#a85412]'
                          : 'text-[#65503e]'
                      }`}
                    >
                      {improviseInput.length}/{MAX_IMPROVISE_CHARS}
                    </span>
                  </div>
                </form>
              </div>
            )}
          </>
        )}
      </main>

      {/* Subtle Public Expedition Activity Footer */}
      <footer className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center font-ledger text-[11px] text-[#cbb89d]/75">
        <span>
          {copy.footerExpeditions}:{' '}
          <strong className="font-semibold text-[#f4ead2]/90">
            {publicStats ? publicStats.expeditionsStarted.toLocaleString() : '—'}
          </strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          {copy.footerEvacuated}:{' '}
          <strong className="font-semibold text-[#e2a362]">
            {publicStats ? publicStats.survivorsEvacuated.toLocaleString() : '—'}
          </strong>
        </span>
      </footer>
    </div>
  );
}
