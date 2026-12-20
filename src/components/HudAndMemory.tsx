import { Insignia } from './Insignia.tsx';
import { AnimatePresence, motion } from 'motion/react';
import {
  Heart,
  Zap,
  Wheat,
  Eye,
  Moon,
  Flame,
  Coins,
  MapPin,
  Users,
  Bookmark,
  AlertTriangle,
  Map as MapIcon,
} from 'lucide-react';
import { getModifierDefinition, RESOURCE_CONFIG } from '../game/config.ts';
import { FLOWER_LANGUAGES_META } from '../game/data/flowers.ts';
import { MAP_NODES } from '../game/data/map.ts';
import type { ResourceDeltaItem, ResourceKey } from '../game/feedbackEngine.ts';
import { getUiCopy } from '../game/i18n.ts';
import type { GameState, Language } from '../game/types.ts';

export type ActiveTab =
  | 'adventure'
  | 'inventory'
  | 'crafting'
  | 'character'
  | 'chronicle'
  | 'settings';

interface HudAndMemoryProps {
  lang: Language;
  state: GameState;
  worldRememberedPulse: boolean;
  onOpenMobileMap?: () => void;
  showMobileMapToggle?: boolean;
  resourceDeltas?: readonly ResourceDeltaItem[];
  resourceDeltaStamp?: number;
  resourceFeedbackEnabled?: boolean;
  animationsEnabled?: boolean;
  hpBarEmphasis?: boolean;
}

interface VitalItemProps {
  icon: React.ReactNode;
  label: string;
  current: number;
  max: number;
  barColor: string;
  danger?: boolean;
  pulse?: boolean;
  delta?: number;
  deltaStamp?: number;
  resourceFeedbackEnabled?: boolean;
  animationsEnabled?: boolean;
  emphasizeBar?: boolean;
}

