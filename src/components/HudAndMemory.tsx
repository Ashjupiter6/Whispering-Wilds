import { useState } from 'react';
import {
  RotateCcw,
  Volume2,
  VolumeX,
  Heart,
  Zap,
  Utensils,
  Brain,
  Sparkles,
  Flame,
  Coins,
  MapPin,
  Users,
  Bookmark,
  AlertTriangle,
} from 'lucide-react';
import { BLESSING_CURSE_CATALOG, RESOURCE_CONFIG } from '../game/config.ts';
import { FLOWER_LANGUAGES_META } from '../game/data/flowers.ts';
import { MAP_NODES } from '../game/data/map.ts';
import { getUiCopy } from '../game/i18n.ts';
import type { GameState, Language } from '../game/types.ts';

export type ActiveTab = 'story' | 'map' | 'inventory' | 'character';

interface HudAndMemoryProps {
  lang: Language;
  soundEnabled: boolean;
  activeTab: ActiveTab;
  state: GameState;
  worldRememberedPulse: boolean;
  onSelectTab: (tab: ActiveTab) => void;
  onToggleLang: () => void;
  onToggleSound: () => void;
  onRestart: () => void;
}

export function HudAndMemory({
  lang,
  soundEnabled,
  activeTab,
  state,
  worldRememberedPulse,
  onSelectTab,
  onToggleLang,
  onToggleSound,
  onRestart,
}: HudAndMemoryProps) {
  const copy = getUiCopy(lang);
  const [confirmingRestart, setConfirmingRestart] = useState(false);

  const handleRestartClick = () => {
    if (!confirmingRestart) {
      setConfirmingRestart(true);
      window.setTimeout(() => setConfirmingRestart(false), 3000);
      return;
    }
    setConfirmingRestart(false);
    onRestart();
  };

  const inventoryCount = state.inventory.reduce((sum, item) => sum + item.quantity, 0);
  const currentNode = MAP_NODES[state.currentNodeId];
  const isLowSanity = state.sanity < RESOURCE_CONFIG.lowSanityThreshold;
  const isLowStamina = state.stamina <= RESOURCE_CONFIG.lowStaminaWarnThreshold;

  const statusChips: Array<{ key: string; label: string; tone: 'bad' | 'good' | 'flower' }> = [];
  if (state.statuses.poisoned) statusChips.push({ key: 'poison', label: lang === 'zh' ? '中毒' : 'Poisoned', tone: 'bad' });
  if (state.statuses.bleeding) statusChips.push({ key: 'bleed', label: lang === 'zh' ? '流血' : 'Bleeding', tone: 'bad' });
  if (state.statuses.nauseaActions > 0) statusChips.push({ key: 'nausea', label: lang === 'zh' ? `反胃(${state.statuses.nauseaActions})` : `Nausea(${state.statuses.nauseaActions})`, tone: 'bad' });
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
    statusChips.push({ key: 'p_imm', label: lang === 'zh' ? `免毒(${state.statuses.poisonImmuneActions})` : `PoisonImm(${state.statuses.poisonImmuneActions})`, tone: 'good' });
  }
  if (state.statuses.chlorophyllActive) {
    statusChips.push({ key: 'chloro', label: lang === 'zh' ? '叶绿共生' : 'Chlorophyll', tone: 'good' });
  }
  if (state.statuses.majesticPending) {
    statusChips.push({ key: 'maj', label: lang === 'zh' ? '雄壮蓄势' : 'Majestic', tone: 'good' });
  }

  for (const mod of state.modifiers) {
    const def = BLESSING_CURSE_CATALOG[mod.id];
    if (def) {
      statusChips.push({
        key: `mod_${mod.id}`,
        label: `${lang === 'zh' ? def.nameZh : def.nameEn}(${mod.remainingActions})`,
        tone: mod.kind === 'blessing' ? 'good' : 'bad',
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
    <header className="border-b border-[#241911]/16 bg-[#efe4ca]/90">
      {/* 顶栏控制 + 4个不耗体力标签页 */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#241911]/12 px-3.5 py-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleRestartClick}
            className={`inline-flex min-h-[32px] items-center gap-1 whitespace-nowrap rounded-[3px] border px-2 py-1 font-ledger text-[11px] font-medium transition-colors ${
              confirmingRestart
                ? 'border-[#8f2424] bg-[#8f2424] text-[#fdf8ec]'
                : 'border-[#241911]/20 bg-[#f6ecd7] text-[#241911] hover:bg-[#e7d8b6]'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{confirmingRestart ? copy.confirmRestart : copy.restart}</span>
          </button>

          <button
            type="button"
            onClick={onToggleLang}
            className="min-h-[32px] whitespace-nowrap rounded-[3px] border border-[#241911]/20 bg-[#f6ecd7] px-2 py-1 font-ledger text-[11px] font-medium text-[#241911] hover:bg-[#e7d8b6]"
          >
            {lang === 'zh' ? '中文' : 'EN'}
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-[3px] border border-[#241911]/20 bg-[#f6ecd7] px-2 text-[#241911] hover:bg-[#e7d8b6]"
            aria-label={soundEnabled ? copy.soundOn : copy.soundOff}
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-[#a85412]" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-[#65503e]" />
            )}
          </button>
        </div>

        <nav className="flex flex-wrap items-center gap-0.5 rounded-[3px] border border-[#241911]/15 bg-[#e6d7b4]/75 p-0.5">
          {(['story', 'map', 'inventory', 'character'] as ActiveTab[]).map((tab) => {
            const active = activeTab === tab;
            const label =
              tab === 'story'
                ? copy.tabStory
                : tab === 'map'
                  ? copy.tabMap
                  : tab === 'inventory'
                    ? `${copy.tabInventory} (${inventoryCount})`
                    : copy.tabCharacter;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => onSelectTab(tab)}
                className={`min-h-[30px] whitespace-nowrap rounded-[2px] px-2.5 py-1 font-ledger text-[11px] font-semibold transition-colors ${
                  active ? 'bg-[#241911] text-[#f4ead2]' : 'text-[#4d3b2b] hover:text-[#241911]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* 身份、地点、核心五维属性 + 荒野呼唤 */}
      <div className="px-3.5 py-2.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-sm font-bold text-[#241911]">
              {state.origin.name[lang]}
            </span>
            <span className="rounded-[2px] bg-[#241911]/10 px-1.5 py-0.5 font-ledger text-[10px] text-[#4b392a]">
              {lang === 'zh' ? `第${state.generation}代 · 回合${state.turn}` : `Gen ${state.generation} · T${state.turn}`}
            </span>
            {state.companion && (
              <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#285935]/30 bg-[#285935]/10 px-1.5 py-0.5 font-ledger text-[10px] font-semibold text-[#1f4a2a]">
                <Users className="h-3 w-3" />
                {state.companion.name[lang]}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 font-ledger text-[11px]">
            <span className="inline-flex items-center gap-1 font-semibold text-[#241911]">
              <MapPin className="h-3.5 w-3.5 text-[#a85412]" />
              {currentNode?.name[lang] ?? state.currentNodeId}
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-[#853e0a]">
              <Coins className="h-3.5 w-3.5 text-[#a85412]" />
              {state.gold}
            </span>
          </div>
        </div>

        {/* 五维资源 + 荒野呼唤 */}
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          <div className="rounded-[3px] border border-[#241911]/14 bg-[#f7efdc] px-2 py-1">
            <div className="flex items-center gap-1 font-ledger text-[10px] text-[#65503e]">
              <Heart className="h-3 w-3 text-[#8f2424]" />
              <span>{copy.hp}</span>
            </div>
            <div className={`font-ledger text-xs font-bold ${state.hp <= 7 ? 'text-[#8f2424]' : 'text-[#241911]'}`}>
              {state.hp}/{state.maxHp}
            </div>
          </div>

          <div className="rounded-[3px] border border-[#241911]/14 bg-[#f7efdc] px-2 py-1">
            <div className="flex items-center gap-1 font-ledger text-[10px] text-[#65503e]">
              <Zap className="h-3 w-3 text-[#a85412]" />
              <span>{copy.stamina}</span>
            </div>
            <div className={`font-ledger text-xs font-bold ${isLowStamina ? 'text-[#8f2424]' : 'text-[#241911]'}`}>
              {state.stamina}/{state.maxStamina}
            </div>
          </div>

          <div className="rounded-[3px] border border-[#241911]/14 bg-[#f7efdc] px-2 py-1">
            <div className="flex items-center gap-1 font-ledger text-[10px] text-[#65503e]">
              <Utensils className="h-3 w-3 text-[#853e0a]" />
              <span>{copy.satiety}</span>
            </div>
            <div className={`font-ledger text-xs font-bold ${state.satiety <= 15 ? 'text-[#8f2424]' : 'text-[#241911]'}`}>
              {state.satiety}/{state.maxSatiety}
            </div>
          </div>

          <div className="rounded-[3px] border border-[#241911]/14 bg-[#f7efdc] px-2 py-1">
            <div className="flex items-center gap-1 font-ledger text-[10px] text-[#65503e]">
              <Brain className="h-3 w-3 text-[#5c3a72]" />
              <span>{copy.sanity}</span>
            </div>
            <div className={`font-ledger text-xs font-bold ${isLowSanity ? 'animate-sanity-whisper text-[#5c3a72]' : 'text-[#241911]'}`}>
              {state.sanity}/{state.maxSanity}
            </div>
          </div>

          <div className="rounded-[3px] border border-[#241911]/14 bg-[#f7efdc] px-2 py-1">
            <div className="flex items-center gap-1 font-ledger text-[10px] text-[#65503e]">
              <Sparkles className="h-3 w-3 text-[#2d5a7b]" />
              <span>{copy.mana}</span>
            </div>
            <div className="font-ledger text-xs font-bold text-[#241911]">
              {state.mana}/{state.maxMana}
            </div>
          </div>

          <div className="rounded-[3px] border border-[#241911]/14 bg-[#e9dcbe] px-2 py-1">
            <div className="flex items-center gap-1 font-ledger text-[10px] text-[#65503e]">
              <Flame className="h-3 w-3 text-[#a85412]" />
              <span>{copy.wildsCall}</span>
            </div>
            <div className="font-ledger text-xs font-bold text-[#853e0a]">
              {state.wildsCall}/100
            </div>
          </div>
        </div>

        {/* 异常状态 / 祝福 / 诅咒 / 花语 实时徽章条 */}
        {statusChips.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {statusChips.map((chip) => (
              <span
                key={chip.key}
                className={`rounded-[2px] border px-1.5 py-0.5 font-ledger text-[10px] font-semibold ${
                  chip.tone === 'bad'
                    ? 'border-[#8f2424]/40 bg-[#8f2424]/12 text-[#7d1b1b]'
                    : chip.tone === 'flower'
                      ? 'border-[#6d3a7c]/35 bg-[#6d3a7c]/10 text-[#552863]'
                      : 'border-[#285935]/35 bg-[#285935]/10 text-[#1f4a2a]'
                }`}
              >
                {chip.label}
              </span>
            ))}
          </div>
        )}

        {/* 低体力 / 低理智警示 */}
        {state.phase === 'PLAYING' && (isLowStamina || isLowSanity) && (
          <div className="mt-2 flex flex-col gap-1">
            {isLowStamina && (
              <div className="flex items-center gap-1.5 rounded-[3px] border border-[#8f2424]/35 bg-[#8f2424]/10 px-2 py-1 font-ledger text-[11px] text-[#7d1b1b]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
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
              <div className="flex items-center gap-1.5 rounded-[3px] border border-[#5c3a72]/35 bg-[#5c3a72]/10 px-2 py-1 font-ledger text-[11px] text-[#4b2c5e]">
                <Brain className="h-3.5 w-3.5 shrink-0" />
                <span>{copy.lowSanityWarning}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 世界记忆条 */}
      {state.worldMemory.length > 0 && (
        <div
          className={`border-t px-3.5 py-1.5 transition-colors ${
            worldRememberedPulse
              ? 'animate-memory-echo border-[#a85412]/45 bg-[#a85412]/12'
              : 'border-[#241911]/10 bg-[#e9dcbe]/55'
          }`}
        >
          <div className="flex items-center gap-2 text-[11px] text-[#241911]">
            <Bookmark className="h-3.5 w-3.5 shrink-0 text-[#a85412]" />
            <span className="truncate">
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
