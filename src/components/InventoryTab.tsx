import { useState } from 'react';
import {
  Flower2,
  Package,
  Shield,
  Sparkles,
  Sword,
  Trash2,
  Utensils,
  Wrench,
} from 'lucide-react';
import { getWeaponAtkBonus, isUsableWeapon } from '../game/combat.ts';
import { COMBAT_CONFIG, RESOURCE_CONFIG, STATUS_CONFIG } from '../game/config.ts';
import { FLOWERS_CATALOG } from '../game/data/flowers.ts';
import { ITEMS_CATALOG } from '../game/data/items.ts';
import { supplyUseError } from '../game/engine.ts';
import { getUiCopy } from '../game/i18n.ts';
import type { FlowerId, GameState, Language } from '../game/types.ts';
import { CraftingTab } from './CraftingTab.tsx';
import { InkSectionHeader } from './InkPrimitives.tsx';
import { ItemIcon } from './ItemIcon.tsx';

type SatchelFilter = 'all' | 'weapon' | 'food' | 'flower' | 'other';

interface InventoryTabProps {
  lang: Language;
  state: GameState;
  onUseItem: (instanceId: string) => void;
  onEquipWeapon: (instanceId: string) => void;
  onRepairWeapon: (instanceId: string) => void;
  onEnhanceWeapon: (instanceId: string) => void;
  onCoatWeapon?: (instanceId: string) => void;
  onDiscardItem: (instanceId: string) => void;
  onCook?: (recipeId: string, method: 'torch' | 'stamina') => void;
  onCraft?: (recipeId: string) => void;
  onReturnToCombat?: () => void;
  showEmbeddedCrafting?: boolean;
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
  onReturnToCombat,
  showEmbeddedCrafting = true,
}: InventoryTabProps) {
  const copy = getUiCopy(lang);
  const [filter, setFilter] = useState<SatchelFilter>('all');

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

  const filters: Array<{ id: SatchelFilter; label: string; count: number }> = [
    { id: 'all', label: copy.filterAll, count: state.inventory.length },
    { id: 'weapon', label: copy.filterWeapons, count: weapons.length },
    { id: 'food', label: copy.filterFood, count: foods.length },
    { id: 'flower', label: copy.filterFlowers, count: flowers.length },
    { id: 'other', label: copy.filterConsumables, count: others.length },
  ];

  const showWeapons = (filter === 'all' || filter === 'weapon') && weapons.length > 0;
  const showFoods = (filter === 'all' || filter === 'food') && foods.length > 0;
  const showFlowers = (filter === 'all' || filter === 'flower') && flowers.length > 0;
  const showOthers = (filter === 'all' || filter === 'other') && others.length > 0;

  return (
    <div className="animate-ink-reveal flex flex-col gap-5 p-4 sm:p-5 text-[#f3ede0]">
      {state.combat && onReturnToCombat && (
        <div
          role="region"
          aria-label={lang === 'zh' ? '战斗中快捷返回' : 'Return to Combat'}
          className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 rounded-[2px] border border-[#b54a3d]/55 bg-[#261916]/98 px-3.5 py-2.5 shadow-md"
        >
          <span className="font-ledger text-xs text-[#f0b4ac]">
            {lang === 'zh'
              ? `正在与「${state.combat.enemyName.zh}」交战 · 使用补给或花卉后可随时返回`
              : `In combat with ${state.combat.enemyName.en} · Return after using items`}
          </span>
          <button
            type="button"
            onClick={onReturnToCombat}
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-[2px] border border-[#e0c389]/60 bg-[#c9a66b] px-3 py-1 font-display text-xs font-semibold text-[#1c1812] hover:bg-[#dfc389] cursor-pointer transition-colors"
          >
            <Sword className="h-3.5 w-3.5" />
            <span>{lang === 'zh' ? '返回战斗' : 'Return to Combat'}</span>
          </button>
        </div>
      )}

      <InkSectionHeader
        title={lang === 'zh' ? '旅人行囊' : 'Traveler Satchel'}
        subtitle={
          lang === 'zh'
            ? '查看装备详情、食用补给、唤醒花语或使用药剂与法卷（浏览行囊不耗体力）。'
            : 'Inspect gear, eat provisions, awaken flower languages, or use tonics & tomes.'
        }
      />

      {/* Category Filter Bar */}
      <div className="flex flex-wrap gap-1.5">
        {filters.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-[2px] border px-2.5 py-1 font-ledger text-xs transition-colors cursor-pointer ${
                active
                  ? 'border-[#e0c389]/65 bg-[#c9a66b] font-semibold text-[#1c1812]'
                  : 'border-[#f3ede0]/16 bg-[#1d1a16] text-[#c2bbb0] hover:border-[#c9a66b]/40 hover:text-[#f6f1e6]'
              }`}
            >
              {f.label} ({f.count})
            </button>
          );
        })}
      </div>

      {state.inventory.length === 0 && (
        <p className="rounded-[2px] border border-[#f3ede0]/12 bg-[#1a1815] px-4 py-6 text-center font-prose text-sm italic text-[#9d9689]">
          {lang === 'zh' ? '你的行囊空空如也。' : 'Your satchel is empty.'}
        </p>
      )}

      {state.inventory.length > 0 && !showWeapons && !showFoods && !showFlowers && !showOthers && (
        <p className="rounded-[2px] border border-[#f3ede0]/12 bg-[#1a1815] px-4 py-5 text-center font-prose text-xs italic text-[#9d9689]">
          {lang === 'zh' ? '此分类下暂无物品。' : 'No items in this category.'}
        </p>
      )}

      {/* 1. Weapons & Equipment */}
      {showWeapons && (
        <section className="flex flex-col gap-2.5">
          <h3 className="flex items-center gap-1.5 border-b border-[#c9a66b]/20 pb-1.5 font-display text-sm font-semibold text-[#e0c389]">
            <Sword className="h-4 w-4 text-[#c9a66b]" />
            <span>{lang === 'zh' ? '武器与防身刃具' : 'Weapons & Gear'}</span>
          </h3>
          <div className="flex flex-col gap-2.5">
            {weapons.map((item) => {
              const def = ITEMS_CATALOG[item.itemId];
              const usable = isUsableWeapon(item);
              const isEquipped = usable && state.equippedWeaponInstanceId === item.instanceId;
              const broken = item.durability !== undefined && item.durability <= 0;
              const totalAtk = getWeaponAtkBonus(item);
              const canEnhance =
                item.quantity > 0 &&
                hasEnhanceStone &&
                (item.enhanceLevel ?? 0) < COMBAT_CONFIG.enhanceMaxLevel;
              const canRepair =
                item.quantity > 0 &&
                hasWhetstone &&
                (item.durability ?? 0) < (item.maxDurability ?? 1);
              const hasActiveCoating = (item.coatingCombatsLeft ?? 0) > 0;
              const canCoat = Boolean(
                onCoatWeapon && item.quantity > 0 && hasCoating && !hasActiveCoating
              );
              const repairReason = !canRepair
                ? item.quantity <= 0
                  ? lang === 'zh'
                    ? '无可用数量'
                    : 'None available'
                  : (item.durability ?? 0) >= (item.maxDurability ?? 1)
                    ? lang === 'zh'
                      ? '耐久已满'
                      : 'Full durability'
                    : lang === 'zh'
                      ? '缺少磨刀石'
                      : 'Needs Whetstone'
                : undefined;
              const enhanceReason = !canEnhance
                ? item.quantity <= 0
                  ? lang === 'zh'
                    ? '无可用数量'
                    : 'None available'
                  : (item.enhanceLevel ?? 0) >= COMBAT_CONFIG.enhanceMaxLevel
                    ? lang === 'zh'
                      ? '已达强化上限'
                      : 'Max enhancement'
                    : lang === 'zh'
                      ? '缺少强化石'
                      : 'Needs Enhance Stone'
                : undefined;
              const coatReason =
                onCoatWeapon && !canCoat
                  ? hasActiveCoating
                    ? lang === 'zh'
                      ? '已有生效涂层'
                      : 'Already coated'
                    : !hasCoating
                      ? lang === 'zh'
                        ? '缺少强化涂层'
                        : 'Needs Coating'
                      : lang === 'zh'
                        ? '无可用数量'
                        : 'None available'
                  : undefined;
              const weaponHints: string[] = [];
              if (repairReason) {
                weaponHints.push(lang === 'zh' ? `修复：${repairReason}` : `Repair: ${repairReason}`);
              }
              if (enhanceReason) {
                weaponHints.push(lang === 'zh' ? `强化：${enhanceReason}` : `Enhance: ${enhanceReason}`);
              }
              if (coatReason) {
                weaponHints.push(lang === 'zh' ? `涂抹：${coatReason}` : `Coat: ${coatReason}`);
              }
              const weaponHintId = `weapon-disabled-${item.instanceId}`;

              return (
                <div
                  key={item.instanceId}
                  className={`rounded-[2px] border p-3.5 ${
                    isEquipped
                      ? 'border-[#c9a66b]/55 bg-[#231f19]'
                      : 'border-[#f3ede0]/14 bg-[#1a1815]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <ItemIcon itemId={item.itemId} category={def.category} lang={lang} alt={def.name[lang]} />
                      <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="font-display text-sm font-semibold text-[#f6f1e6]">
                          {def.name[lang]}
                          {(item.enhanceLevel ?? 0) > 0 ? ` +${item.enhanceLevel}` : ''}
                        </span>
                        <span className="rounded-[2px] border border-[#b54a3d]/45 bg-[#9a342a]/18 px-1.5 py-0.5 font-ledger text-[10.5px] font-semibold text-[#e8a39a]">
                          +{totalAtk} {lang === 'zh' ? '攻击' : 'ATK'}
                        </span>
                        <span className="font-ledger text-[11px] text-[#9d9689]">
                          {lang === 'zh'
                            ? `耐久 ${item.durability ?? 0}/${item.maxDurability ?? 0} · 已用 ${item.uses ?? 0} 次`
                            : `Dur ${item.durability ?? 0}/${item.maxDurability ?? 0} · Uses ${item.uses ?? 0}`}
                        </span>
                        {hasActiveCoating && (
                          <span className="rounded-[2px] border border-[#7a9cb0]/45 bg-[#7a9cb0]/16 px-1.5 py-0.5 font-ledger text-[10px] text-[#bfd8e6]">
                            {lang === 'zh'
                              ? `涂层 +${item.coatingAtkBonus ?? 0}攻 · 剩${item.coatingCombatsLeft}战`
                              : `Coated +${item.coatingAtkBonus ?? 0} ATK · ${item.coatingCombatsLeft} btl`}
                          </span>
                        )}
                      </div>
                      {!usable && (
                        <p className="mt-1 font-ledger text-[11px] text-[#e5877b]">
                          {broken
                            ? lang === 'zh'
                              ? '已损坏，需使用磨刀石修复后方可装备。'
                              : 'Broken. Repair with a whetstone before equipping.'
                            : lang === 'zh'
                              ? '无可用数量'
                              : 'None available'}
                        </p>
                      )}
                      <p className="mt-1.5 font-prose text-xs leading-relaxed text-[#b4ada0]">
                        {def.description[lang]}
                      </p>
                      {weaponHints.length > 0 && (
                        <p id={weaponHintId} className="mt-1 font-ledger text-[10.5px] text-[#8c857b]">
                          {weaponHints.join(' · ')}
                        </p>
                      )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isEquipped || !usable}
                        onClick={() => onEquipWeapon(item.instanceId)}
                        className={`rounded-[2px] px-2.5 py-1 font-ledger text-[11px] font-semibold transition-colors ${
                          !usable
                            ? 'cursor-not-allowed border border-[#f3ede0]/10 bg-[#23201b] text-[#7a746a]'
                            : isEquipped
                              ? 'border border-[#c9a66b]/60 bg-[#c9a66b] text-[#1c1812]'
                              : 'cursor-pointer border border-[#c9a66b]/35 bg-[#25211b] text-[#e0c389] hover:bg-[#c9a66b] hover:text-[#1c1812]'
                        }`}
                      >
                        {isEquipped
                          ? lang === 'zh'
                            ? '已装备'
                            : 'Equipped'
                          : lang === 'zh'
                            ? '装备'
                            : 'Equip'}
                      </button>

                      <button
                        type="button"
                        disabled={!canRepair}
                        title={repairReason}
                        aria-describedby={repairReason ? weaponHintId : undefined}
                        onClick={() => onRepairWeapon(item.instanceId)}
                        className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 font-ledger text-[11px] font-medium ${
                          canRepair
                            ? 'cursor-pointer border-[#f3ede0]/25 bg-[#2a2620] text-[#f3ede0] hover:border-[#c9a66b]/55'
                            : 'cursor-not-allowed border-[#f3ede0]/8 bg-[#1e1b17] text-[#6f695f]'
                        }`}
                      >
                        <Wrench className="h-3 w-3" />
                        <span>{lang === 'zh' ? '修复' : 'Repair'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={!canEnhance}
                        title={enhanceReason}
                        aria-describedby={enhanceReason ? weaponHintId : undefined}
                        onClick={() => onEnhanceWeapon(item.instanceId)}
                        className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 font-ledger text-[11px] font-medium ${
                          canEnhance
                            ? 'cursor-pointer border-[#c9a66b]/45 bg-[#2b2419] text-[#e6ca91] hover:bg-[#3a3020]'
                            : 'cursor-not-allowed border-[#f3ede0]/8 bg-[#1e1b17] text-[#6f695f]'
                        }`}
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>{lang === 'zh' ? '强化' : 'Enhance'}</span>
                      </button>

                      {onCoatWeapon && (
                        <button
                          type="button"
                          disabled={!canCoat}
                          title={coatReason}
                          aria-describedby={coatReason ? weaponHintId : undefined}
                          onClick={() => onCoatWeapon(item.instanceId)}
                          className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 font-ledger text-[11px] font-medium ${
                            canCoat
                              ? 'cursor-pointer border-[#7a9cb0]/45 bg-[#1e262c] text-[#bfd8e6] hover:bg-[#26323a]'
                              : 'cursor-not-allowed border-[#f3ede0]/8 bg-[#1e1b17] text-[#6f695f]'
                          }`}
                        >
                          <Shield className="h-3 w-3" />
                          <span>{lang === 'zh' ? '涂抹' : 'Coat'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onDiscardItem(item.instanceId)}
                        className="inline-flex items-center rounded-[2px] border border-[#f3ede0]/14 bg-[#221f1a] p-1.5 text-[#9d9689] hover:border-[#b54a3d]/50 hover:text-[#e5877b] cursor-pointer"
                        title={lang === 'zh' ? '丢弃' : 'Discard'}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Food & Provisions */}
      {showFoods && (
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between border-b border-[#c9a66b]/20 pb-1.5">
            <h3 className="flex items-center gap-1.5 font-display text-sm font-semibold text-[#e0c389]">
              <Utensils className="h-4 w-4 text-[#c9a66b]" />
              <span>{lang === 'zh' ? '食物与干粮' : 'Provisions & Food'}</span>
            </h3>
            {state.statuses.nauseaActions > 0 && (
              <span className="font-ledger text-[11px] text-[#e5877b]">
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
                  className="flex items-start justify-between gap-3 rounded-[2px] border border-[#f3ede0]/14 bg-[#1a1815] px-3.5 py-2.5"
                >
                  <ItemIcon itemId={item.itemId} category={def.category} lang={lang} alt={def.name[lang]} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-display text-sm font-medium text-[#f6f1e6]">
                        {def.name[lang]}
                        {item.quantity > 1 ? ` ×${item.quantity}` : ''}
                      </span>
                      <span className="rounded-[2px] border border-[#c9a66b]/35 bg-[#c9a66b]/12 px-1.5 py-0.5 font-ledger text-[10px] text-[#e5cb96]">
                        {def.badge[lang]}
                      </span>
                    </div>
                    {isSugarcane && (
                      <div className="mt-1 font-ledger text-[10.5px] text-[#cfd6ac]">
                        {lang === 'zh'
                          ? `剩余长度：${item.charges}/${item.maxCharges} (${Math.round(caneRatio * 100)}%) ${
                              caneRatio > 0.5 ? '· 战斗追加打击生效中' : '· 不足50%无追加打击'
                            }`
                          : `Length: ${item.charges}/${item.maxCharges} (${Math.round(caneRatio * 100)}%)`}
                      </div>
                    )}
                    <p className="mt-1 font-prose text-xs text-[#b4ada0]">{def.description[lang]}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onUseItem(item.instanceId)}
                      className={`min-h-[32px] rounded-[2px] px-3 py-1 font-ledger text-xs font-semibold transition-colors ${
                        disabled
                          ? 'cursor-not-allowed border border-[#f3ede0]/10 bg-[#23201b] text-[#7a746a]'
                          : 'cursor-pointer bg-[#c9a66b] text-[#1c1812] hover:bg-[#dfc389]'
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
                      className="rounded-[2px] border border-[#f3ede0]/14 bg-[#221f1a] p-1.5 text-[#9d9689] hover:border-[#b54a3d]/50 hover:text-[#e5877b] cursor-pointer"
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

      {/* 3. Flowers & Flower Languages */}
      {showFlowers && (
        <section className="flex flex-col gap-2.5">
          <h3 className="flex items-center gap-1.5 border-b border-[#9b82b8]/30 pb-1.5 font-display text-sm font-semibold text-[#d4c3e8]">
            <Flower2 className="h-4 w-4 text-[#b197cf]" />
            <span>
              {lang === 'zh'
                ? '花卉与花语（每局每种限用 1 次，+50 理智）'
                : 'Flowers & Languages (1x per run, +50 Sanity)'}
            </span>
          </h3>
          <div className="flex flex-col gap-2">
            {flowers.map((item) => {
              const def = ITEMS_CATALOG[item.itemId];
              const fDef = FLOWERS_CATALOG[item.itemId as FlowerId];
              const alreadyUsed = state.flowerLanguage.usedFlowersThisRun.includes(
                item.itemId as FlowerId
              );
              return (
                <div
                  key={item.instanceId}
                  className="flex items-start justify-between gap-3 rounded-[2px] border border-[#9b82b8]/30 bg-[#1f1b24] px-3.5 py-2.5"
                >
                  <ItemIcon itemId={item.itemId} category={def.category} lang={lang} alt={def.name[lang]} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-display text-sm font-medium text-[#f6f1e6]">
                        {def.name[lang]}
                        {item.quantity > 1 ? ` ×${item.quantity}` : ''}
                      </span>
                      <span
                        className={`rounded-[2px] border px-1.5 py-0.5 font-ledger text-[10px] ${
                          fDef.category === 'event'
                            ? 'border-[#c9a66b]/45 bg-[#292319] text-[#e5cb96]'
                            : 'border-[#9b82b8]/40 bg-[#9b82b8]/16 text-[#d4c3e8]'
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
                    <p className="mt-1 font-prose text-xs text-[#c2bbb0]">{def.description[lang]}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={alreadyUsed}
                      onClick={() => onUseItem(item.instanceId)}
                      className={`min-h-[32px] shrink-0 rounded-[2px] border px-3 py-1 font-ledger text-xs font-semibold ${
                        alreadyUsed
                          ? 'cursor-not-allowed border-[#f3ede0]/10 bg-[#23201b] text-[#7a746a]'
                          : 'cursor-pointer border-[#b197cf]/50 bg-[#9b82b8]/24 text-[#ede3f7] hover:bg-[#9b82b8]/38'
                      }`}
                    >
                      {alreadyUsed
                        ? lang === 'zh'
                          ? '本局已用'
                          : 'Used'
                        : lang === 'zh'
                          ? '使用花卉'
                          : 'Use'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDiscardItem(item.instanceId)}
                      className="rounded-[2px] border border-[#f3ede0]/14 bg-[#221f1a] p-1.5 text-[#9d9689] hover:border-[#b54a3d]/50 hover:text-[#e5877b] cursor-pointer"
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

      {/* 4. Tonics, Tools, Spell Tomes & Relics */}
      {showOthers && (
        <section className="flex flex-col gap-2.5">
          <h3 className="flex items-center gap-1.5 border-b border-[#c9a66b]/20 pb-1.5 font-display text-sm font-semibold text-[#e0c389]">
            <Package className="h-4 w-4 text-[#c9a66b]" />
            <span>{lang === 'zh' ? '药剂、工具、法卷与遗物' : 'Supplies, Tomes & Relics'}</span>
          </h3>
          <div className="flex flex-col gap-2">
            {others.map((item) => {
              const def = ITEMS_CATALOG[item.itemId];
              const canUse = def.category === 'medicine' || def.category === 'spell_tome';
              const useErr = canUse ? supplyUseError(state, item.itemId) : undefined;
              const useBlocked = Boolean(useErr);
              return (
                <div
                  key={item.instanceId}
                  className="flex items-start justify-between gap-3 rounded-[2px] border border-[#f3ede0]/14 bg-[#1a1815] px-3.5 py-2.5"
                >
                  <ItemIcon itemId={item.itemId} category={def.category} lang={lang} alt={def.name[lang]} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-display text-sm font-medium text-[#f6f1e6]">
                        {def.name[lang]}
                        {item.quantity > 1 ? ` ×${item.quantity}` : ''}
                      </span>
                      <span className="rounded-[2px] border border-[#f3ede0]/16 bg-[#24201b] px-1.5 py-0.5 font-ledger text-[10px] text-[#c2bbb0]">
                        {def.badge[lang]}
                      </span>
                      {item.durability !== undefined && (
                        <span className="font-ledger text-[10.5px] text-[#e0c389]">
                          {lang === 'zh'
                            ? `耐久 ${item.durability}/${item.maxDurability}`
                            : `Dur ${item.durability}/${item.maxDurability}`}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-prose text-xs text-[#b4ada0]">{def.description[lang]}</p>
                    {useErr && (
                      <p
                        id={`supply-disabled-${item.instanceId}`}
                        className="mt-1 font-ledger text-[10.5px] text-[#e5877b]"
                      >
                        {useErr[lang]}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {canUse && (
                      <button
                        type="button"
                        disabled={useBlocked}
                        title={useErr?.[lang]}
                        aria-describedby={useErr ? `supply-disabled-${item.instanceId}` : undefined}
                        onClick={() => onUseItem(item.instanceId)}
                        className={`min-h-[32px] shrink-0 rounded-[2px] px-3 py-1 font-ledger text-xs font-semibold ${
                          useBlocked
                            ? 'cursor-not-allowed border border-[#f3ede0]/10 bg-[#23201b] text-[#7a746a]'
                            : 'cursor-pointer bg-[#c9a66b] text-[#1c1812] hover:bg-[#dfc389]'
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
                      className="rounded-[2px] border border-[#f3ede0]/14 bg-[#221f1a] p-1.5 text-[#9d9689] hover:border-[#b54a3d]/50 hover:text-[#e5877b] cursor-pointer"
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

      {showEmbeddedCrafting && (
        <div className="border-t border-[#c9a66b]/20 pt-3">
          <CraftingTab
            lang={lang}
            state={state}
            onCook={onCook ?? (() => {})}
            onCraft={onCraft ?? (() => {})}
          />
        </div>
      )}
    </div>
  );
}
