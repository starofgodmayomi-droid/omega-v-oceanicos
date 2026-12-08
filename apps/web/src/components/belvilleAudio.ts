// Web Audio API synthesizer for PROJECT BELVILLE: SIMULANT TERMINAL.
// Fails safely in headless/JSDOM environments where AudioContext is unavailable.

export class BelvilleAudioEngine {
  private ctx: AudioContext | null = null;
  private humOsc: OscillatorNode | null = null;
  private masterGain: GainNode | null = null;
  private enabled = false;

  isEnabled(): boolean {
    return this.enabled;
  }

  toggle(): boolean {
    if (this.enabled) {
      this.disable();
      return false;
    }
    this.enable();
    return this.enabled;
  }

  enable(): boolean {
    if (typeof window === 'undefined') return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.masterGain) {
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.035;
        this.masterGain.connect(this.ctx.destination);
      }
      if (!this.humOsc) {
        this.humOsc = this.ctx.createOscillator();
        this.humOsc.type = 'sawtooth';
        this.humOsc.frequency.value = 60; // 60Hz CRT transformer hum

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 140;

        this.humOsc.connect(filter);
        filter.connect(this.masterGain);
        this.humOsc.start();
      }
      this.masterGain.gain.setTargetAtTime(0.035, this.ctx.currentTime, 0.08);
      this.enabled = true;
      this.playGlitchBurst(432, 0.09);
      return true;
    } catch {
      this.enabled = false;
      return false;
    }
  }

  disable(): void {
    this.enabled = false;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.05);
    }
  }

  playGlitchBurst(freq = 880, durationSec = 0.07): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.35), now + durationSec);

      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + durationSec);
    } catch {
      // Ignore transient audio context locks
    }
  }

  playFreq6Chime(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    try {
      [528, 792, 1536].forEach((freq, idx) => {
        const now = this.ctx!.currentTime + idx * 0.09;
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(now);
        osc.stop(now + 0.26);
      });
    } catch {
      // Ignore transient audio context locks
    }
  }

  dispose(): void {
    this.enabled = false;
    try {
      this.humOsc?.stop();
      this.humOsc?.disconnect();
      this.masterGain?.disconnect();
      void this.ctx?.close();
    } catch {
      // Safe cleanup
    }
    this.humOsc = null;
    this.masterGain = null;
    this.ctx = null;
  }
}
