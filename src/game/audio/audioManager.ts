/**
 * Unified AudioManager (V0.6.0)
 *
 * Core playback powered by Howler.js (`howler`) with:
 * - On-demand asset caching (never re-instantiates on tab/page switches)
 * - Independent volume channels: master, ui, combat, ambient (0-100)
 * - Mute & volume sync with independent PresentationSettings
 * - High-frequency per-cue throttling & max concurrent voice cap
 * - Event deduplication (prevents React re-render / StrictMode double-play)
 * - Browser first-user-interaction unlock
 * - Page visibility fade-out / pause on hidden & smooth resume on visible
 * - Silent degradation + procedural natural-foley WAV fallback if a local file fails
 */

import {
  AMBIENT_ASSET_MANIFEST,
  SFX_ASSET_MANIFEST,
  type AmbientSceneId,
  type AudioChannel,
} from '../../assets/audio/manifest.ts';
import type { SoundCueId } from '../feedbackEngine.ts';
import { clampVolume, type PresentationSettings } from '../presentationSettings.ts';
import {
  encodePcm16Wav,
  synthesizeAmbientSamples,
  synthesizeSfxSamples,
  wavBytesToDataUri,
} from './naturalFoleySynth.ts';

export interface HowlInstanceLike {
  play(): number;
  stop(id?: number): void;
  pause(id?: number): void;
  volume(vol?: number, id?: number): number;
  fade(from: number, to: number, duration: number, id?: number): void;
  playing(id?: number): boolean;
  unload(): void;
}

export interface AudioBackend {
  createHowl(options: {
    src: string[];
    loop?: boolean;
    volume: number;
    preload?: boolean;
    onloaderror?: () => void;
    onplayerror?: () => void;
    onend?: (id: number) => void;
  }): HowlInstanceLike;
  setGlobalMute(muted: boolean): void;
  unlock(): void;
}

export interface AudioVolumes {
  master: number; // 0-100
  ui: number; // 0-100
  combat: number; // 0-100
  ambient: number; // 0-100
  muted: boolean;
}

interface HowlerModuleLike {
  Howl: new (opts: Record<string, unknown>) => HowlInstanceLike;
  Howler: {
    mute(muted: boolean): void;
    ctx?: { state?: string; resume?: () => Promise<void> } | null;
  };
}

class HowlerAudioBackend implements AudioBackend {
  private mod: HowlerModuleLike | null = null;
  private loadingPromise: Promise<HowlerModuleLike | null> | null = null;

  public async ensureLoaded(): Promise<HowlerModuleLike | null> {
    if (this.mod) return this.mod;
    if (typeof window === 'undefined') return null;
    if (!this.loadingPromise) {
      this.loadingPromise = import('howler')
        .then((m) => {
          this.mod = m as unknown as HowlerModuleLike;
          return this.mod;
        })
        .catch(() => null);
    }
    return this.loadingPromise;
  }

  public isReady(): boolean {
    return this.mod !== null;
  }

  public createHowl(options: {
    src: string[];
    loop?: boolean;
    volume: number;
    preload?: boolean;
    onloaderror?: () => void;
    onplayerror?: () => void;
    onend?: (id: number) => void;
  }): HowlInstanceLike {
    if (!this.mod) {
      return createNoopHowl(options.volume);
    }
    return new this.mod.Howl({
      src: options.src,
      loop: Boolean(options.loop),
      volume: options.volume,
      preload: options.preload ?? true,
      html5: false,
      onloaderror: () => options.onloaderror?.(),
      onplayerror: () => options.onplayerror?.(),
      onend: (id: number) => options.onend?.(id),
    });
  }

  public setGlobalMute(muted: boolean): void {
    try {
      this.mod?.Howler.mute(muted);
    } catch {
      // Silent degradation
    }
  }

  public unlock(): void {
    try {
      const ctx = this.mod?.Howler.ctx;
      if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        void ctx.resume().catch(() => {});
      }
    } catch {
      // Silent degradation
    }
  }
}

