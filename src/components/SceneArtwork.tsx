import React, { useEffect, useState } from 'react';
import { Compass, Flame, CloudFog, Snowflake, User } from 'lucide-react';
import {
  ENDING_ART,
  NPC_PORTRAIT_ART,
  REGION_ENVIRONMENT_ART,
  resolveRegionArtKeyForNode,
  type EndingArtKey,
  type RegionArtKey,
} from '../assets/art/manifest.ts';
import type { Language, Weather } from '../game/types.ts';

export type SceneArtKey =
  | 'clear'
  | 'fog'
  | 'blizzard'
  | 'erin'
  | 'marrow'
  | 'beacon'
  | RegionArtKey
  | EndingArtKey;

export const SCENE_ART_URLS: Record<SceneArtKey, string> = {
  clear: REGION_ENVIRONMENT_ART.pine_forest.url,
  fog: REGION_ENVIRONMENT_ART.whispering_cliff.url,
  blizzard: REGION_ENVIRONMENT_ART.snow_ridge.url,
  erin: NPC_PORTRAIT_ART.erin.url,
  marrow: NPC_PORTRAIT_ART.marrow.url,
  beacon: REGION_ENVIRONMENT_ART.wilds_core.url,
  pine_forest: REGION_ENVIRONMENT_ART.pine_forest.url,
  whispering_cliff: REGION_ENVIRONMENT_ART.whispering_cliff.url,
  ancient_altar: REGION_ENVIRONMENT_ART.ancient_altar.url,
  mycelium_marsh: REGION_ENVIRONMENT_ART.mycelium_marsh.url,
  snow_ridge: REGION_ENVIRONMENT_ART.snow_ridge.url,
  stag_glade: REGION_ENVIRONMENT_ART.stag_glade.url,
  wilds_core: REGION_ENVIRONMENT_ART.wilds_core.url,
  ending_escape: ENDING_ART.ending_escape.url,
  ending_covenant: ENDING_ART.ending_covenant.url,
  ending_dawn_warden: ENDING_ART.ending_dawn_warden.url,
  ending_verdant_cycle: ENDING_ART.ending_verdant_cycle.url,
  ending_abyssal_sovereign: ENDING_ART.ending_abyssal_sovereign.url,
  ending_ashen_loner: ENDING_ART.ending_ashen_loner.url,
};

const SCENE_ALT: Record<SceneArtKey, { zh: string; en: string }> = {
  clear: REGION_ENVIRONMENT_ART.pine_forest.alt,
  fog: REGION_ENVIRONMENT_ART.whispering_cliff.alt,
  blizzard: REGION_ENVIRONMENT_ART.snow_ridge.alt,
  erin: NPC_PORTRAIT_ART.erin.alt,
  marrow: NPC_PORTRAIT_ART.marrow.alt,
  beacon: REGION_ENVIRONMENT_ART.wilds_core.alt,
  pine_forest: REGION_ENVIRONMENT_ART.pine_forest.alt,
  whispering_cliff: REGION_ENVIRONMENT_ART.whispering_cliff.alt,
  ancient_altar: REGION_ENVIRONMENT_ART.ancient_altar.alt,
  mycelium_marsh: REGION_ENVIRONMENT_ART.mycelium_marsh.alt,
  snow_ridge: REGION_ENVIRONMENT_ART.snow_ridge.alt,
  stag_glade: REGION_ENVIRONMENT_ART.stag_glade.alt,
  wilds_core: REGION_ENVIRONMENT_ART.wilds_core.alt,
  ending_escape: ENDING_ART.ending_escape.alt,
  ending_covenant: ENDING_ART.ending_covenant.alt,
  ending_dawn_warden: ENDING_ART.ending_dawn_warden.alt,
  ending_verdant_cycle: ENDING_ART.ending_verdant_cycle.alt,
  ending_abyssal_sovereign: ENDING_ART.ending_abyssal_sovereign.alt,
  ending_ashen_loner: ENDING_ART.ending_ashen_loner.alt,
};

export function resolveSceneArtKey(weather: Weather, override?: SceneArtKey): SceneArtKey {
  if (override) return override;
  if (weather === 'Blizzard') return 'blizzard';
  if (weather === 'Fog') return 'fog';
  return 'clear';
}

export function resolveNodeSceneArtKey(
  nodeId: string | undefined,
  weather: Weather,
  eventArtKey?: SceneArtKey
): SceneArtKey {
  if (
    eventArtKey === 'erin' ||
    eventArtKey === 'marrow' ||
    eventArtKey === 'beacon' ||
    (eventArtKey && eventArtKey in REGION_ENVIRONMENT_ART)
  ) {
    return eventArtKey;
  }
  const regionKey = resolveRegionArtKeyForNode(nodeId);
  if (regionKey) return regionKey;
  return resolveSceneArtKey(weather, eventArtKey);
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
      data-scene-art={artKey}
    >
      {!failed ? (
        <>
          <img
            src={src}
            alt={altText}
            fetchPriority={hero ? 'high' : 'auto'}
            loading={hero ? 'eager' : 'lazy'}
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
                'radial-gradient(ellipse at 25% 75%, rgba(216,210,199,0.14) 0%, transparent 55%), radial-gradient(ellipse at 78% 28%, rgba(212,162,89,0.08) 0%, transparent 48%)',
            }}
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(21,19,16,0.05) 0%, transparent 47%, rgba(24,22,19,0.92) 99%, #181613 100%)',
            }}
            aria-hidden="true"
          />
        </>
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-b from-[#201d19] to-ink-surface text-mist-mid px-4 text-center">
          {artKey === 'blizzard' || artKey === 'snow_ridge' ? (
            <Snowflake className="h-7 w-7 text-mist-light/65" aria-hidden="true" />
          ) : artKey === 'fog' || artKey === 'whispering_cliff' ? (
            <CloudFog className="h-7 w-7 text-mist-light/65" aria-hidden="true" />
          ) : artKey === 'beacon' || artKey === 'wilds_core' ? (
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
