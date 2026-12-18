import { Flame, Flower2, Hammer, Package, Shield, Sparkles, Sword, Trash2, Utensils, Wrench } from 'lucide-react';
import { getWeaponAtkBonus, isUsableWeapon } from '../game/combat.ts';
import { COMBAT_CONFIG, RESOURCE_CONFIG, STATUS_CONFIG } from '../game/config.ts';
import { FLOWERS_CATALOG } from '../game/data/flowers.ts';
import { COOKING_RECIPES, FIELD_CRAFT_RECIPES, getFieldCraftIngredients, ITEMS_CATALOG } from '../game/data/items.ts';
import { computeEffectiveStaminaCost, pickFireSourceInstance, supplyUseError } from '../game/engine.ts';
import type { FlowerId, GameState, Language } from '../game/types.ts';

interface InventoryTabProps {
  lang: Language;
  state: GameState;
  onUseItem: (instanceId: string) => void;
  onEquipWeapon: (instanceId: string) => void;
  onRepairWeapon: (instanceId: string) => void;
  onEnhanceWeapon: (instanceId: string) => void;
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
  const inCombat = state.combat !== null;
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
            <span>{lang === 'zh' ? `营火烹饪（火源耐久或 ${STATUS_CONFIG.cookStaminaCost} 体力）` : `Field Cooking (Fire Durability or ${STATUS_CONFIG.cookStaminaCost} Stamina)`}</span>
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
            const canStaminaCook = !inCombat && hasRaw && state.stamina >= STATUS_CONFIG.cookStaminaCost;
            const canTorchCook = !inCombat && hasRaw && !!fireSource;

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
                    {lang === 'zh' ? '50体力烹饪' : '50 Stam'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. 野外锻造 */}
      <section>
        <div className="mb-2 flex items-center justify-between border-b border-[#241911]/12 pb-1.5">
          <h2 className="flex items-center gap-1.5 font-display text-sm font-bold text-[#241911]">
            <Hammer className="h-4 w-4 text-[#241911]" />
            <span>{lang === 'zh' ? '野外锻造' : 'Field Forging'}</span>
          </h2>
          {inCombat && (
            <span className="font-ledger text-[11px] font-semibold text-[#8f2424]">
              {lang === 'zh' ? '战斗中不可锻造' : 'Locked in combat'}
            </span>
          )}
        </div>
        <div className="flex flex-col gap-2">
          {FIELD_CRAFT_RECIPES.map((recipe) => {
            const requiredIngredients = getFieldCraftIngredients(recipe);
            const ingredientStates = requiredIngredients.map((ing) => {
              const owned = state.inventory
                .filter((it) => it.itemId === ing.itemId && it.quantity > 0)
                .reduce((sum, it) => sum + it.quantity, 0);
              return { ...ing, hasEnough: owned >= ing.quantity };
            });
            const hasAllIngredients = ingredientStates.every((ing) => ing.hasEnough);
            const staminaCost = recipe.staminaCost ? computeEffectiveStaminaCost(state, recipe.staminaCost) : 0;
            const hasEnoughStamina = staminaCost <= 0 || state.stamina >= staminaCost;
            const fireCost = recipe.fireDurabilityCost ?? 0;
            const hasEnoughFire =
              fireCost <= 0 ||
              Boolean(pickFireSourceInstance(state.inventory, fireCost, state.equippedWeaponInstanceId));
            const canCraft = !inCombat && hasAllIngredients && hasEnoughStamina && hasEnoughFire;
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
    </div>
  );
}
