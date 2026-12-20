import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import type { ItemFeedbackEvent, ItemFeedbackVerb } from '../game/feedbackEngine.ts';
import type { Language } from '../game/types.ts';
import { ItemIcon } from './ItemIcon.tsx';

interface ItemFeedbackToastProps {
  lang: Language;
  items: readonly ItemFeedbackEvent[];
  animationsEnabled: boolean;
  artworkVisible: boolean;
  onDismiss: (id: string) => void;
}

function getVerbLabel(verb: ItemFeedbackVerb, lang: Language): string {
  if (lang === 'zh') {
    switch (verb) {
      case 'pickup':
        return '获得';
      case 'craft':
        return '制成';
      case 'buy':
        return '购得';
      case 'sell':
        return '售出';
      case 'equip':
        return '已装备';
      case 'repair':
        return '已修复';
      case 'enhance':
        return '已强化';
      case 'coat':
        return '已涂覆';
      case 'broken':
        return '已损毁';
    }
  }
  switch (verb) {
    case 'pickup':
      return 'Gained';
    case 'craft':
      return 'Crafted';
    case 'buy':
      return 'Bought';
    case 'sell':
      return 'Sold';
    case 'equip':
      return 'Equipped';
    case 'repair':
      return 'Repaired';
    case 'enhance':
      return 'Enhanced';
    case 'coat':
      return 'Coated';
    case 'broken':
      return 'Broken';
  }
}

/**
 * Lightweight, non-blocking item feedback stack using Motion.
 * Positioned at top-right on desktop / top-center below HUD on mobile,
 * with pointer-events-none wrapper so it never obstructs choice or combat controls.
 */
export function ItemFeedbackToast({
  lang,
  items,
  animationsEnabled,
  artworkVisible,
  onDismiss,
}: ItemFeedbackToastProps) {
  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label={lang === 'zh' ? '物品反馈提示' : 'Item Notifications'}
      className="pointer-events-none fixed right-3 top-3 z-40 flex w-[min(90vw,288px)] flex-col gap-2 sm:right-5 sm:top-5"
    >
      <AnimatePresence initial={false}>
        {items.map((item) => {
          const isBroken = item.verb === 'broken';
          const isSell = item.verb === 'sell';
          const qtyPrefix = isSell ? '-' : item.verb === 'pickup' || item.verb === 'craft' || item.verb === 'buy' ? '+' : '';
          const showQty = item.quantity > 1 || qtyPrefix !== '';

          return (
            <motion.div
              key={item.id}
              layout={animationsEnabled}
              initial={animationsEnabled ? { opacity: 0, y: -8, scale: 0.98 } : false}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={animationsEnabled ? { opacity: 0, y: -6, scale: 0.98 } : { opacity: 0 }}
              transition={{ duration: animationsEnabled ? 0.18 : 0.01, ease: [0.22, 1, 0.36, 1] }}
              className={`pointer-events-auto flex items-center gap-2.5 rounded-[2px] border px-2.5 py-2 shadow-[0_8px_24px_rgba(0,0,0,0.6)] backdrop-blur-[2px] ${
                isBroken
                  ? 'border-vital-hp/65 bg-[#251514]/95 text-[#f3c6c0]'
                  : item.isRare
                    ? 'border-gold-bright/75 bg-[#211c14]/96 text-paper-light shadow-[0_0_16px_rgba(201,166,107,0.18)]'
                    : 'border-gold-base/35 bg-[#1a1815]/95 text-paper-warm'
              }`}
            >
              {artworkVisible && (
                <ItemIcon
                  itemId={item.itemId}
                  category={item.category}
                  lang={lang}
                  size="sm"
                  showArtwork={artworkVisible}
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`font-ledger text-[10px] uppercase tracking-wider ${
                      isBroken
                        ? 'text-[#e5877b]'
                        : item.isRare
                          ? 'text-gold-bright font-semibold'
                          : 'text-gold-base'
                    }`}
                  >
                    {getVerbLabel(item.verb, lang)}
                  </span>
                  {item.isRare && !isBroken && (
                    <span className="rounded-[2px] border border-gold-bright/45 bg-gold-base/16 px-1 py-0 font-ledger text-[9px] text-gold-bright">
                      {lang === 'zh' ? '稀有' : 'Rare'}
                    </span>
                  )}
                </div>
                <div className="truncate font-display text-xs font-semibold text-paper-light">
                  {item.name[lang]}
                  {showQty && (
                    <span className="ml-1.5 font-ledger text-[11px] font-semibold text-gold-bright">
                      {qtyPrefix}
                      {item.quantity}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDismiss(item.id)}
                aria-label={lang === 'zh' ? '关闭提示' : 'Dismiss notification'}
                className="ink-btn shrink-0 rounded-[2px] p-1 text-mist-mid hover:text-paper-light"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
