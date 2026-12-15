// Gentle procedural Web Audio API sound effects (parchment clicks, warm chimes, damage thuds)

class WildsAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    endFreq?: number
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick(): void {
    this.playTone(340, 0.055, 'triangle', 0.05, 0, 210);
  }

  public playStep(): void {
    this.playTone(260, 0.08, 'triangle', 0.055, 0, 195);
    this.playTone(390, 0.11, 'sine', 0.04, 0.045, 440);
  }

  public playCraft(): void {
    this.playTone(440, 0.12, 'triangle', 0.06, 0);
    this.playTone(587.33, 0.14, 'sine', 0.065, 0.07);
    this.playTone(880, 0.22, 'sine', 0.05, 0.14);
  }

  public playHeal(): void {
    this.playTone(392, 0.14, 'sine', 0.05, 0);
    this.playTone(523.25, 0.18, 'sine', 0.055, 0.08);
  }

  public playDamage(): void {
    this.playTone(135, 0.18, 'sawtooth', 0.06, 0, 68);
    this.playTone(95, 0.22, 'triangle', 0.07, 0.03, 52);
  }

  public playMemoryEcho(): void {
    this.playTone(523.25, 0.24, 'sine', 0.055, 0);
    this.playTone(659.25, 0.28, 'sine', 0.05, 0.09);
    this.playTone(783.99, 0.36, 'triangle', 0.045, 0.18);
  }

  public playVictory(): void {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.35, 'triangle', 0.065, idx * 0.1);
    });
  }

  public playGameOver(): void {
    const notes = [293.66, 261.63, 220, 174.61];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.32, 'sine', 0.06, idx * 0.13);
    });
  }
}

export const wildsAudio = new WildsAudioEngine();
