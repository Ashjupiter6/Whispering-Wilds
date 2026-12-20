import { UI_ART_ASSETS } from '../assets/art/manifest.ts';
import { useRestartConfirmation } from './useRestartConfirmation.ts';
import { useEffect, useState } from 'react';
import {
  BookOpenText,
  Volume2,
  VolumeX,
  ArrowRight,
  RotateCcw,
  Shuffle,
  Skull,
  Compass,
  History,
  AlertTriangle,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { APP_VERSION_LABEL } from '../game/config.ts';
import { getAvailableCorpseItems } from '../game/events/worldRelations.ts';
import { canRecoverIntoWorld, type StorageSnapshot } from '../game/storage.ts';
import type { CharacterOrigin, Language, WorldHistory } from '../game/types.ts';
import { getUiCopy } from '../game/i18n.ts';
import { InkDivider } from './InkPrimitives.tsx';
import { SceneArtwork } from './SceneArtwork.tsx';

interface TitleCardProps {
  lang: Language;
  soundEnabled: boolean;
  reducedMotion: boolean;
  artworkVisible?: boolean;
  textOnlyMode?: boolean;
  isBusy: boolean;
  snapshot: StorageSnapshot;
  hasSavedRun: boolean;
  savedOriginName: string | null;
  savedTurn: number | null;
  previewOrigin: CharacterOrigin;
  world: WorldHistory;
  notice: string | null;
  onToggleLang: () => void;
  onToggleSound: () => void;
  onToggleReducedMotion: () => void;
  onToggleTextOnly?: () => void;
  onRerollOrigin: () => void;
  onStartNew: () => void;
  onResume: () => void;
  onResetWorld: () => void;
  onRetryLoad: () => void;
  onRecoverNewRun: () => void;
  onForceRebuildWorld: () => void;
}

export function TitleCard({
  lang,
  soundEnabled,
  reducedMotion,
  artworkVisible = true,
  textOnlyMode = false,
  isBusy,
  snapshot,
  hasSavedRun,
  savedOriginName,
  savedTurn,
  previewOrigin,
  world,
  notice,
  onToggleLang,
  onToggleSound,
  onToggleReducedMotion,
  onToggleTextOnly,
  onRerollOrigin,
  onStartNew,
  onResume,
  onResetWorld,
  onRetryLoad,
  onRecoverNewRun,
  onForceRebuildWorld,
}: TitleCardProps) {
  const copy = getUiCopy(lang);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmStartNew, confirmRestart] = useRestartConfirmation(snapshot, onStartNew, previewOrigin.id);
  const [recoveryTarget, setRecoveryTarget] = useState<StorageSnapshot | null>(null);
  const [rebuildTarget, setRebuildTarget] = useState<StorageSnapshot | null>(null);
  const confirmRecoverRun = recoveryTarget === snapshot;
  const confirmForceRebuild = rebuildTarget === snapshot;

  const chartedCount = Object.keys(world.chartedNodes).length;
  const activeCorpses = world.corpses.filter(
    (c) => !c.looted && getAvailableCorpseItems(c).length > 0
  ).length;
  const hasStorageIssue = snapshot.status !== 'OK' && snapshot.status !== 'EMPTY';
  const recoverable = canRecoverIntoWorld(snapshot);
  const canRebuild = snapshot.status === 'CORRUPTED' || snapshot.status === 'MIGRATION_WARNING';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON' || tag === 'INPUT') return;
        if (hasStorageIssue || isBusy) return;
        e.preventDefault();
        if (hasSavedRun) onResume();
        else onStartNew();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasSavedRun, hasStorageIssue, isBusy, onResume, onStartNew]);

  const handleResetClick = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      window.setTimeout(() => setConfirmReset(false), 3500);
      return;
    }
    setConfirmReset(false);
    onResetWorld();
  };

  const handleRecoverClick = () => {
    if (!recoverable) return;
    setRebuildTarget(null);
    if (!confirmRecoverRun) {
      setRecoveryTarget(snapshot);
      window.setTimeout(() => setRecoveryTarget(null), 4000);
      return;
    }
    setRecoveryTarget(null);
    onRecoverNewRun();
  };

  const handleRebuildClick = () => {
    setRecoveryTarget(null);
    if (!confirmForceRebuild) {
      setRebuildTarget(snapshot);
      window.setTimeout(() => setRebuildTarget(null), 4000);
      return;
    }
    setRebuildTarget(null);
    onForceRebuildWorld();
  };

  return (
    <div className="journal-cover animate-ink-reveal flex flex-col bg-[#161411] text-[#f3ece0]">
      {/* 顶栏：版本、世代与语言/音效/动效控制 */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-gold-base/20 bg-ink-void px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          {artworkVisible && (
            <span
              aria-hidden="true"
              className="h-8 w-8 shrink-0 bg-contain bg-center bg-no-repeat"
              style={{ backgroundImage: `url(${UI_ART_ASSETS.waxSeal})` }}
            />
          )}
          <span className="font-ledger text-[11px] tracking-[0.08em] text-[#b8b0a2]">
            {lang === 'zh'
              ? `${APP_VERSION_LABEL.zh} · 第 ${world.generation} 代探索者`
              : `${APP_VERSION_LABEL.en} · Generation ${world.generation}`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onToggleTextOnly && (
            <button
              type="button"
              onClick={onToggleTextOnly}
              className={`ink-btn inline-flex min-h-[32px] items-center gap-1 rounded-[2px] border px-2.5 py-1 font-ledger text-[11px] transition-colors ${
                textOnlyMode
                  ? 'border-gold-base/60 bg-gold-base/18 text-gold-bright'
                  : 'border-gold-base/20 bg-[#1c1a16] text-[#b8b0a2] hover:border-gold-base/40 hover:text-[#f3ece0]'
              }`}
              aria-pressed={textOnlyMode}
              aria-label={lang === 'zh' ? '纯文字模式' : 'Text-Only Mode'}
            >
              <BookOpenText className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">
                {textOnlyMode
                  ? lang === 'zh'
                    ? '纯文字模式'
                    : 'Text-Only'
                  : lang === 'zh'
                    ? '图文模式'
                    : 'Illustrated'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleReducedMotion}
            className={`inline-flex min-h-[32px] items-center gap-1 rounded-[2px] border px-2.5 py-1 font-ledger text-[11px] transition-colors ${
              reducedMotion
                ? 'border-gold-base/50 bg-gold-base/15 text-gold-bright'
                : 'border-gold-base/20 bg-[#1c1a16] text-[#b8b0a2] hover:border-gold-base/40 hover:text-[#f3ece0]'
            }`}
            title={copy.reducedMotionLabel}
            aria-pressed={reducedMotion}
            aria-label={copy.reducedMotionLabel}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">
              {reducedMotion
                ? lang === 'zh'
                  ? '已减弱动效'
                  : 'Calm Motion'
                : lang === 'zh'
                  ? '水墨动效'
                  : 'Ink Motion'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleLang}
            className="min-h-[32px] shrink-0 whitespace-nowrap rounded-[2px] border border-gold-base/25 bg-[#1c1a16] px-2.5 py-1 font-ledger text-xs font-medium text-[#e7dfd1] transition-colors hover:border-gold-base/55 hover:text-paper-light"
          >
            {lang === 'zh' ? '中文 / EN' : 'EN / 中文'}
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            className="inline-flex min-h-[32px] min-w-[32px] shrink-0 items-center justify-center rounded-[2px] border border-gold-base/25 bg-[#1c1a16] px-2 text-[#e7dfd1] transition-colors hover:border-gold-base/55"
            aria-label={soundEnabled ? copy.soundOn : copy.soundOff}
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-gold-bright" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#8c8477]" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* 水墨卷首主视觉区（纯文字模式自动隐藏插画并回收空间） */}
      <div className="cover-plate relative overflow-hidden border-b border-gold-base/18">
        {artworkVisible && <SceneArtwork artKey="clear" lang={lang} hero />}
        <div
          className={`relative z-10 px-5 pb-6 text-center sm:px-8 ${
            artworkVisible ? '-mt-14 pt-2 sm:-mt-20' : 'pt-6'
          }`}
        >
          <p className="font-ledger text-[11px] uppercase tracking-[0.26em] text-gold-bright/85">
            WHISPERING WILDS
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-[0.14em] text-paper-light sm:text-4xl">
            {copy.title}
          </h1>
          <p className="mx-auto mt-2.5 max-w-[52ch] text-[14px] leading-relaxed text-mist-light">
            {copy.subtitle}
          </p>
        </div>
      </div>

      {/* 主体：提示、存档异常恢复、跨代概览、角色身份创建与启程 */}
      <div className="mx-auto flex w-full max-w-[780px] flex-col gap-5 px-5 py-6 sm:px-8">
        {notice && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[2px] border border-[#b4433a]/50 bg-[#b4433a]/12 px-3.5 py-2.5 text-xs text-[#f0b9b4]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#d46960]" />
            <span>{notice}</span>
          </div>
        )}

        {hasStorageIssue && (
          <div className="flex flex-col gap-2.5 rounded-[2px] border border-[#b4433a]/55 bg-[#261614] p-4 text-xs text-[#f2cbc7]">
            <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#f7d8d5]">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#d46960]" />
              <span>
                {lang === 'zh'
                  ? `存档异常 (${snapshot.status}${snapshot.integrityIssue ? ` · ${snapshot.integrityIssue}` : ''})`
                  : `Storage Anomaly (${snapshot.status})`}
              </span>
            </div>
            <p className="leading-relaxed text-[#e6c3bf]">
              {snapshot.status === 'STORAGE_UNAVAILABLE'
                ? lang === 'zh'
                  ? '当前浏览器环境拒绝访问本地存储，进度无法持久化。请开启存储权限后重试，或谨慎进入离线试玩。'
                  : 'Browser storage is unavailable; progress cannot be persisted.'
                : snapshot.status === 'READ_FAILED'
                  ? lang === 'zh'
                    ? '读取本地存档失败。为保护已有世界历史不被覆盖，请重试读取。'
                    : 'Failed to read saved data. Retry before starting a new run.'
                  : !recoverable
                    ? lang === 'zh'
                      ? '无法核实世界与角色的代际或存档完整性，不能安全恢复。已保留原始数据，请重试读取或先备份存档。清空重建会删除全部世界历史。'
                      : 'The world and character cannot be safely reconciled. Original data retained. Retry or back up first. Rebuilding deletes all history.'
                    : snapshot.recovery === 'CLOSED_GENERATION'
                      ? lang === 'zh'
                        ? '旧角色所属世代已经结束。确认后将保留世界历史，替换旧角色并创建本代新旅人。'
                        : 'This old run has ended. Confirm to replace it with a new traveler and keep world history.'
                      : lang === 'zh'
                        ? `${snapshot.isLegacyV1 ? '旧版角色存档损坏' : '角色存档缺失'}。确认后将保留第 ${world.generation} 代世界历史并重建角色，原角色进度无法延续。`
                        : 'The character record is damaged or missing. Confirm to replace the character while keeping world history.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={onRetryLoad}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-[2px] border border-gold-base/35 bg-paper-ink px-3 py-1 font-ledger text-[11px] font-semibold text-[#f3ece0] hover:border-gold-base/65"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{lang === 'zh' ? '重试读取存档' : 'Retry Load'}</span>
              </button>

              {recoverable && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleRecoverClick}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-[2px] border border-gold-base/60 bg-gold-base px-3 py-1 font-ledger text-[11px] font-semibold text-[#171410] hover:bg-[#d8b87d]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>
                    {confirmRecoverRun
                      ? lang === 'zh'
                        ? `确认保留第${world.generation}代世界并重建角色？`
                        : 'Confirm recover run?'
                      : lang === 'zh'
                        ? '保留世界历史·重建角色'
                        : 'Keep World & New Run'}
                  </span>
                </button>
              )}

              {canRebuild && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleRebuildClick}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-[2px] border border-[#b4433a]/60 bg-[#8f2924] px-3 py-1 font-ledger text-[11px] font-semibold text-[#fdf8ec] hover:bg-[#77211d]"
                >
                  <span>
                    {confirmForceRebuild
                      ? lang === 'zh'
                        ? '再次点击确认清空重建世界'
                        : 'Click again to rebuild world'
                      : lang === 'zh'
                        ? '确认清空并重建世界'
                        : 'Confirm Rebuild World'}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* 跨周目世界历史概览 */}
        <div className="cover-history grid grid-cols-3 divide-x divide-[#c9a66b]/18 rounded-[2px] border border-gold-base/20 bg-[#1c1a16]/90 py-3 text-center">
          <div className="px-2">
            <div className="flex items-center justify-center gap-1 font-ledger text-[11px] text-mist-mid">
              <Compass className="h-3.5 w-3.5 text-gold-base" />
              <span>{lang === 'zh' ? '已测绘节点' : 'Charted'}</span>
            </div>
            <div className="mt-1 font-ledger text-base font-bold text-[#f3ece0]">
              {chartedCount}/14
            </div>
          </div>
          <div className="px-2">
            <div className="flex items-center justify-center gap-1 font-ledger text-[11px] text-mist-mid">
              <Skull className="h-3.5 w-3.5 text-[#c96f65]" />
              <span>{lang === 'zh' ? '未知遗体' : 'Corpses'}</span>
            </div>
            <div className="mt-1 font-ledger text-base font-bold text-[#f3ece0]">
              {activeCorpses}
            </div>
          </div>
          <div className="px-2">
            <div className="flex items-center justify-center gap-1 font-ledger text-[11px] text-mist-mid">
              <History className="h-3.5 w-3.5 text-mist-mid" />
              <span>{lang === 'zh' ? '永久陨落NPC' : 'Slain Unique'}</span>
            </div>
            <div className="mt-1 font-ledger text-base font-bold text-[#f3ece0]">
              {world.slainUniqueNpcIds.length}
            </div>
          </div>
        </div>

        {/* 角色出身创建卡 */}
        <section className="origin-slip rounded-[2px] border border-gold-base/28 bg-[#1c1915] p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="font-ledger text-[10.5px] font-semibold uppercase tracking-[0.16em] text-gold-base">
                {lang === 'zh' ? '新旅人出身' : 'Next Traveler Identity'}
              </span>
              <h2 className="mt-0.5 font-display text-xl font-bold text-paper-light">
                {previewOrigin.name[lang]}
                <span className="ml-2 text-sm font-normal text-[#b8b0a2]">
                  · {previewOrigin.title[lang]}
                </span>
              </h2>
            </div>

            <button
              type="button"
              disabled={isBusy}
              onClick={onRerollOrigin}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[2px] border border-gold-base/35 bg-[#24201a] px-3 py-1 font-ledger text-xs font-medium text-[#e7dfd1] transition-colors hover:border-gold-base/70 hover:bg-[#2c271f] disabled:opacity-50"
            >
              <Shuffle className="h-3.5 w-3.5 text-gold-base" />
              <span>{copy.rerollOrigin}</span>
            </button>
          </div>

          <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#cfc8bb]">
            {previewOrigin.description[lang]}
          </p>

          <InkDivider artworkVisible={artworkVisible} className="my-3.5" />

          <div className="flex flex-wrap gap-2 font-ledger text-xs text-[#e7dfd1]">
            <span className="rounded-[2px] border border-gold-base/22 bg-[#161411] px-2.5 py-1">
              {copy.hp} <strong className="text-[#e2857b]">{previewOrigin.maxHp}</strong>
            </span>
            <span className="rounded-[2px] border border-gold-base/22 bg-[#161411] px-2.5 py-1">
              {copy.stamina} <strong className="text-[#c5c08f]">{previewOrigin.maxStamina}</strong>
            </span>
            <span className="rounded-[2px] border border-gold-base/22 bg-[#161411] px-2.5 py-1">
              {copy.sanity}{' '}
              <strong className="text-[#9cb9c9]">
                {previewOrigin.initialSanity}/{previewOrigin.maxSanity}
              </strong>
            </span>
            <span className="rounded-[2px] border border-gold-base/22 bg-[#161411] px-2.5 py-1">
              {copy.mana} <strong className="text-[#b69cc9]">{previewOrigin.maxMana}</strong>
            </span>
            <span className="rounded-[2px] border border-gold-base/22 bg-[#161411] px-2.5 py-1">
              {copy.baseCombat} <strong className="text-gold-bright">{previewOrigin.baseCombat}</strong>
            </span>
          </div>
        </section>

        {/* 主操作区 */}
        <div aria-busy={isBusy} className="flex flex-col gap-2.5">
          {isBusy && (
            <p
              id="title-busy-status"
              role="status"
              className="text-center font-ledger text-[11px] text-gold-bright"
            >
              {lang === 'zh' ? '正在载入远征存档，请稍候…' : 'Loading expedition state…'}
            </p>
          )}
          {hasSavedRun && (
            <button
              type="button"
              disabled={isBusy}
              aria-describedby={isBusy ? 'title-busy-status' : undefined}
              onClick={onResume}
              style={artworkVisible ? { '--ornament': `url(${UI_ART_ASSETS.buttonOrnament})` } as React.CSSProperties : undefined}
              className="title-ornament ink-choice-row ink-choice-row-featured group flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[2px] px-5 py-3 font-display text-base font-bold transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>{copy.resumeExpedition}</span>
              {savedOriginName && savedTurn !== null && (
                <span className="font-ledger text-xs font-semibold text-[#3a2d1b]">
                  ({savedOriginName} · T{savedTurn})
                </span>
              )}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          )}

          {!hasStorageIssue && (
            <button
              type="button"
              disabled={isBusy}
              aria-describedby={isBusy ? 'title-busy-status' : undefined}
              onClick={hasSavedRun ? confirmRestart : onStartNew}
              style={artworkVisible ? { '--ornament': `url(${UI_ART_ASSETS.buttonOrnament})` } as React.CSSProperties : undefined}
              className={`group flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[2px] px-5 py-3 font-display text-base font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                hasSavedRun && confirmStartNew
                  ? 'border border-vital-hp bg-seal-crimson text-[#fdf8ec]'
                  : hasSavedRun
                    ? 'border border-gold-base/35 bg-ink-panel text-[#f3ece0] hover:border-gold-base/65 hover:bg-[#28241d]'
                    : 'title-ornament ink-choice-row ink-choice-row-featured font-bold hover:opacity-95'
              }`}
            >
              {hasSavedRun && <RotateCcw className="h-4 w-4 text-gold-base" />}
              <span>
                {hasSavedRun
                  ? confirmStartNew
                    ? lang === 'zh'
                      ? '再次点击确认放弃当前进度并重开（保留世界历史）'
                      : 'Click again to abandon run & restart (Keep World)'
                    : lang === 'zh'
                      ? '放弃当前进度·换身份重开（保留世界历史）'
                      : 'Restart with New Identity (Keep World)'
                  : copy.beginExpedition}
              </span>
              {!hasSavedRun && (
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              )}
            </button>
          )}

          {(world.generation > 1 || hasSavedRun) && !hasStorageIssue && (
            <button
              type="button"
              disabled={isBusy}
              onClick={handleResetClick}
              className={`mt-1 self-center font-ledger text-xs underline underline-offset-4 transition-colors ${
                confirmReset
                  ? 'font-semibold text-[#e2857b]'
                  : 'text-mist-mid decoration-mist-mid/40 hover:text-[#e2857b]'
              }`}
            >
              {confirmReset
                ? lang === 'zh'
                  ? '再次点击确认彻底清空跨周目历史'
                  : 'Click again to confirm full reset'
                : copy.resetWorld}
            </button>
          )}
        </div>

        <p className="text-center font-ledger text-[11px] text-[#8d8679]">{copy.controlHint}</p>
      </div>
    </div>
  );
}
