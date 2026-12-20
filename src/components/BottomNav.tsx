import {
  Mountain,
  Backpack,
  Hammer,
  UserRound,
  BookOpen,
  Settings,
} from 'lucide-react';
import { getUiCopy } from '../game/i18n.ts';
import type { Language } from '../game/types.ts';
import type { ActiveTab } from './HudAndMemory.tsx';

interface BottomNavProps {
  lang: Language;
  activeTab: ActiveTab;
  inventoryCount: number;
  onSelectTab: (tab: ActiveTab) => void;
}

export function BottomNav({
  lang,
  activeTab,
  inventoryCount,
  onSelectTab,
}: BottomNavProps) {
  const copy = getUiCopy(lang);

  const items: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'adventure', label: copy.navAdventure, icon: <Mountain className="h-4 w-4 sm:h-[18px] sm:w-[18px]" /> },
    {
      id: 'inventory',
      label: copy.navInventory,
      icon: <Backpack className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />,
      badge: inventoryCount > 0 ? inventoryCount : undefined,
    },
    { id: 'crafting', label: copy.navCrafting, icon: <Hammer className="h-4 w-4 sm:h-[18px] sm:w-[18px]" /> },
    { id: 'character', label: copy.navCharacter, icon: <UserRound className="h-4 w-4 sm:h-[18px] sm:w-[18px]" /> },
    { id: 'chronicle', label: copy.navChronicle, icon: <BookOpen className="h-4 w-4 sm:h-[18px] sm:w-[18px]" /> },
    { id: 'settings', label: copy.navSettings, icon: <Settings className="h-4 w-4 sm:h-[18px] sm:w-[18px]" /> },
  ];

  return (
    <nav
      aria-label={lang === 'zh' ? '主导航' : 'Primary Navigation'}
      className="sticky bottom-0 z-30 border-t border-gold-base/26 bg-[#141311]/98 px-1 shadow-[0_-4px_16px_rgba(0,0,0,0.45)] sm:px-2"
    >
      <div className="grid grid-cols-3 gap-px bg-gold-base/18 sm:grid-cols-6">
        {items.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-w-0 min-h-[46px] sm:min-h-[54px] flex-col md:flex-row items-center justify-center gap-0.5 sm:gap-1 md:gap-2 px-0.5 min-[330px]:px-1.5 py-2 text-center transition-colors cursor-pointer ${
                active
                  ? 'bg-[#252018] text-[#e6ca91]'
                  : 'bg-[#141311] text-mist-soft hover:bg-paper-ink hover:text-paper-light'
              }`}
            >
              {active && (
                <span
                  className="absolute inset-x-3 top-0 h-[2px] bg-[#d7ba84]"
                  aria-hidden="true"
                />
              )}
              <span className={active ? 'text-[#e6ca91]' : 'text-mist-mid'}>
                {item.icon}
              </span>
              <span className="nav-label min-w-0 max-w-full [overflow-wrap:anywhere] font-display text-[11px] sm:text-xs md:text-sm font-medium leading-tight min-[330px]:tracking-wide break-words">
                {item.label}
              </span>
              {item.badge !== undefined && (
                <span className="hidden md:inline-flex items-center justify-center rounded-[2px] border border-gold-base/35 bg-[#231f19] px-1 py-0 font-ledger text-[10px] text-mist-light">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
