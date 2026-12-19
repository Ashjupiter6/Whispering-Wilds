import { ShoppingBag, Coins, X, AlertOctagon } from 'lucide-react';
import { getItemSellPrice, ITEMS_CATALOG } from '../game/data/items.ts';
import { FACTION_LABELS, RACE_LABELS, tradeBelongsToRun } from '../game/data/npcs.ts';
import type { GameState, ItemId, Language, WorldHistory } from '../game/types.ts';

interface TradePanelProps {
  lang: Language;
  state: GameState;
  world?: WorldHistory;
  onBuy: (itemId: ItemId) => void;
  onSell: (instanceId: string) => void;
  onClose: () => void;
}

export function TradePanel({ lang, state, world, onBuy, onSell, onClose }: TradePanelProps) {
  const trade = state.trade;
  if (!trade) return null;

  const refusal =
    trade.refusedReason ??
    (!tradeBelongsToRun(state, world)
      ? { zh: '交易已失效，请关闭交易面板。', en: 'Trade is no longer available. Close this panel.' }
      : undefined);
  const npcRel = state.npcRelations[trade.npcId] ?? 0;
  const facRep = state.factionReputations[trade.faction] ?? 0;

  return (
    <section
      aria-label={lang === 'zh' ? 'NPC 交易' : 'Merchant Trade'}
      className="animate-ink-reveal flex flex-col gap-3.5 rounded-[2px] border border-[#c9a66b]/35 bg-[#1d1a16] p-4 text-[#f3ede0]"
    >
      <div className="flex items-start justify-between gap-2 border-b border-[#c9a66b]/20 pb-2.5">
        <div>
          <h3 className="flex items-center gap-2 font-display text-base font-semibold text-[#f6f1e6]">
            <ShoppingBag className="h-4 w-4 text-[#c9a66b]" />
            <span>{trade.npcName[lang]}</span>
          </h3>
          <p className="mt-0.5 font-ledger text-[11px] text-[#9d9689]">
            {RACE_LABELS[trade.race][lang]} · {FACTION_LABELS[trade.faction][lang]} (
            {lang === 'zh' ? `声誉 ${facRep} / 关系 ${npcRel}` : `Rep ${facRep} / Rel ${npcRel}`})
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#c9a66b]/35 bg-[#26221c] px-2 py-1 font-ledger text-xs font-semibold text-[#e0c389]">
            <Coins className="h-3.5 w-3.5" />
            {state.gold}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'zh' ? '关闭交易面板' : 'Close trade panel'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-[#f3ede0]/18 bg-[#25211c] text-[#d6d0c4] hover:border-[#c9a66b]/45 hover:text-[#f6f1e6] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {refusal ? (
        <div className="flex items-start gap-2 rounded-[2px] border border-[#b54a3d]/45 bg-[#9a342a]/16 p-3 text-xs text-[#f0b4ac]">
          <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{refusal[lang]}</span>
        </div>
      ) : (
        <>
          {trade.caravanWantedSurcharge && (
            <div
              role="status"
              className="rounded-[2px] border border-[#b54a3d]/45 bg-[#9a342a]/16 px-3 py-2 text-xs text-[#f0b4ac]"
            >
              <div className="font-display font-semibold">
                {lang === 'zh' ? '商队通缉 · 商品价格翻倍' : 'Caravan Wanted · Double Prices'}
              </div>
              <p className="mt-0.5 text-[11px] opacity-90">
                {lang === 'zh'
                  ? '因你背负商队通缉，本场商队/行商全部商品售价已按原价 2 倍计算。'
                  : 'Wanted status doubles all prices offered by this caravan merchant.'}
              </p>
            </div>
          )}

          {trade.firstItemDiscountActive && !trade.caravanWantedSurcharge && (
            <div
              role="status"
              className="rounded-[2px] border border-[#c9a66b]/45 bg-[#c9a66b]/14 px-3 py-2 text-xs text-[#ecd4a2]"
            >
              <div className="font-display font-semibold">
                {lang === 'zh' ? '商路馈赠 · 首件商品 85 折' : 'Caravan Gift · 15% Off First Item'}
              </div>
              <p className="mt-0.5 text-[11px] text-[#d6d0c4]">
                {lang === 'zh'
                  ? '适用范围：仅限本周目首次购入行商/商队任意 1 件商品（购入后其余商品恢复原价）。'
                  : 'Applies once to your first purchase from Caravan/Peddler merchants this run.'}
              </p>
            </div>
          )}

          {trade.charmDiscountActive &&
            !trade.firstItemDiscountActive &&
            !trade.caravanWantedSurcharge && (
              <div
                role="status"
                className="rounded-[2px] border border-[#7a9cb0]/45 bg-[#7a9cb0]/15 px-3 py-2 text-xs text-[#cde2ee]"
              >
                <div className="font-display font-semibold">
                  {lang === 'zh' ? '法术「魅力」 · 首件商品 9 折' : 'Spell [Charm] · 10% Off First Item'}
                </div>
                <p className="mt-0.5 text-[11px] text-[#c2bbb0]">
                  {lang === 'zh'
                    ? '仅对本次非敌对交易首件商品生效（与更优折扣择优不叠加；不绕过通缉与销账）。'
                    : 'Applies once to your first item in this non-hostile trade (non-stacking; respects Wanted & clearance).'}
                </p>
              </div>
            )}

          <div>
            <div className="mb-2 font-ledger text-[11px] font-semibold text-[#9d9689]">
              {lang === 'zh' ? '对方出售（商品随种族、声誉与荒野呼唤变化）：' : 'Merchant Wares:'}
            </div>
            <div className="flex flex-col gap-1.5">
              {trade.offers.map((offer) => {
                const def = ITEMS_CATALOG[offer.itemId];
                const isSoldOut = offer.stock <= 0;
                const goldShortfall = Math.max(0, offer.price - state.gold);
                const canAfford = !isSoldOut && goldShortfall === 0;
                const disabledReason = isSoldOut
                  ? lang === 'zh'
                    ? '已售罄'
                    : 'Sold out'
                  : goldShortfall > 0
                    ? lang === 'zh'
                      ? `金币不足（还差 ${goldShortfall} 金币）`
                      : `Insufficient gold (need ${goldShortfall} more)`
                    : undefined;
                const reasonId = `trade-buy-reason-${offer.itemId}`;
                const hasPriceDiff =
                  offer.originalPrice !== undefined && offer.originalPrice !== offer.price;
                return (
                  <div
                    key={offer.itemId}
                    className="flex flex-col gap-2 rounded-[2px] border border-[#f3ede0]/12 bg-[#161411] px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="font-display text-sm font-medium text-[#f6f1e6] break-words">
                          {def.name[lang]}
                        </span>
                        <span className="font-ledger text-[10.5px] text-[#9d9689]">
                          ×{offer.stock}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#9d9689] break-words">{def.badge[lang]}</p>
                      {disabledReason && (
                        <p id={reasonId} className="mt-0.5 font-ledger text-[10.5px] text-[#e5877b]">
                          {disabledReason}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2 sm:shrink-0">
                      {hasPriceDiff && (
                        <span className="font-ledger text-[11px] text-[#847d72] line-through whitespace-nowrap">
                          {lang === 'zh'
                            ? `原价 ${offer.originalPrice} 金币`
                            : `Orig ${offer.originalPrice}G`}
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={!canAfford}
                        title={disabledReason}
                        aria-describedby={disabledReason ? reasonId : undefined}
                        onClick={() => onBuy(offer.itemId)}
                        className={`min-h-[32px] shrink-0 rounded-[2px] px-2.5 py-1 font-ledger text-xs font-semibold transition-colors ${
                          canAfford
                            ? 'cursor-pointer bg-[#c9a66b] text-[#1c1812] hover:bg-[#dfc389]'
                            : 'cursor-not-allowed border border-[#f3ede0]/10 bg-[#23201b] text-[#7a746a]'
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

          {state.inventory.length > 0 && (
            <div className="border-t border-[#f3ede0]/12 pt-3">
              <div className="mb-2 font-ledger text-[11px] font-semibold text-[#9d9689]">
                {lang === 'zh' ? '出售随身物品与武器（单件卖价）' : 'Sell Items & Weapons (Per Unit)'}
              </div>
              <div className="flex max-h-44 flex-col gap-1.5 overflow-y-auto pr-1">
                {state.inventory.map((it) => {
                  const sellPrice = getItemSellPrice(it);
                  if (!sellPrice) return null;
                  const def = ITEMS_CATALOG[it.itemId];
                  const maxDurability = it.maxDurability ?? def.maxDurability;
                  return (
                    <div
                      key={it.instanceId}
                      className="flex flex-col gap-1.5 rounded-[2px] border border-[#f3ede0]/10 bg-[#181613] px-2.5 py-1.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 text-[#e8e1d5]">
                        <div className="break-words font-medium">
                          {def.name[lang]}
                          {it.quantity > 1 ? ` ×${it.quantity}` : ''}
                        </div>
                        {!def.stackable && maxDurability !== undefined && (
                          <div className="font-ledger text-[10.5px] text-[#9d9689]">
                            {lang === 'zh' ? '耐久' : 'Durability'} {it.durability ?? 0}/{maxDurability}
                          </div>
                        )}
                        {!def.stackable && it.maxCharges !== undefined && (
                          <div className="font-ledger text-[10.5px] text-[#9d9689]">
                            {lang === 'zh' ? '剩余次数' : 'Charges'} {it.charges ?? 0}/{it.maxCharges}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onSell(it.instanceId)}
                        className="self-end shrink-0 rounded-[2px] border border-[#c9a66b]/35 bg-[#25211b] px-2.5 py-1 font-ledger text-[11px] font-medium text-[#e0c389] hover:bg-[#c9a66b] hover:text-[#1c1812] cursor-pointer transition-colors sm:self-auto"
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
    </section>
  );
}
