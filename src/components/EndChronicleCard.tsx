import { useState } from 'react';
import { Copy, Check, RotateCcw, RefreshCw } from 'lucide-react';
import { MAX_STEPS, type Language } from '../game/sharedCatalog.ts';
import type { GameState } from '../game/engine.ts';
import { getUiCopy } from '../game/i18n.ts';
import { RichProse, SceneArtwork } from './SceneArtwork.tsx';

interface EndChronicleCardProps {
  lang: Language;
  state: GameState;
  chronicleLoading: boolean;
  chronicleError: string | null;
  onRetryChronicle: () => void;
  onPlayAgain: () => void;
}

export function EndChronicleCard({
  lang,
  state,
  chronicleLoading,
  chronicleError,
  onRetryChronicle,
  onPlayAgain,
}: EndChronicleCardProps) {
  const copy = getUiCopy(lang);
  const [copied, setCopied] = useState(false);

  const isVictory = state.phase === 'VICTORY';
  const isSecret =
    state.ending === 'VICTORY_SECRET_ERIN' || state.ending === 'VICTORY_SECRET_MARROW';

  const heading = isSecret
    ? copy.secretVictoryTitle
    : isVictory
      ? copy.victoryTitle
      : copy.gameOverTitle;

  const handleCopyShare = async () => {
    const deedsSummary =
      state.worldMemory.length > 0
        ? state.worldMemory
            .slice(-3)
            .map((m) => m.label[lang])
            .join(' · ')
        : lang === 'en'
          ? 'Unmarked passage'
          : '无声独行';

    const cardText =
      lang === 'en'
        ? `Whispering Wilds — ${heading}\nStep ${state.step}/${MAX_STEPS} · Gold ${state.gold} · Deeds ${state.worldMemory.length}\nMemory: ${deedsSummary}\n"${state.chronicle ?? ''}"`
        : `低语荒野 — ${heading}\n步数 ${state.step}/${MAX_STEPS} · 金币 ${state.gold} · 因果 ${state.worldMemory.length}\n世界记忆：${deedsSummary}\n「${state.chronicle ?? ''}」`;

    try {
      await navigator.clipboard.writeText(cardText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Fallback copy via temporary textarea if clipboard API is restricted in iframe
      const textarea = document.createElement('textarea');
      textarea.value = cardText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2400);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  return (
    <div className="animate-card-reveal flex flex-col gap-4 px-5 py-5">
      <SceneArtwork artKey={isVictory ? 'beacon' : 'blizzard'} compact />

      <div className="text-center">
        <p className="font-ledger text-[11px] font-semibold tracking-wide text-[#a85412]">
          {isVictory
            ? lang === 'en'
              ? 'Expedition Complete'
              : '远征生还'
            : lang === 'en'
              ? 'Expedition Ended'
              : '远征终结'}
        </p>
        <h2 className="mt-1 font-display text-2xl font-bold text-[#241911] [text-wrap:balance]">
          {heading}
        </h2>
        {state.lastOutcome && (
          <p className="mt-2 text-sm leading-relaxed text-[#3e2e21]">
            <RichProse text={state.lastOutcome.narrative[lang]} />
          </p>
        )}
      </div>

      {/* Shareable Ledger Summary */}
      <div className="rounded-[4px] border border-[#241911]/18 bg-[#f7efdc] p-4">
        <div className="grid grid-cols-3 divide-x divide-[#241911]/12 border-b border-[#241911]/12 pb-3 text-center">
          <div>
            <div className="font-ledger text-[10px] text-[#65503e]">
              {copy.stepsReached}
            </div>
            <div className="mt-0.5 font-ledger text-base font-semibold text-[#241911]">
              {state.step}/{MAX_STEPS}
            </div>
          </div>
          <div>
            <div className="font-ledger text-[10px] text-[#65503e]">
              {copy.deedsRecorded}
            </div>
            <div className="mt-0.5 font-ledger text-base font-semibold text-[#241911]">
              {state.worldMemory.length}
            </div>
          </div>
          <div>
            <div className="font-ledger text-[10px] text-[#65503e]">
              {copy.goldCarried}
            </div>
            <div className="mt-0.5 font-ledger text-base font-semibold text-[#a85412]">
              {state.gold}
            </div>
          </div>
        </div>

        <div className="mt-3">
          <div className="font-ledger text-[10px] font-semibold tracking-wide text-[#65503e]">
            {copy.chronicleHeading}
          </div>
          {chronicleLoading ? (
            <p className="mt-1.5 text-sm italic text-[#65503e]">
              {copy.chronicleLoading}
            </p>
          ) : state.chronicle ? (
            <p className="mt-1.5 text-[14px] italic leading-relaxed text-[#241911]">
              “{state.chronicle}”
            </p>
          ) : (
            <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-[#8f2424]">
              <span>{chronicleError ?? copy.improviseError}</span>
              <button
                type="button"
                onClick={onRetryChronicle}
                className="inline-flex shrink-0 items-center gap-1 rounded-[3px] border border-[#241911]/20 bg-[#efe4ca] px-2 py-1 font-ledger text-[11px] text-[#241911] hover:bg-[#e4d3ae]"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>{lang === 'en' ? 'Retry' : '重试'}</span>
              </button>
            </div>
          )}
        </div>

        {state.worldMemory.length > 0 && (
          <div className="mt-3 border-t border-[#241911]/10 pt-2.5 text-xs text-[#4d3b2b]">
            {state.worldMemory.slice(-3).map((mem, idx) => (
              <span key={mem.flag}>
                {idx > 0 && (
                  <span className="mx-1.5 text-[#65503e]" aria-hidden="true">
                    ·
                  </span>
                )}
                <span>{mem.label[lang]}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Share & Play Again Actions */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={handleCopyShare}
          className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[4px] border border-[#241911]/25 bg-[#ece0c2] px-4 py-2.5 font-ledger text-xs font-semibold text-[#241911] transition-colors hover:bg-[#e1d1aa] focus-visible:outline-2 focus-visible:outline-[#a85412]"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-[#285935]" aria-hidden="true" />
              <span className="text-[#285935]">{copy.copiedShare}</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4 text-[#65503e]" aria-hidden="true" />
              <span>{copy.copyShare}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onPlayAgain}
          className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[4px] bg-[#a85412] px-4 py-2.5 font-display text-sm font-semibold text-[#fdf8ec] transition-colors hover:bg-[#8b430d] focus-visible:outline-2 focus-visible:outline-[#241911]"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>{copy.playAgain}</span>
        </button>
      </div>
    </div>
  );
}
