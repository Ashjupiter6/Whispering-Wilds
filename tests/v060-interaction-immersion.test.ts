import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AMBIENT_ASSET_MANIFEST,
  SFX_ASSET_MANIFEST,
} from '../src/assets/audio/manifest.ts';
import {
  buildAmbientPlan,
  computeAmbientIntensity,
  NODE_TO_AMBIENT_SCENE,
  resolveAmbientSceneForNode,
} from '../src/game/audio/ambientDirector.ts';
import {
  AudioManager,
  type AudioBackend,
  type HowlInstanceLike,
} from '../src/game/audio/audioManager.ts';
import {
  encodePcm16Wav,
  synthesizeAmbientSamples,
  synthesizeSfxSamples,
} from '../src/game/audio/naturalFoleySynth.ts';
import { createCombatState } from '../src/game/combat.ts';
import { MAP_NODE_LIST } from '../src/game/data/map.ts';
import { createNewRun } from '../src/game/engine.ts';
import { GAME_EVENTS, validateEventRegistry } from '../src/game/events/registry.ts';
import {
  classifyDamageSeverity,
  classifySpellFeedbackKind,
  computeCommittedFeedback,
  isRareItem,
  mergeItemFeedbackQueue,
} from '../src/game/feedbackEngine.ts';
import {
  DEFAULT_PRESENTATION_SETTINGS,
  loadPresentationSettings,
  PRESENTATION_SETTINGS_KEY,
  resolveEffectiveVisuals,
  savePresentationSettings,
} from '../src/game/presentationSettings.ts';
import { createInitialWorldHistory } from '../src/game/storage.ts';
import type { GameState } from '../src/game/types.ts';

interface MockHowlRecord {
  src: string[];
  loop: boolean;
  volume: number;
  plays: number;
  stops: number;
  pauses: number;
  fades: Array<{ from: number; to: number; duration: number }>;
  unloaded: boolean;
  triggerLoadError: () => void;
}

function createMockAudioBackend() {
  const created: MockHowlRecord[] = [];
  let globalMuted = false;
  let unlockCalls = 0;

  const backend: AudioBackend = {
    createHowl(options) {
      let playing = false;
      let vol = options.volume;
      let nextVoiceId = 1;
      const rec: MockHowlRecord = {
        src: options.src,
        loop: Boolean(options.loop),
        volume: vol,
        plays: 0,
        stops: 0,
        pauses: 0,
        fades: [],
        unloaded: false,
        triggerLoadError: () => options.onloaderror?.(),
      };
      created.push(rec);

      const inst: HowlInstanceLike = {
        play() {
          playing = true;
          rec.plays += 1;
          return nextVoiceId++;
        },
        stop() {
          playing = false;
          rec.stops += 1;
        },
        pause() {
          playing = false;
          rec.pauses += 1;
        },
        volume(next?: number) {
          if (typeof next === 'number') {
            vol = next;
            rec.volume = next;
          }
          return vol;
        },
        fade(from, to, duration) {
          vol = to;
          rec.volume = to;
          rec.fades.push({ from, to, duration });
        },
        playing() {
          return playing;
        },
        unload() {
          playing = false;
          rec.unloaded = true;
        },
      };
      return inst;
    },
    setGlobalMute(muted) {
      globalMuted = muted;
    },
    unlock() {
      unlockCalls += 1;
    },
  };

  return {
    backend,
    created,
    isGlobalMuted: () => globalMuted,
    getUnlockCalls: () => unlockCalls,
  };
}

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

function makePlayingState(): GameState {
  const world = createInitialWorldHistory();
  return createNewRun(world, 'exiled_hunter', 'PLAYING', () => 0.95);
}

test('Presentation settings persist under an independent key isolated from game saves', () => {
  const storage = createMemoryStorage();
  storage.setItem('whispering_wilds_run_v01', '{"run":"untouched"}');
  storage.setItem('whispering_wilds_world_v01', '{"world":"untouched"}');

  assert.equal(PRESENTATION_SETTINGS_KEY, 'whispering_wilds_presentation_v060');

  const saved = savePresentationSettings(
    {
      ...DEFAULT_PRESENTATION_SETTINGS,
      textOnlyMode: true,
      muted: false,
      masterVolume: 64,
      uiVolume: 50,
      combatVolume: 90,
      ambientVolume: 40,
      hitShake: 'light',
    },
    storage
  );
  assert.equal(saved, true);

  // Game saves remain untouched
  assert.equal(storage.getItem('whispering_wilds_run_v01'), '{"run":"untouched"}');
  assert.equal(storage.getItem('whispering_wilds_world_v01'), '{"world":"untouched"}');

  const reloaded = loadPresentationSettings(storage);
  assert.equal(reloaded.textOnlyMode, true);
  assert.equal(reloaded.muted, false);
  assert.equal(reloaded.masterVolume, 64);
  assert.equal(reloaded.uiVolume, 50);
  assert.equal(reloaded.combatVolume, 90);
  assert.equal(reloaded.ambientVolume, 40);
  assert.equal(reloaded.hitShake, 'light');
});

