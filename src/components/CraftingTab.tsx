import { useState } from 'react';
import { Flame, FlaskConical, Hammer } from 'lucide-react';
import { STATUS_CONFIG } from '../game/config.ts';
import { COOKING_RECIPES, CRAFT_RECIPES, FIELD_CRAFT_RECIPES, ITEMS_CATALOG } from '../game/data/items.ts';
import { previewSpend } from '../game/actionPreviews.ts';
import { canAct } from '../game/actionRules.ts';
import {
  FREE_ALCHEMY_NODE_IDS,
  pickFireSourceInstance,
  previewCraftRecipe,
  previewFieldCraft,
  previewStaminaCooking,
} from '../game/engine.ts';
import type { GameState, Language } from '../game/types.ts';
import { InkSectionHeader } from './InkPrimitives.tsx';
import { ItemIcon } from './ItemIcon.tsx';

type CraftStationFilter = 'all' | 'cooking' | 'forging' | 'alchemy';

interface CraftingTabProps {
  lang: Language;
  state: GameState;
  onCook: (recipeId: string, method: 'torch' | 'stamina') => void;
  onCraft: (recipeId: string) => void;
}

export function CraftingTab({ lang, state, onCook, onCraft }: CraftingTabProps) {
  const [station, setStation] = useState<CraftStationFilter>('all');

  const isFreeAlchemyShelter = FREE_ALCHEMY_NODE_IDS.has(state.currentNodeId);
  const forgingRecipes = CRAFT_RECIPES.filter((r) => r.station === 'forging');
  const unifiedIds = new Set(CRAFT_RECIPES.map((r) => r.id));
  const extraLegacyFieldRecipes = FIELD_CRAFT_RECIPES.filter((r) => !unifiedIds.has(r.id));
  const alchemyRecipes = CRAFT_RECIPES.filter((r) => r.station === 'alchemy');

  const inCombat = state.combat !== null;
  const canCook = canAct(state) && !inCombat;
  const { error: staminaCookError, delta } = previewStaminaCooking(state);
  const cookingStamina = delta > 0 ? `+${delta}` : String(-delta);
  const fireSource = pickFireSourceInstance(
    state.inventory,
    STATUS_CONFIG.cookTorchDurabilityCost,
    state.equippedWeaponInstanceId
  );

  const tabs: Array<{ id: CraftStationFilter; label: string }> = [
    { id: 'all', label: lang === 'zh' ? '全部工坊' : 'All Stations' },
    { id: 'cooking', label: lang === 'zh' ? `烹饪 (${COOKING_RECIPES.length})` : `Cooking (${COOKING_RECIPES.length})` },
    {
      id: 'forging',
      label:
        lang === 'zh'
          ? `锻造 (${forgingRecipes.length + extraLegacyFieldRecipes.length})`
          : `Forging (${forgingRecipes.length + extraLegacyFieldRecipes.length})`,
    },
    { id: 'alchemy', label: lang === 'zh' ? `炼金 (${alchemyRecipes.length})` : `Alchemy (${alchemyRecipes.length})` },
  ];

  return (
    <div className="animate-ink-reveal flex flex-col gap-5 p-4 sm:p-5 text-paper-warm">
      <InkSectionHeader
        title={lang === 'zh' ? '荒野制作 · 烹饪、锻造与炼金' : 'Field Crafting · Cooking, Forging & Alchemy'}
        subtitle={
          lang === 'zh'
            ? '材料满足时将以淡金标亮。营地与猎人小屋内炼金免体力消耗。'
            : 'Available ingredients highlight in pale gold. Alchemy is free at Camp & Cabin.'
        }
        right={
          inCombat ? (
            <span className="rounded-[2px] border border-vital-hp/45 bg-seal-crimson/18 px-2 py-0.5 font-ledger text-[11px] text-[#f0b4ac]">
              {lang === 'zh' ? '战斗中暂不可制作' : 'Locked in combat'}
            </span>
          ) : undefined
        }
      />

      {/* Station Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {tabs.map((t) => {
          const active = station === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setStation(t.id)}
              className={`rounded-[2px] border px-2.5 py-1 font-ledger text-xs transition-colors cursor-pointer ${
                active
                  ? 'border-gold-bright/65 bg-gold-base font-semibold text-gold-ink'
                  : 'border-paper-warm/16 bg-[#1d1a16] text-mist-soft hover:border-gold-base/40 hover:text-paper-light'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* 1. Field Cooking */}
      {(station === 'all' || station === 'cooking') && (
        <section className="flex flex-col gap-2.5">
          <h3 className="flex items-center gap-1.5 border-b border-gold-base/20 pb-1.5 font-display text-sm font-semibold text-gold-bright">
            <Flame className="h-4 w-4 text-gold-base" />
            <span>
              {lang === 'zh'
                ? `营火烹饪（火源耐久或 ${cookingStamina} 体力）`
                : `Field Cooking (Fire Durability or ${cookingStamina} Stamina)`}
            </span>
          </h3>
          <div className="flex flex-col gap-2">
            {COOKING_RECIPES.map((recipe) => {
              const hasRaw = state.inventory.some(
                (it) => it.itemId === recipe.inputFood && it.quantity > 0
              );
              const inDef = ITEMS_CATALOG[recipe.inputFood];
              const outDef = ITEMS_CATALOG[recipe.outputFood];
              const canStaminaCook = canCook && hasRaw && !staminaCookError;
              const canTorchCook = canCook && hasRaw && Boolean(fireSource);
              const baseCookReason = !canCook
                ? inCombat
                  ? lang === 'zh'
                    ? '战斗中暂不可烹饪'
                    : 'Locked in combat'
                  : lang === 'zh'
                    ? '当前无法行动'
                    : 'Cannot act right now'
                : !hasRaw
                  ? lang === 'zh'
                    ? `缺少 ${inDef.name.zh}`
                    : `Missing ${inDef.name.en}`
                  : undefined;
              const torchReason =
                baseCookReason ??
                (!fireSource
                  ? lang === 'zh'
                    ? '缺少可用火源'
                    : 'No usable fire source'
                  : undefined);
              const staminaReason = baseCookReason ?? staminaCookError?.[lang];
              const cookReasonLines = Array.from(
                new Set([torchReason, staminaReason].filter((v): v is string => Boolean(v)))
              );
              const cookReasonId = `cook-disabled-${recipe.id}`;

              return (
                <div
                  key={recipe.id}
                  className="flex flex-wrap items-center justify-between gap-2.5 rounded-[2px] border border-paper-warm/14 bg-[#1a1815] px-3.5 py-2.5"
                >
                  <ItemIcon itemId={outDef.id} category={outDef.category} lang={lang} alt={outDef.name[lang]} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="font-display text-sm font-medium text-paper-light">
                      <span className={hasRaw ? 'text-gold-bright' : 'text-[#8c857b]'}>
                        {inDef.name[lang]}
                      </span>
                      <span className="mx-1.5 text-mist-dim">→</span>
                      <span>{outDef.name[lang]}</span>
                    </div>
                    <p className="mt-0.5 font-prose text-xs text-mist-mid">{recipe.note[lang]}</p>
                    {cookReasonLines.length > 0 && (
                      <p id={cookReasonId} className="mt-1 font-ledger text-[10.5px] text-[#e5877b]">
                        {cookReasonLines.join(' · ')}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={!canTorchCook}
                      title={torchReason}
                      aria-describedby={torchReason ? cookReasonId : undefined}
                      onClick={() => onCook(recipe.id, 'torch')}
                      className={`rounded-[2px] px-2.5 py-1.5 font-ledger text-[11px] font-semibold transition-colors ${
                        canTorchCook
                          ? 'cursor-pointer bg-gold-base text-gold-ink hover:bg-[#dfc389]'
                          : 'cursor-not-allowed border border-paper-warm/10 bg-[#23201b] text-[#7a746a]'
                      }`}
                    >
                      {fireSource
                        ? ITEMS_CATALOG[fireSource.itemId].name[lang]
                        : lang === 'zh'
                          ? '火源烹饪'
                          : 'Use Fire'}
                    </button>
                    <button
                      type="button"
                      disabled={!canStaminaCook}
                      title={staminaReason}
                      aria-describedby={staminaReason ? cookReasonId : undefined}
                      onClick={() => onCook(recipe.id, 'stamina')}
                      className={`rounded-[2px] border px-2.5 py-1.5 font-ledger text-[11px] font-semibold transition-colors ${
                        canStaminaCook
                          ? 'cursor-pointer border-gold-base/45 bg-[#25211b] text-gold-bright hover:bg-[#312b22]'
                          : 'cursor-not-allowed border-paper-warm/10 bg-[#23201b] text-[#7a746a]'
                      }`}
                    >
                      {lang === 'zh' ? `${cookingStamina}体力烹饪` : `${cookingStamina} Stam`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Forging & Prep */}
      {(station === 'all' || station === 'forging') && (
        <section className="flex flex-col gap-2.5">
          <h3 className="flex items-center gap-1.5 border-b border-gold-base/20 pb-1.5 font-display text-sm font-semibold text-gold-bright">
            <Hammer className="h-4 w-4 text-gold-base" />
            <span>{lang === 'zh' ? '锻造与整备' : 'Forging & Prep'}</span>
          </h3>
          <div className="flex flex-col gap-2">
            {forgingRecipes.map((recipe) => {
              const { ingredients: ingredientStates, rawStaminaCost, fireCost, error } = previewCraftRecipe(state, recipe);
              const { delta: change } = previewSpend(state, rawStaminaCost);
              const effectiveStaminaCost = change > 0 ? '+' + change : String(change);
              const canCraft = !error;
              const costTags: string[] = [];
              if (rawStaminaCost > 0) {
                costTags.push(lang === 'zh' ? `${effectiveStaminaCost}体力` : `${effectiveStaminaCost} Stam`);
              }
              if (fireCost > 0) {
                costTags.push(lang === 'zh' ? `火源${fireCost}耐久` : `${fireCost} Fire Dur`);
              }
              return (
                <div
                  key={recipe.id}
                  className="flex flex-wrap items-center justify-between gap-2.5 rounded-[2px] border border-paper-warm/14 bg-[#1a1815] px-3.5 py-2.5"
                >
                  <ItemIcon itemId={recipe.result} category={ITEMS_CATALOG[recipe.result].category} lang={lang} alt={ITEMS_CATALOG[recipe.result].name[lang]} size="sm" />
                  <div className="min-w-0 flex-1 text-xs">
                    <div className="flex flex-wrap items-baseline gap-1">
                      {ingredientStates.map((ing, idx) => (
                        <span key={ing.itemId}>
                          {idx > 0 ? <span className="text-mist-dim"> + </span> : ''}
                          <span
                            className={
                              ing.hasEnough ? 'font-semibold text-gold-bright' : 'text-[#8c857b]'
                            }
                          >
                            {ITEMS_CATALOG[ing.itemId].name[lang]}
                            {ing.quantity > 1 ? ` ×${ing.quantity}` : ''}
                          </span>
                        </span>
                      ))}
                      <span className="mx-1 text-mist-dim">→</span>
                      <strong className="font-display text-sm text-paper-light">
                        {ITEMS_CATALOG[recipe.result].name[lang]}
                      </strong>
                      {costTags.length > 0 && (
                        <span className="ml-1 font-ledger text-[10.5px] text-gold-base">
                          ({costTags.join(' · ')})
                        </span>
                      )}
                    </div>
                    {recipe.description && (
                      <p className="mt-1 font-prose text-xs text-mist-mid">
                        {recipe.description[lang]}
                      </p>
                    )}
                    {error && (
                      <p
                        id={`craft-disabled-${recipe.id}`}
                        className="mt-1 font-ledger text-[10.5px] text-[#e5877b]"
                      >
                        {error[lang]}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={!canCraft}
                    title={error?.[lang]}
                    aria-describedby={error ? `craft-disabled-${recipe.id}` : undefined}
                    onClick={() => onCraft(recipe.id)}
                    className={`rounded-[2px] px-3 py-1.5 font-ledger text-xs font-semibold transition-colors ${
                      canCraft
                        ? 'cursor-pointer bg-gold-base text-gold-ink hover:bg-[#dfc389]'
                        : 'cursor-not-allowed border border-paper-warm/10 bg-[#23201b] text-[#7a746a]'
                    }`}
                  >
                    {lang === 'zh' ? '锻造' : 'Forge'}
                  </button>
                </div>
              );
            })}

            {extraLegacyFieldRecipes.map((recipe) => {
              const { ingredients: ingredientStates, error } = previewFieldCraft(state, recipe);
              const canCraft = !error;
              return (
                <div
                  key={recipe.id}
                  className="flex flex-wrap items-center justify-between gap-2.5 rounded-[2px] border border-paper-warm/14 bg-[#1a1815] px-3.5 py-2.5"
                >
                  <ItemIcon itemId={recipe.result} category={ITEMS_CATALOG[recipe.result].category} lang={lang} alt={ITEMS_CATALOG[recipe.result].name[lang]} size="sm" />
                  <div className="min-w-0 flex-1 text-xs">
                    <div className="flex flex-wrap items-baseline gap-1">
                      {ingredientStates.map((ing, idx) => (
                        <span key={ing.itemId}>
                          {idx > 0 ? <span className="text-mist-dim"> + </span> : ''}
                          <span
                            className={
                              ing.hasEnough ? 'font-semibold text-gold-bright' : 'text-[#8c857b]'
                            }
                          >
                            {ITEMS_CATALOG[ing.itemId].name[lang]}
                            {ing.quantity > 1 ? ` ×${ing.quantity}` : ''}
                          </span>
                        </span>
                      ))}
                      <span className="mx-1 text-mist-dim">→</span>
                      <strong className="font-display text-sm text-paper-light">
                        {ITEMS_CATALOG[recipe.result].name[lang]}
                      </strong>
                    </div>
                    <p className="mt-1 font-prose text-xs text-mist-mid">{recipe.note[lang]}</p>
                    {error && (
                      <p
                        id={`legacy-craft-disabled-${recipe.id}`}
                        className="mt-1 font-ledger text-[10.5px] text-[#e5877b]"
                      >
                        {error[lang]}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={!canCraft}
                    title={error?.[lang]}
                    aria-describedby={error ? `legacy-craft-disabled-${recipe.id}` : undefined}
                    onClick={() => onCraft(recipe.id)}
                    className={`rounded-[2px] px-3 py-1.5 font-ledger text-xs font-semibold transition-colors ${
                      canCraft
                        ? 'cursor-pointer bg-gold-base text-gold-ink hover:bg-[#dfc389]'
                        : 'cursor-not-allowed border border-paper-warm/10 bg-[#23201b] text-[#7a746a]'
                    }`}
                  >
                    {lang === 'zh' ? '锻造' : 'Forge'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Wilds Alchemy */}
      {(station === 'all' || station === 'alchemy') && (
        <section className="flex flex-col gap-2.5">
          <h3 className="flex items-center gap-1.5 border-b border-vital-sanity/30 pb-1.5 font-display text-sm font-semibold text-[#bfd8e6]">
            <FlaskConical className="h-4 w-4 text-[#8eb2c7]" />
            <span>
              {lang === 'zh'
                ? `荒野炼金（${isFreeAlchemyShelter ? '营地/猎屋免体力' : '野外消耗体力'}）`
                : `Alchemy (${isFreeAlchemyShelter ? '0 Stamina at Camp/Cabin' : 'Stamina Cost in Wilds'})`}
            </span>
          </h3>
          <div className="flex flex-col gap-2">
            {alchemyRecipes.map((recipe) => {
              const { ingredients: ingredientStates, rawStaminaCost, freeByShelter, error } = previewCraftRecipe(state, recipe);
              const { delta: change } = previewSpend(state, rawStaminaCost);
              const effectiveStaminaCost = change > 0 ? '+' + change : String(change);
              const canBrew = !error;
              return (
                <div
                  key={recipe.id}
                  className="flex flex-wrap items-center justify-between gap-2.5 rounded-[2px] border border-vital-sanity/25 bg-[#191d20] px-3.5 py-2.5"
                >
                  <ItemIcon itemId={recipe.result} category={ITEMS_CATALOG[recipe.result].category} lang={lang} alt={ITEMS_CATALOG[recipe.result].name[lang]} size="sm" />
                  <div className="min-w-0 flex-1 text-xs">
                    <div className="flex flex-wrap items-baseline gap-1">
                      {ingredientStates.map((ing, idx) => (
                        <span key={ing.itemId}>
                          {idx > 0 ? <span className="text-mist-dim"> + </span> : ''}
                          <span
                            className={
                              ing.hasEnough ? 'font-semibold text-gold-bright' : 'text-[#8c857b]'
                            }
                          >
                            {ITEMS_CATALOG[ing.itemId].name[lang]}
                            {ing.quantity > 1 ? ` ×${ing.quantity}` : ''}
                          </span>
                        </span>
                      ))}
                      <span className="mx-1 text-mist-dim">→</span>
                      <strong className="font-display text-sm text-paper-light">
                        {ITEMS_CATALOG[recipe.result].name[lang]}
                      </strong>
                      <span className="ml-1 font-ledger text-[10.5px] text-[#8eb2c7]">
                        (
                        {freeByShelter
                          ? lang === 'zh'
                            ? '免体力'
                            : '0 Stam'
                          : lang === 'zh'
                            ? `${effectiveStaminaCost}体力`
                            : `${effectiveStaminaCost} Stam`}
                        )
                      </span>
                    </div>
                    {recipe.description && (
                      <p className="mt-1 font-prose text-xs text-[#a5b1b8]">
                        {recipe.description[lang]}
                      </p>
                    )}
                    {error && (
                      <p
                        id={`alchemy-disabled-${recipe.id}`}
                        className="mt-1 font-ledger text-[10.5px] text-[#e5877b]"
                      >
                        {error[lang]}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={!canBrew}
                    title={error?.[lang]}
                    aria-describedby={error ? `alchemy-disabled-${recipe.id}` : undefined}
                    onClick={() => onCraft(recipe.id)}
                    className={`rounded-[2px] border px-3 py-1.5 font-ledger text-xs font-semibold transition-colors ${
                      canBrew
                        ? 'cursor-pointer border-[#8eb2c7]/50 bg-[#23323b] text-[#d9ecf7] hover:bg-[#2c3f4a]'
                        : 'cursor-not-allowed border-paper-warm/10 bg-[#23201b] text-[#7a746a]'
                    }`}
                  >
                    {lang === 'zh' ? '炼制' : 'Brew'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
