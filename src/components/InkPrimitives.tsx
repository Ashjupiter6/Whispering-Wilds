import React from 'react';

export interface InkPanelProps {
  children: React.ReactNode;
  className?: string;
  tone?: 'ink' | 'paper' | 'elevated';
}

export const InkPanel: React.FC<InkPanelProps> = ({
  children,
  className = '',
  tone = 'ink',
}) => {
  const toneClass =
    tone === 'paper'
      ? 'rice-paper-card text-[#1e1b17]'
      : tone === 'elevated'
        ? 'bg-[#25211c] border border-[#c9a66b]/25 text-[#f3ede0]'
        : 'ink-panel text-[#f3ede0]';

  return (
    <div className={`rounded-[3px] ${toneClass} ${className}`}>
      {children}
    </div>
  );
};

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
  const titleColor = tone === 'light' ? 'text-[#1e1b17]' : 'text-[#f3ede0]';
  const subColor = tone === 'light' ? 'text-[#5b5347]' : 'text-[#9d9689]';
  const borderColor = tone === 'light' ? 'border-[#1e1b17]/15' : 'border-[#c9a66b]/20';

  return (
    <div className={`flex flex-wrap items-end justify-between gap-2 pb-2.5 border-b ${borderColor}`}>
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

export const InkDivider: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`ink-hairline ${className}`} aria-hidden="true" />
);

export type InkBadgeTone = 'gold' | 'mist' | 'crimson' | 'paper' | 'violet';

export const InkBadge: React.FC<{
  children: React.ReactNode;
  tone?: InkBadgeTone;
  className?: string;
}> = ({ children, tone = 'mist', className = '' }) => {
  const styles: Record<InkBadgeTone, string> = {
    gold: 'bg-[#c9a66b]/18 border-[#c9a66b]/45 text-[#e5cb96]',
    mist: 'bg-[#f3ede0]/6 border-[#f3ede0]/18 text-[#d6d0c4]',
    crimson: 'bg-[#9a342a]/20 border-[#b54a3d]/50 text-[#e8a39a]',
    paper: 'bg-[#e5d8be] border-[#8b7350]/40 text-[#2b241b]',
    violet: 'bg-[#9b82b8]/18 border-[#9b82b8]/45 text-[#d4c3e8]',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-ledger border rounded-[2px] ${styles[tone]} ${className}`}
    >
      {children}
    </span>
  );
};

export interface DiamondChoiceButtonProps {
  index: number;
  label: string;
  costLabel?: string;
  subLabel?: string;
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
  featured = false,
  disabled = false,
  onClick,
}) => {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`ink-choice-row w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 rounded-[2px] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
        featured ? 'ink-choice-row-featured' : ''
      }`}
    >
      <div className="flex items-center gap-3.5 min-w-0 w-full">
        <span
          className="ink-choice-diamond w-6 h-6 shrink-0 rotate-45 border border-[#c9a66b]/65 bg-[#1b1814] text-[#e0c389] flex items-center justify-center transition-colors"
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
            <div className="text-[11px] opacity-75 mt-0.5 leading-snug">
              {subLabel}
            </div>
          )}
          {costLabel && (
            <div className="ink-choice-cost mt-1 font-ledger text-xs sm:text-[13px] text-[#c9a66b] tracking-tight">
              {costLabel}
            </div>
          )}
        </div>
      </div>
    </button>
  );
};
