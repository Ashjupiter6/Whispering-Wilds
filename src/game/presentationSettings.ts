/**
 * Independent Presentation & Immersion Settings (V0.6.0)
 *
 * Stored in a dedicated localStorage key, completely isolated from
 * GameState, WorldHistory, and V2 save envelopes.
 * Never lost on restart, death, reincarnation, or world reset.
 */

export const PRESENTATION_SETTINGS_KEY = 'whispering_wilds_presentation_v060';
export const LEGACY_REDUCED_MOTION_KEY = 'ww_ui_reduced_motion';

export type HitShakeLevel = 'off' | 'light' | 'standard';

export interface PresentationSettings {
  // Visual settings
  showArtwork: boolean;
  uiAnimations: boolean;
  hitShake: HitShakeLevel;
  resourceFeedback: boolean;
  itemNotifications: boolean;
  reducedMotion: boolean;
  textOnlyMode: boolean;

  // Audio settings (0-100 continuous)
  masterVolume: number;
  uiVolume: number;
  combatVolume: number;
  ambientVolume: number;
  muted: boolean;
}

export function clampVolume(value: number, fallback = 75): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function detectSystemReducedMotion(): boolean {
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function createDefaultPresentationSettings(
  systemReducedMotion = detectSystemReducedMotion()
): PresentationSettings {
  return {
    showArtwork: true,
    uiAnimations: !systemReducedMotion,
    hitShake: systemReducedMotion ? 'off' : 'standard',
    resourceFeedback: true,
    itemNotifications: true,
    reducedMotion: systemReducedMotion,
    textOnlyMode: false,

    masterVolume: 75,
    uiVolume: 80,
    combatVolume: 85,
    ambientVolume: 55,
    muted: false,
  };
}

export const DEFAULT_PRESENTATION_SETTINGS = Object.freeze(createDefaultPresentationSettings(false));

function normalizeHitShake(value: unknown, fallback: HitShakeLevel): HitShakeLevel {
  if (value === 'off' || value === 'light' || value === 'standard') return value;
  return fallback;
}

export function normalizePresentationSettings(
  raw: unknown,
  systemReducedMotion = detectSystemReducedMotion()
): PresentationSettings {
  const defaults = createDefaultPresentationSettings(systemReducedMotion);
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;

  return {
    showArtwork: typeof obj.showArtwork === 'boolean' ? obj.showArtwork : defaults.showArtwork,
    uiAnimations: typeof obj.uiAnimations === 'boolean' ? obj.uiAnimations : defaults.uiAnimations,
    hitShake: normalizeHitShake(obj.hitShake, defaults.hitShake),
    resourceFeedback:
      typeof obj.resourceFeedback === 'boolean' ? obj.resourceFeedback : defaults.resourceFeedback,
    itemNotifications:
      typeof obj.itemNotifications === 'boolean'
        ? obj.itemNotifications
        : defaults.itemNotifications,
    reducedMotion:
      typeof obj.reducedMotion === 'boolean' ? obj.reducedMotion : defaults.reducedMotion,
    textOnlyMode: typeof obj.textOnlyMode === 'boolean' ? obj.textOnlyMode : defaults.textOnlyMode,

    masterVolume: clampVolume(obj.masterVolume as number, defaults.masterVolume),
    uiVolume: clampVolume(obj.uiVolume as number, defaults.uiVolume),
    combatVolume: clampVolume(obj.combatVolume as number, defaults.combatVolume),
    ambientVolume: clampVolume(obj.ambientVolume as number, defaults.ambientVolume),
    muted: typeof obj.muted === 'boolean' ? obj.muted : defaults.muted,
  };
}

export interface KeyValueStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getSafeStorage(storage?: KeyValueStorageLike | null): KeyValueStorageLike | null {
  if (storage !== undefined) return storage;
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadPresentationSettings(
  storage?: KeyValueStorageLike | null,
  systemReducedMotion = detectSystemReducedMotion()
): PresentationSettings {
  const store = getSafeStorage(storage);
  if (!store) return createDefaultPresentationSettings(systemReducedMotion);

  try {
    const saved = store.getItem(PRESENTATION_SETTINGS_KEY);
    if (saved) {
      return normalizePresentationSettings(JSON.parse(saved), systemReducedMotion);
    }
    // Migrate legacy V0.5.0 reduced-motion preference if present
    const legacyReduced = store.getItem(LEGACY_REDUCED_MOTION_KEY);
    if (legacyReduced === 'true' || legacyReduced === 'false') {
      const reduced = legacyReduced === 'true';
      return {
        ...createDefaultPresentationSettings(systemReducedMotion),
        reducedMotion: reduced,
        uiAnimations: !reduced,
        hitShake: reduced ? 'off' : 'standard',
      };
    }
  } catch {
    // Graceful degradation on corrupt or restricted storage
  }
  return createDefaultPresentationSettings(systemReducedMotion);
}

export function savePresentationSettings(
  settings: PresentationSettings,
  storage?: KeyValueStorageLike | null
): boolean {
  const store = getSafeStorage(storage);
  if (!store) return false;
  try {
    store.setItem(PRESENTATION_SETTINGS_KEY, JSON.stringify(settings));
    // Keep legacy key in sync for older readers / CSS checks
    store.setItem(LEGACY_REDUCED_MOTION_KEY, settings.reducedMotion ? 'true' : 'false');
    return true;
  } catch {
    return false;
  }
}

/**
 * Effective visual flags derived from settings + system preference.
 */
export function resolveEffectiveVisuals(settings: PresentationSettings, systemPrefersReducedMotion = detectSystemReducedMotion()) {
  const effectiveReducedMotion = settings.reducedMotion || systemPrefersReducedMotion;
  const animationsEnabled = settings.uiAnimations && !effectiveReducedMotion;
  const artworkVisible = settings.showArtwork && !settings.textOnlyMode;
  const effectiveHitShake: HitShakeLevel = animationsEnabled ? settings.hitShake : 'off';

  return {
    systemPrefersReducedMotion,
    effectiveReducedMotion,
    animationsEnabled,
    artworkVisible,
    effectiveHitShake,
    resourceFeedbackEnabled: settings.resourceFeedback,
    itemNotificationsEnabled: settings.itemNotifications,
  };
}
