import { useEffect } from 'react';
import { Volume2, VolumeX, ArrowRight, RotateCcw, Shuffle, Skull, Compass, History } from 'lucide-react';
import type { CharacterOrigin, Language, WorldHistory } from '../game/types.ts';
import { getUiCopy } from '../game/i18n.ts';
import { SceneArtwork } from './SceneArtwork.tsx';

interface TitleCardProps {
  lang: Language;
  soundEnabled: boolean;
  hasSavedRun: boolean;
  savedOriginName: string | null;
  savedTurn: number | null;
  previewOrigin: CharacterOrigin;
  world: WorldHistory;
  onToggleLang: () => void;
  onToggleSound: () => void;
  onRerollOrigin: () => void;
  onStartNew: () => void;
  onResume: () => void;
  onResetWorld: () => void;
}

export function TitleCard({
  lang,
  soundEnabled,
  hasSavedRun,
  savedOriginName,
  savedTurn,
  previewOrigin,
  world,
  onToggleLang,
  onToggleSound,
  onRerollOrigin,
  onStartNew,
  onResume,
  onResetWorld,
}: TitleCardProps) {
  const copy = getUiCopy(lang);
  const chartedCount = Object.keys(world.chartedNodes).length;
  const activeCorpses = world.corpses.filter((c) => !c.looted).length;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON' || tag === 'INPUT') return;
        e.preventDefault();
        if (hasSavedRun) onResume();
        else onStartNew();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasSavedRun, onResume, onStartNew]);

  return (
    <div className="animate-card-reveal flex flex-col gap-5 px-5 py-6">
      <div className="flex items-center justify-between border-b border-[#241911]/12 pb-3">
        <span className="font-ledger text-[11px] tracking-wide text-[#65503e]">
          {lang === 'zh'
            ? `V0.1 荒野手札 · 第 ${world.generation} 代探索者`
            : `V0.1 Edition · Generation ${world.generation}`}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleLang}
            className="min-h-[34px] whitespace-nowrap shrink-0 rounded-[3px] border border-[#241911]/20 bg-[#efe4ca] px-2.5 py-1 font-ledger text-xs font-medium text-[#241911] transition-colors hover:bg-[#e5d5b1]"
          >
            {lang === 'zh' ? '中文 / EN' : 'EN / 中文'}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className="inline-flex min-h-[34px] min-w-[34px] shrink-0 items-center justify-center rounded-[3px] border border-[#241911]/20 bg-[#efe4ca] px-2 text-[#241911] transition-colors hover:bg-[#e5d5b1]"
            aria-label={soundEnabled ? copy.soundOn : copy.soundOff}
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-[#a85412]" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#65503e]" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <SceneArtwork artKey="clear" compact />

      <div className="flex flex-col items-center text-center">
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#241911]">
          {copy.title}
        </h1>
        <p className="mt-2 max-w-[46ch] text-[14px] leading-relaxed text-[#4b392a]">
          {copy.subtitle}
        </p>
      </div>

      {/* 跨周目世界历史概览 */}
      <div className="grid grid-cols-3 gap-2 rounded-[4px] border border-[#241911]/15 bg-[#ebe0c5]/70 p-3 text-center">
        <div>
          <div className="flex items-center justify-center gap-1 font-ledger text-[10px] text-[#65503e]">
            <Compass className="h-3 w-3 text-[#a85412]" />
            <span>{lang === 'zh' ? '已测绘节点' : 'Charted'}</span>
          </div>
          <div className="mt-0.5 font-ledger text-sm font-bold text-[#241911]">
            {chartedCount}/14
          </div>
        </div>
        <div>
          <div className="flex items-center justify-center gap-1 font-ledger text-[10px] text-[#65503e]">
            <Skull className="h-3 w-3 text-[#8f2424]" />
            <span>{lang === 'zh' ? '未知遗体' : 'Corpses'}</span>
          </div>
          <div className="mt-0.5 font-ledger text-sm font-bold text-[#241911]">
            {activeCorpses}
          </div>
        </div>
        <div>
          <div className="flex items-center justify-center gap-1 font-ledger text-[10px] text-[#65503e]">
            <History className="h-3 w-3 text-[#65503e]" />
            <span>{lang === 'zh' ? '永久陨落NPC' : 'Slain Unique'}</span>
          </div>
          <div className="mt-0.5 font-ledger text-sm font-bold text-[#241911]">
            {world.slainUniqueNpcIds.length}
          </div>
        </div>
      </div>

      {/* 即将扮演的新角色身份预览 */}
      <div className="rounded-[4px] border border-[#241911]/18 bg-[#f7efdc] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="font-ledger text-[10px] font-semibold uppercase tracking-wide text-[#a85412]">
              {lang === 'zh' ? '新角色身份' : 'Next Traveler Identity'}
            </span>
            <h2 className="font-display text-lg font-bold text-[#241911]">
              {previewOrigin.name[lang]} ·{' '}
              <span className="text-sm font-normal text-[#65503e]">
                {previewOrigin.title[lang]}
              </span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onRerollOrigin}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-[3px] border border-[#241911]/20 bg-[#efe4ca] px-2.5 py-1 font-ledger text-[11px] font-semibold text-[#241911] hover:bg-[#e4d3ae]"
          >
            <Shuffle className="h-3 w-3" />
            <span>{copy.rerollOrigin}</span>
          </button>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-[#4b392a]">
          {previewOrigin.description[lang]}
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2 font-ledger text-[11px] text-[#241911]">
          <span className="rounded-[2px] border border-[#241911]/15 bg-[#efe4ca] px-1.5 py-0.5">
            {copy.hp}: {previewOrigin.maxHp}
          </span>
          <span className="rounded-[2px] border border-[#241911]/15 bg-[#efe4ca] px-1.5 py-0.5">
            {copy.stamina}: {previewOrigin.maxStamina}
          </span>
          <span className="rounded-[2px] border border-[#241911]/15 bg-[#efe4ca] px-1.5 py-0.5">
            {copy.sanity}: {previewOrigin.initialSanity}/{previewOrigin.maxSanity}
          </span>
          <span className="rounded-[2px] border border-[#241911]/15 bg-[#efe4ca] px-1.5 py-0.5">
            {copy.mana}: {previewOrigin.maxMana}
          </span>
          <span className="rounded-[2px] border border-[#241911]/15 bg-[#efe4ca] px-1.5 py-0.5">
            {copy.baseCombat}: {previewOrigin.baseCombat}
          </span>
        </div>
      </div>

      {/* 主操作按钮 */}
      <div className="flex flex-col gap-2.5">
        {hasSavedRun && (
          <button
            type="button"
            onClick={onResume}
            className="group flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[4px] bg-[#241911] px-5 py-3 font-display text-base font-semibold text-[#f4ead2] transition-colors hover:bg-[#342419]"
          >
            <span>{copy.resumeExpedition}</span>
            {savedOriginName && savedTurn !== null && (
              <span className="font-ledger text-xs text-[#e8b47d]">
                ({savedOriginName} · T{savedTurn})
              </span>
            )}
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        )}

        <button
          type="button"
          onClick={onStartNew}
          className={`group flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[4px] px-5 py-3 font-display text-base font-semibold transition-colors ${
            hasSavedRun
              ? 'border border-[#241911]/25 bg-[#ece0c2] text-[#241911] hover:bg-[#e1d0a8]'
              : 'bg-[#a85412] text-[#fdf8ec] shadow-sm hover:bg-[#8f450d]'
          }`}
        >
          {hasSavedRun && <RotateCcw className="h-4 w-4 text-[#65503e]" />}
          <span>{copy.beginExpedition}</span>
          {!hasSavedRun && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
        </button>

        {world.generation > 1 && (
          <button
            type="button"
            onClick={onResetWorld}
            className="self-center font-ledger text-[11px] text-[#65503e] underline decoration-[#65503e]/40 hover:text-[#8f2424]"
          >
            {copy.resetWorld}
          </button>
        )}
      </div>

      <p className="text-center font-ledger text-[11px] text-[#65503e]">
        {copy.controlHint}
      </p>
    </div>
  );
}
