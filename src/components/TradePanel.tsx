import { ShoppingBag, Coins, X, AlertOctagon } from 'lucide-react';
import { getItemSellPrice, ITEMS_CATALOG } from '../game/data/items.ts';
import { FACTION_LABELS, RACE_LABELS, tradeBelongsToRun } from '../game/data/npcs.ts';
import type { GameState, ItemId, Language, WorldHistory } from '../game/types.ts';

interface TradePanelProps {
  lang: Language;
  state: GameState;
  world: WorldHistory;
  onBuy: (itemId: ItemId) => void;
  onSell: (instanceId: string) => void;
  onClose: () => void;
}

export function TradePanel({ lang, state, world, onBuy, onSell, onClose }: TradePanelProps) {
  const trade = state.trade;
  if (!trade) return null;

  const refusal = trade.refusedReason ?? (!tradeBelongsToRun(state, world)
    ? { zh: '交易已失效，请关闭交易面板。', en: 'Trade is no longer available. Close this panel.' }
    : undefined);
  const npcRel = state.npcRelations[trade.npcId] ?? 0;
  const facRep = state.factionReputations[trade.faction] ?? 0;

  return (
    <div className="animate-card-reveal flex flex-col gap-3.5 rounded-[5px] border border-[#241911]/25 bg-[#f7efdc] p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2 border-b border-[#241911]/12 pb-2.5">
        <div>
          <h3 className="flex items-center gap-1.5 font-display text-base font-bold text-[#241911]">
            <ShoppingBag className="h-4 w-4 text-[#a85412]" />
            <span>{trade.npcName[lang]}</span>
          </h3>
          <p className="mt-0.5 font-ledger text-[11px] text-[#65503e]">
            {RACE_LABELS[trade.race][lang]} · {FACTION_LABELS[trade.faction][lang]} (
            {lang === 'zh' ? `声誉 ${facRep} / 关系 ${npcRel}` : `Rep ${facRep} / Rel ${npcRel}`})
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-[3px] bg-[#efe4ca] px-2 py-1 font-ledger text-xs font-semibold text-[#853e0a]">
            <Coins className="h-3.5 w-3.5" />
            {state.gold}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'zh' ? '关闭交易面板' : 'Close trade panel'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[3px] border border-[#241911]/20 bg-[#efe4ca] text-[#241911] hover:bg-[#e2d0a8]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {refusal ? (
        <div className="flex items-start gap-2 rounded-[4px] border border-[#8f2424]/40 bg-[#8f2424]/10 p-3 text-xs text-[#7d1b1b]">
          <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{refusal[lang]}</span>
        </div>
      ) : (
        <>
          {trade.caravanWantedSurcharge && (
            <div
              role="status"
              className="rounded-[4px] border border-[#8f2424]/40 bg-[#8f2424]/10 px-3 py-2 text-xs text-[#7d1b1b]"
            >
              <div className="font-display font-bold">
                {lang === 'zh' ? '商队通缉 · 商品价格翻倍' : 'Caravan Wanted · Double Prices'}
              </div>
              <p className="mt-0.5 text-[11px]">
                {lang === 'zh'
                  ? '因你背负商队通缉，本场商队/行商全部商品售价已按原价 2 倍计算。'
                  : 'Wanted status doubles all prices offered by this caravan merchant.'}
              </p>
            </div>
          )}

          {trade.firstItemDiscountActive && !trade.caravanWantedSurcharge && (
            <div
              role="status"
              className="rounded-[4px] border border-[#285935]/35 bg-[#eef5ee] px-3 py-2 text-xs text-[#1d4026]"
            >
              <div className="font-display font-bold">
                {lang === 'zh' ? '商路馈赠 · 首件商品 85 折' : 'Caravan Gift · 15% Off First Item'}
              </div>
              <p className="mt-0.5 text-[11px]">
                {lang === 'zh'
                  ? '适用范围：仅限本周目首次购入行商/商队任意 1 件商品（购入后其余商品恢复原价）。'
                  : 'Applies once to your first purchase from Caravan/Peddler merchants this run.'}
              </p>
            </div>
          )}

          {trade.charmDiscountActive && !trade.firstItemDiscountActive && !trade.caravanWantedSurcharge && (
            <div
              role="status"
              className="rounded-[4px] border border-[#2d5a7b]/35 bg-[#eef4f8] px-3 py-2 text-xs text-[#1d3f57]"
            >
              <div className="font-display font-bold">
                {lang === 'zh' ? '法术「魅力」 · 首件商品 9 折' : 'Spell [Charm] · 10% Off First Item'}
              </div>
              <p className="mt-0.5 text-[11px]">
                {lang === 'zh'
                  ? '仅对本次非敌对交易首件商品生效（与更优折扣择优不叠加；不绕过通缉与销账）。'
                  : 'Applies once to your first item in this non-hostile trade (non-stacking; respects Wanted & clearance).'}
              </p>
            </div>
          )}

          <div>
            <div className="mb-1.5 font-ledger text-[11px] font-semibold text-[#65503e]">
              {lang === 'zh' ? '对方出售（商品随种族、声誉与荒野呼唤变化）：' : 'Merchant Wares:'}
            </div>
            <div className="flex flex-col gap-1.5">
              {trade.offers.map((offer) => {
                const def = ITEMS_CATALOG[offer.itemId];
                const canAfford = state.gold >= offer.price && offer.stock > 0;
                const hasPriceDiff =
                  offer.originalPrice !== undefined && offer.originalPrice !== offer.price;
                return (
                  <div
                    key={offer.itemId}
                    className="flex items-center justify-between gap-2 rounded-[3px] border border-[#241911]/14 bg-[#efe4ca]/70 px-2.5 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="font-display text-sm font-bold text-[#241911]">
                          {def.name[lang]}
                        </span>
                        <span className="font-ledger text-[10px] text-[#65503e]">
                          ×{offer.stock}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#4f3d2e]">{def.badge[lang]}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {hasPriceDiff && (
                        <span className="font-ledger text-[11px] text-[#65503e] line-through">
                          {lang === 'zh'
                            ? `原价 ${offer.originalPrice} 金币`
                            : `Was ${offer.originalPrice}G`}
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuy(offer.itemId)}
                        className={`min-h-[32px] shrink-0 rounded-[3px] px-2.5 py-1 font-ledger text-xs font-semibold ${
                          canAfford
                            ? 'bg-[#a85412] text-[#fdf8ec] hover:bg-[#89420c]'
                            : 'cursor-not-allowed bg-[#dfd0ae] text-[#65503e]'
                        }`}
                      >
                        {offer.price} {lang === 'zh' ? '金币购买' : 'Gold'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 出售玩家背包物品 */}
          {state.inventory.length > 0 && (
            <div className="border-t border-[#241911]/12 pt-2.5">
              <div className="mb-1.5 font-ledger text-[11px] font-semibold text-[#65503e]">
                {lang === 'zh' ? '出售随身物品和武器（单件卖价）' : 'Sell Items and Weapons (Price per Item)'}
              </div>
              <div className="flex max-h-40 flex-col gap-1 overflow-y-auto">
                {state.inventory.map((it) => {
                  const sellPrice = getItemSellPrice(it);
                  if (!sellPrice) return null;
                  const def = ITEMS_CATALOG[it.itemId];
                  const maxDurability = it.maxDurability ?? def.maxDurability;
                  return (
                    <div
                      key={it.instanceId}
                      className="flex items-center justify-between gap-2 rounded-[3px] border border-[#241911]/12 bg-[#f4ead2] px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0 font-medium text-[#241911]">
                        <div className="truncate">
                          {def.name[lang]}{it.quantity > 1 ? ` ×${it.quantity}` : ''}
                        </div>
                        {!def.stackable && maxDurability !== undefined && (
                          <div className="text-[11px] text-[#65503e]">
                            {lang === 'zh' ? '耐久' : 'Durability'} {it.durability ?? 0}/{maxDurability}
                          </div>
                        )}
                        {!def.stackable && it.maxCharges !== undefined && (
                          <div className="text-[11px] text-[#65503e]">
                            {lang === 'zh' ? '剩余次数' : 'Charges'} {it.charges ?? 0}/{it.maxCharges}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onSell(it.instanceId)}
                        className="shrink-0 rounded-[2px] border border-[#241911]/20 bg-[#efe4ca] px-2 py-0.5 font-ledger text-[11px] font-semibold text-[#241911] hover:bg-[#e1d0a8]"
                      >
                        +{sellPrice} {lang === 'zh' ? '金币出售' : 'Gold'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