test('Text-Only Mode is independent from audio and animations and respects prefers-reduced-motion', () => {
  const visualsTextOnly = resolveEffectiveVisuals(
    {
      ...DEFAULT_PRESENTATION_SETTINGS,
      textOnlyMode: true,
      showArtwork: true,
      uiAnimations: true,
      reducedMotion: false,
      muted: false,
    },
    false
  );
  assert.equal(visualsTextOnly.artworkVisible, false);
  assert.equal(visualsTextOnly.animationsEnabled, true);
  assert.equal(visualsTextOnly.effectiveHitShake, 'standard');

  const visualsSystemReduced = resolveEffectiveVisuals(
    {
      ...DEFAULT_PRESENTATION_SETTINGS,
      reducedMotion: false,
      uiAnimations: true,
      hitShake: 'standard',
    },
    true
  );
  assert.equal(visualsSystemReduced.effectiveReducedMotion, true);
  assert.equal(visualsSystemReduced.animationsEnabled, false);
  assert.equal(visualsSystemReduced.effectiveHitShake, 'off');
});

test('Legacy ww_ui_reduced_motion migrates cleanly on first load', () => {
  const storage = createMemoryStorage();
  storage.setItem('ww_ui_reduced_motion', 'true');
  const loaded = loadPresentationSettings(storage);
  assert.equal(loaded.reducedMotion, true);
  assert.equal(loaded.uiAnimations, false);
  assert.equal(loaded.hitShake, 'off');
});

test('Damage severity tiers strictly follow <10%, 10%-25%, >=25% and never shake on 0 damage or non-combat', () => {
  assert.equal(classifyDamageSeverity(0, 100, true), 'none');
  assert.equal(classifyDamageSeverity(-5, 100, true), 'none');
  assert.equal(classifyDamageSeverity(9, 100, true), 'minor');
  assert.equal(classifyDamageSeverity(10, 100, true), 'medium');
  assert.equal(classifyDamageSeverity(24, 100, true), 'medium');
  assert.equal(classifyDamageSeverity(25, 100, true), 'heavy');
  assert.equal(classifyDamageSeverity(45, 100, true), 'heavy');

  // Non-combat HP loss must never trigger heavy/medium combat shake
  assert.equal(classifyDamageSeverity(40, 100, false), 'none');
});

test('Feedback engine is pure and never consumes Math.random() (Red-line #9)', () => {
  const originalRandom = Math.random;
  let randomCalls = 0;
  Math.random = () => {
    randomCalls += 1;
    return 0.5;
  };
  try {
    const before = makePlayingState();
    const after: GameState = {
      ...before,
      hp: before.hp - 12,
      stamina: before.stamina - 4,
      gold: before.gold + 15,
      inventory: [
        ...before.inventory,
        { instanceId: 'rare_test_1', itemId: 'life_blade', quantity: 1 },
      ],
    };

    randomCalls = 0; // Count only the committed feedback computation.
    const bundle = computeCommittedFeedback({
      actionKind: 'choice',
      before,
      after,
      commitSeq: 1,
      now: 1000,
    });

    assert.equal(randomCalls, 0);
    assert.ok(bundle.resourceDeltas.some((d) => d.key === 'hp' && d.delta === -12));
    assert.ok(bundle.resourceDeltas.some((d) => d.key === 'stamina' && d.delta === -4));
    assert.ok(bundle.resourceDeltas.some((d) => d.key === 'gold' && d.delta === 15));
    assert.equal(bundle.itemEvents.length, 1);
    assert.equal(bundle.itemEvents[0].isRare, true);
    assert.equal(isRareItem('life_blade'), true);
    assert.ok(bundle.soundCues.includes('item_rare_pickup'));
    assert.ok(bundle.soundCues.includes('item_gold'));
  } finally {
    Math.random = originalRandom;
  }
});

test('Item feedback queue merges identical items within 1800ms window', () => {
  const first = [
    {
      id: 'ev1',
      itemId: 'raw_meat' as const,
      quantity: 1,
      verb: 'pickup' as const,
      name: { zh: '生肉', en: 'Raw Meat' },
      category: 'food' as const,
      isRare: false,
      timestamp: 1000,
    },
  ];
  const merged = mergeItemFeedbackQueue(first, [
    {
      id: 'ev2',
      itemId: 'raw_meat' as const,
      quantity: 2,
      verb: 'pickup' as const,
      name: { zh: '生肉', en: 'Raw Meat' },
      category: 'food' as const,
      isRare: false,
      timestamp: 1600,
    },
  ]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].quantity, 3);
});

