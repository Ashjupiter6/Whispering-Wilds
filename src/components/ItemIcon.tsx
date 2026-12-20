import { useEffect, useState } from 'react';
import { BookOpen, FlaskConical, Flower2, Hammer, Package, Sword, Utensils } from 'lucide-react';
import { ITEM_ICON_ASSETS, resolveItemIconKey } from '../assets/art/manifest.ts';
import type { ItemCategory, Language } from '../game/types.ts';

interface ItemIconProps {
  itemId: string;
  category?: ItemCategory | string;
  lang?: Language;
  alt?: string;
  size?: 'sm' | 'md';
  showArtwork?: boolean;
}

export function ItemIcon({
  itemId,
  category,
  lang = 'zh',
  alt,
  size = 'md',
  showArtwork = true,
}: ItemIconProps) {
  const iconKey = resolveItemIconKey(itemId, category);
  const asset = showArtwork && iconKey ? ITEM_ICON_ASSETS[iconKey] : undefined;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [iconKey]);

  if (!showArtwork) {
    return null;
  }

  const boxClass = size === 'sm' ? 'h-9 w-9' : 'h-11 w-11';
  const fallbackIconClass = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';

  if (asset && !failed) {
    return (
      <div
        className={`relative ${boxClass} shrink-0 overflow-hidden rounded-[2px] border border-gold-base/30 bg-[#151310] shadow-inner`}
        data-item-icon={iconKey}
      >
        <img
          src={asset.url}
          width={asset.width}
          height={asset.height}
          alt={alt ?? asset.alt[lang]}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex ${boxClass} shrink-0 items-center justify-center rounded-[2px] border border-gold-base/22 bg-[#1c1915] text-gold-base/80`}
      aria-hidden="true"
    >
      {category === 'weapon' ? (
        <Sword className={fallbackIconClass} />
      ) : category === 'food' ? (
        <Utensils className={fallbackIconClass} />
      ) : category === 'medicine' ? (
        <FlaskConical className={fallbackIconClass} />
      ) : category === 'material' ? (
        <Hammer className={fallbackIconClass} />
      ) : category === 'flower' ? (
        <Flower2 className={`${fallbackIconClass} text-[#b197cf]`} />
      ) : category === 'spell_tome' ? (
        <BookOpen className={fallbackIconClass} />
      ) : (
        <Package className={fallbackIconClass} />
      )}
    </div>
  );
}
