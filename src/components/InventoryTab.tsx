import { Flame, Flower2, FlaskConical, Hammer, Package, Shield, Sparkles, Sword, Trash2, Utensils, Wrench } from 'lucide-react';
import { getWeaponAtkBonus, isUsableWeapon } from '../game/combat.ts';
import { COMBAT_CONFIG, RESOURCE_CONFIG, STATUS_CONFIG } from '../game/config.ts';
import { FLOWERS_CATALOG } from '../game/data/flowers.ts';
import { COOKING_RECIPES, CRAFT_RECIPES, FIELD_CRAFT_RECIPES, ITEMS_CATALOG } from '../game/data/items.ts';
import { canAct } from '../game/actionRules.ts';
import {
  FREE_ALCHEMY_NODE_IDS,
  pickFireSourceInstance,
  previewCraftRecipe,
  previewFieldCraft,
  previewStaminaCooking,
  supplyUseError,
} from '../game/engine.ts';
import type { FlowerId, GameState, Language } from '../game/types.ts';

interface InventoryTabProps {
  lang: Language;
  state: GameState;
  onUseItem: (instanceId: string) => void;
  onEquipWeapon: (instanceId: string) => void;
  onRepairWeapon: (instanceId: string) => void;
  onEnhanceWeapon: (instanceId: string) => void;
  onCoatWeapon?: (instanceId: string) => void;
  onDiscardItem: (instanceId: string) => void;
  onCook: (recipeId: string, method: 'torch' | 'stamina') => void;
  onCraft: (recipeId: string) => void;
}