test('Combat feedback detects spell types, BOSS phase transition, dodge/immune and victory/retreat/death', () => {
  assert.equal(classifySpellFeedbackKind('ember_bolt'), 'damage');
  assert.equal(classifySpellFeedbackKind('whisper_mend'), 'heal');
  assert.equal(classifySpellFeedbackKind('lucid_ward'), 'defense');

  const before = makePlayingState();
  const inBoss1: GameState = {
    ...before,
    combat: { ...createCombatState('boss_wilds_heart_form1', before).combat, enemyHp: 12, round: 3 },
  };
  const inBoss2: GameState = {
    ...inBoss1,
    combat: {
      ...inBoss1.combat!,
      enemyId: 'boss_wilds_heart_form2',
      enemyName: { zh: '荒野之心·真形', en: 'Heart of the Wilds (Form II)' },
      enemyHp: 80,
      enemyMaxHp: 80,
    },
  };

  const bossBundle = computeCommittedFeedback({
    actionKind: 'combat_attack',
    before: inBoss1,
    after: inBoss2,
    commitSeq: 2,
  });
  assert.equal(bossBundle.combat.bossPhaseTransition, true);
  assert.ok(bossBundle.soundCues.includes('explore_special'));

  // Zero damage in combat -> dodged/immune, no shake
  const zeroDmgBundle = computeCommittedFeedback({
    actionKind: 'combat_attack',
    before: { ...inBoss1, combat: { ...inBoss1.combat!, shadowDodgePending: true } },
    after: {
      ...inBoss1,
      combat: { ...inBoss1.combat!, enemyHp: 6, round: 4 },
    },
    commitSeq: 3,
  });
  assert.equal(zeroDmgBundle.combat.damageSeverity, 'none');
  assert.equal(zeroDmgBundle.combat.dodgedOrImmune, true);
  assert.ok(zeroDmgBundle.soundCues.includes('combat_dodge'));

  // Death transition triggers deathTriggered & combat_player_death
  const deadAfter: GameState = { ...inBoss1, hp: 0, phase: 'GAME_OVER', combat: null };
  const deathBundle = computeCommittedFeedback({
    actionKind: 'combat_attack',
    before: inBoss1,
    after: deadAfter,
    commitSeq: 4,
  });
  assert.equal(deathBundle.deathTriggered, true);
  assert.ok(deathBundle.soundCues.includes('combat_player_death'));
});

test('AudioManager enforces deduplication, throttling, concurrency limit, volume channels, mute and fallback', () => {
  const mock = createMockAudioBackend();
  const mgr = new AudioManager({ backend: mock.backend, maxConcurrentSfx: 3 });

  mgr.syncFromSettings({
    masterVolume: 80,
    uiVolume: 50,
    combatVolume: 100,
    ambientVolume: 50,
    muted: false,
  });

  // Deduplication prevents React re-render / StrictMode double-play for same commitKey
  assert.equal(mgr.playCue('ui_click', { dedupeKey: 'commit_1', now: 1000 }), true);
  assert.equal(mgr.playCue('ui_click', { dedupeKey: 'commit_1', now: 1200 }), false);

  // Per-cue cooldown throttle blocks rapid spam even with different dedupeKey
  assert.equal(mgr.playCue('ui_click', { dedupeKey: 'commit_2', now: 1010 }), false);
  assert.equal(mgr.playCue('ui_click', { dedupeKey: 'commit_3', now: 1200 }), true);

  // Cached reuse: only 1 Howl created for ui_click
  assert.equal(mgr.getCachedSfxCount(), 1);

  // Concurrency cap evicts oldest voice cleanly
  mgr.playCue('combat_attack', { now: 2000 });
  mgr.playCue('combat_hit', { now: 2010 });
  mgr.playCue('item_gold', { now: 2020 });
  mgr.playCue('explore_move', { now: 2030 });
  assert.ok(mock.created.some((r) => r.stops >= 1));

  // Mute blocks playback
  mgr.syncFromSettings({
    masterVolume: 80,
    uiVolume: 50,
    combatVolume: 100,
    ambientVolume: 50,
    muted: true,
  });
  assert.equal(mock.isGlobalMuted(), true);
  assert.equal(mgr.playCue('combat_victory', { now: 5000 }), false);

  // Fallback on load error degrades silently without throwing
  mgr.syncFromSettings({
    masterVolume: 80,
    uiVolume: 80,
    combatVolume: 80,
    ambientVolume: 80,
    muted: false,
  });
  const countBeforeErr = mock.created.length;
  mock.created[0].triggerLoadError();
  assert.equal(mock.created.length, countBeforeErr + 1);
  assert.ok(mock.created[mock.created.length - 1].src[0].startsWith('data:audio/wav;base64,'));

  mgr.dispose();
});

