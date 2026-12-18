import { useEffect, useState } from 'react';
import {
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
} from 'lucide-react';
import { APP_VERSION_LABEL } from '../game/config.ts';
import { canRecoverIntoWorld, type StorageSnapshot } from '../game/storage.ts';
import type { CharacterOrigin, Language, WorldHistory } from '../game/types.ts';
import { getUiCopy } from '../game/i18n.ts';
import { SceneArtwork } from './SceneArtwork.tsx';

interface TitleCardProps {
  lang: Language;
  soundEnabled: boolean;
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
  const [recoveryTarget, setRecoveryTarget] = useState<StorageSnapshot | null>(null);
  const [rebuildTarget, setRebuildTarget] = useState<StorageSnapshot | null>(null);
  const confirmRecoverRun = recoveryTarget === snapshot;
  const confirmForceRebuild = rebuildTarget === snapshot;

  const chartedCount = Object.keys(world.chartedNodes).length;
  const activeCorpses = world.corpses.filter((c) => !c.looted).length;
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
    <div className="animate-card-reveal flex flex-col gap-5 px-5 py-6">
      <div className="flex items-center justify-between border-b border-[#241911]/12 pb-3">
        <span className="font-ledger text-[11px] tracking-wide text-[#65503e]">
          {lang === 'zh'
            ? `${APP_VERSION_LABEL.zh} · 第 ${world.generation} 代探索者`
            : `${APP_VERSION_LABEL.en} · Generation ${world.generation}`}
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

      {/* 标题页可见故障、冲突或跨页同步提示 */}
      {notice && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[4px] border border-[#8f2424]/40 bg-[#8f2424]/10 px-3 py-2 text-xs text-[#7d1b1b]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* 异常存档状态显式恢复面板（不静默清档，不陷入无法继续也无法重建） */}
      {hasStorageIssue && (
        <div className="flex flex-col gap-2.5 rounded-[4px] border border-[#8f2424]/45 bg-[#f7e7e4] p-3.5 text-xs text-[#5d1515]">
          <div className="flex items-center gap-1.5 font-display text-sm font-bold">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              {lang === 'zh'
                ? `存档异常 (${snapshot.status}${snapshot.integrityIssue ? ` · ${snapshot.integrityIssue}` : ''})`
                : `Storage Anomaly (${snapshot.status})`}
            </span>
          </div>
          <p className="leading-relaxed">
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
              className="inline-flex min-h-[34px] items-center gap-1 rounded-[3px] border border-[#241911]/25 bg-[#f8f0dc] px-3 py-1 font-ledger text-[11px] font-semibold text-[#241911] hover:bg-[#ebdec0]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{lang === 'zh' ? '重试读取存档' : 'Retry Load'}</span>
            </button>

            {recoverable && (
              <button
                type="button"
                disabled={isBusy}
                onClick={handleRecoverClick}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-[3px] bg-[#a85412] px-3 py-1 font-ledger text-[11px] font-semibold text-[#fdf8ec] hover:bg-[#89420c]"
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

            {canRebuild && <button
              type="button"
              disabled={isBusy}
              onClick={handleRebuildClick}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-[3px] border border-[#8f2424]/45 bg-[#8f2424] px-3 py-1 font-ledger text-[11px] font-semibold text-[#fdf8ec] hover:bg-[#731c1c]"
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
            </button>}
          </div>
        </div>
      )}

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
            disabled={isBusy}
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
            disabled={isBusy}
            onClick={onResume}
            className="group flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[4px] bg-[#241911] px-5 py-3 font-display text-base font-semibold text-[#f4ead2] transition-colors hover:bg-[#342419] disabled:opacity-60"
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

        {!hasStorageIssue && (
          <button
            type="button"
            disabled={isBusy}
            onClick={onStartNew}
            className={`group flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[4px] px-5 py-3 font-display text-base font-semibold transition-colors disabled:opacity-60 ${
              hasSavedRun
                ? 'border border-[#241911]/25 bg-[#ece0c2] text-[#241911] hover:bg-[#e1d0a8]'
                : 'bg-[#a85412] text-[#fdf8ec] shadow-sm hover:bg-[#8f450d]'
            }`}
          >
            {hasSavedRun && <RotateCcw className="h-4 w-4 text-[#65503e]" />}
            <span>
              {hasSavedRun
                ? lang === 'zh'
                  ? '放弃当前进度·换身份重开（保留世界历史）'
                  : 'Restart with New Identity (Keep World)'
                : copy.beginExpedition}
            </span>
            {!hasSavedRun && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
          </button>
        )}

        {(world.generation > 1 || hasSavedRun) && !hasStorageIssue && (
          <button
            type="button"
            disabled={isBusy}
            onClick={handleResetClick}
            className={`self-center font-ledger text-[11px] underline ${
              confirmReset
                ? 'font-semibold text-[#8f2424]'
                : 'text-[#65503e] decoration-[#65503e]/40 hover:text-[#8f2424]'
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

      <p className="text-center font-ledger text-[11px] text-[#65503e]">
        {copy.controlHint}
      </p>
    </div>
  );
}
