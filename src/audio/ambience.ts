import { clamp } from '../engine/math.ts';
import { thunderDelay, type NoiseBank } from './dsp.ts';

export interface AmbienceFeed {
  /** Camera height above ground (m). */
  alt: number;
  /** Rain amount 0..1. */
  rain: number;
  /** Wind amount 0..1.2. */
  wind: number;
  /** Storm intensity 0..1 (for speed-of-sound-delayed thunder). */
  storm: number;
  /** True when inside a car cab, train, or underground station. */
  sheltered: boolean;
  /** Walking horizontal distance travelled this frame (m). */
  walkStep: number;
}

/**
 * Street/city ambience, tropical rain, speed-of-sound-delayed thunder, and walking footsteps.
 */
export class AmbienceAudio {
  private ctx: AudioContext;
  private bank: NoiseBank;
  private out: GainNode;
  private citySrc: AudioBufferSourceNode;
  private cityFilter: BiquadFilterNode;
  private cityGain: GainNode;
  private rainSrc: AudioBufferSourceNode;
  private rainFilter: BiquadFilterNode;
  private rainGain: GainNode;

  private stride = 0;
  private thunderWait = 5;

  constructor(ctx: AudioContext, bank: NoiseBank, dest: AudioNode) {
    this.ctx = ctx;
    this.bank = bank;

    this.out = ctx.createGain();
    this.out.gain.value = 0.55;
    this.out.connect(dest);

    // Warm city/street hum
    this.citySrc = ctx.createBufferSource();
    this.citySrc.buffer = bank.pink;
    this.citySrc.loop = true;
    this.cityFilter = ctx.createBiquadFilter();
    this.cityFilter.type = 'lowpass';
    this.cityFilter.frequency.value = 420;
    this.cityGain = ctx.createGain();
    this.cityGain.gain.value = 0;
    this.citySrc.connect(this.cityFilter);
    this.cityFilter.connect(this.cityGain);
    this.cityGain.connect(this.out);

    // Tropical rain hiss
    this.rainSrc = ctx.createBufferSource();
    this.rainSrc.buffer = bank.white;
    this.rainSrc.loop = true;
    this.rainFilter = ctx.createBiquadFilter();
    this.rainFilter.type = 'bandpass';
    this.rainFilter.frequency.value = 2100;
    this.rainFilter.Q.value = 0.55;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    this.rainSrc.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.out);

    this.citySrc.start();
    this.rainSrc.start();
  }

  update(dt: number, f: AmbienceFeed) {
    const now = this.ctx.currentTime;
    // Fade street ambience smoothly as you rise into bird's-eye view
    const street = 1 - clamp((f.alt - 40) / 320, 0, 1);
    const shelter = f.sheltered ? 0.45 : 1;

    this.cityFilter.frequency.setTargetAtTime(f.sheltered ? 240 : 480 + f.wind * 160, now, 0.2);
    this.cityGain.gain.setTargetAtTime(street * 0.16 * shelter, now, 0.2);

    this.rainFilter.frequency.setTargetAtTime(f.sheltered ? 680 : 1900 + f.rain * 900, now, 0.15);
    this.rainGain.gain.setTargetAtTime(f.rain * (0.28 + 0.16 * street) * (f.sheltered ? 0.55 : 1), now, 0.15);

    // Walking footsteps (~0.75 m per stride)
    if (f.walkStep > 0.001) {
      this.stride += f.walkStep;
      if (this.stride >= 0.75) {
        this.stride %= 0.75;
        this.playStep();
      }
    }

    // Speed-of-sound-delayed tropical thunder during storms
    if (f.storm > 0.35) {
      this.thunderWait -= dt * f.storm;
      if (this.thunderWait <= 0) {
        this.thunderWait = 9 + Math.random() * 14;
        const dist = 450 + Math.random() * 2400;
        const delay = thunderDelay(dist);
        const level = clamp(1.1 - dist / 3500, 0.2, 0.9) * (f.sheltered ? 0.6 : 1);
        this.playThunder(now + delay, level, (Math.random() - 0.5) * 0.8);
      }
    } else {
      this.thunderWait = Math.min(this.thunderWait, 5);
    }
  }

  private playStep() {
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.bank.step;
    src.playbackRate.value = 0.92 + Math.random() * 0.16;
    const g = this.ctx.createGain();
    g.gain.value = 0.18;
    src.connect(g);
    g.connect(this.out);
    src.start(now);
  }

  private playThunder(at: number, level: number, panPos: number) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.bank.thunder;
    src.playbackRate.value = 0.82 + Math.random() * 0.3;
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = panPos;
    const g = this.ctx.createGain();
    g.gain.value = level * 0.55;
    src.connect(g);
    g.connect(pan);
    pan.connect(this.out);
    src.start(at);
  }

  destroy() {
    try { this.citySrc.stop(); this.rainSrc.stop(); } catch {}
    this.out.disconnect();
  }
}
