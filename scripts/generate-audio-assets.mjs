/**
 * Localizes all V0.6.0 natural-material SFX (35 cues) and seamless ambient loops (7 scenes)
 * as 16-bit PCM WAV files under src/assets/audio/.
 *
 * Run: node --experimental-strip-types scripts/generate-audio-assets.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AMBIENT_ASSET_MANIFEST,
  AMBIENT_SCENE_IDS,
  SFX_ASSET_MANIFEST,
  SFX_CUE_IDS,
} from '../src/assets/audio/manifest.ts';
import {
  encodePcm16Wav,
  synthesizeAmbientSamples,
  synthesizeSfxSamples,
} from '../src/game/audio/naturalFoleySynth.ts';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function writeWav(relativeWebPath, wavBytes) {
  const fullPath = path.join(rootDir, relativeWebPath.replace(/^\//, ''));
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, wavBytes);
  return { fullPath, bytes: wavBytes.length };
}

let totalBytes = 0;
for (const cueId of SFX_CUE_IDS) {
  const entry = SFX_ASSET_MANIFEST[cueId];
  const wav = encodePcm16Wav(synthesizeSfxSamples(cueId));
  const res = writeWav(entry.file, wav);
  totalBytes += res.bytes;
}

for (const sceneId of AMBIENT_SCENE_IDS) {
  const entry = AMBIENT_ASSET_MANIFEST[sceneId];
  const wav = encodePcm16Wav(synthesizeAmbientSamples(sceneId));
  const res = writeWav(entry.file, wav);
  totalBytes += res.bytes;
}

console.log(
  `Generated ${SFX_CUE_IDS.length} SFX + ${AMBIENT_SCENE_IDS.length} ambient WAV files (${(totalBytes / 1024).toFixed(1)} KB total).`
);
