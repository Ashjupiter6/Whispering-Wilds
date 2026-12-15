import { Hammer, Package } from 'lucide-react';
import {
  CRAFT_RECIPES,
  ITEMS_CATALOG,
  type ItemId,
  type Language,
} from '../game/sharedCatalog.ts';
import { hasItem } from '../game/events.ts';
import { getUiCopy } from '../game/i18n.ts';

interface InventoryTabProps {
  lang: Language;
  hp: number;
  maxHp: number;
  inventory: Partial<Record<ItemId, number>>;
  onUseItem: (id: ItemId) => void;
  onCraft: (recipeId: string) => void;
}

export function InventoryTab({
  lang,
  hp,
  maxHp,
  inventory,
  onUseItem,
  onCraft,
}: InventoryTabProps) {
  const copy = getUiCopy(lang);
  const ownedIds = (Object.keys(inventory) as ItemId[]).filter(
    (id) => (inventory[id] ?? 0) > 0
  );

  return (
    <div className="animate-card-reveal flex flex-col gap-5 px-4 py-4">
      {/* Owned Satchel */}
      <section>
        <div className="mb-2.5 flex items-center justify-between border-b border-[#241911]/12 pb-1.5">
          <h2 className="flex items-center gap-1.5 font-display text-base font-bold text-[#241911]">
            <Package className="h-4 w-4 text-[#a85412]" aria-hidden="true" />
            <span>{copy.satchelHeading}</span>
          </h2>
          <span className="font-ledger text-[11px] text-[#65503e]">
            {ownedIds.length}/10
          </span>
        </div>

        {ownedIds.length === 0 ? (
          <p className="rounded-[4px] border border-[#241911]/12 bg-[#ebe0c5]/60 px-3.5 py-4 text-sm italic text-[#65503e]">
            {copy.satchelEmpty}
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {ownedIds.map((id) => {
              const item = ITEMS_CATALOG[id];
              const qty = inventory[id] ?? 0;
              const canUseNow = Boolean(item.consumable) && hp < maxHp;
              return (
                <div
                  key={id}
                  className="flex items-start justify-between gap-3 rounded-[4px] border border-[#241911]/16 bg-[#f7efdc] px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="font-display text-sm font-bold text-[#241911]">
                        {item.name[lang]}
                        {qty > 1 ? ` ×${qty}` : ''}
                      </span>
                      <span className="rounded-[2px] border border-[#a85412]/30 bg-[#a85412]/10 px-1.5 py-0.5 font-ledger text-[10px] font-semibold text-[#853e0a]">
                        {item.badge[lang]}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#4f3d2e]">
                      {item.description[lang]}
                    </p>
                  </div>

                  {item.consumable && (
                    <button
                      type="button"
                      disabled={!canUseNow}
                      onClick={() => onUseItem(id)}
                      className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-[3px] px-3 py-1.5 font-ledger text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#a85412] ${
                        canUseNow
                          ? 'bg-[#285935] text-[#fdf8ec] hover:bg-[#1f472a]'
                          : 'cursor-not-allowed border border-[#241911]/15 bg-[#e6d8b8] text-[#65503e]'
                      }`}
                    >
                      {copy.useItem}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Field Crafting Recipes */}
      <section>
        <div className="mb-2.5 flex items-center justify-between border-b border-[#241911]/12 pb-1.5">
          <h2 className="flex items-center gap-1.5 font-display text-base font-bold text-[#241911]">
            <Hammer className="h-4 w-4 text-[#a85412]" aria-hidden="true" />
            <span>{copy.craftingHeading}</span>
          </h2>
          <span className="font-ledger text-[11px] text-[#65503e]">3</span>
        </div>

        <div className="flex flex-col gap-2">
          {CRAFT_RECIPES.map((recipe) => {
            const [ingA, ingB] = recipe.ingredients;
            const hasA = hasItem(inventory, ingA);
            const hasB = hasItem(inventory, ingB);
            const canCraft = hasA && hasB;
            const resultItem = ITEMS_CATALOG[recipe.result];

            return (
              <div
                key={recipe.id}
                className="flex items-center justify-between gap-3 rounded-[4px] border border-[#241911]/16 bg-[#efe3c6]/80 px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
                    <span
                      className={
                        hasA
                          ? 'font-semibold text-[#285935]'
                          : 'text-[#65503e] line-through decoration-[#65503e]/50'
                      }
                    >
                      {ITEMS_CATALOG[ingA].name[lang]}
                    </span>
                    <span className="text-[#65503e]">+</span>
                    <span
                      className={
                        hasB
                          ? 'font-semibold text-[#285935]'
                          : 'text-[#65503e] line-through decoration-[#65503e]/50'
                      }
                    >
                      {ITEMS_CATALOG[ingB].name[lang]}
                    </span>
                    <span className="text-[#a85412]">→</span>
                    <span className="font-display text-sm font-bold text-[#241911]">
                      {resultItem.name[lang]}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-snug text-[#4f3d2e]">
                    {recipe.note[lang]}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!canCraft}
                  onClick={() => onCraft(recipe.id)}
                  className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-[3px] px-3 py-1.5 font-ledger text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#a85412] ${
                    canCraft
                      ? 'bg-[#a85412] text-[#fdf8ec] hover:bg-[#89420c]'
                      : 'cursor-not-allowed border border-[#241911]/15 bg-[#e6d8b8] text-[#65503e]'
                  }`}
                >
                  {canCraft ? copy.craftButton : copy.missingIngredients}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
