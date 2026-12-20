/**
 * Deterministic Natural-Material PCM WAV Synthesizer (V0.6.0)
 *
 * Generates natural-texture foley (paper, cloth, wood, metal, footsteps, wind,
 * campfire crackle, water drips, hollow stone) as 16-bit mono PCM WAV buffers.
 *
 * Red-line guarantee:
 * - Uses an isolated Mulberry32 PRNG seeded per cue; NEVER calls Math.random()
 *   or touches the game engine's RNG.
 * - Zero harsh electronic beeps or arcade tones.
 */

import type { AmbientSceneId } from '../../assets/audio/manifest.ts';
import type { SoundCueId } from '../feedbackEngine.ts';

const SAMPLE_RATE = 22050;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(label: string): number {
  let h = 2166136261;
  for (let i = 0; i < label.length; i++) {
    h ^= label.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Simple one-pole lowpass filter */
function lowpass(samples: Float32Array, cutoffHz: number): void {
  const rc = 1 / (2 * Math.PI * cutoffHz);
  const dt = 1 / SAMPLE_RATE;
  const alpha = dt / (rc + dt);
  let prev = 0;
  for (let i = 0; i < samples.length; i++) {
    prev = prev + alpha * (samples[i] - prev);
    samples[i] = prev;
  }
}

/** Simple one-pole highpass filter */
function highpass(samples: Float32Array, cutoffHz: number): void {
  const rc = 1 / (2 * Math.PI * cutoffHz);
  const dt = 1 / SAMPLE_RATE;
  const alpha = rc / (rc + dt);
  let prevIn = 0;
  let prevOut = 0;
  for (let i = 0; i < samples.length; i++) {
    const out = alpha * (prevOut + samples[i] - prevIn);
    prevIn = samples[i];
    prevOut = out;
    samples[i] = out;
  }
}

function addBandNoise(
  buf: Float32Array,
  rng: () => number,
  startSec: number,
  durSec: number,
  hpHz: number,
  lpHz: number,
  amp: number,
  attackSec = 0.008,
  decayPower = 1.8
): void {
  const start = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.max(1, Math.floor(durSec * SAMPLE_RATE));
  const tmp = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    tmp[i] = rng() * 2 - 1;
  }
  if (hpHz > 0) highpass(tmp, hpHz);
  if (lpHz > 0) lowpass(tmp, lpHz);

  const atk = Math.max(1, Math.floor(attackSec * SAMPLE_RATE));
  for (let i = 0; i < len && start + i < buf.length; i++) {
    const env = i < atk ? i / atk : Math.pow(1 - (i - atk) / Math.max(1, len - atk), decayPower);
    buf[start + i] += tmp[i] * env * amp;
  }
}

function addModalTone(
  buf: Float32Array,
  startSec: number,
  durSec: number,
  freqStart: number,
  freqEnd: number,
  amp: number,
  attackSec = 0.004,
  decayPower = 2.4
): void {
  const start = Math.floor(startSec * SAMPLE_RATE);
  const len = Math.max(1, Math.floor(durSec * SAMPLE_RATE));
  const atk = Math.max(1, Math.floor(attackSec * SAMPLE_RATE));
  let phase = 0;
  for (let i = 0; i < len && start + i < buf.length; i++) {
    const u = i / len;
    const freq = freqStart + (freqEnd - freqStart) * u;
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const env = i < atk ? i / atk : Math.pow(1 - (i - atk) / Math.max(1, len - atk), decayPower);
    buf[start + i] += Math.sin(phase) * env * amp;
  }
}

function normalizeAndClip(buf: Float32Array, targetPeak = 0.82): void {
  let peak = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i]);
    if (a > peak) peak = a;
  }
  if (peak < 1e-6) return;
  const scale = targetPeak / peak;
  for (let i = 0; i < buf.length; i++) {
    buf[i] = Math.tanh(buf[i] * scale);
  }
}

export function encodePcm16Wav(samples: Float32Array, sampleRate = SAMPLE_RATE): Uint8Array {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Uint8Array(buffer);
}

