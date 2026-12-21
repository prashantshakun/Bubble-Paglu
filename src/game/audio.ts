import type { AudioSettings } from './types';

/**
 * Procedural Web Audio API synthesizer for zero-dependency game sound effects,
 * escalating harmonic combos, optional ambient chord loop, and haptics.
 */
class BubbleAudioEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private settings: AudioSettings = {
    sfxEnabled: true,
    sfxVolume: 0.72,
    musicEnabled: false,
    musicVolume: 0.3,
    vibrationEnabled: true,
  };
  private musicStep = 0;

  public configure(settings: AudioSettings): void {
    const prevMusic = this.settings.musicEnabled;
    this.settings = { ...settings };
    if (this.settings.musicEnabled && !prevMusic) {
      this.startMusicLoop();
    } else if (!this.settings.musicEnabled && prevMusic) {
      this.stopMusicLoop();
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.settings.musicEnabled && this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  private getGain(multiplier = 1): number {
    return Math.max(0, Math.min(1, this.settings.sfxVolume * multiplier));
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volumeMul = 0.25,
    delay = 0
  ): void {
    if (!this.settings.sfxEnabled || !this.ctx) return;
    try {
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      const peak = this.getGain(volumeMul);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  public playShoot(): void {
    this.unlock();
    this.playTone(280, 520, 0.095, 'sine', 0.2);
    this.vibrate(8);
  }

  public playBounce(): void {
    this.playTone(420, 310, 0.05, 'triangle', 0.14);
  }

  public playSnap(): void {
    this.playTone(190, 120, 0.065, 'sine', 0.16);
  }

  public playPop(combo = 1, count = 3): void {
    const scale = [392, 440, 493.88, 587.33, 659.25, 783.99, 880, 987.77];
    const baseIdx = Math.min(scale.length - 1, Math.max(0, combo - 1));
    const notes = Math.min(5, Math.max(2, count));
    for (let i = 0; i < notes; i++) {
      const f = scale[Math.min(scale.length - 1, baseIdx + (i % 3))] * (1 + i * 0.04);
      this.playTone(f, f * 1.18, 0.11, 'sine', 0.2, i * 0.032);
    }
    this.vibrate(combo >= 2 ? [14, 22, 16] : 14);
  }

  public playDrop(count: number): void {
    const n = Math.min(6, Math.max(1, count));
    for (let i = 0; i < n; i++) {
      this.playTone(540 + i * 70, 220, 0.14, 'triangle', 0.13, i * 0.045);
    }
  }

  public playBooster(): void {
    this.unlock();
    this.playTone(240, 920, 0.22, 'sawtooth', 0.14);
    this.playTone(520, 1180, 0.24, 'triangle', 0.18, 0.05);
    this.vibrate([20, 20, 30]);
  }

  public playButton(): void {
    this.unlock();
    this.playTone(520, 620, 0.045, 'sine', 0.1);
  }

  public playVictory(): void {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.playTone(f, f, 0.28, 'triangle', 0.22, idx * 0.1);
    });
    this.vibrate([25, 40, 25, 40, 50]);
  }

  public playDefeat(): void {
    this.unlock();
    const notes = [330, 293.66, 261.63, 196];
    notes.forEach((f, idx) => {
      this.playTone(f, f * 0.94, 0.26, 'sine', 0.18, idx * 0.11);
    });
    this.vibrate([45, 35, 60]);
  }

  public playSwap(): void {
    this.unlock();
    this.playTone(340, 480, 0.07, 'sine', 0.13);
  }

  public vibrate(pattern: number | number[]): void {
    if (!this.settings.vibrationEnabled || typeof navigator === 'undefined') return;
    if (typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore on unsupported devices
      }
    }
  }

  private startMusicLoop(): void {
    if (typeof window === 'undefined') return;
    this.stopMusicLoop();
    const chords = [
      [261.63, 329.63, 392.0],
      [220.0, 261.63, 329.63],
      [174.61, 220.0, 261.63],
      [196.0, 246.94, 293.66],
    ];
    this.musicTimer = window.setInterval(() => {
      if (!this.settings.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const chord = chords[this.musicStep % chords.length];
      this.musicStep += 1;
      const now = this.ctx.currentTime;
      for (const freq of chord) {
        try {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);
          const vol = Math.max(0.005, this.settings.musicVolume * 0.045);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(vol, now + 0.35);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 2.0);
        } catch {
          // Safe silence
        }
      }
    }, 2200);
  }

  public stopMusicLoop(): void {
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const audioEngine = new BubbleAudioEngine();
