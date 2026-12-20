import React, { useEffect, useState } from 'react';
import { Compass, Flame, CloudFog, Snowflake, User } from 'lucide-react';
import type { Language, Weather } from '../game/types.ts';

export type SceneArtKey = 'clear' | 'fog' | 'blizzard' | 'erin' | 'marrow' | 'beacon';

export const SCENE_ART_URLS: Record<SceneArtKey, string> = {
  clear: '/src/assets/images/wilds_clear_trail_1797077356455.jpg',
  fog: '/src/assets/images/wilds_fog_hollow_1797077357626.jpg',
  blizzard: '/src/assets/images/wilds_blizzard_ridge_1797077358180.jpg',
  erin: '/src/assets/images/npc_erin_cartographer_1797077358466.jpg',
  marrow: '/src/assets/images/npc_marrow_peddler_1797077359151.jpg',
  beacon: '/src/assets/images/wilds_rescue_beacon_1797077360818.jpg',
};

const SCENE_ALT: Record<SceneArtKey, { zh: string; en: string }> = {
  clear: {
    zh: '水墨松林小径通向远山微光的守望营火',
    en: 'Ink-wash pine trail winding toward a glowing hilltop rescue fire',
  },
  fog: {
    zh: '浓雾笼罩的幽暗古松林谷',
    en: 'Misty ancient pine hollow shrouded in dense valley fog',
  },
  blizzard: {
    zh: '狂风暴雪席卷的荒野雪岭',
    en: 'Snow-swept mountain ridge in a fierce winter blizzard',
  },
  erin: {
    zh: '手持地图卷轴与黄铜罗盘的迷失制图师艾琳水墨肖像',
    en: 'Ink-wash portrait of Erin the Lost Cartographer holding a rolled map and brass compass',
  },
  marrow: {
    zh: '提着黄铜油灯的行商马罗水墨肖像',
    en: 'Ink-wash portrait of Marrow the Peddler holding a brass oil lantern',
  },
  beacon: {
    zh: '燃起熊熊救援烽火的山巅石质守望塔',
    en: 'Stone mountain watchtower crowned with a roaring rescue beacon fire',
  },
};

export function resolveSceneArtKey(weather: Weather, override?: SceneArtKey): SceneArtKey {
  if (override) return override;
  if (weather === 'Blizzard') return 'blizzard';
  if (weather === 'Fog') return 'fog';
  return 'clear';
}

interface SceneArtworkProps {
  artKey: SceneArtKey;
  lang?: Language;
  compact?: boolean;
  portrait?: boolean;
  hero?: boolean;
}

export function SceneArtwork({
  artKey,
  lang = 'zh',
  compact = false,
  portrait = false,
  hero = false,
}: SceneArtworkProps) {
  const [failed, setFailed] = useState(false);
  const src = SCENE_ART_URLS[artKey];
  const altText = SCENE_ALT[artKey][lang];

  useEffect(() => {
    setFailed(false);
  }, [artKey]);

  if (portrait) {
    return (
      <div className="relative h-16 w-16 sm:h-20 sm:w-20 shrink-0 overflow-hidden rounded-[2px] border border-gold-base/35 bg-[#1b1814]">
        {!failed ? (
          <img
            src={src}
            alt={altText}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="ink-wash-plate h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#211d18] text-mist-mid">
            <User className="h-6 w-6" aria-hidden="true" />
          </div>
        )}
      </div>
    );
  }

  const heightClass = hero
    ? 'h-48 sm:h-60 md:h-64'
    : compact
      ? 'aspect-[16/6]'
      : 'aspect-[16/8]';

  return (
    <div
      className={`relative w-full overflow-hidden bg-[#151310] ${
        hero ? '' : 'rounded-[2px] border border-gold-base/20'
      } ${heightClass}`}
    >
      {!failed ? (
        <>
          <img
            src={src}
            alt={altText}
            loading="eager"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className={`ink-wash-plate h-full w-full object-cover object-center ${
              hero ? 'ink-scene-mask' : ''
            }`}
          />
          {/* Subtle drifting mountain mist layer */}
          <div
            className="animate-mist-drift pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 25% 75%, rgba(214,208,196,0.16) 0%, transparent 55%), radial-gradient(ellipse at 78% 28%, rgba(201,166,107,0.08) 0%, transparent 48%)',
            }}
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(18,17,15,0.22) 0%, rgba(18,17,15,0.08) 42%, rgba(24,22,19,0.92) 96%, #181613 100%)',
            }}
            aria-hidden="true"
          />
        </>
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-b from-[#201d19] to-ink-surface text-mist-mid px-4 text-center">
          {artKey === 'blizzard' ? (
            <Snowflake className="h-7 w-7 text-mist-light/65" aria-hidden="true" />
          ) : artKey === 'fog' ? (
            <CloudFog className="h-7 w-7 text-mist-light/65" aria-hidden="true" />
          ) : artKey === 'beacon' ? (
            <Flame className="h-7 w-7 text-gold-base" aria-hidden="true" />
          ) : (
            <Compass className="h-7 w-7 text-gold-base" aria-hidden="true" />
          )}
          <span className="font-prose text-xs text-mist-mid">{altText}</span>
        </div>
      )}
    </div>
  );
}

/**
 * Safely renders prose with [[highlighted]] emphasis without raw HTML injection.
 */
export function RichProse({
  text,
  tone = 'dark',
}: {
  text: string;
  tone?: 'dark' | 'light';
}) {
  const parts = text.split(/(\[\[[^\]]+\]\])/g);
  const highlightClass =
    tone === 'light'
      ? 'font-semibold text-[#8c672c]'
      : 'font-semibold text-gold-bright';

  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('[[') && part.endsWith(']]')) {
          return (
            <span key={idx} className={highlightClass}>
              {part.slice(2, -2)}
            </span>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
}
