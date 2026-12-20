// Backwards-compatible audio facade delegating to the unified V0.6.0 Howler AudioManager.
import { audioManager } from './audio/audioManager.ts';

class WildsAudioFacade {
  private enabled = true;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    const vols = audioManager.getVolumes();
    audioManager.syncFromSettings({
      masterVolume: vols.master,
      uiVolume: vols.ui,
      combatVolume: vols.combat,
      ambientVolume: vols.ambient,
      muted: !enabled,
    });
  }

  public isEnabled(): boolean {
    return this.enabled && !audioManager.getVolumes().muted;
  }

  public playClick(): void {
    audioManager.playCue('ui_click');
  }

  public playStep(): void {
    audioManager.playCue('explore_move');
  }

  public playCraft(): void {
    audioManager.playCue('item_craft');
  }

  public playHeal(): void {
    audioManager.playCue('combat_heal');
  }

  public playDamage(): void {
    audioManager.playCue('combat_hit');
  }

  public playMemoryEcho(): void {
    audioManager.playCue('explore_special');
  }

  public playVictory(): void {
    audioManager.playCue('combat_victory');
  }

  public playGameOver(): void {
    audioManager.playCue('combat_player_death');
  }
}

export const wildsAudio = new WildsAudioFacade();
export { audioManager };
