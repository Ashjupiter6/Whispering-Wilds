import { useState } from 'react';
import {
  BookOpenText,
  Globe,
  Volume2,
  VolumeX,
  Sparkles,
  Image as ImageIcon,
  Vibrate,
  Activity,
  Bell,
  RotateCcw,
  Home,
  Trash2,
  SlidersHorizontal,
} from 'lucide-react';
import { getUiCopy } from '../game/i18n.ts';
import {
  type HitShakeLevel,
  type PresentationSettings,
} from '../game/presentationSettings.ts';
import type { StorageSnapshot } from '../game/storage.ts';
import type { Language } from '../game/types.ts';
import { InkSectionHeader } from './InkPrimitives.tsx';
import { useRestartConfirmation } from './useRestartConfirmation.ts';

interface SettingsTabProps {
  snapshot: StorageSnapshot;
  lang: Language;
  presentation: PresentationSettings;
  systemPrefersReducedMotion: boolean;
  isBusy: boolean;
  onToggleLang: () => void;
  onUpdatePresentation: (patch: Partial<PresentationSettings>) => void;
  onResetPresentation: () => void;
  onRestart: () => void;
  onReturnToTitle: () => void;
  onResetWorld: () => void;
}

interface SwitchRowProps {
  icon: React.ReactNode;
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onLabel: string;
  offLabel: string;
  onToggle: () => void;
}

function SwitchRow({
  icon,
  label,
  description,
  checked,
  disabled = false,
  onLabel,
  offLabel,
  onToggle,
}: SwitchRowProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-paper-warm/14 bg-[#1a1815] px-4 py-3">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="shrink-0">{icon}</span>
        <div className="min-w-0">
          <div className="font-display text-sm font-medium text-paper-light">{label}</div>
          <div className="font-prose text-xs text-mist-mid">{description}</div>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        disabled={disabled}
        aria-label={label}
        aria-checked={checked}
        onClick={onToggle}
        className={`ink-btn min-w-[84px] rounded-[2px] border px-3 py-1.5 font-ledger text-xs font-semibold cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
          checked
            ? 'border-gold-bright/60 bg-gold-base text-gold-ink'
            : 'border-paper-warm/18 bg-[#23201b] text-mist-soft hover:border-gold-base/40'
        }`}
      >
        {checked ? onLabel : offLabel}
      </button>
    </div>
  );
}

interface VolumeSliderRowProps {
  id: string;
  label: string;
  value: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}