export function synthesizeSfxSamples(cue: SoundCueId): Float32Array {
  const rng = mulberry32(hashSeed(`sfx:${cue}`));
  const make = (sec: number) => new Float32Array(Math.floor(sec * SAMPLE_RATE));

  switch (cue) {
    case 'ui_click': {
      const b = make(0.08);
      addBandNoise(b, rng, 0, 0.04, 900, 3200, 0.45, 0.002, 2.5);
      addModalTone(b, 0, 0.055, 290, 175, 0.4, 0.002, 3.0);
      normalizeAndClip(b, 0.72);
      return b;
    }
    case 'ui_confirm': {
      const b = make(0.16);
      addBandNoise(b, rng, 0, 0.07, 650, 2400, 0.4, 0.004, 2.0);
      addModalTone(b, 0.01, 0.12, 260, 210, 0.35, 0.004, 2.4);
      addModalTone(b, 0.045, 0.11, 390, 370, 0.25, 0.006, 2.2);
      normalizeAndClip(b, 0.75);
      return b;
    }
    case 'ui_cancel': {
      const b = make(0.13);
      addBandNoise(b, rng, 0, 0.08, 400, 1600, 0.38, 0.005, 1.8);
      addModalTone(b, 0, 0.11, 210, 130, 0.42, 0.003, 2.5);
      normalizeAndClip(b, 0.72);
      return b;
    }
    case 'ui_switch': {
      const b = make(0.14);
      addBandNoise(b, rng, 0, 0.11, 1100, 3800, 0.5, 0.012, 1.9);
      addBandNoise(b, rng, 0.02, 0.09, 500, 1800, 0.25, 0.01, 2.2);
      normalizeAndClip(b, 0.7);
      return b;
    }
    case 'ui_reject': {
      const b = make(0.18);
      addModalTone(b, 0, 0.08, 135, 95, 0.55, 0.003, 2.4);
      addModalTone(b, 0.07, 0.1, 118, 82, 0.48, 0.003, 2.6);
      addBandNoise(b, rng, 0, 0.05, 200, 900, 0.25, 0.003, 2.0);
      normalizeAndClip(b, 0.76);
      return b;
    }
    case 'item_pickup': {
      const b = make(0.2);
      addBandNoise(b, rng, 0, 0.14, 700, 2600, 0.52, 0.012, 1.7);
      addModalTone(b, 0.05, 0.12, 340, 260, 0.28, 0.005, 2.6);
      normalizeAndClip(b, 0.74);
      return b;
    }
    case 'item_rare_pickup': {
      const b = make(0.42);
      addBandNoise(b, rng, 0, 0.12, 900, 3000, 0.28, 0.01, 1.8);
      addModalTone(b, 0.02, 0.36, 523.25, 520, 0.32, 0.006, 2.2);
      addModalTone(b, 0.07, 0.34, 659.25, 656, 0.28, 0.008, 2.3);
      addModalTone(b, 0.12, 0.3, 1046.5, 1040, 0.16, 0.01, 2.8);
      normalizeAndClip(b, 0.78);
      return b;
    }
    case 'item_gold':
    case 'item_sell': {
      const b = make(0.26);
      addModalTone(b, 0, 0.16, 2180, 2150, 0.32, 0.002, 3.0);
      addModalTone(b, 0.005, 0.18, 3460, 3420, 0.22, 0.002, 3.2);
      addModalTone(b, 0.055, 0.19, 2490, 2460, 0.3, 0.002, 2.8);
      addBandNoise(b, rng, 0, 0.04, 1800, 5000, 0.2, 0.002, 2.4);
      normalizeAndClip(b, 0.74);
      return b;
    }
    case 'item_buy': {
      const b = make(0.28);
      addBandNoise(b, rng, 0, 0.1, 600, 2200, 0.38, 0.008, 1.8);
      addModalTone(b, 0.06, 0.18, 2040, 2010, 0.3, 0.002, 3.0);
      addModalTone(b, 0.11, 0.16, 2680, 2650, 0.24, 0.002, 3.2);
      normalizeAndClip(b, 0.74);
      return b;
    }
    case 'item_equip': {
      const b = make(0.24);
      addBandNoise(b, rng, 0, 0.12, 1200, 4400, 0.44, 0.008, 1.8);
      addModalTone(b, 0.04, 0.16, 980, 840, 0.25, 0.003, 3.0);
      addModalTone(b, 0.08, 0.12, 220, 150, 0.38, 0.003, 2.6);
      normalizeAndClip(b, 0.76);
      return b;
    }
    case 'item_eat': {
      const b = make(0.26);
      addBandNoise(b, rng, 0, 0.09, 600, 2800, 0.48, 0.005, 2.1);
      addBandNoise(b, rng, 0.1, 0.11, 500, 2400, 0.42, 0.006, 2.0);
      normalizeAndClip(b, 0.72);
      return b;
    }
    case 'item_drink': {
      const b = make(0.32);
      addModalTone(b, 0, 0.06, 380, 560, 0.36, 0.003, 2.4);
      addBandNoise(b, rng, 0.05, 0.22, 400, 1700, 0.42, 0.02, 1.5);
      addModalTone(b, 0.1, 0.12, 290, 420, 0.22, 0.01, 2.2);
      normalizeAndClip(b, 0.74);
      return b;
    }
    case 'item_craft': {
      const b = make(0.32);
      addModalTone(b, 0, 0.1, 240, 140, 0.45, 0.003, 2.6);
      addBandNoise(b, rng, 0.02, 0.08, 800, 3200, 0.35, 0.004, 2.2);
      addModalTone(b, 0.11, 0.18, 720, 680, 0.3, 0.003, 2.8);
      addModalTone(b, 0.11, 0.18, 1140, 1100, 0.18, 0.003, 3.0);
      normalizeAndClip(b, 0.78);
      return b;
    }
    case 'item_repair': {
      const b = make(0.3);
      addBandNoise(b, rng, 0, 0.24, 1800, 5600, 0.48, 0.02, 1.4);
      addModalTone(b, 0.04, 0.2, 1450, 1620, 0.2, 0.015, 2.4);
      normalizeAndClip(b, 0.74);
      return b;
    }
    case 'item_enhance': {
      const b = make(0.38);
      addModalTone(b, 0, 0.14, 340, 220, 0.38, 0.002, 2.8);
      addModalTone(b, 0.03, 0.32, 880, 870, 0.3, 0.003, 2.5);
      addModalTone(b, 0.03, 0.34, 1320, 1310, 0.2, 0.003, 2.8);
      addBandNoise(b, rng, 0, 0.08, 1400, 4800, 0.26, 0.003, 2.4);
      normalizeAndClip(b, 0.78);
      return b;
    }
    case 'item_weapon_break': {
      const b = make(0.34);
      addBandNoise(b, rng, 0, 0.12, 1200, 5200, 0.58, 0.002, 2.2);
      addModalTone(b, 0, 0.14, 1620, 740, 0.36, 0.002, 2.6);
      addModalTone(b, 0.05, 0.22, 195, 78, 0.48, 0.003, 2.2);
      normalizeAndClip(b, 0.82);
      return b;
    }
    case 'combat_attack': {
      const b = make(0.18);
      addBandNoise(b, rng, 0, 0.15, 500, 2600, 0.55, 0.02, 1.9);
      addModalTone(b, 0.02, 0.12, 420, 180, 0.24, 0.006, 2.4);
      normalizeAndClip(b, 0.76);
      return b;
    }
    case 'combat_hit': {
      const b = make(0.2);
      addModalTone(b, 0, 0.16, 155, 58, 0.65, 0.002, 2.4);
      addBandNoise(b, rng, 0, 0.09, 300, 2200, 0.5, 0.002, 2.4);
      normalizeAndClip(b, 0.82);
      return b;
    }
    case 'combat_heavy_hit': {
      const b = make(0.34);
      addModalTone(b, 0, 0.28, 118, 42, 0.78, 0.002, 2.1);
      addModalTone(b, 0.01, 0.22, 210, 84, 0.4, 0.003, 2.4);
      addBandNoise(b, rng, 0, 0.18, 180, 1800, 0.55, 0.003, 2.0);
      normalizeAndClip(b, 0.86);
      return b;
    }
    case 'combat_dodge': {
      const b = make(0.18);
      addBandNoise(b, rng, 0, 0.15, 800, 3200, 0.5, 0.015, 1.8);
      normalizeAndClip(b, 0.7);
      return b;
    }
    case 'combat_block': {
      const b = make(0.22);
      addModalTone(b, 0, 0.16, 620, 440, 0.42, 0.002, 3.0);
      addModalTone(b, 0, 0.14, 210, 120, 0.48, 0.002, 2.6);
      addBandNoise(b, rng, 0, 0.07, 900, 3600, 0.32, 0.002, 2.5);
      normalizeAndClip(b, 0.78);
      return b;
    }
    case 'combat_spell': {
      const b = make(0.36);
      addBandNoise(b, rng, 0, 0.3, 350, 2100, 0.46, 0.04, 1.6);
      addModalTone(b, 0.02, 0.3, 293.66, 369.99, 0.32, 0.02, 2.0);
      addModalTone(b, 0.06, 0.26, 440, 415, 0.22, 0.02, 2.2);
      normalizeAndClip(b, 0.76);
      return b;
    }
    case 'combat_heal': {
      const b = make(0.38);
      addModalTone(b, 0, 0.32, 329.63, 332, 0.3, 0.02, 2.0);
      addModalTone(b, 0.06, 0.3, 392.0, 394, 0.28, 0.02, 2.1);
      addModalTone(b, 0.12, 0.26, 493.88, 495, 0.22, 0.02, 2.2);
      addBandNoise(b, rng, 0, 0.2, 600, 1800, 0.14, 0.03, 1.8);
      normalizeAndClip(b, 0.72);
      return b;
    }
    case 'combat_enemy_death': {
      const b = make(0.38);
      addModalTone(b, 0, 0.26, 130, 48, 0.62, 0.004, 2.0);
      addBandNoise(b, rng, 0.04, 0.28, 160, 1100, 0.48, 0.01, 1.8);
      normalizeAndClip(b, 0.8);
      return b;
    }
    case 'combat_victory': {
      const b = make(0.65);
      addModalTone(b, 0, 0.45, 293.66, 293.66, 0.28, 0.015, 1.9);
      addModalTone(b, 0.09, 0.45, 369.99, 369.99, 0.26, 0.015, 1.9);
      addModalTone(b, 0.18, 0.44, 440.0, 440.0, 0.26, 0.015, 2.0);
      addModalTone(b, 0.27, 0.38, 587.33, 587.33, 0.22, 0.015, 2.2);
      normalizeAndClip(b, 0.76);
      return b;
    }
    case 'combat_player_death': {
      const b = make(0.85);
      addModalTone(b, 0, 0.78, 146.83, 138.59, 0.42, 0.02, 1.7);
      addModalTone(b, 0.12, 0.68, 110.0, 98.0, 0.36, 0.03, 1.8);
      addBandNoise(b, rng, 0.05, 0.75, 150, 750, 0.28, 0.08, 1.5);
      normalizeAndClip(b, 0.78);
      return b;
    }
    case 'explore_move': {
      const b = make(0.28);
      addBandNoise(b, rng, 0, 0.09, 300, 1800, 0.48, 0.008, 1.9);
      addModalTone(b, 0, 0.07, 130, 78, 0.35, 0.004, 2.6);
      addBandNoise(b, rng, 0.13, 0.1, 320, 1900, 0.44, 0.008, 1.9);
      addModalTone(b, 0.13, 0.07, 122, 74, 0.32, 0.004, 2.6);
      normalizeAndClip(b, 0.74);
      return b;
    }
    case 'explore_investigate': {
      const b = make(0.26);
      addBandNoise(b, rng, 0, 0.2, 650, 2800, 0.46, 0.02, 1.6);
      addModalTone(b, 0.08, 0.1, 280, 220, 0.2, 0.006, 2.5);
      normalizeAndClip(b, 0.7);
      return b;
    }
    case 'explore_discover': {
      const b = make(0.36);
      addBandNoise(b, rng, 0, 0.12, 700, 2400, 0.3, 0.01, 1.8);
      addModalTone(b, 0.04, 0.28, 440, 438, 0.3, 0.008, 2.2);
      addModalTone(b, 0.11, 0.24, 587.33, 585, 0.26, 0.008, 2.3);
      normalizeAndClip(b, 0.74);
      return b;
    }
    case 'explore_map_open': {
      const b = make(0.24);
      addBandNoise(b, rng, 0, 0.2, 900, 3600, 0.52, 0.025, 1.5);
      addBandNoise(b, rng, 0.04, 0.14, 400, 1200, 0.22, 0.015, 1.8);
      normalizeAndClip(b, 0.72);
      return b;
    }
    case 'explore_map_close': {
      const b = make(0.18);
      addBandNoise(b, rng, 0, 0.14, 700, 2600, 0.48, 0.01, 2.1);
      addModalTone(b, 0.05, 0.09, 190, 125, 0.28, 0.004, 2.6);
      normalizeAndClip(b, 0.7);
      return b;
    }
    case 'explore_rest': {
      const b = make(0.42);
      addBandNoise(b, rng, 0, 0.36, 250, 1200, 0.38, 0.05, 1.4);
      addBandNoise(b, rng, 0.08, 0.04, 2200, 5600, 0.22, 0.002, 2.6);
      addBandNoise(b, rng, 0.21, 0.035, 2400, 5800, 0.2, 0.002, 2.8);
      normalizeAndClip(b, 0.7);
      return b;
    }
    case 'explore_corpse_loot': {
      const b = make(0.32);
      addBandNoise(b, rng, 0, 0.18, 450, 1900, 0.5, 0.02, 1.6);
      addBandNoise(b, rng, 0.12, 0.16, 700, 2600, 0.38, 0.015, 1.8);
      addModalTone(b, 0.14, 0.12, 240, 160, 0.22, 0.006, 2.5);
      normalizeAndClip(b, 0.72);
      return b;
    }
    case 'explore_special': {
      const b = make(0.5);
      addModalTone(b, 0, 0.44, 392.0, 390, 0.28, 0.02, 2.0);
      addModalTone(b, 0.1, 0.38, 523.25, 520, 0.24, 0.02, 2.1);
      addBandNoise(b, rng, 0, 0.35, 300, 1400, 0.2, 0.04, 1.6);
      normalizeAndClip(b, 0.74);
      return b;
    }
  }
}

