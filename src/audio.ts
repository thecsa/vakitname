/**
 * Procedural Web Audio horology sound engine.
 * ZERO external audio files. ZERO sound during passive reading or minute changes.
 * Fires ONLY on direct user touch/click of the brass crown and the 3 mechanical switches.
 */
class HorologyAudio {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playFilteredClick(
    freq: number,
    q: number,
    durationSec: number,
    gainPeak: number,
    delaySec = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const sampleCount = Math.max(64, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      const env = Math.exp(-i / (sampleCount * 0.16));
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(q, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + durationSec + 0.01);
  }

  private playMetallicPing(freqStart: number, freqEnd: number, durationSec: number, gainPeak: number, delaySec = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, now + durationSec);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.0025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.01);
  }

  public playCrownPull(): void {
    this.playFilteredClick(3100, 3.8, 0.032, 0.085);
    this.playMetallicPing(1480, 720, 0.048, 0.035, 0.004);
  }

  public playReversoLock(): void {
    this.playFilteredClick(640, 2.1, 0.065, 0.11);
    this.playMetallicPing(240, 118, 0.075, 0.065);
    this.playFilteredClick(2200, 4.2, 0.025, 0.045, 0.018);
  }

  public playSwitchSlide(): void {
    this.playFilteredClick(2600, 4.6, 0.028, 0.075);
    this.playMetallicPing(920, 480, 0.035, 0.032);
  }

  public playDrumFlip(): void {
    this.playFilteredClick(1950, 3.2, 0.034, 0.08);
    this.playFilteredClick(3400, 5.0, 0.022, 0.055, 0.042);
    this.playMetallicPing(1180, 620, 0.052, 0.028, 0.038);
  }

  public playRatchetClick(): void {
    this.playFilteredClick(4150, 5.2, 0.018, 0.068);
    this.playMetallicPing(2280, 1420, 0.026, 0.024, 0.002);
  }
}

export const horologyAudio = new HorologyAudio();
