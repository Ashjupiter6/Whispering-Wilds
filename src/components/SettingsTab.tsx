import { useRestartConfirmation } from './useRestartConfirmation.ts';
import type { StorageSnapshot } from '../game/storage.ts';
import { useState } from 'react';
import { Globe, Volume2, VolumeX, Sparkles, RotateCcw, Home, Trash2 } from 'lucide-react';
import { getUiCopy } from '../game/i18n.ts';
import type { Language } from '../game/types.ts';
import { InkSectionHeader } from './InkPrimitives.tsx';

interface SettingsTabProps {
  snapshot: StorageSnapshot;
  lang: Language;
  soundEnabled: boolean;
  reducedMotion: boolean;
  isBusy: boolean;
  onToggleLang: () => void;
  onToggleSound: () => void;
  onToggleReducedMotion: () => void;
  onRestart: () => void;
  onReturnToTitle: () => void;
  onResetWorld: () => void;
}

export function SettingsTab({
  snapshot,
  lang,
  soundEnabled,
  reducedMotion,
  isBusy,
  onToggleLang,
  onToggleSound,
  onToggleReducedMotion,
  onRestart,
  onReturnToTitle,
  onResetWorld,
}: SettingsTabProps) {
  const copy = getUiCopy(lang);
  const [confirmRestart, handleRestartClick] = useRestartConfirmation(snapshot, onRestart);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleResetClick = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      window.setTimeout(() => setConfirmReset(false), 4000);
      return;
    }
    setConfirmReset(false);
    onResetWorld();
  };

  return (
    <div className="animate-ink-reveal flex flex-col gap-5 p-4 sm:p-5 text-paper-warm">
      <InkSectionHeader title={copy.settingsTitle} subtitle={copy.settingsSubtitle} />

      {/* Display & Accessibility */}
      <section className="flex flex-col gap-2.5">
        {/* Language */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-paper-warm/14 bg-[#1a1815] px-4 py-3">
          <div className="flex items-center gap-3">
            <Globe className="h-4 w-4 text-gold-base" />
            <div>
              <div className="font-display text-sm font-medium text-paper-light">
                {copy.languageLabel}
              </div>
              <div className="font-prose text-xs text-mist-mid">
                {lang === 'zh' ? '当前：简体中文（可随时切换英文）' : 'Current: English (switchable anytime)'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleLang}
            className="min-w-[84px] rounded-[2px] border border-gold-base/45 bg-[#25211b] px-3 py-1.5 font-ledger text-xs font-semibold text-gold-bright hover:bg-gold-base hover:text-gold-ink cursor-pointer transition-colors"
          >
            {lang === 'zh' ? '中文 / EN' : 'EN / 中文'}
          </button>
        </div>

        {/* Audio */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-paper-warm/14 bg-[#1a1815] px-4 py-3">
          <div className="flex items-center gap-3">
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-gold-base" />
            ) : (
              <VolumeX className="h-4 w-4 text-mist-mid" />
            )}
            <div>
              <div className="font-display text-sm font-medium text-paper-light">
                {copy.audioLabel}
              </div>
              <div className="font-prose text-xs text-mist-mid">
                {soundEnabled
                  ? lang === 'zh'
                    ? '已开启交互与事件提示音'
                    : 'Subtle interaction & event cues enabled'
                  : lang === 'zh'
                    ? '已静音'
                    : 'Audio muted'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleSound}
            className={`min-w-[84px] rounded-[2px] border px-3 py-1.5 font-ledger text-xs font-semibold cursor-pointer transition-colors ${
              soundEnabled
                ? 'border-gold-bright/60 bg-gold-base text-gold-ink'
                : 'border-paper-warm/18 bg-[#23201b] text-mist-soft hover:border-gold-base/40'
            }`}
          >
            {soundEnabled ? copy.soundOn : copy.soundOff}
          </button>
        </div>

        {/* Reduced Motion */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-paper-warm/14 bg-[#1a1815] px-4 py-3">
          <div className="flex items-center gap-3">
            <Sparkles className="h-4 w-4 text-gold-base" />
            <div>
              <div className="font-display text-sm font-medium text-paper-light">
                {copy.reducedMotionLabel}
              </div>
              <div className="font-prose text-xs text-mist-mid">
                {copy.reducedMotionDesc}
              </div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-label={copy.reducedMotionLabel}
            aria-checked={reducedMotion}
            onClick={onToggleReducedMotion}
            className={`min-w-[84px] rounded-[2px] border px-3 py-1.5 font-ledger text-xs font-semibold cursor-pointer transition-colors ${
              reducedMotion
                ? 'border-gold-bright/60 bg-gold-base text-gold-ink'
                : 'border-paper-warm/18 bg-[#23201b] text-mist-soft hover:border-gold-base/40'
            }`}
          >
            {reducedMotion
              ? lang === 'zh'
                ? '已开启'
                : 'On'
              : lang === 'zh'
                ? '已关闭'
                : 'Off'}
          </button>
        </div>
      </section>

      {/* Session & World Management */}
      <section
        aria-busy={isBusy}
        className="flex flex-col gap-2.5 border-t border-gold-base/18 pt-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-gold-bright">
            {copy.sessionActionsLabel}
          </h3>
          {isBusy && (
            <span
              id="settings-busy-reason"
              role="status"
              className="font-ledger text-[11px] text-gold-bright"
            >
              {lang === 'zh' ? '正在处理当前行动，请稍候…' : 'Processing current action…'}
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={isBusy}
            aria-describedby={isBusy ? 'settings-busy-reason' : undefined}
            onClick={onReturnToTitle}
            className="flex min-h-[40px] items-center justify-center gap-2 rounded-[2px] border border-paper-warm/18 bg-[#23201b] px-3 py-2 font-ledger text-xs font-medium text-paper-warm hover:border-gold-base/45 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Home className="h-3.5 w-3.5 text-gold-base" />
            <span>{copy.returnToTitle}</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            aria-describedby={isBusy ? 'settings-busy-reason' : undefined}
            onClick={handleRestartClick}
            className={`flex min-h-[40px] items-center justify-center gap-2 rounded-[2px] border px-3 py-2 font-ledger text-xs font-semibold cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
              confirmRestart
                ? 'border-vital-hp bg-seal-crimson text-[#fdf8ec]'
                : 'border-gold-base/35 bg-[#25211b] text-gold-bright hover:bg-[#312b22]'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>
              {confirmRestart
                ? lang === 'zh'
                  ? '再次点击确认重开本局'
                  : 'Click again to restart run'
                : lang === 'zh'
                  ? '重开当前远征（保留世界历史）'
                  : 'Restart Run (Keep World)'}
            </span>
          </button>
        </div>

        <button
          type="button"
          disabled={isBusy}
          aria-describedby={isBusy ? 'settings-busy-reason' : undefined}
          onClick={handleResetClick}
          className={`flex min-h-[38px] items-center justify-center gap-2 rounded-[2px] border px-3 py-2 font-ledger text-xs font-medium cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
            confirmReset
              ? 'border-vital-hp bg-seal-crimson text-[#fdf8ec]'
              : 'border-vital-hp/35 bg-[#1d1716] text-[#e8a39a] hover:border-vital-hp/60'
          }`}
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>
            {confirmReset
              ? lang === 'zh'
                ? '再次点击确认彻底清空跨周目世界历史'
                : 'Click again to erase all world history'
              : copy.resetWorld}
          </span>
        </button>
      </section>
    </div>
  );
}