function createNoopHowl(initialVolume = 0): HowlInstanceLike {
  let vol = initialVolume;
  let isPlaying = false;
  return {
    play: () => {
      isPlaying = true;
      return 1;
    },
    stop: () => {
      isPlaying = false;
    },
    pause: () => {
      isPlaying = false;
    },
    volume: (next?: number) => {
      if (typeof next === 'number') vol = next;
      return vol;
    },
    fade: (_from, to) => {
      vol = to;
    },
    playing: () => isPlaying,
    unload: () => {
      isPlaying = false;
    },
  };
}

export class AudioManager {
  private backend: AudioBackend | null;
  private howlerBackend: HowlerAudioBackend | null;
  private sfxCache = new Map<SoundCueId, HowlInstanceLike>();
  private sfxFallbackUsed = new Set<SoundCueId>();
  private ambientCache = new Map<AmbientSceneId, HowlInstanceLike>();
  private ambientFallbackUsed = new Set<AmbientSceneId>();

  private volumes: AudioVolumes = {
    master: 75,
    ui: 80,
    combat: 85,
    ambient: 55,
    muted: false,
  };

  private unlocked = false;
  private pageHidden = false;
  private listenersAttached = false;
  private lastPlayedAt = new Map<SoundCueId, number>();
  private seenEventKeys = new Map<string, number>();
  private activeSfxVoices: Array<{ cue: SoundCueId; voiceId: number; startedAt: number }> = [];
  private readonly maxConcurrentSfx: number;

  // Ambient crossfade state (Moodist-inspired smooth layer mixer)
  private currentAmbientScene: AmbientSceneId | null = null;
  private currentAmbientMultiplier = 1;
  private currentAmbientVoiceId: number | null = null;
  private pauseTimer?: ReturnType<typeof setTimeout>;
  private fadingOut = new Map<HowlInstanceLike, ReturnType<typeof setTimeout>>();

  constructor(options?: { backend?: AudioBackend; maxConcurrentSfx?: number }) {
    this.maxConcurrentSfx = options?.maxConcurrentSfx ?? 6;
    if (options?.backend) {
      this.backend = options.backend;
      this.howlerBackend = null;
      this.unlocked = true;
    } else {
      this.howlerBackend = new HowlerAudioBackend();
      this.backend = this.howlerBackend;
    }
  }

