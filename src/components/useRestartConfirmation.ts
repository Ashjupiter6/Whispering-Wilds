import { useEffect, useState } from 'react';
import type { StorageSnapshot } from '../game/storage.ts';

/** An acknowledgement only covers the snapshot and origin the player actually saw. */
export function useRestartConfirmation(snapshot: StorageSnapshot, restart: () => void, origin?: string) {
  const [target, setTarget] = useState<{ snapshot: StorageSnapshot; origin?: string } | null>(null);
  const confirming = target?.snapshot === snapshot && target.origin === origin;
  useEffect(() => {
    if (!target) return;
    if (!confirming) {
      setTarget(null);
      return;
    }
    const timer = window.setTimeout(() => setTarget(null), 3500);
    return () => window.clearTimeout(timer);
  }, [target, confirming]);
  function click() {
    if (!confirming) {
      setTarget({ snapshot, origin });
      return;
    }
    setTarget(null);
    restart();
  }
  return [confirming, click] as const;
}