/**
 * Generates a seamless 4-second looping natural ambient WAV buffer.
 * Uses periodic cross-wrap smoothing so loops have zero click at boundaries.
 */
export function synthesizeAmbientSamples(scene: AmbientSceneId): Float32Array {
  const durSec = 4.0;
  const len = Math.floor(durSec * SAMPLE_RATE);
  const rng = mulberry32(hashSeed(`ambient:${scene}`));
  const buf = new Float32Array(len);

  // Base continuous brown/pink air texture
  const noise = new Float32Array(len);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = rng() * 2 - 1;
    last = (last + 0.04 * white) / 1.04;
    noise[i] = last * 3.2;
  }

  switch (scene) {
    case 'camp': {
      // Soft breeze + subtle campfire crackles
      lowpass(noise, 460);
      for (let i = 0; i < len; i++) {
        const lfo = 0.7 + 0.3 * Math.sin((2 * Math.PI * i) / len);
        buf[i] += noise[i] * 0.42 * lfo;
      }
      // Subtle hearth crackles (never jarring)
      for (let k = 0; k < 14; k++) {
        const t = 0.2 + rng() * 3.5;
        addBandNoise(buf, rng, t, 0.025 + rng() * 0.02, 1800, 5200, 0.18 + rng() * 0.14, 0.002, 2.8);
      }
      break;
    }
    case 'pine_forest': {
      // Rustling pine foliage + sparse distant soft bird notes
      highpass(noise, 180);
      lowpass(noise, 1150);
      for (let i = 0; i < len; i++) {
        const sway = 0.65 + 0.35 * Math.sin((2 * Math.PI * 2 * i) / len);
        buf[i] += noise[i] * 0.48 * sway;
      }
      // Two gentle distant bird whistles
      addModalTone(buf, 0.9, 0.14, 1580, 1820, 0.065, 0.02, 2.0);
      addModalTone(buf, 1.12, 0.12, 1740, 1520, 0.055, 0.02, 2.2);
      addModalTone(buf, 2.85, 0.13, 1460, 1680, 0.05, 0.02, 2.2);
      break;
    }
    case 'cliff': {
      // Open windswept ridge
      highpass(noise, 140);
      lowpass(noise, 820);
      for (let i = 0; i < len; i++) {
        const gust = 0.58 + 0.42 * Math.sin((2 * Math.PI * i) / len);
        buf[i] += noise[i] * 0.62 * gust;
      }
      break;
    }
    case 'snowfield': {
      // Cold howling high-altitude blizzard
      highpass(noise, 240);
      lowpass(noise, 1650);
      for (let i = 0; i < len; i++) {
        const gust = 0.65 + 0.35 * Math.sin((2 * Math.PI * 2 * i) / len);
        buf[i] += noise[i] * 0.68 * gust;
      }
      break;
    }
    case 'mycelium_marsh': {
      // Damp low air + gentle water droplets
      lowpass(noise, 340);
      for (let i = 0; i < len; i++) {
        buf[i] += noise[i] * 0.36;
      }
      const dropTimes = [0.45, 1.35, 2.1, 2.95, 3.55];
      for (const dt of dropTimes) {
        const base = 780 + rng() * 340;
        addModalTone(buf, dt, 0.085, base, base * 1.42, 0.14, 0.003, 2.8);
      }
      break;
    }
    case 'ruins': {
      // Hollow stone air & subtle resonant breath
      highpass(noise, 90);
      lowpass(noise, 520);
      for (let i = 0; i < len; i++) {
        const breath = 0.72 + 0.28 * Math.sin((2 * Math.PI * i) / len);
        buf[i] += noise[i] * 0.44 * breath;
        buf[i] += Math.sin((2 * Math.PI * 110 * i) / SAMPLE_RATE) * 0.035 * breath;
      }
      break;
    }
    case 'wilds_core': {
      // Restrained deep subterranean hum & cold draft (no jump scares, no heartbeat)
      lowpass(noise, 260);
      for (let i = 0; i < len; i++) {
        const slow = 0.75 + 0.25 * Math.sin((2 * Math.PI * i) / len);
        buf[i] += noise[i] * 0.48 * slow;
        buf[i] += Math.sin((2 * Math.PI * 65.41 * i) / SAMPLE_RATE) * 0.065 * slow;
        buf[i] += Math.sin((2 * Math.PI * 98.0 * i) / SAMPLE_RATE) * 0.03 * slow;
      }
      break;
    }
  }

  // Seamless loop boundary crossfade (last 0.2s blended into first 0.2s)
  const xfade = Math.floor(0.2 * SAMPLE_RATE);
  for (let i = 0; i < xfade; i++) {
    const t = i / xfade;
    buf[i] = buf[i] * t + buf[len - xfade + i] * (1 - t);
  }

  normalizeAndClip(buf, 0.55);
  return buf;
}

export function wavBytesToDataUri(wavBytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < wavBytes.length; i += chunkSize) {
    const sub = wavBytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...sub);
  }
  const b64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(wavBytes).toString('base64');
  return `data:audio/wav;base64,${b64}`;
}
