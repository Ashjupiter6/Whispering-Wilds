import React, { useState } from 'react';
import { Compass, Flame, CloudFog, Snowflake, User } from 'lucide-react';
import type { Weather } from '../game/types.ts';

export type SceneArtKey = 'clear' | 'fog' | 'blizzard' | 'erin' | 'marrow' | 'beacon';

export const SCENE_ART_URLS: Record<SceneArtKey, string> = {
  clear: '/src/assets/images/wilds_clear_trail_1797077356455.jpg',
  fog: '/src/assets/images/wilds_fog_hollow_1797077357626.jpg',
  blizzard: '/src/assets/images/wilds_blizzard_ridge_1797077358180.jpg',
  erin: '/src/assets/images/npc_erin_cartographer_1797077358466.jpg',
  marrow: '/src/assets/images/npc_marrow_peddler_1797077359151.jpg',
  beacon: '/src/assets/images/wilds_rescue_beacon_1797077360818.jpg',
};

const SCENE_ALT: Record<SceneArtKey, string> = {
  clear: 'Ink-wash pine trail winding toward a glowing hilltop rescue fire',
  fog: 'Misty ancient pine hollow shrouded in dense valley fog',
  blizzard: 'Snow-swept mountain ridge in a fierce winter blizzard',
  erin: 'Ink-wash portrait of Erin the Lost Cartographer holding a rolled map and brass compass',
  marrow: 'Ink-wash portrait of Marrow the Peddler holding a brass oil lantern',
  beacon: 'Stone mountain watchtower crowned with a roaring rescue beacon fire',
};

export function resolveSceneArtKey(weather: Weather, override?: SceneArtKey): SceneArtKey {
  if (override) return override;
  if (weather === 'Blizzard') return 'blizzard';
  if (weather === 'Fog') return 'fog';
  return 'clear';
}

interface SceneArtworkProps {
  artKey: SceneArtKey;
  compact?: boolean;
  portrait?: boolean;
}

export function SceneArtwork({ artKey, compact = false, portrait = false }: SceneArtworkProps) {
  const [failed, setFailed] = useState(false);
  const src = SCENE_ART_URLS[artKey];

  if (portrait) {
    return (
      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-[4px] border border-[#241911]/20 bg-[#ebe0c5]">
        {!failed ? (
          <img
            src={src}
            alt={SCENE_ALT[artKey]}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="woodcut-plate h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#e7d9b7] text-[#65503e]">
            <User className="h-7 w-7" aria-hidden="true" />
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative w-full overflow-hidden rounded-[4px] border border-[#241911]/15 bg-[#efe4c9] ${
        compact ? 'aspect-[16/7]' : 'aspect-[16/9]'
      }`}
    >
      {!failed ? (
        <img
          src={src}
          alt={SCENE_ALT[artKey]}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="woodcut-plate h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-b from-[#efe3c6] to-[#e2d0a9] text-[#65503e]">
          {artKey === 'blizzard' ? (
            <Snowflake className="h-7 w-7 text-[#241911]/60" aria-hidden="true" />
          ) : artKey === 'fog' ? (
            <CloudFog className="h-7 w-7 text-[#241911]/60" aria-hidden="true" />
          ) : artKey === 'beacon' ? (
            <Flame className="h-7 w-7 text-[#a85412]" aria-hidden="true" />
          ) : (
            <Compass className="h-7 w-7 text-[#a85412]" aria-hidden="true" />
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Safely renders prose with [[highlighted]] amber emphasis without raw HTML injection.
 */
export function RichProse({ text }: { text: string }) {
  const parts = text.split(/(\[\[[^\]]+\]\])/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('[[') && part.endsWith(']]')) {
          return (
            <span key={idx} className="font-semibold text-[#a85412]">
              {part.slice(2, -2)}
            </span>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
}
