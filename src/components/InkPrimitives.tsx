import { UI_ART_ASSETS } from '../assets/art/manifest.ts';
import React from 'react';

export interface InkSectionHeaderProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  tone?: 'dark' | 'light';
}

export const InkSectionHeader: React.FC<InkSectionHeaderProps> = ({
  title,
  subtitle,
  right,
  tone = 'dark',
}) => {
  const titleColor = tone === 'light' ? 'text-paper-ink' : 'text-paper-warm';
  const subColor = tone === 'light' ? 'text-paper-ink-muted' : 'text-mist-mid';
  const borderColor = tone === 'light' ? 'border-paper-ink/15' : 'border-gold-base/20';

  return (
    <div className={`folio-heading flex flex-wrap items-end justify-between gap-2 pb-2.5 border-b ${borderColor}`}>
      <div>
        <h2 className={`font-display text-lg sm:text-xl font-semibold tracking-wide ${titleColor}`}>
          {title}
        </h2>
        {subtitle && (
          <p className={`text-xs mt-0.5 leading-relaxed ${subColor}`}>
            {subtitle}
          </p>
        )}
      </div>
      {right && <div className="flex items-center gap-2">{right}</div>}
    </div>
  );
};

export const InkDivider: React.FC<{ className?: string; artworkVisible?: boolean }> = ({
  className = '',
  artworkVisible = true,
}) => (
  <div
    style={artworkVisible ? { backgroundImage: `url(${UI_ART_ASSETS.inkDivider})` } : undefined}
    className={`ink-hairline ${className}`}
    aria-hidden="true"
  />
);

export interface DiamondChoiceButtonProps {
  index: number;
  label: string;
  costLabel?: string;
  subLabel?: string;
  picked?: boolean;
  featured?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

/**
 * Concept-art numbered diamond choice row:
 * - Left: rotated diamond numeral (`1`, `2`, `3`...)
 * - Center: Serif choice title + optional muted subtitle
 * - Below: wrapping cost/effect indicator (`体力 -4`, etc.)
 * - Active/featured/hover state switches to pale-gold wash with dark ink text.
 */
export const DiamondChoiceButton: React.FC<DiamondChoiceButtonProps> = ({
  index,
  label,
  costLabel,
  subLabel,
  picked = false,
  featured = false,
  disabled = false,
  onClick,
}) => {
  return (
    <button
      type="button"
      disabled={disabled}
      data-picked={picked}
      onClick={onClick}
      className={`ink-choice-row w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 rounded-[2px] cursor-pointer disabled:cursor-not-allowed ${
        featured ? 'ink-choice-row-featured' : ''
      }`}
    >
      <div className="flex items-center gap-3.5 min-w-0 w-full">
        <span
          className="ink-choice-diamond w-6 h-6 shrink-0 rotate-45 border border-gold-base/65 bg-[#1b1814] text-gold-bright flex items-center justify-center transition-colors"
          aria-hidden="true"
        >
          <span className="-rotate-45 font-ledger text-xs font-semibold leading-none">
            {index}
          </span>
        </span>
        <div className="min-w-0 flex-1 whitespace-normal [overflow-wrap:anywhere]">
          <div className="font-display text-[15px] sm:text-base font-medium leading-snug ink-choice-label">
            {label}
          </div>
          {subLabel && (
            <div className="choice-condition text-xs mt-0.5 leading-snug">
              {subLabel}
            </div>
          )}
          {costLabel && (
            <div className="ink-choice-cost mt-1 font-ledger text-xs sm:text-[13px] text-gold-base tracking-tight">
              {costLabel}
            </div>
          )}
        </div>
      </div>
    </button>
  );
};