function VitalCell({
  icon,
  label,
  current,
  max,
  barColor,
  danger = false,
  pulse = false,
  delta = 0,
  deltaStamp = 0,
  resourceFeedbackEnabled = true,
  animationsEnabled = true,
  emphasizeBar = false,
}: VitalItemProps) {
  const pct = max > 0 ? Math.max(0, Math.min(100, Math.round((current / max) * 100))) : 0;
  const showDelta = resourceFeedbackEnabled && delta !== 0 && deltaStamp > 0;
  const isGain = delta > 0;

  return (
    <div
      className={`vital-cell relative flex min-w-0 items-center gap-2 bg-[#141311] px-2.5 py-1.5 sm:px-3 transition-colors duration-200 ${
        showDelta
          ? isGain
            ? 'vital-flash-gain'
            : 'vital-flash-loss'
          : emphasizeBar
            ? 'vital-flash-loss'
            : ''
      }`}
    >
      <div className="shrink-0 opacity-90">{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-1.5 gap-y-0.5 leading-tight">
          <span className="font-display text-[11px] sm:text-xs text-mist-light">
            {label}
          </span>
          <div className="flex items-baseline gap-1.5">
            <AnimatePresence initial={false}>
              {showDelta && (
                <motion.span
                  key={`${deltaStamp}-${delta}`}
                  initial={animationsEnabled ? { opacity: 0, y: 4 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  exit={animationsEnabled ? { opacity: 0, y: -4 } : { opacity: 0 }}
                  transition={{ duration: animationsEnabled ? 0.18 : 0 }}
                  className={`font-ledger text-[10px] font-bold tabular-nums ${
                    isGain ? 'text-gold-bright' : 'text-[#e5877b]'
                  }`}
                >
                  {isGain ? `+${delta}` : delta}
                </motion.span>
              )}
            </AnimatePresence>
            <span
              className={`font-ledger text-[11px] sm:text-xs font-semibold tabular-nums whitespace-nowrap ${
                pulse
                  ? 'animate-sanity-whisper text-[#c5addf]'
                  : danger
                    ? 'text-[#e5877b]'
                    : 'text-paper-light'
              }`}
            >
              {current}/{max}
            </span>
          </div>
        </div>
        <div
          className={`mt-1.5 h-[5px] w-full overflow-hidden rounded-[1px] bg-[#2f2b25] ${
            emphasizeBar ? 'ring-1 ring-[#d46960]/70' : ''
          }`}
        >
          <div
            className="vital-bar-fill h-full"
            style={{ width: `${pct}%`, backgroundColor: barColor }}
          />
        </div>
      </div>
    </div>
  );
}

export function HudAndMemory({
  lang,
  state,
  worldRememberedPulse,
  onOpenMobileMap,
  showMobileMapToggle = false,
  resourceDeltas = [],
  resourceDeltaStamp = 0,
  resourceFeedbackEnabled = true,
  animationsEnabled = true,
  hpBarEmphasis = false,
}: HudAndMemoryProps) {
  const deltaByKey = new Map<ResourceKey, number>();
  for (const item of resourceDeltas) {
    deltaByKey.set(item.key, item.delta);
  }
  const goldDelta = deltaByKey.get('gold') ?? 0;
  const showGoldDelta = resourceFeedbackEnabled && goldDelta !== 0 && resourceDeltaStamp > 0;
  const copy = getUiCopy(lang);
  const currentNode = MAP_NODES[state.currentNodeId];
  const isLowSanity = state.sanity < RESOURCE_CONFIG.lowSanityThreshold;
  const isLowStamina = state.stamina <= RESOURCE_CONFIG.lowStaminaWarnThreshold;

  const statusChips: Array<{ key: string; label: string; tone: 'bad' | 'good' | 'flower' }> = [];
  if (state.statuses.poisoned) {
    statusChips.push({ key: 'poison', label: lang === 'zh' ? '中毒' : 'Poisoned', tone: 'bad' });
  }
  if (state.statuses.bleeding) {
    statusChips.push({ key: 'bleed', label: lang === 'zh' ? '流血' : 'Bleeding', tone: 'bad' });
  }
  if (state.statuses.nauseaActions > 0) {
    statusChips.push({
      key: 'nausea',
      label: lang === 'zh' ? `反胃(${state.statuses.nauseaActions})` : `Nausea(${state.statuses.nauseaActions})`,
      tone: 'bad',
    });
  }
  if (state.statuses.nicotineAddiction) {
    statusChips.push({
      key: 'nicotine',
      label:
        state.statuses.nicotineCountdown > 0
          ? lang === 'zh'
            ? `烟瘾(${state.statuses.nicotineCountdown})`
            : `Addiction(${state.statuses.nicotineCountdown})`
          : lang === 'zh'
            ? '烟瘾戒断中'
            : 'Withdrawal!',
      tone: 'bad',
    });
  }
  if (state.statuses.invigoratedSanityGuardActions > 0 || state.statuses.invigoratedSatietyDouble) {
    statusChips.push({ key: 'invig', label: lang === 'zh' ? '振奋' : 'Invigorated', tone: 'good' });
  }
  if (state.statuses.poisonImmuneActions > 0) {
    statusChips.push({
      key: 'p_imm',
      label: lang === 'zh' ? `免毒(${state.statuses.poisonImmuneActions})` : `PoisonImm(${state.statuses.poisonImmuneActions})`,
      tone: 'good',
    });
  }
  if (state.statuses.chlorophyllActive) {
    statusChips.push({ key: 'chloro', label: lang === 'zh' ? '叶绿共生' : 'Chlorophyll', tone: 'good' });
  }
  if (state.statuses.majesticPending) {
    statusChips.push({ key: 'maj', label: lang === 'zh' ? '雄壮蓄势' : 'Majestic', tone: 'good' });
  }

  for (const mod of state.modifiers) {
    const def = getModifierDefinition(mod.id);
    if (def) {
      statusChips.push({
        key: `mod_${mod.id}`,
        label: `${lang === 'zh' ? def.nameZh : def.nameEn}(${mod.remainingActions})`,
        tone: mod.kind === 'curse' ? 'bad' : 'good',
      });
    }
  }

  for (const fl of state.flowerLanguage.permanent) {
    statusChips.push({
      key: `fl_${fl}`,
      label: `❀${FLOWER_LANGUAGES_META[fl].name[lang]}`,
      tone: 'flower',
    });
  }
  if (state.flowerLanguage.oneShot.replaceNextActionWithFriendlyNpc) {
    statusChips.push({ key: 'fl_char', label: `❀${FLOWER_LANGUAGES_META.charismatic.name[lang]}`, tone: 'flower' });
  }
  if (state.flowerLanguage.oneShot.immuneNextCombatDamage) {
    statusChips.push({ key: 'fl_phan', label: `❀${FLOWER_LANGUAGES_META.phantom.name[lang]}`, tone: 'flower' });
  }
  if (state.flowerLanguage.inversionActionsLeft > 0) {
    statusChips.push({
      key: 'fl_inv',
      label: `❀${FLOWER_LANGUAGES_META.inversion.name[lang]}(${state.flowerLanguage.inversionActionsLeft})`,
      tone: 'flower',
    });
  }

  return (
    <header className="folio-hud border-b border-gold-base/22 bg-[#141311]">
      {/* Top Concept-Art Vital Ribbon: Brand Crest + 5 Vitals */}
      <div className="flex flex-col lg:flex-row lg:items-stretch border-b border-paper-warm/10">
        {/* Brand Crest */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2 lg:border-r lg:border-gold-base/20 lg:min-w-[215px]">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-gold-base/55 bg-[#1e1b16] text-gold-bright"
              aria-hidden="true"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M12 3v18M8 7c-2 2-3 4.5-3 7 0 2.5 1.5 4.5 3.5 5.5M16 7c2 2 3 4.5 3 7 0 2.5-1.5 4.5-3.5 5.5" />
                <path d="M12 6l1.5 3.5L17 11l-3.5 1.5L12 16l-1.5-3.5L7 11l3.5-1.5L12 6z" fill="currentColor" fillOpacity="0.25" />
              </svg>
            </span>
            <div className="leading-tight">
              <div className="font-display text-xs sm:text-[13px] font-semibold tracking-[0.16em] text-[#e8d9b8] uppercase">
                WHISPERING WILDS
              </div>
              <div className="text-[10px] text-mist-mid tracking-widest">
                {lang === 'zh' ? '低语荒野' : 'INK-WASH EDITION'}
              </div>
            </div>
          </div>

          {showMobileMapToggle && onOpenMobileMap && (
            <button
              type="button"
              onClick={onOpenMobileMap}
              className="inline-flex lg:hidden items-center gap-1.5 rounded-[2px] border border-gold-base/45 bg-[#231f19] px-2.5 py-1 font-display text-xs text-gold-bright hover:bg-[#2d271f]"
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>{copy.openMap}</span>
            </button>
          )}
        </div>

        {/* 5 Core Vitals with Bars */}
        <div className="vital-row grid flex-1 grid-cols-1 min-[330px]:grid-cols-2 gap-px bg-paper-warm/10 min-[420px]:grid-cols-3 md:grid-cols-5">
          <VitalCell
            icon={<Heart className="h-3.5 w-3.5 text-[#c75c4f]" />}
            label={copy.hp}
            current={state.hp}
            max={state.maxHp}
            barColor="var(--vital-hp)"
            danger={state.hp <= 7}
            delta={deltaByKey.get('hp') ?? 0}
            deltaStamp={resourceDeltaStamp}
            resourceFeedbackEnabled={resourceFeedbackEnabled}
            animationsEnabled={animationsEnabled}
            emphasizeBar={hpBarEmphasis}
          />
          <VitalCell
            icon={<Zap className="h-3.5 w-3.5 text-[#a4ad79]" />}
            label={copy.stamina}
            current={state.stamina}
            max={state.maxStamina}
            barColor="var(--vital-stamina)"
            danger={isLowStamina}
            delta={deltaByKey.get('stamina') ?? 0}
            deltaStamp={resourceDeltaStamp}
            resourceFeedbackEnabled={resourceFeedbackEnabled}
            animationsEnabled={animationsEnabled}
          />
          <VitalCell
            icon={<Wheat className="h-3.5 w-3.5 text-[#d4a957]" />}
            label={copy.satiety}
            current={state.satiety}
            max={state.maxSatiety}
            barColor="var(--vital-satiety)"
            danger={state.satiety <= 15}
            delta={deltaByKey.get('satiety') ?? 0}
            deltaStamp={resourceDeltaStamp}
            resourceFeedbackEnabled={resourceFeedbackEnabled}
            animationsEnabled={animationsEnabled}
          />
          <VitalCell
            icon={<Eye className="h-3.5 w-3.5 text-[#8eb2c7]" />}
            label={copy.sanity}
            current={state.sanity}
            max={state.maxSanity}
            barColor="var(--vital-sanity)"
            pulse={isLowSanity}
            delta={deltaByKey.get('sanity') ?? 0}
            deltaStamp={resourceDeltaStamp}
            resourceFeedbackEnabled={resourceFeedbackEnabled}
            animationsEnabled={animationsEnabled}
          />
          <VitalCell
            icon={<Moon className="h-3.5 w-3.5 text-[#b197cf]" />}
            label={copy.mana}
            current={state.mana}
            max={state.maxMana}
            barColor="var(--vital-mana)"
            delta={deltaByKey.get('mana') ?? 0}
            deltaStamp={resourceDeltaStamp}
            resourceFeedbackEnabled={resourceFeedbackEnabled}
            animationsEnabled={animationsEnabled}
          />
        </div>
      </div>

      {/* Compact Secondary Expedition Ribbon: Origin, Generation/Turn, Wilds Call, Gold, Location */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 bg-ink-surface px-3.5 py-1.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display font-semibold text-gold-bright">
            {state.origin.name[lang]}
          </span>
          <span className="text-mist-dim">·</span>
          <span className="font-ledger text-[11px] text-mist-light">
            {lang === 'zh'
              ? `第 ${state.generation} 代 · 第 ${state.turn} 回合`
              : `Gen ${state.generation} · Turn ${state.turn}`}
          </span>
          <span className="text-mist-dim">·</span>
          <span className="font-ledger text-[11px] text-mist-mid">
            {copy.weatherLabel[state.weather]}
          </span>
          {state.companion && (
            <span className="inline-flex items-center gap-1 rounded-[2px] border border-gold-base/35 bg-gold-base/12 px-1.5 py-0.5 font-ledger text-[10px] text-gold-bright">
              <Users className="h-3 w-3" />
              {state.companion.name[lang]}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 font-ledger text-[11px]">
          <span className="inline-flex items-center gap-1 text-mist-light">
            <MapPin className="h-3.5 w-3.5 text-gold-base" />
            {currentNode?.name[lang] ?? state.currentNodeId}
          </span>
          <span className="inline-flex items-center gap-1 text-gold-bright">
            <Flame className="h-3.5 w-3.5 text-gold-base" />
            {copy.wildsCall} {state.wildsCall}/100
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-[2px] px-1 text-gold-bright transition-colors ${
              showGoldDelta ? (goldDelta > 0 ? 'vital-flash-gain' : 'vital-flash-loss') : ''
            }`}
          >
            <Coins className="h-3.5 w-3.5 text-gold-base" />
            <span>{state.gold}</span>
            <AnimatePresence initial={false}>
              {showGoldDelta && (
                <motion.span
                  key={`${resourceDeltaStamp}-gold-${goldDelta}`}
                  initial={animationsEnabled ? { opacity: 0, y: 3 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  exit={animationsEnabled ? { opacity: 0, y: -3 } : { opacity: 0 }}
                  transition={{ duration: animationsEnabled ? 0.18 : 0 }}
                  className={`font-ledger text-[10px] font-bold ${
                    goldDelta > 0 ? 'text-gold-bright' : 'text-[#e5877b]'
                  }`}
                >
                  {goldDelta > 0 ? `+${goldDelta}` : goldDelta}
                </motion.span>
              )}
            </AnimatePresence>
          </span>
        </div>
      </div>

      {/* Status / Blessing / Curse / Flower Language Chips */}
      {statusChips.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-t border-paper-warm/8 bg-[#161411] px-3.5 py-1.5">
          {statusChips.map((chip) => (
            <span
              key={chip.key}
              className={`rounded-[2px] border px-1.5 py-0.5 font-ledger text-[10px] ${
                chip.tone === 'bad'
                  ? 'border-vital-hp/45 bg-seal-crimson/18 text-[#e8a39a]'
                  : chip.tone === 'flower'
                    ? 'border-vital-mana/45 bg-vital-mana/15 text-[#d4c3e8]'
                    : 'border-gold-base/40 bg-gold-base/14 text-[#e5cb96]'
              }`}
            >
              <Insignia glyph={chip.tone === 'bad' ? 'skull-crossed-bones' : chip.tone === 'flower' ? 'lotus' : 'angel-wings'} /> {chip.label}
            </span>
          ))}
        </div>
      )}

      {/* Low Stamina / Low Sanity Warnings */}
      {state.phase === 'PLAYING' && (isLowStamina || isLowSanity) && (
        <div className="flex flex-col gap-1 border-t border-paper-warm/8 bg-[#161411] px-3.5 py-1.5">
          {isLowStamina && (
            <div className="flex items-center gap-1.5 rounded-[2px] border border-vital-hp/45 bg-seal-crimson/16 px-2.5 py-1 font-ledger text-[11px] text-[#f0b4ac]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#e5877b]" />
              <span>
                {state.combat
                  ? lang === 'zh'
                    ? '体力过低！战斗中无法休整，请查看行囊和可用法术。'
                    : 'Low stamina! You cannot rest in combat. Check your satchel and available spells.'
                  : copy.lowStaminaWarning}
              </span>
            </div>
          )}
          {isLowSanity && (
            <div className="flex items-center gap-1.5 rounded-[2px] border border-vital-mana/45 bg-vital-mana/14 px-2.5 py-1 font-ledger text-[11px] text-[#d9c8ec]">
              <Insignia glyph="bleeding-eye" />
              <span>{copy.lowSanityWarning}</span>
            </div>
          )}
        </div>
      )}

      {/* Run Memory Ticker */}
      {state.worldMemory.length > 0 && (
        <div
          className={`border-t px-3.5 py-1.5 transition-colors ${
            worldRememberedPulse
              ? 'border-gold-base/55 bg-gold-base/18 text-[#f6e7c5]'
              : 'border-paper-warm/8 bg-[#151310] text-[#b4ada0]'
          }`}
        >
          <div className="flex items-center gap-2 text-[11px]">
            <Bookmark className="h-3.5 w-3.5 shrink-0 text-gold-base" />
            <span className="break-words font-prose">
              {state.worldMemory
                .slice(-3)
                .reverse()
                .map((m) => m.label[lang])
                .join(' · ')}
            </span>
          </div>
        </div>
      )}
    </header>
  );
}