  public attachBrowserLifecycle(): void {
    if (this.listenersAttached || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    this.listenersAttached = true;
    this.pageHidden = document.hidden;
    // Fetch the module early, leaving context activation to a user gesture.
    void this.howlerBackend?.ensureLoaded();

    const handleUnlock = () => {
      this.unlock();
    };
    window.addEventListener('pointerdown', handleUnlock, { passive: true, once: true });
    window.addEventListener('keydown', handleUnlock, { passive: true, once: true });
    window.addEventListener('touchstart', handleUnlock, { passive: true, once: true });

    document.addEventListener('visibilitychange', () => {
      this.setPageHidden(document.hidden);
    });
  }

  public unlock(): void {
    if (this.unlocked) {
      this.backend?.unlock();
      return;
    }
    this.unlocked = true;
    if (this.howlerBackend) {
      void this.howlerBackend.ensureLoaded().then(() => {
        this.howlerBackend?.unlock();
        this.howlerBackend?.setGlobalMute(this.volumes.muted);
        if (this.currentAmbientScene && !this.pageHidden && this.currentAmbientVoiceId === null) {
          this.ensureAmbientPlaying(this.currentAmbientScene, this.currentAmbientMultiplier, 1200);
        }
      }).catch(() => {});
    } else {
      this.backend?.unlock();
    }
  }

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  public syncFromSettings(settings: Pick<PresentationSettings, 'masterVolume' | 'uiVolume' | 'combatVolume' | 'ambientVolume' | 'muted'>): void {
    this.volumes = {
      master: clampVolume(settings.masterVolume, 75),
      ui: clampVolume(settings.uiVolume, 80),
      combat: clampVolume(settings.combatVolume, 85),
      ambient: clampVolume(settings.ambientVolume, 55),
      muted: Boolean(settings.muted),
    };
    this.backend?.setGlobalMute(this.volumes.muted);
    for (const {cue, voiceId} of this.activeSfxVoices) {
      const entry = SFX_ASSET_MANIFEST[cue];
      this.sfxCache.get(cue)?.volume(this.computeEffectiveVolume(entry.channel, entry.baseGain), voiceId);
    }
    this.refreshAmbientVolume();
  }

  public getVolumes(): AudioVolumes {
    return { ...this.volumes };
  }

  public computeEffectiveVolume(channel: AudioChannel, baseGain = 1): number {
    if (this.volumes.muted || this.pageHidden) return 0;
    const masterScale = this.volumes.master / 100;
    const channelVal =
      channel === 'ui'
        ? this.volumes.ui
        : channel === 'combat'
          ? this.volumes.combat
          : this.volumes.ambient;
    return Math.max(0, Math.min(1, masterScale * (channelVal / 100) * baseGain));
  }

  public setPageHidden(hidden: boolean): void {
    if (this.pageHidden === hidden) return;
    this.pageHidden = hidden;
    clearTimeout(this.pauseTimer);
    const scene = this.currentAmbientScene;
    if (!scene || !this.unlocked) return;
    try {
      if (!hidden) {
        this.ensureAmbientPlaying(scene, this.currentAmbientMultiplier, 650);
        return;
      }
      for (const [old, timer] of this.fadingOut) {
        clearTimeout(timer);
        old.stop();
      }
      this.fadingOut.clear();
      const howl = this.ambientCache.get(scene);
      if (!howl?.playing()) return;
      howl.fade(howl.volume(), 0, 300);
      const pause = () => {
        if (this.pageHidden && this.currentAmbientScene === scene) howl.pause();
      };
      if (typeof window === 'undefined') pause();
      else this.pauseTimer = setTimeout(pause, 310);
    } catch {
      // The game remains usable without audio.
    }
  }

  private pruneDedupeKeys(now: number): void {
    if (this.seenEventKeys.size < 64) return;
    for (const [k, ts] of this.seenEventKeys.entries()) {
      if (now - ts > 10_000) this.seenEventKeys.delete(k);
    }
  }

  private getOrCreateSfxHowl(cue: SoundCueId, forceFallback = false): HowlInstanceLike | null {
    if (!forceFallback && this.sfxCache.has(cue)) {
      return this.sfxCache.get(cue)!;
    }
    if (!this.backend) return null;
    if (this.howlerBackend && !this.howlerBackend.isReady()) {
      void this.howlerBackend.ensureLoaded();
      return null;
    }

    const entry = SFX_ASSET_MANIFEST[cue];
    if (!entry) return null;

    const src = forceFallback
      ? [wavBytesToDataUri(encodePcm16Wav(synthesizeSfxSamples(cue)))]
      : [entry.file];

    const howl = this.backend.createHowl({
      src,
      loop: false,
      volume: this.computeEffectiveVolume(entry.channel, entry.baseGain),
      preload: true,
      onloaderror: () => {
        if (!forceFallback && !this.sfxFallbackUsed.has(cue)) {
          this.sfxFallbackUsed.add(cue);
          const fallbackHowl = this.getOrCreateSfxHowl(cue, true);
          if (fallbackHowl) {
            this.sfxCache.set(cue, fallbackHowl);
          }
        }
      },
      onend: (voiceId) => {
        this.activeSfxVoices = this.activeSfxVoices.filter((v) => v.voiceId !== voiceId);
      },
    });

    this.sfxCache.set(cue, howl);
    return howl;
  }

  /**
   * Plays a sound cue with deduplication, per-cue cooldown throttling,
   * and max concurrent playback protection. Returns true if played.
   */
  public playCue(
    cue: SoundCueId,
    options?: { dedupeKey?: string; now?: number }
  ): boolean {
    try {
      const entry = SFX_ASSET_MANIFEST[cue];
      if (!entry) return false;

      const vol = this.computeEffectiveVolume(entry.channel, entry.baseGain);
      if (vol <= 0 || this.pageHidden) return false;

      const now = options?.now ?? Date.now();

      // A cold chunk may still be in flight on the first click.
      if (this.howlerBackend && !this.howlerBackend.isReady()) {
        void this.howlerBackend.ensureLoaded().then(mod => {
          if (mod && Date.now() - now < 500) this.playCue(cue, options);
        });
        return false;
      }

      // 1. Event deduplication (e.g. same commitKey:cueId)
      if (options?.dedupeKey) {
        this.pruneDedupeKeys(now);
        const fullKey = `${options.dedupeKey}:${cue}`;
        if (this.seenEventKeys.has(fullKey)) {
          return false;
        }
        this.seenEventKeys.set(fullKey, now);
      }

      // 2. High-frequency per-cue throttle
      const prevTs = this.lastPlayedAt.get(cue) ?? -Infinity;
      if (now - prevTs < entry.cooldownMs) {
        return false;
      }

      // 3. Max concurrent voice limit (evict oldest voice cleanly)
      this.activeSfxVoices = this.activeSfxVoices.filter((v) => now - v.startedAt < 1200);
      if (this.activeSfxVoices.length >= this.maxConcurrentSfx) {
        const oldest = this.activeSfxVoices.shift();
        if (oldest) {
          this.sfxCache.get(oldest.cue)?.stop(oldest.voiceId);
        }
      }

      const howl = this.getOrCreateSfxHowl(cue);
      if (!howl) return false;

      howl.volume(vol);
      const voiceId = howl.play();
      this.lastPlayedAt.set(cue, now);
      this.activeSfxVoices.push({ cue, voiceId, startedAt: now });
      return true;
    } catch {
      return false;
    }
  }

  // --- Ambient Crossfade Mixer (Batch 4 ready) ---

  private getTargetAmbientVolume(): number {
    if (!this.currentAmbientScene) return 0;
    const entry = AMBIENT_ASSET_MANIFEST[this.currentAmbientScene];
    if (!entry) return 0;
    return this.computeEffectiveVolume('ambient', entry.baseGain * this.currentAmbientMultiplier);
  }

  private refreshAmbientVolume(): void {
    if (!this.currentAmbientScene) return;
    const howl = this.ambientCache.get(this.currentAmbientScene);
    if (!howl) {
      if (this.unlocked && !this.pageHidden) this.ensureAmbientPlaying(this.currentAmbientScene, this.currentAmbientMultiplier, 650);
      return;
    }
    const target = this.getTargetAmbientVolume();
    try {
      if (target <= 0) {
        howl.volume(0);
      } else {
        if (!this.pageHidden && this.unlocked && !howl.playing(this.currentAmbientVoiceId ?? undefined)) {
          this.currentAmbientVoiceId = howl.play();
        }
        howl.volume(target);
      }
    } catch {
      // Silent degradation
    }
  }

  private getOrCreateAmbientHowl(scene: AmbientSceneId, forceFallback = false): HowlInstanceLike | null {
    if (!forceFallback && this.ambientCache.has(scene)) {
      return this.ambientCache.get(scene)!;
    }
    if (!this.backend) return null;
    if (this.howlerBackend && !this.howlerBackend.isReady()) {
      void this.howlerBackend.ensureLoaded();
      return null;
    }
    const entry = AMBIENT_ASSET_MANIFEST[scene];
    if (!entry) return null;

    const src = forceFallback
      ? [wavBytesToDataUri(encodePcm16Wav(synthesizeAmbientSamples(scene)))]
      : [entry.file];

    const howl = this.backend.createHowl({
      src,
      loop: true,
      volume: 0,
      preload: true,
      onloaderror: () => {
        if (!forceFallback && !this.ambientFallbackUsed.has(scene)) {
          this.ambientFallbackUsed.add(scene);
          const fallbackHowl = this.getOrCreateAmbientHowl(scene, true);
          if (fallbackHowl) {
            this.ambientCache.set(scene, fallbackHowl);
            if (this.currentAmbientScene === scene && this.unlocked && !this.pageHidden) {
              const target = this.getTargetAmbientVolume();
              this.currentAmbientVoiceId = fallbackHowl.play();
              fallbackHowl.fade(0, target, 1800);
            }
          }
        }
      },
    });
    this.ambientCache.set(scene, howl);
    return howl;
  }

  private ensureAmbientPlaying(scene: AmbientSceneId, intensityMultiplier: number, fadeMs: number): void {
    const nextHowl = this.getOrCreateAmbientHowl(scene);
    if (!nextHowl) return;
    this.currentAmbientMultiplier = Math.max(0.5, Math.min(1.4, intensityMultiplier));
    const target = this.getTargetAmbientVolume();
    if (target <= 0 || this.pageHidden) return;
    // One loop per Howl. A rapid A → B → A reuses A and cancels its pending stop.
    clearTimeout(this.fadingOut.get(nextHowl));
    this.fadingOut.delete(nextHowl);
    if (!nextHowl.playing()) {
      this.currentAmbientVoiceId = nextHowl.play();
    }
    nextHowl.fade(nextHowl.volume(), target, fadeMs);
  }

  /**
   * Crossfades ambient soundscape between scenes over 1500–3000ms (default 2000ms).
   */
  public transitionAmbient(
    scene: AmbientSceneId | null,
    options?: { intensityMultiplier?: number; crossfadeMs?: number }
  ): void {
    try {
      const fadeMs = Math.max(1500, Math.min(3000, options?.crossfadeMs ?? 2000));
      const multiplier = Math.max(0.5, Math.min(1.4, options?.intensityMultiplier ?? 1));

      if (scene === this.currentAmbientScene) {
        if (scene && Math.abs(multiplier - this.currentAmbientMultiplier) > 0.04) {
          this.currentAmbientMultiplier = multiplier;
          const active = this.ambientCache.get(scene);
          if (active && active.playing(this.currentAmbientVoiceId ?? undefined)) {
            active.fade(active.volume(), this.getTargetAmbientVolume(), 1200);
          }
        }
        return;
      }

      // Fade out previous ambient scene
      if (this.currentAmbientScene) {
        const prevScene = this.currentAmbientScene;
        const prevHowl = this.ambientCache.get(prevScene);
        if (prevHowl && this.pageHidden) {
          prevHowl.stop();
        } else if (prevHowl?.playing()) {
          prevHowl.fade(prevHowl.volume(), 0, fadeMs);
          if (typeof window !== 'undefined') {
            this.fadingOut.set(prevHowl, setTimeout(() => {
              this.fadingOut.delete(prevHowl);
              if (this.currentAmbientScene !== prevScene) prevHowl.stop();
            }, fadeMs + 80));
          } else {
            prevHowl.stop();
          }
        }
      }

      this.currentAmbientScene = scene;
      this.currentAmbientMultiplier = multiplier;
      this.currentAmbientVoiceId = null;

      if (!scene || !this.unlocked || this.pageHidden) return;
      this.ensureAmbientPlaying(scene, multiplier, fadeMs);
    } catch {
      // Silent degradation
    }
  }

  public getCurrentAmbientScene(): AmbientSceneId | null {
    return this.currentAmbientScene;
  }

  public getCachedSfxCount(): number {
    return this.sfxCache.size;
  }

  public getCachedAmbientCount(): number {
    return this.ambientCache.size;
  }

  public dispose(): void {
    clearTimeout(this.pauseTimer);
    for (const timer of this.fadingOut.values()) clearTimeout(timer);
    this.fadingOut.clear();
    for (const howl of this.sfxCache.values()) howl.unload();
    for (const howl of this.ambientCache.values()) howl.unload();
    this.sfxCache.clear();
    this.ambientCache.clear();
    this.activeSfxVoices = [];
    this.currentAmbientScene = null;
    this.currentAmbientVoiceId = null;
  }
}

export const audioManager = new AudioManager();