function VolumeSliderRow({ id, label, value, disabled = false, onChange }: VolumeSliderRowProps) {
  return (
    <div className="flex flex-col gap-1.5 rounded-[2px] border border-paper-warm/12 bg-[#171512] px-3.5 py-2.5">
      <div className="flex items-center justify-between gap-2 font-ledger text-xs">
        <label htmlFor={id} className="text-paper-warm">
          {label}
        </label>
        <span className="tabular-nums font-semibold text-gold-bright">{value}%</span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        step={1}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer accent-[#c4a876] disabled:cursor-not-allowed disabled:opacity-45"
      />
    </div>
  );
}

export function SettingsTab({
  snapshot,
  lang,
  presentation,
  systemPrefersReducedMotion,
  isBusy,
  onToggleLang,
  onUpdatePresentation,
  onResetPresentation,
  onRestart,
  onReturnToTitle,
  onResetWorld,
}: SettingsTabProps) {
  const copy = getUiCopy(lang);
  const [confirmRestart, handleRestartClick] = useRestartConfirmation(snapshot, onRestart);
  const [confirmReset, setConfirmReset] = useState(false);

  const onText = lang === 'zh' ? '已开启' : 'On';
  const offText = lang === 'zh' ? '已关闭' : 'Off';

  const handleResetClick = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      window.setTimeout(() => setConfirmReset(false), 4000);
      return;
    }
    setConfirmReset(false);
    onResetWorld();
  };

  const shakeOptions: Array<{ value: HitShakeLevel; label: string }> = [
    { value: 'off', label: lang === 'zh' ? '关闭' : 'Off' },
    { value: 'light', label: lang === 'zh' ? '轻微' : 'Light' },
    { value: 'standard', label: lang === 'zh' ? '标准' : 'Standard' },
  ];

  const effectiveMuted = presentation.muted || presentation.masterVolume <= 0;

  return (
    <div className="animate-ink-reveal flex flex-col gap-5 p-4 sm:p-5 text-paper-warm">
      <InkSectionHeader title={copy.settingsTitle} subtitle={copy.settingsSubtitle} />

      {/* One-Click Text-Only Mode */}
      <section className="flex flex-col gap-2.5">
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-[2px] border px-4 py-3.5 ${
            presentation.textOnlyMode
              ? 'border-gold-bright/55 bg-gold-base/12'
              : 'border-gold-base/25 bg-[#1b1814]'
          }`}
        >
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <BookOpenText className="mt-0.5 h-4 w-4 shrink-0 text-gold-bright" />
            <div className="min-w-0">
              <div className="font-display text-sm font-semibold text-paper-light">
                {lang === 'zh' ? '纯文字模式（一键切换）' : 'Text-Only Mode (One-Click)'}
              </div>
              <p className="mt-0.5 font-prose text-xs leading-relaxed text-mist-mid">
                {lang === 'zh'
                  ? '隐藏区域插画、NPC 肖像、结局头图、物品图标与装饰图片，地图切换为简洁无插画模式并自动回收空间；与音效、动效设置相互独立。'
                  : 'Hides scene art, NPC portraits, ending headers, item icons, and decorative images, reclaiming layout space with a clean vector map. Independent of audio and animation settings.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-label={lang === 'zh' ? '纯文字模式' : 'Text-Only Mode'}
            aria-checked={presentation.textOnlyMode}
            onClick={() => onUpdatePresentation({ textOnlyMode: !presentation.textOnlyMode })}
            className={`ink-btn min-w-[96px] rounded-[2px] border px-3 py-1.5 font-ledger text-xs font-semibold cursor-pointer transition-colors ${
              presentation.textOnlyMode
                ? 'border-gold-bright/70 bg-gold-base text-gold-ink'
                : 'border-gold-base/35 bg-[#24201a] text-gold-bright hover:border-gold-bright/60'
            }`}
          >
            {presentation.textOnlyMode
              ? lang === 'zh'
                ? '纯文字 · 开'
                : 'Text-Only On'
              : lang === 'zh'
                ? '纯文字 · 关'
                : 'Text-Only Off'}
          </button>
        </div>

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
            className="ink-btn min-w-[84px] rounded-[2px] border border-gold-base/45 bg-[#25211b] px-3 py-1.5 font-ledger text-xs font-semibold text-gold-bright hover:bg-gold-base hover:text-gold-ink cursor-pointer transition-colors"
          >
            {lang === 'zh' ? '中文 / EN' : 'EN / 中文'}
          </button>
        </div>
      </section>

      {/* Visual Presentation Settings */}
      <section className="flex flex-col gap-2.5 border-t border-gold-base/18 pt-4">
        <h3 className="font-display text-sm font-semibold text-gold-bright">
          {lang === 'zh' ? '视觉表现设置' : 'Visual Presentation'}
        </h3>

        <SwitchRow
          icon={<ImageIcon className="h-4 w-4 text-gold-base" />}
          label={lang === 'zh' ? '显示插画' : 'Show Artwork'}
          description={
            presentation.textOnlyMode
              ? lang === 'zh'
                ? '当前已开启纯文字模式，插画已暂停加载。'
                : 'Artwork loading is paused while Text-Only Mode is active.'
              : lang === 'zh'
                ? '显示场景插画、NPC 肖像、地图底图与物品图标。'
                : 'Display scene artwork, NPC portraits, map art, and item icons.'
          }
          checked={presentation.showArtwork && !presentation.textOnlyMode}
          disabled={presentation.textOnlyMode}
          onLabel={onText}
          offLabel={offText}
          onToggle={() => onUpdatePresentation({ showArtwork: !presentation.showArtwork })}
        />

        <SwitchRow
          icon={<Sparkles className="h-4 w-4 text-gold-base" />}
          label={lang === 'zh' ? '界面动画' : 'UI Animations'}
          description={
            lang === 'zh'
              ? '控制按钮反馈、状态条平滑过渡与轻量提示动效。'
              : 'Controls button tactility, smooth progress bars, and subtle transition motion.'
          }
          checked={presentation.uiAnimations}
          onLabel={onText}
          offLabel={offText}
          onToggle={() => onUpdatePresentation({ uiAnimations: !presentation.uiAnimations })}
        />

        {/* Hit Shake Level */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-paper-warm/14 bg-[#1a1815] px-4 py-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Vibrate className="h-4 w-4 shrink-0 text-gold-base" />
            <div className="min-w-0">
              <div className="font-display text-sm font-medium text-paper-light">
                {lang === 'zh' ? '受击震动' : 'Hit Shake'}
              </div>
              <div className="font-prose text-xs text-mist-mid">
                {lang === 'zh'
                  ? '仅在战斗中受到中等/重击伤害时触发，零伤害与非战斗消耗不会触发。'
                  : 'Triggered only on medium/heavy combat damage; never on zero damage or non-combat costs.'}
              </div>
            </div>
          </div>
          <div
            role="radiogroup"
            aria-label={lang === 'zh' ? '受击震动' : 'Hit Shake'}
            className="inline-flex rounded-[2px] border border-paper-warm/18 bg-[#14120f] p-0.5"
          >
            {shakeOptions.map((opt) => {
              const active = presentation.hitShake === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onUpdatePresentation({ hitShake: opt.value })}
                  className={`ink-btn rounded-[2px] px-2.5 py-1 font-ledger text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-gold-base text-gold-ink'
                      : 'text-mist-soft hover:text-paper-light'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <SwitchRow
          icon={<Activity className="h-4 w-4 text-gold-base" />}
          label={lang === 'zh' ? '资源变化反馈' : 'Resource Delta Feedback'}
          description={
            lang === 'zh'
              ? '生命、体力、饱食、理智、法力与金币变动时显示即时增减量与高亮。'
              : 'Highlights HP, Stamina, Satiety, Sanity, Mana, and Gold deltas on committed actions.'
          }
          checked={presentation.resourceFeedback}
          onLabel={onText}
          offLabel={offText}
          onToggle={() => onUpdatePresentation({ resourceFeedback: !presentation.resourceFeedback })}
        />

        <SwitchRow
          icon={<Bell className="h-4 w-4 text-gold-base" />}
          label={lang === 'zh' ? '物品获得提示' : 'Item Notifications'}
          description={
            lang === 'zh'
              ? '拾取、制作、交易、装备、修理与强化时在右上角显示轻量非遮挡提示。'
              : 'Shows lightweight non-blocking notifications for loot, crafting, trading, and gear actions.'
          }
          checked={presentation.itemNotifications}
          onLabel={onText}
          offLabel={offText}
          onToggle={() => onUpdatePresentation({ itemNotifications: !presentation.itemNotifications })}
        />

        <SwitchRow
          icon={<SlidersHorizontal className="h-4 w-4 text-gold-base" />}
          label={copy.reducedMotionLabel}
          description={
            systemPrefersReducedMotion
              ? lang === 'zh'
                ? '已检测到系统启用了“减少动态效果”，界面已自动尊重系统偏好。'
                : 'System prefers-reduced-motion detected and respected automatically.'
              : copy.reducedMotionDesc
          }
          checked={presentation.reducedMotion || systemPrefersReducedMotion}
          onLabel={onText}
          offLabel={offText}
          onToggle={() => onUpdatePresentation({ reducedMotion: !presentation.reducedMotion })}
        />
      </section>

      {/* Audio Settings (0-100 continuous sliders + Mute) */}
      <section className="flex flex-col gap-2.5 border-t border-gold-base/18 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-gold-bright">
            {lang === 'zh' ? '声音设置' : 'Audio Settings'}
          </h3>
          <button
            type="button"
            role="switch"
            aria-checked={effectiveMuted}
            onClick={() => onUpdatePresentation({ muted: !presentation.muted })}
            className={`ink-btn inline-flex items-center gap-1.5 rounded-[2px] border px-3 py-1 font-ledger text-xs font-semibold transition-colors ${
              effectiveMuted
                ? 'border-[#b4433a]/55 bg-[#2a1715] text-[#f0b9b4]'
                : 'border-gold-bright/55 bg-gold-base text-gold-ink'
            }`}
          >
            {effectiveMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span>
              {effectiveMuted
                ? lang === 'zh'
                  ? '已静音（点击恢复）'
                  : 'Muted (Unmute)'
                : lang === 'zh'
                  ? '一键静音'
                  : 'Mute All'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <VolumeSliderRow
            id="vol-master"
            label={lang === 'zh' ? '总音量' : 'Master Volume'}
            value={presentation.masterVolume}
            disabled={presentation.muted}
            onChange={(masterVolume) => onUpdatePresentation({ masterVolume })}
          />
          <VolumeSliderRow
            id="vol-ui"
            label={lang === 'zh' ? '界面音效' : 'UI SFX'}
            value={presentation.uiVolume}
            disabled={presentation.muted}
            onChange={(uiVolume) => onUpdatePresentation({ uiVolume })}
          />
          <VolumeSliderRow
            id="vol-combat"
            label={lang === 'zh' ? '战斗音效' : 'Combat SFX'}
            value={presentation.combatVolume}
            disabled={presentation.muted}
            onChange={(combatVolume) => onUpdatePresentation({ combatVolume })}
          />
          <VolumeSliderRow
            id="vol-ambient"
            label={lang === 'zh' ? '环境音量' : 'Ambient Volume'}
            value={presentation.ambientVolume}
            disabled={presentation.muted}
            onChange={(ambientVolume) => onUpdatePresentation({ ambientVolume })}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <p className="font-prose text-[11px] text-mist-mid">
            {lang === 'zh'
              ? '表现与声音偏好独立保存于本地，不会写入游戏存档，重开、死亡或重置世界均不丢失。'
              : 'Presentation and audio preferences are stored independently and persist across restarts, death, and world resets.'}
          </p>
          <button
            type="button"
            onClick={onResetPresentation}
            className="ink-btn rounded-[2px] border border-paper-warm/18 bg-[#201d18] px-2.5 py-1 font-ledger text-[11px] text-mist-soft hover:border-gold-base/45 hover:text-paper-light"
          >
            {lang === 'zh' ? '恢复默认表现设置' : 'Reset Defaults'}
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
            className="ink-btn flex min-h-[40px] items-center justify-center gap-2 rounded-[2px] border border-paper-warm/18 bg-[#23201b] px-3 py-2 font-ledger text-xs font-medium text-paper-warm hover:border-gold-base/45 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Home className="h-3.5 w-3.5 text-gold-base" />
            <span>{copy.returnToTitle}</span>
          </button>

          <button
            type="button"
            disabled={isBusy}
            aria-describedby={isBusy ? 'settings-busy-reason' : undefined}
            onClick={handleRestartClick}
            className={`ink-btn flex min-h-[40px] items-center justify-center gap-2 rounded-[2px] border px-3 py-2 font-ledger text-xs font-semibold cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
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
          className={`ink-btn flex min-h-[38px] items-center justify-center gap-2 rounded-[2px] border px-3 py-2 font-ledger text-xs font-medium cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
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
      <a href="/credits.txt" className="text-xs text-gold-bright underline underline-offset-4" target="_blank" rel="noreferrer">
        {lang === 'zh' ? '图标署名与开源许可' : 'Artwork credits and licenses'}
      </a>
    </div>
  );
}