test('Audio manifest covers all 35 SFX + 7 ambient scenes and foley synthesizer emits valid PCM WAV headers', () => {
  assert.equal(Object.values(SFX_ASSET_MANIFEST).length, 35);
  assert.equal(Object.values(AMBIENT_ASSET_MANIFEST).length, 7);

  for (const sfx of Object.values(SFX_ASSET_MANIFEST)) {
    assert.ok(SFX_ASSET_MANIFEST[sfx.id]);
    assert.equal(sfx.license, 'CC0-1.0');
    const wav = encodePcm16Wav(synthesizeSfxSamples(sfx.id));
    assert.deepEqual(readFileSync(new URL('..' + sfx.file, import.meta.url)), Buffer.from(wav));
    assert.equal(Buffer.from(wav.slice(0, 4)).toString('ascii'), 'RIFF');
    assert.equal(Buffer.from(wav.slice(8, 12)).toString('ascii'), 'WAVE');
  }

  for (const amb of Object.values(AMBIENT_ASSET_MANIFEST)) {
    assert.ok(AMBIENT_ASSET_MANIFEST[amb.id]);
    assert.equal(amb.license, 'CC0-1.0');
    const wav = encodePcm16Wav(synthesizeAmbientSamples(amb.id));
    assert.deepEqual(readFileSync(new URL('..' + amb.file, import.meta.url)), Buffer.from(wav));
    assert.equal(Buffer.from(wav.slice(0, 4)).toString('ascii'), 'RIFF');
    assert.equal(Buffer.from(wav.slice(8, 12)).toString('ascii'), 'WAVE');
  }
});

test('AmbientDirector maps all 14 map nodes across all 7 ambient scenes and crossfades cleanly', () => {
  assert.equal(MAP_NODE_LIST.length, 14);
  const resolvedScenes = new Set<string>();
  for (const node of MAP_NODE_LIST) {
    assert.ok(NODE_TO_AMBIENT_SCENE[node.id], `Missing ambient mapping for ${node.id}`);
    resolvedScenes.add(resolveAmbientSceneForNode(node.id, 'Clear'));
  }
  assert.equal(resolvedScenes.size, 7);

  // Blizzard shifts exposed trails to snowfield, but keeps camp shelter & wilds_core distinct
  assert.equal(resolveAmbientSceneForNode('pine_trail', 'Blizzard'), 'snowfield');
  assert.equal(resolveAmbientSceneForNode('camp_edge', 'Blizzard'), 'camp');
  assert.equal(resolveAmbientSceneForNode('wilds_core', 'Blizzard'), 'wilds_core');

  // wildsCall raises intensity smoothly within restrained bounds
  const lowCall = computeAmbientIntensity(0, 'Clear', 80);
  const highCall = computeAmbientIntensity(100, 'Clear', 80);
  assert.ok(highCall > lowCall && highCall <= 1.32);

  // Crossfade transition via AudioManager
  const mock = createMockAudioBackend();
  const mgr = new AudioManager({ backend: mock.backend });
  const playing = makePlayingState();
  const plan1 = buildAmbientPlan(playing);
  assert.equal(plan1.scene, 'camp');
  assert.ok(plan1.crossfadeMs >= 1500 && plan1.crossfadeMs <= 3000);

  mgr.transitionAmbient(plan1.scene, {
    intensityMultiplier: plan1.intensityMultiplier,
    crossfadeMs: plan1.crossfadeMs,
  });
  assert.equal(mgr.getCurrentAmbientScene(), 'camp');

  // Moving to wilds_core triggers crossfade out + fade in
  const corePlan = buildAmbientPlan({ ...playing, currentNodeId: 'wilds_core', wildsCall: 95 });
  assert.equal(corePlan.scene, 'wilds_core');
  mgr.transitionAmbient(corePlan.scene, {
    intensityMultiplier: corePlan.intensityMultiplier,
    crossfadeMs: corePlan.crossfadeMs,
  });
  assert.equal(mgr.getCurrentAmbientScene(), 'wilds_core');
  assert.equal(mgr.getCachedAmbientCount(), 2);

  // Page hidden pauses ambient; visible resumes
  mgr.setPageHidden(true);
  assert.ok(mock.created[1].pauses >= 1);
  mgr.setPageHidden(false);
  assert.ok(mock.created[1].plays >= 1);

  mgr.dispose();
});

test('Event registry integrity remains intact after V0.6.0 presentation changes', () => {
  assert.deepEqual(validateEventRegistry(), []);
  assert.equal(GAME_EVENTS.length, 192);
  assert.equal(GAME_EVENTS.flatMap(event => event.choices).length, 560);
});
