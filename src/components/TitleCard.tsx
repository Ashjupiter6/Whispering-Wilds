import { useEffect } from 'react';
import { Volume2, VolumeX, ArrowRight, RotateCcw } from 'lucide-react';
import type { Language } from '../game/sharedCatalog.ts';
import { MAX_STEPS } from '../game/sharedCatalog.ts';
import { getUiCopy } from '../game/i18n.ts';
import { SceneArtwork } from './SceneArtwork.tsx';

interface TitleCardProps {
  lang: Language;
  soundEnabled: boolean;
  savedStep: number | null;
  onToggleLang: () => void;
  onToggleSound: () => void;
  onStartNew: () => void;
  onResume: () => void;
}

export function TitleCard({
  lang,
  soundEnabled,
  savedStep,
  onToggleLang,
  onToggleSound,
  onStartNew,
  onResume,
}: TitleCardProps) {
  const copy = getUiCopy(lang);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON' || tag === 'INPUT') return;
        e.preventDefault();
        if (savedStep !== null) {
          onResume();
        } else {
          onStartNew();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [savedStep, onResume, onStartNew]);

  return (
    <div className="animate-card-reveal flex flex-col gap-5 px-5 py-6">
      {/* Subtle utility header */}
      <div className="flex items-center justify-between border-b border-[#241911]/12 pb-3">
        <span className="font-ledger text-[11px] tracking-wide text-[#65503e]">
          {lang === 'en' ? 'Field Survival Edition' : '荒野求生手札'}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleLang}
            className="min-h-[34px] whitespace-nowrap shrink-0 rounded-[3px] border border-[#241911]/20 bg-[#efe4ca] px-2.5 py-1 font-ledger text-xs font-medium text-[#241911] transition-colors hover:bg-[#e5d5b1] focus-visible:outline-2 focus-visible:outline-[#a85412]"
            aria-label="Toggle language"
          >
            {lang === 'en' ? 'EN / 中文' : '中文 / EN'}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className="inline-flex min-h-[34px] min-w-[34px] shrink-0 items-center justify-center rounded-[3px] border border-[#241911]/20 bg-[#efe4ca] px-2 text-[#241911] transition-colors hover:bg-[#e5d5b1] focus-visible:outline-2 focus-visible:outline-[#a85412]"
            aria-label={soundEnabled ? copy.soundOn : copy.soundOff}
            title={soundEnabled ? copy.soundOn : copy.soundOff}
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-[#a85412]" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#65503e]" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Atmospheric Key Art */}
      <SceneArtwork artKey="clear" />

      {/* Bespoke SVG Emblem & Editorial Title Lockup */}
      <div className="flex flex-col items-center text-center">
        <svg
          width="44"
          height="28"
          viewBox="0 0 44 28"
          fill="none"
          aria-hidden="true"
          className="mb-2 text-[#a85412]"
        >
          <path
            d="M22 2L26 11L22 9L18 11L22 2Z"
            fill="currentColor"
          />
          <path
            d="M22 9V25M12 21L22 13L32 21M6 25H38"
            stroke="#241911"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#241911] [text-wrap:balance]">
          {copy.title}
        </h1>
        <p className="mt-2.5 max-w-[38ch] text-[15px] leading-relaxed text-[#4b392a]">
          {copy.subtitle}
        </p>
      </div>

      {/* Primary Action Stack */}
      <div className="mt-1 flex flex-col gap-2.5">
        {savedStep !== null ? (
          <>
            <button
              type="button"
              onClick={onResume}
              className="group flex min-h-[48px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-[4px] bg-[#241911] px-5 py-3 font-display text-base font-semibold text-[#f4ead2] transition-transform duration-150 hover:bg-[#342419] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a85412]"
            >
              <span>{copy.resumeExpedition}</span>
              <span className="font-ledger text-xs text-[#e8b47d]">
                ({savedStep}/{MAX_STEPS})
              </span>
              <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onStartNew}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-[4px] border border-[#241911]/25 bg-[#ece0c2] px-4 py-2.5 text-sm font-semibold text-[#241911] transition-colors duration-150 hover:bg-[#e3d2ab] focus-visible:outline-2 focus-visible:outline-[#a85412]"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#65503e]" aria-hidden="true" />
              <span>{copy.beginExpedition}</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onStartNew}
            className="group flex min-h-[48px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-[4px] bg-[#a85412] px-5 py-3 font-display text-base font-semibold text-[#fdf8ec] shadow-sm transition-transform duration-150 hover:bg-[#8f450d] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#241911]"
          >
            <span>{copy.beginExpedition}</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Single flat control hint */}
      <p className="text-center font-ledger text-[11px] text-[#65503e]">
        {copy.controlHint}
      </p>
    </div>
  );
}
