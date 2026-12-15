import { BookOpen, Compass, Shield, Sword } from 'lucide-react';
import {
  BASE_ATK,
  BASE_DEF,
  ITEMS_CATALOG,
  MAX_STEPS,
  type Language,
} from '../game/sharedCatalog.ts';
import type { GameState } from '../game/engine.ts';
import { getComputedStats } from '../game/engine.ts';
import { hasItem } from '../game/events.ts';
import { getUiCopy } from '../game/i18n.ts';

interface CharacterTabProps {
  lang: Language;
  state: GameState;
}

export function CharacterTab({ lang, state }: CharacterTabProps) {
  const copy = getUiCopy(lang);
  const stats = getComputedStats(state);

  const activeWeapon = hasItem(state.inventory, 'ember_blade')
    ? ITEMS_CATALOG.ember_blade
    : hasItem(state.inventory, 'rusty_dagger')
      ? ITEMS_CATALOG.rusty_dagger
      : null;

  const activeArmor = hasItem(state.inventory, 'wolfskin_cloak')
    ? ITEMS_CATALOG.wolfskin_cloak
    : null;

  return (
    <div className="animate-card-reveal flex flex-col gap-5 px-4 py-4">
      {/* Survivor Field Dossier */}
      <section>
        <div className="mb-3 flex items-center justify-between border-b border-[#241911]/12 pb-1.5">
          <h2 className="flex items-center gap-1.5 font-display text-base font-bold text-[#241911]">
            <Compass className="h-4 w-4 text-[#a85412]" aria-hidden="true" />
            <span>{copy.dossierHeading}</span>
          </h2>
          <span className="font-ledger text-[11px] text-[#65503e]">
            {state.step}/{MAX_STEPS}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-[4px] border border-[#241911]/15 bg-[#f7efdc] p-3">
            <div className="flex items-center justify-between font-ledger text-[11px] text-[#65503e]">
              <span>{copy.atk}</span>
              <Sword className="h-3.5 w-3.5 text-[#a85412]" aria-hidden="true" />
            </div>
            <p className="mt-1 font-ledger text-xl font-semibold text-[#241911]">
              {stats.atk}
            </p>
            <p className="mt-0.5 font-ledger text-[11px] text-[#65503e]">
              {BASE_ATK} + {stats.weaponBonus} ({activeWeapon ? activeWeapon.name[lang] : '—'})
            </p>
          </div>

          <div className="rounded-[4px] border border-[#241911]/15 bg-[#f7efdc] p-3">
            <div className="flex items-center justify-between font-ledger text-[11px] text-[#65503e]">
              <span>{copy.def}</span>
              <Shield className="h-3.5 w-3.5 text-[#a85412]" aria-hidden="true" />
            </div>
            <p className="mt-1 font-ledger text-xl font-semibold text-[#241911]">
              {stats.def}
            </p>
            <p className="mt-0.5 font-ledger text-[11px] text-[#65503e]">
              {BASE_DEF} + {stats.armorBonus} ({activeArmor ? activeArmor.name[lang] : '—'})
            </p>
          </div>
        </div>

        {/* Weather Condition Note */}
        <div className="mt-3 rounded-[4px] border border-[#241911]/14 bg-[#ebe0c5]/70 px-3 py-2.5">
          <div className="flex items-center justify-between font-ledger text-[11px]">
            <span className="text-[#65503e]">{copy.weatherEffectTitle}</span>
            <span className="font-semibold text-[#a85412]">
              {copy.weatherLabel[state.weather]}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#3c2d20]">
            {copy.weatherEffect[state.weather]}
          </p>
        </div>
      </section>

      {/* Full World Memory Ledger */}
      <section>
        <div className="mb-2.5 flex items-center justify-between border-b border-[#241911]/12 pb-1.5">
          <h2 className="flex items-center gap-1.5 font-display text-base font-bold text-[#241911]">
            <BookOpen className="h-4 w-4 text-[#a85412]" aria-hidden="true" />
            <span>{copy.memoryLedgerTitle}</span>
          </h2>
          <span className="font-ledger text-[11px] text-[#65503e]">
            {state.worldMemory.length}
          </span>
        </div>

        {state.worldMemory.length === 0 ? (
          <p className="rounded-[4px] border border-[#241911]/12 bg-[#ebe0c5]/60 px-3.5 py-4 text-sm italic text-[#65503e]">
            {copy.noDeedsYet}
          </p>
        ) : (
          <ol className="flex flex-col gap-2">
            {state.worldMemory.map((mem) => (
              <li
                key={mem.flag}
                className="flex items-baseline justify-between gap-3 rounded-[4px] border border-[#241911]/14 bg-[#f7efdc] px-3 py-2 text-xs"
              >
                <span className="font-medium text-[#241911]">{mem.label[lang]}</span>
                <span className="shrink-0 font-ledger text-[11px] text-[#65503e]">
                  {lang === 'en' ? `Step ${mem.step}` : `第${mem.step}步`}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
