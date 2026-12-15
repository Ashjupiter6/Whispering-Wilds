import { useState } from 'react';
import {
  RotateCcw,
  Volume2,
  VolumeX,
  Heart,
  Sword,
  Shield,
  Coins,
  MapPin,
  Sun,
  CloudFog,
  Snowflake,
  Bookmark,
} from 'lucide-react';
import { MAX_STEPS, type Language, type Weather } from '../game/sharedCatalog.ts';
import type { MemoryRecord } from '../game/events.ts';
import { getUiCopy } from '../game/i18n.ts';

export type ActiveTab = 'story' | 'inventory' | 'character';

interface HudAndMemoryProps {
  lang: Language;
  soundEnabled: boolean;
  activeTab: ActiveTab;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  gold: number;
  step: number;
  weather: Weather;
  worldMemory: MemoryRecord[];
  highlightedFlag: string | null;
  worldRememberedPulse: boolean;
  inventoryCount: number;
  onSelectTab: (tab: ActiveTab) => void;
  onToggleLang: () => void;
  onToggleSound: () => void;
  onRestart: () => void;
}

export function HudAndMemory({
  lang,
  soundEnabled,
  activeTab,
  hp,
  maxHp,
  atk,
  def,
  gold,
  step,
  weather,
  worldMemory,
  highlightedFlag,
  worldRememberedPulse,
  inventoryCount,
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

  const recentMemories = worldMemory.slice(-3).reverse();
  const progressPct = Math.min(100, Math.round((step / MAX_STEPS) * 100));

  return (
    <header className="border-b border-[#241911]/16 bg-[#efe4ca]/85">
      {/* Top Bar: Utility Controls + 3 Clean Tabs */}
      <div className="flex items-center justify-between gap-2 border-b border-[#241911]/12 px-3.5 py-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleRestartClick}
            className={`inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap shrink-0 rounded-[3px] border px-2 py-1 font-ledger text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#a85412] ${
              confirmingRestart
                ? 'border-[#8f2424] bg-[#8f2424] text-[#fdf8ec]'
                : 'border-[#241911]/20 bg-[#f6ecd7] text-[#241911] hover:bg-[#e7d8b6]'
            }`}
            title={copy.restart}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{confirmingRestart ? copy.confirmRestart : copy.restart}</span>
          </button>

          <button
            type="button"
            onClick={onToggleLang}
            className="min-h-[34px] whitespace-nowrap shrink-0 rounded-[3px] border border-[#241911]/20 bg-[#f6ecd7] px-2 py-1 font-ledger text-[11px] font-medium text-[#241911] transition-colors hover:bg-[#e7d8b6] focus-visible:outline-2 focus-visible:outline-[#a85412]"
            aria-label="Switch language"
          >
            {lang === 'en' ? 'EN' : '中文'}
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            className="inline-flex min-h-[34px] min-w-[34px] shrink-0 items-center justify-center rounded-[3px] border border-[#241911]/20 bg-[#f6ecd7] text-[#241911] transition-colors hover:bg-[#e7d8b6] focus-visible:outline-2 focus-visible:outline-[#a85412]"
            aria-label={soundEnabled ? copy.soundOn : copy.soundOff}
            title={soundEnabled ? copy.soundOn : copy.soundOff}
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-[#a85412]" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-[#65503e]" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* 3 Clean Tabs: character, inventory, story */}
        <nav className="flex items-center gap-0.5 rounded-[3px] border border-[#241911]/15 bg-[#e6d7b4]/75 p-0.5" aria-label="Game views">
          {(['character', 'inventory', 'story'] as ActiveTab[]).map((tab) => {
            const active = activeTab === tab;
            const label =
              tab === 'character'
                ? copy.tabCharacter
                : tab === 'inventory'
                  ? copy.tabInventory
                  : copy.tabStory;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => onSelectTab(tab)}
                className={`min-h-[30px] whitespace-nowrap shrink-0 rounded-[2px] px-2.5 py-1 font-ledger text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#a85412] ${
                  active
                    ? 'bg-[#241911] text-[#f4ead2]'
                    : 'text-[#4d3b2b] hover:text-[#241911]'
                }`}
              >
                {label}
                {tab === 'inventory' ? ` (${inventoryCount})` : ''}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Compact HUD Strip */}
      <div className="px-3.5 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 font-ledger text-xs text-[#241911]">
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                hp <= 6 ? 'text-[#8f2424]' : 'text-[#241911]'
              }`}
              title={copy.hp}
            >
              <Heart className="h-3.5 w-3.5 fill-current text-[#8f2424]" aria-hidden="true" />
              <span>
                {hp}/{maxHp}
              </span>
            </span>

            <span className="inline-flex items-center gap-1" title={copy.atk}>
              <Sword className="h-3.5 w-3.5 text-[#65503e]" aria-hidden="true" />
              <span>{atk}</span>
            </span>

            <span className="inline-flex items-center gap-1" title={copy.def}>
              <Shield className="h-3.5 w-3.5 text-[#65503e]" aria-hidden="true" />
              <span>{def}</span>
            </span>

            <span className="inline-flex items-center gap-1 text-[#853e0a]" title={copy.gold}>
              <Coins className="h-3.5 w-3.5 text-[#a85412]" aria-hidden="true" />
              <span>{gold}</span>
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1 font-semibold text-[#241911]">
              <MapPin className="h-3.5 w-3.5 text-[#a85412]" aria-hidden="true" />
              <span>
                {step}/{MAX_STEPS}
              </span>
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded-[2px] border px-1.5 py-0.5 text-[11px] font-medium ${
                weather === 'Blizzard'
                  ? 'border-[#8f2424]/35 bg-[#8f2424]/10 text-[#7d1f1f]'
                  : weather === 'Fog'
                    ? 'border-[#241911]/20 bg-[#241911]/8 text-[#3f3125]'
                    : 'border-[#a85412]/30 bg-[#a85412]/10 text-[#853e0a]'
              }`}
            >
              {weather === 'Blizzard' ? (
                <Snowflake className="h-3 w-3" aria-hidden="true" />
              ) : weather === 'Fog' ? (
                <CloudFog className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Sun className="h-3 w-3" aria-hidden="true" />
              )}
              <span>{copy.weatherLabel[weather]}</span>
            </span>
          </div>
        </div>

        {/* Hairline Rescue Beacon Progress Track */}
        <div
          className="mt-2 h-1.5 w-full overflow-hidden rounded-[2px] bg-[#241911]/12"
          role="progressbar"
          aria-valuenow={step}
          aria-valuemin={0}
          aria-valuemax={MAX_STEPS}
          aria-label={copy.stepLabel}
        >
          <div
            className="h-full bg-[#a85412] transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* World Memory Ribbon */}
      <div
        className={`border-t px-3.5 py-2 transition-colors duration-200 ${
          worldRememberedPulse
            ? 'animate-memory-echo border-[#a85412]/45 bg-[#a85412]/12'
            : 'border-[#241911]/10 bg-[#e9dcbe]/55'
        }`}
      >
        <div className="flex items-start gap-2 text-xs">
          <Bookmark
            className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
              worldRememberedPulse ? 'text-[#a85412]' : 'text-[#65503e]'
            }`}
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-ledger text-[10px] font-semibold tracking-wide text-[#65503e]">
                {copy.memoryRibbonTitle}
              </span>
              {worldRememberedPulse && (
                <span className="font-ledger text-[10px] font-semibold text-[#a85412]">
                  {copy.worldRemembered}
                </span>
              )}
            </div>
            {recentMemories.length === 0 ? (
              <p className="mt-0.5 text-[12px] italic text-[#65503e]">
                {copy.memoryEmpty}
              </p>
            ) : (
              <p className="mt-0.5 text-[12px] leading-snug text-[#241911]">
                {recentMemories.map((mem, idx) => {
                  const isHighlighted = mem.flag === highlightedFlag;
                  return (
                    <span key={mem.flag}>
                      {idx > 0 && (
                        <span className="mx-1.5 text-[#65503e]" aria-hidden="true">
                          ·
                        </span>
                      )}
                      <span
                        className={
                          isHighlighted ? 'font-semibold text-[#a85412]' : ''
                        }
                      >
                        {mem.label[lang]}
                      </span>
                    </span>
                  );
                })}
              </p>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