export function InventoryTab({
  lang,
  state,
  onUseItem,
  onEquipWeapon,
  onRepairWeapon,
  onEnhanceWeapon,
  onCoatWeapon,
  onDiscardItem,
  onCook,
  onCraft,
}: InventoryTabProps) {
  const weapons = state.inventory.filter((it) => ITEMS_CATALOG[it.itemId].category === 'weapon');
  const foods = state.inventory.filter((it) => ITEMS_CATALOG[it.itemId].category === 'food');
  const flowers = state.inventory.filter((it) => ITEMS_CATALOG[it.itemId].category === 'flower');
  const others = state.inventory.filter((it) => {
    const cat = ITEMS_CATALOG[it.itemId].category;
    return cat !== 'weapon' && cat !== 'food' && cat !== 'flower';
  });

  const hasWhetstone = state.inventory.some((it) => it.itemId === 'whetstone' && it.quantity > 0);
  const hasEnhanceStone = state.inventory.some((it) => it.itemId === 'enhance_stone' && it.quantity > 0);
  const hasCoating = state.inventory.some((it) => it.itemId === 'reinforced_coating' && it.quantity > 0);
  const isFreeAlchemyShelter = FREE_ALCHEMY_NODE_IDS.has(state.currentNodeId);
  const forgingRecipes = CRAFT_RECIPES.filter((r) => r.station === 'forging');
  const unifiedIds = new Set(CRAFT_RECIPES.map((r) => r.id));
  const extraLegacyFieldRecipes = FIELD_CRAFT_RECIPES.filter((r) => !unifiedIds.has(r.id));
  const alchemyRecipes = CRAFT_RECIPES.filter((r) => r.station === 'alchemy');
  const inCombat = state.combat !== null;
  const canCook = canAct(state) && !inCombat;
  const { error: staminaCookError, delta } = previewStaminaCooking(state);
  const cookingStamina = delta > 0 ? '+' + delta : String(-delta);
  const fireSource = pickFireSourceInstance(
    state.inventory, STATUS_CONFIG.cookTorchDurabilityCost, state.equippedWeaponInstanceId
  );

  return (
    <div className="animate-card-reveal flex flex-col gap-5 px-4 py-4">
      {state.inventory.length === 0 && (
        <p className="rounded-[4px] border border-[#241911]/12 bg-[#ebe0c5]/60 px-3.5 py-4 text-sm italic text-[#65503e]">
          {lang === 'zh' ? '你的行囊空空如也。' : 'Your satchel is empty.'}
        </p>
      )}

      {/* 1. 武器管理 */}
      {weapons.length > 0 && (
        <section>
          <h2 className="mb-2 flex items-center gap-1.5 border-b border-[#241911]/12 pb-1.5 font-display text-sm font-bold text-[#241911]">
            <Sword className="h-4 w-4 text-[#8f2424]" />
            <span>{lang === 'zh' ? '武器与防身刃具' : 'Weapons'}</span>
          </h2>
          <div className="flex flex-col gap-2">
            {weapons.map((item) => {
              const def = ITEMS_CATALOG[item.itemId];
              const usable = isUsableWeapon(item);
              const isEquipped = usable && state.equippedWeaponInstanceId === item.instanceId;
              const broken = item.durability !== undefined && item.durability <= 0;
              const totalAtk = getWeaponAtkBonus(item);
              const canEnhance = item.quantity > 0 && hasEnhanceStone && (item.enhanceLevel ?? 0) < COMBAT_CONFIG.enhanceMaxLevel;
              const canRepair = item.quantity > 0 && hasWhetstone && (item.durability ?? 0) < (item.maxDurability ?? 1);
              const hasActiveCoating = (item.coatingCombatsLeft ?? 0) > 0;
              const canCoat = Boolean(onCoatWeapon && item.quantity > 0 && hasCoating && !hasActiveCoating);
              return (
                <div
                  key={item.instanceId}
                  className={`rounded-[4px] border p-3 ${
                    isEquipped ? 'border-[#a85412]/50 bg-[#f9f2e1]' : 'border-[#241911]/16 bg-[#f7efdc]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-display text-sm font-bold text-[#241911]">
                        {def.name[lang]}
                        {(item.enhanceLevel ?? 0) > 0 ? ` +${item.enhanceLevel}` : ''}
                      </span>
                      <span className="rounded-[2px] bg-[#8f2424]/10 px-1.5 py-0.5 font-ledger text-[10px] font-semibold text-[#8f2424]">
                        +{totalAtk} {lang === 'zh' ? '攻击' : 'ATK'}
                      </span>
                      <span className="font-ledger text-[10.5px] text-[#65503e]">
                        {lang === 'zh'
                          ? `耐久 ${item.durability ?? 0}/${item.maxDurability ?? 0} · 已用 ${item.uses ?? 0} 次`
                          : `Dur ${item.durability ?? 0}/${item.maxDurability ?? 0} · Uses ${item.uses ?? 0}`}
                      </span>
                      {hasActiveCoating && (
                        <span className="rounded-[2px] bg-[#2d5a7b]/15 px-1.5 py-0.5 font-ledger text-[10px] font-semibold text-[#1d3f57]">
                          {lang === 'zh'
                            ? `涂层 +${item.coatingAtkBonus ?? 0}攻 · 剩${item.coatingCombatsLeft}战`
                            : `Coated +${item.coatingAtkBonus ?? 0} ATK · ${item.coatingCombatsLeft} btl`}
                        </span>
                      )}
                      {!usable && (
                        <span className="text-xs font-semibold text-[#8f2424]">
                          {broken
                            ? lang === 'zh' ? '已损坏，修复后可装备' : 'Broken. Repair before equipping.'
                            : lang === 'zh' ? '无可用数量' : 'None available'}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={isEquipped || !usable}
                        onClick={() => onEquipWeapon(item.instanceId)}
                        className={`rounded-[2px] px-2 py-1 font-ledger text-[11px] font-semibold ${
                          !usable
                            ? 'cursor-not-allowed bg-[#e5d8b8] text-[#65503e]'
                            : isEquipped
                              ? 'bg-[#241911] text-[#f4ead2]'
                              : 'border border-[#241911]/20 bg-[#efe4ca] text-[#241911] hover:bg-[#e2d0a8]'
                        }`}
                      >
                        {isEquipped ? (lang === 'zh' ? '已装备' : 'Equipped') : lang === 'zh' ? '装备' : 'Equip'}
                      </button>
                      <button
                        type="button"
                        disabled={!canRepair}
                        onClick={() => onRepairWeapon(item.instanceId)}
                        className={`inline-flex items-center gap-1 rounded-[2px] px-2 py-1 font-ledger text-[11px] font-semibold ${
                          canRepair
                            ? 'bg-[#285935] text-[#fdf8ec] hover:bg-[#1e4629]'
                            : 'cursor-not-allowed bg-[#e5d8b8] text-[#65503e]'
                        }`}
                      >
                        <Wrench className="h-3 w-3" />
                        <span>{lang === 'zh' ? '修复' : 'Repair'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={!canEnhance}
                        onClick={() => onEnhanceWeapon(item.instanceId)}
                        className={`inline-flex items-center gap-1 rounded-[2px] px-2 py-1 font-ledger text-[11px] font-semibold ${
                          canEnhance
                            ? 'bg-[#a85412] text-[#fdf8ec] hover:bg-[#89420c]'
                            : 'cursor-not-allowed bg-[#e5d8b8] text-[#65503e]'
                        }`}
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>{lang === 'zh' ? '强化' : 'Enhance'}</span>
                      </button>
                      {onCoatWeapon && (
                        <button
                          type="button"
                          disabled={!canCoat}
                          title={
                            hasActiveCoating
                              ? lang === 'zh'
                                ? '已有生效涂层，不可重复涂抹'
                                : 'Already coated'
                              : undefined
                          }
                          onClick={() => onCoatWeapon(item.instanceId)}
                          className={`inline-flex items-center gap-1 rounded-[2px] px-2 py-1 font-ledger text-[11px] font-semibold ${
                            canCoat
                              ? 'bg-[#2d5a7b] text-[#fdf8ec] hover:bg-[#1d3f57]'
                              : 'cursor-not-allowed bg-[#e5d8b8] text-[#65503e]'
                          }`}
                        >
                          <Shield className="h-3 w-3" />
                          <span>{lang === 'zh' ? '涂抹' : 'Coat'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDiscardItem(item.instanceId)}
                        className="inline-flex items-center rounded-[2px] border border-[#241911]/18 bg-[#efe4ca] px-1.5 py-1 text-[#65503e] hover:text-[#8f2424]"
                        title={lang === 'zh' ? '丢弃' : 'Discard'}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-[#4f3d2e]">{def.description[lang]}</p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. 食物与特殊补给 */}
      {foods.length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between border-b border-[#241911]/12 pb-1.5">
            <h2 className="flex items-center gap-1.5 font-display text-sm font-bold text-[#241911]">
              <Utensils className="h-4 w-4 text-[#a85412]" />
              <span>{lang === 'zh' ? '食物库' : 'Provisions & Food'}</span>
            </h2>
            {state.statuses.nauseaActions > 0 && (
              <span className="font-ledger text-[11px] font-semibold text-[#8f2424]">
                {lang === 'zh'
                  ? `反胃中 (${state.statuses.nauseaActions}次行动内禁食)`
                  : `Nauseated (${state.statuses.nauseaActions} left)`}
              </span>
            )}
          </div>
          <div className="flex flex-col gap-2">
            {foods.map((item) => {
              const def = ITEMS_CATALOG[item.itemId];
              const isOwnFleshBlocked =
                item.itemId === 'own_flesh' && state.sanity >= RESOURCE_CONFIG.cannibalSanityThreshold;
              const disabled = state.statuses.nauseaActions > 0 || isOwnFleshBlocked;
              const isSugarcane = item.itemId === 'sugarcane';
              const caneRatio = isSugarcane
                ? (item.charges ?? 1) / Math.max(1, item.maxCharges ?? STATUS_CONFIG.sugarcaneMaxUses)
                : 0;
              return (
                <div
                  key={item.instanceId}
                  className="flex items-start justify-between gap-3 rounded-[4px] border border-[#241911]/16 bg-[#f7efdc] px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-display text-sm font-bold text-[#241911]">
                        {def.name[lang]}
                        {item.quantity > 1 ? ` ×${item.quantity}` : ''}
                      </span>
                      <span className="rounded-[2px] border border-[#a85412]/30 bg-[#a85412]/10 px-1.5 py-0.5 font-ledger text-[10px] font-semibold text-[#853e0a]">
                        {def.badge[lang]}
                      </span>
                    </div>
                    {isSugarcane && (
                      <div className="mt-1 font-ledger text-[10.5px] text-[#285935]">
                        {lang === 'zh'
                          ? `剩余长度: ${item.charges}/${item.maxCharges} (${Math.round(caneRatio * 100)}%) ${
                              caneRatio > 0.5 ? '· 战斗追加打击生效中' : '· 不足50%无追加打击'
                            }`
                          : `Length: ${item.charges}/${item.maxCharges} (${Math.round(caneRatio * 100)}%)`}
                      </div>
                    )}
                    <p className="mt-1 text-xs text-[#4f3d2e]">{def.description[lang]}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onUseItem(item.instanceId)}
                      className={`min-h-[34px] rounded-[3px] px-3 py-1 font-ledger text-xs font-semibold ${
                        disabled
                          ? 'cursor-not-allowed bg-[#e5d8b8] text-[#65503e]'
                          : 'bg-[#285935] text-[#fdf8ec] hover:bg-[#1e4629]'
                      }`}
                    >
                      {isOwnFleshBlocked
                        ? lang === 'zh'
                          ? '需理智<20'
                          : 'Sanity<20'
                        : lang === 'zh'
                          ? '食用'
                          : 'Eat'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDiscardItem(item.instanceId)}
                      className="rounded-[2px] border border-[#241911]/15 bg-[#efe4ca] p-1.5 text-[#65503e] hover:text-[#8f2424]"
                      title={lang === 'zh' ? '丢弃' : 'Discard'}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. 花卉系统（普通花卉与事件花卉分开标注，每局一次） */}
      {flowers.length > 0 && (
        <section>
          <h2 className="mb-2 flex items-center gap-1.5 border-b border-[#241911]/12 pb-1.5 font-display text-sm font-bold text-[#241911]">
            <Flower2 className="h-4 w-4 text-[#6d3a7c]" />
            <span>{lang === 'zh' ? '花卉与花语（每局每种限用1次，+50理智）' : 'Flowers & Languages (1x per run, +50 Sanity)'}</span>
          </h2>
          <div className="flex flex-col gap-2">
            {flowers.map((item) => {
              const def = ITEMS_CATALOG[item.itemId];
              const fDef = FLOWERS_CATALOG[item.itemId as FlowerId];
              const alreadyUsed = state.flowerLanguage.usedFlowersThisRun.includes(item.itemId as FlowerId);
              return (
                <div
                  key={item.instanceId}
                  className="flex items-start justify-between gap-3 rounded-[4px] border border-[#6d3a7c]/25 bg-[#f5ecf8] px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-display text-sm font-bold text-[#241911]">
                        {def.name[lang]}
                        {item.quantity > 1 ? ` ×${item.quantity}` : ''}
                      </span>
                      <span
                        className={`rounded-[2px] px-1.5 py-0.5 font-ledger text-[10px] font-semibold ${
                          fDef.category === 'event'
                            ? 'bg-[#241911] text-[#e8b47d]'
                            : 'bg-[#6d3a7c]/15 text-[#552863]'
                        }`}
                      >
                        {fDef.category === 'event'
                          ? lang === 'zh'
                            ? '事件花卉'
                            : 'Event Flower'
                          : lang === 'zh'
                            ? '普通花卉'
                            : 'Normal Flower'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#4b392a]">{def.description[lang]}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={alreadyUsed}
                      onClick={() => onUseItem(item.instanceId)}
                      className={`min-h-[34px] shrink-0 rounded-[3px] px-3 py-1 font-ledger text-xs font-semibold ${
                        alreadyUsed
                          ? 'cursor-not-allowed bg-[#dfd4e3] text-[#65503e]'
                          : 'bg-[#5c3a72] text-[#fdf8ec] hover:bg-[#492c5c]'
                      }`}
                    >
                      {alreadyUsed ? (lang === 'zh' ? '本局已用' : 'Used') : lang === 'zh' ? '使用花卉' : 'Use'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDiscardItem(item.instanceId)}
                      className="rounded-[2px] border border-[#6d3a7c]/25 bg-[#ebdcf0] p-1.5 text-[#65503e] hover:text-[#8f2424]"
                      title={lang === 'zh' ? '丢弃' : 'Discard'}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. 药品、工具、材料、遗物与法术卷轴 */}
      {others.length > 0 && (
        <section>
          <h2 className="mb-2 flex items-center gap-1.5 border-b border-[#241911]/12 pb-1.5 font-display text-sm font-bold text-[#241911]">
            <Package className="h-4 w-4 text-[#285935]" />
            <span>{lang === 'zh' ? '药剂、工具、法卷与遗物' : 'Supplies, Tomes & Relics'}</span>
          </h2>
          <div className="flex flex-col gap-2">
            {others.map((item) => {
              const def = ITEMS_CATALOG[item.itemId];
              const canUse = def.category === 'medicine' || def.category === 'spell_tome';
              const useErr = canUse ? supplyUseError(state, item.itemId) : undefined;
              const useBlocked = Boolean(useErr);
              return (
                <div
                  key={item.instanceId}
                  className="flex items-start justify-between gap-3 rounded-[4px] border border-[#241911]/16 bg-[#f7efdc] px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-display text-sm font-bold text-[#241911]">
                        {def.name[lang]}
                        {item.quantity > 1 ? ` ×${item.quantity}` : ''}
                      </span>
                      <span className="rounded-[2px] border border-[#241911]/15 bg-[#efe4ca] px-1.5 py-0.5 font-ledger text-[10px] font-semibold text-[#4b392a]">
                        {def.badge[lang]}
                      </span>
                      {item.durability !== undefined && (
                        <span className="font-ledger text-[10px] text-[#853e0a]">
                          {lang === 'zh'
                            ? `耐久 ${item.durability}/${item.maxDurability}`
                            : `Dur ${item.durability}/${item.maxDurability}`}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#4f3d2e]">{def.description[lang]}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {canUse && (
                      <button
                        type="button"
                        disabled={useBlocked}
                        title={useErr?.[lang]}
                        onClick={() => onUseItem(item.instanceId)}
                        className={`min-h-[34px] shrink-0 rounded-[3px] px-3 py-1 font-ledger text-xs font-semibold ${
                          useBlocked
                            ? 'cursor-not-allowed bg-[#e5d8b8] text-[#65503e]'
                            : 'bg-[#241911] text-[#f4ead2] hover:bg-[#3a281c]'
                        }`}
                      >
                        {def.category === 'spell_tome'
                          ? useBlocked
                            ? lang === 'zh'
                              ? '已掌握'
                              : 'Known'
                            : lang === 'zh'
                              ? '研读'
                              : 'Learn'
                          : useBlocked
                            ? lang === 'zh'
                              ? '无需使用'
                              : 'No Effect'
                            : lang === 'zh'
                              ? '使用'
                              : 'Use'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDiscardItem(item.instanceId)}
                      className="rounded-[2px] border border-[#241911]/15 bg-[#efe4ca] p-1.5 text-[#65503e] hover:text-[#8f2424]"
                      title={lang === 'zh' ? '丢弃' : 'Discard'}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 5. 统一烹饪系统 */}
      <section>
        <div className="mb-2 flex items-center justify-between border-b border-[#241911]/12 pb-1.5">
          <h2 className="flex items-center gap-1.5 font-display text-sm font-bold text-[#241911]">
            <Flame className="h-4 w-4 text-[#a85412]" />
            <span>{lang === 'zh' ? `营火烹饪（火源耐久或 ${cookingStamina} 体力）` : `Field Cooking (Fire Durability or ${cookingStamina} Stamina)`}</span>
          </h2>
          {inCombat && (
            <span className="font-ledger text-[11px] font-semibold text-[#8f2424]">
              {lang === 'zh' ? '战斗中不可生火' : 'Locked in combat'}
            </span>
          )}
        </div>
        <div className="flex flex-col gap-2">
          {COOKING_RECIPES.map((recipe) => {
            const hasRaw = state.inventory.some((it) => it.itemId === recipe.inputFood && it.quantity > 0);
            const inDef = ITEMS_CATALOG[recipe.inputFood];
            const outDef = ITEMS_CATALOG[recipe.outputFood];
            const canStaminaCook = canCook && hasRaw && !staminaCookError;
            const canTorchCook = canCook && hasRaw && !!fireSource;

            return (
              <div
                key={recipe.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-[#241911]/16 bg-[#efe3c6]/80 px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-[#241911]">
                    {inDef.name[lang]} → {outDef.name[lang]}
                  </div>
                  <p className="text-[11px] text-[#4f3d2e]">{recipe.note[lang]}</p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={!canTorchCook}
                    onClick={() => onCook(recipe.id, 'torch')}
                    className={`rounded-[3px] px-2.5 py-1 font-ledger text-[11px] font-semibold ${
                      canTorchCook
                        ? 'bg-[#a85412] text-[#fdf8ec] hover:bg-[#89420c]'
                        : 'cursor-not-allowed bg-[#dfd0ae] text-[#65503e]'
                    }`}
                  >
                    {fireSource ? ITEMS_CATALOG[fireSource.itemId].name[lang] : lang === 'zh' ? '火源烹饪' : 'Use fire'}
                  </button>
                  <button
                    type="button"
                    disabled={!canStaminaCook}
                    onClick={() => onCook(recipe.id, 'stamina')}
                    className={`rounded-[3px] px-2.5 py-1 font-ledger text-[11px] font-semibold ${
                      canStaminaCook
                        ? 'bg-[#241911] text-[#f4ead2] hover:bg-[#3a281c]'
                        : 'cursor-not-allowed bg-[#dfd0ae] text-[#65503e]'
                    }`}
                  >
                    {lang === 'zh' ? cookingStamina + '体力烹饪' : cookingStamina + ' Stam'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. 锻造与整备（8 配方） */}
      <section>
        <div className="mb-2 flex items-center justify-between border-b border-[#241911]/12 pb-1.5">
          <h2 className="flex items-center gap-1.5 font-display text-sm font-bold text-[#241911]">
            <Hammer className="h-4 w-4 text-[#241911]" />
            <span>{lang === 'zh' ? '锻造与整备' : 'Forging & Prep'}</span>
          </h2>
          {inCombat && (
            <span className="font-ledger text-[11px] font-semibold text-[#8f2424]">
              {lang === 'zh' ? '战斗中不可锻造' : 'Locked in combat'}
            </span>
          )}
        </div>
        <div className="flex flex-col gap-2">
          {forgingRecipes.map((recipe) => {
            const { ingredients: ingredientStates, effectiveStaminaCost, fireCost, error } =
              previewCraftRecipe(state, recipe);
            const canCraft = !error;
            const costTags: string[] = [];
            if (effectiveStaminaCost > 0) {
              costTags.push(lang === 'zh' ? `${effectiveStaminaCost}体力` : `${effectiveStaminaCost} Stam`);
            }
            if (fireCost > 0) {
              costTags.push(lang === 'zh' ? `火源${fireCost}耐久` : `${fireCost} Fire Dur`);
            }
            return (
              <div
                key={recipe.id}
                className="flex items-center justify-between gap-2 rounded-[4px] border border-[#241911]/16 bg-[#efe3c6]/80 px-3 py-2"
              >
                <div className="min-w-0 flex-1 text-xs">
                  {ingredientStates.map((ing, idx) => (
                    <span key={ing.itemId}>
                      {idx > 0 ? ' + ' : ''}
                      <span className={ing.hasEnough ? 'font-semibold text-[#285935]' : 'text-[#65503e]'}>
                        {ITEMS_CATALOG[ing.itemId].name[lang]}
                        {ing.quantity > 1 ? ` ×${ing.quantity}` : ''}
                      </span>
                    </span>
                  ))}{' '}
                  → <strong>{ITEMS_CATALOG[recipe.result].name[lang]}</strong>
                  {costTags.length > 0 && (
                    <span className="ml-1.5 font-ledger text-[10px] text-[#853e0a]">
                      ({costTags.join(' · ')})
                    </span>
                  )}
                  {recipe.description && (
                    <p className="text-[11px] text-[#4f3d2e]">{recipe.description[lang]}</p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={!canCraft}
                  title={error?.[lang]}
                  onClick={() => onCraft(recipe.id)}
                  className={`rounded-[3px] px-3 py-1 font-ledger text-xs font-semibold ${
                    canCraft
                      ? 'bg-[#a85412] text-[#fdf8ec] hover:bg-[#89420c]'
                      : 'cursor-not-allowed bg-[#dfd0ae] text-[#65503e]'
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
                className="flex items-center justify-between gap-2 rounded-[4px] border border-[#241911]/16 bg-[#efe3c6]/80 px-3 py-2"
              >
                <div className="min-w-0 flex-1 text-xs">
                  {ingredientStates.map((ing, idx) => (
                    <span key={ing.itemId}>
                      {idx > 0 ? ' + ' : ''}
                      <span className={ing.hasEnough ? 'font-semibold text-[#285935]' : 'text-[#65503e]'}>
                        {ITEMS_CATALOG[ing.itemId].name[lang]}
                        {ing.quantity > 1 ? ` ×${ing.quantity}` : ''}
                      </span>
                    </span>
                  ))}{' '}
                  → <strong>{ITEMS_CATALOG[recipe.result].name[lang]}</strong>
                  <p className="text-[11px] text-[#4f3d2e]">{recipe.note[lang]}</p>
                </div>
                <button
                  type="button"
                  disabled={!canCraft}
                  title={error?.[lang]}
                  onClick={() => onCraft(recipe.id)}
                  className={`rounded-[3px] px-3 py-1 font-ledger text-xs font-semibold ${
                    canCraft
                      ? 'bg-[#a85412] text-[#fdf8ec] hover:bg-[#89420c]'
                      : 'cursor-not-allowed bg-[#dfd0ae] text-[#65503e]'
                  }`}
                >
                  {lang === 'zh' ? '锻造' : 'Forge'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 7. 荒野炼金（14 配方） */}
      <section>
        <div className="mb-2 flex items-center justify-between border-b border-[#241911]/12 pb-1.5">
          <h2 className="flex items-center gap-1.5 font-display text-sm font-bold text-[#241911]">
            <FlaskConical className="h-4 w-4 text-[#2d5a7b]" />
            <span>
              {lang === 'zh'
                ? `荒野炼金（${isFreeAlchemyShelter ? '营地/猎屋免体力' : '野外消耗体力'}）`
                : `Alchemy (${isFreeAlchemyShelter ? '0 Stamina at Camp/Cabin' : 'Stamina Cost in Wilds'})`}
            </span>
          </h2>
          {inCombat && (
            <span className="font-ledger text-[11px] font-semibold text-[#8f2424]">
              {lang === 'zh' ? '战斗中不可炼金' : 'Locked in combat'}
            </span>
          )}
        </div>
        <div className="flex flex-col gap-2">
          {alchemyRecipes.map((recipe) => {
            const { ingredients: ingredientStates, effectiveStaminaCost, freeByShelter, error } =
              previewCraftRecipe(state, recipe);
            const canBrew = !error;
            return (
              <div
                key={recipe.id}
                className="flex items-center justify-between gap-2 rounded-[4px] border border-[#2d5a7b]/20 bg-[#edf3f5]/80 px-3 py-2"
              >
                <div className="min-w-0 flex-1 text-xs">
                  {ingredientStates.map((ing, idx) => (
                    <span key={ing.itemId}>
                      {idx > 0 ? ' + ' : ''}
                      <span className={ing.hasEnough ? 'font-semibold text-[#285935]' : 'text-[#65503e]'}>
                        {ITEMS_CATALOG[ing.itemId].name[lang]}
                        {ing.quantity > 1 ? ` ×${ing.quantity}` : ''}
                      </span>
                    </span>
                  ))}{' '}
                  → <strong>{ITEMS_CATALOG[recipe.result].name[lang]}</strong>
                  <span className="ml-1.5 font-ledger text-[10px] text-[#2d5a7b]">
                    (
                    {freeByShelter
                      ? lang === 'zh' ? '免体力' : '0 Stam'
                      : lang === 'zh' ? `${effectiveStaminaCost}体力` : `${effectiveStaminaCost} Stam`}
                    )
                  </span>
                  {recipe.description && (
                    <p className="text-[11px] text-[#4f3d2e]">{recipe.description[lang]}</p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={!canBrew}
                  title={error?.[lang]}
                  onClick={() => onCraft(recipe.id)}
                  className={`rounded-[3px] px-3 py-1 font-ledger text-xs font-semibold ${
                    canBrew
                      ? 'bg-[#2d5a7b] text-[#fdf8ec] hover:bg-[#1d3f57]'
                      : 'cursor-not-allowed bg-[#dfd0ae] text-[#65503e]'
                  }`}
                >
                  {lang === 'zh' ? '炼制' : 'Brew'}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
