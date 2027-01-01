export class BelvilleSoundEngine {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private muted = true;

  isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      Boolean(
        window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      )
    );
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (!this.muted) {
      this.playBlip(432, 0.08);
    }
    return this.muted;
  }

  playBlip(freqHz = 432, durationSec = 0.07): boolean {
    if (this.muted || !this.isSupported()) return false;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return false;
      if (!this.ctx) {
        this.ctx = new Ctx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.gain) {
        this.gain = this.ctx.createGain();
        this.gain.gain.value = 0.03;
        this.gain.connect(this.ctx.destination);
      }
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const now = this.ctx.currentTime;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(Math.max(60, Math.min(2400, freqHz)), now);
      env.gain.setValueAtTime(0.03, now);
      env.gain.exponentialRampToValueAtTime(0.0005, now + durationSec);
      osc.connect(env);
      env.connect(this.gain);
      osc.start(now);
      osc.stop(now + durationSec);
      return true;
    } catch {
      return false;
    }
  }

  dispose(): void {
    try {
      void this.ctx?.close();
    } catch {
      // Safe cleanup
    }
    this.ctx = null;
    this.gain = null;
  }
}
