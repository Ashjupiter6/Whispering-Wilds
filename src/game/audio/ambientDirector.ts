/**
 * Ambient Soundscape Director (V0.6.0 Batch 4)
 *
 * Maps all 14 Whispering Wilds map nodes, weather, wildsCall, and sanity
 * to the 7 natural ambient soundscapes with Moodist-inspired 1.5-3.0s crossfades.
 *
 * Strict prohibitions enforced:
 * - No fake gameplay feedback or fabricated numbers
 * - No random jump-scare audio
 * - No high-frequency whispers
 * - No text distortion or blur
 * - No continuous loud heartbeat
 */

import type { AmbientSceneId } from '../../assets/audio/manifest.ts';
import { RESOURCE_CONFIG } from '../config.ts';
import type { GameState, WeatherType } from '../types.ts';

export interface AmbientPlan {
  scene: AmbientSceneId | null;
  crossfadeMs: number;
  intensityMultiplier: number;
  lowSanityAnomalyEligible: boolean;
}

export const NODE_TO_AMBIENT_SCENE: Record<string, AmbientSceneId> = {
  camp_edge: 'camp',
  hunter_cabin: 'camp',
  pine_trail: 'pine_forest',
  elk_glade: 'pine_forest',
  whisper_rift: 'cliff',
  frost_gorge: 'cliff',
  howling_ridge: 'snowfield',
  blizzard_pass: 'snowfield',
  fungal_bog: 'mycelium_marsh',
  mist_hollow: 'mycelium_marsh',
  bone_cairn: 'ruins',
  old_altar: 'ruins',
  dark_cloister: 'ruins',
  wilds_core: 'wilds_core',
};

/**
 * Resolves the ambient soundscape for a given map node and weather.
 * Blizzard weather shifts exposed outdoor nodes (except wilds_core and camp shelter)
 * into the snowfield gale soundscape.
 */
export function resolveAmbientSceneForNode(
  nodeId: string,
  weather: WeatherType
): AmbientSceneId {
  const baseScene = NODE_TO_AMBIENT_SCENE[nodeId] ?? 'pine_forest';
  if (weather === 'BLIZZARD' && baseScene !== 'wilds_core' && baseScene !== 'camp') {
    return 'snowfield';
  }
  return baseScene;
}

/**
 * Computes a restrained atmospheric intensity multiplier [0.90, 1.30]
 * driven by wildsCall (0-100) and harsh weather.
 */
export function computeAmbientIntensity(
  wildsCall: number,
  weather: WeatherType,
  sanity: number
): number {
  const clampedCall = Math.max(0, Math.min(100, Number.isFinite(wildsCall) ? wildsCall : 0));
  const callBoost = (clampedCall / 100) * 0.28; // +0.00 to +0.28
  const weatherBoost = weather === 'BLIZZARD' ? 0.08 : weather === 'FOG' ? 0.03 : 0;
  const sanityTension = sanity < RESOURCE_CONFIG.lowSanityThreshold ? 0.04 : 0;
  const raw = 0.9 + callBoost + weatherBoost + sanityTension;
  return Math.round(Math.max(0.85, Math.min(1.32, raw)) * 100) / 100;
}

/**
 * Pure planner producing the desired ambient soundscape state from GameState.
 * Never mutates GameState or calls Math.random().
 */
export function buildAmbientPlan(
  state: Pick<GameState, 'phase' | 'currentNodeId' | 'weather' | 'wildsCall' | 'sanity'>
): AmbientPlan {
  if (state.phase !== 'PLAYING') {
    return {
      scene: null,
      crossfadeMs: 2000,
      intensityMultiplier: 1,
      lowSanityAnomalyEligible: false,
    };
  }

  const scene = resolveAmbientSceneForNode(state.currentNodeId, state.weather);
  const intensityMultiplier = computeAmbientIntensity(state.wildsCall, state.weather, state.sanity);
  const crossfadeMs = scene === 'wilds_core' ? 2600 : 2100;
  const lowSanityAnomalyEligible = state.sanity < RESOURCE_CONFIG.lowSanityThreshold;

  return {
    scene,
    crossfadeMs,
    intensityMultiplier,
    lowSanityAnomalyEligible,
  };
}
