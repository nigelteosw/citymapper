import { clamp } from '../engine/math.ts';
import { engineAudioMix, type NoiseBank, type VehicleFeed } from './dsp.ts';

/**
 * Procedural vehicle audio for Drive mode:
 * - Multi-harmonic engine (sawtooth + sub triangle) with simulated gear shifts
 * - Tyre & wet-road rolling noise
 * - Hard-braking squeal and kerb/wall bump thumps
 */
export class VehicleAudio {
  private ctx: AudioContext;
  private bank: NoiseBank;
  private out: GainNode;
  private engOsc1: OscillatorNode;
  private engOsc2: OscillatorNode;
  private engFilter: BiquadFilterNode;
  private engGain: GainNode;
  private tyreSrc: AudioBufferSourceNode;
  private tyreFilter: BiquadFilterNode;
  private tyreGain: GainNode;
  private wetSrc: AudioBufferSourceNode;
  private wetFilter: BiquadFilterNode;
  private wetGain: GainNode;
  private bumpCool = 0;

  constructor(ctx: AudioContext, bank: NoiseBank, dest: AudioNode) {
    this.ctx = ctx;
    this.bank = bank;

    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(dest);

    this.engOsc1 = ctx.createOscillator();
    this.engOsc1.type = 'sawtooth';
    this.engOsc1.frequency.value = 68;
    this.engOsc2 = ctx.createOscillator();
    this.engOsc2.type = 'triangle';
    this.engOsc2.frequency.value = 34;

    this.engFilter = ctx.createBiquadFilter();
    this.engFilter.type = 'lowpass';
    this.engFilter.frequency.value = 420;
    this.engFilter.Q.value = 1.6;

    this.engGain = ctx.createGain();
    this.engGain.gain.value = 0;
    this.engOsc1.connect(this.engFilter);
    this.engOsc2.connect(this.engFilter);
    this.engFilter.connect(this.engGain);
    this.engGain.connect(this.out);

    // Dry tyre rolling noise
    this.tyreSrc = ctx.createBufferSource();
    this.tyreSrc.buffer = bank.pink;
    this.tyreSrc.loop = true;
    this.tyreFilter = ctx.createBiquadFilter();
    this.tyreFilter.type = 'bandpass';
    this.tyreFilter.frequency.value = 340;
    this.tyreFilter.Q.value = 0.8;
    this.tyreGain = ctx.createGain();
    this.tyreGain.gain.value = 0;
    this.tyreSrc.connect(this.tyreFilter);
    this.tyreFilter.connect(this.tyreGain);
    this.tyreGain.connect(this.out);

    // Wet road spray hiss
    this.wetSrc = ctx.createBufferSource();
    this.wetSrc.buffer = bank.white;
    this.wetSrc.loop = true;
    this.wetFilter = ctx.createBiquadFilter();
    this.wetFilter.type = 'bandpass';
    this.wetFilter.frequency.value = 1800;
    this.wetFilter.Q.value = 0.9;
    this.wetGain = ctx.createGain();
    this.wetGain.gain.value = 0;
    this.wetSrc.connect(this.wetFilter);
    this.wetFilter.connect(this.wetGain);
    this.wetGain.connect(this.out);

    this.engOsc1.start();
    this.engOsc2.start();
    this.tyreSrc.start();
    this.wetSrc.start();
  }

  update(dt: number, feed: VehicleFeed | null, wet: number) {
    const now = this.ctx.currentTime;
    this.bumpCool = Math.max(0, this.bumpCool - dt);

    if (!feed) {
      this.out.gain.setTargetAtTime(0, now, 0.14);
      return;
    }

    const m = engineAudioMix(feed, wet);
    this.out.gain.setTargetAtTime(0.45, now, 0.08);
    this.engOsc1.frequency.setTargetAtTime(m.freq, now, 0.05);
    this.engOsc2.frequency.setTargetAtTime(m.freq * 0.5, now, 0.05);
    this.engFilter.frequency.setTargetAtTime(m.cutoff, now, 0.08);
    const level = (0.14 + 0.12 * m.rpm + 0.14 * feed.load) * (feed.inside ? 0.72 : 1);
    this.engGain.gain.setTargetAtTime(level, now, 0.06);

    this.tyreFilter.frequency.setTargetAtTime(240 + Math.abs(feed.speed) * 18, now, 0.08);
    this.tyreGain.gain.setTargetAtTime(m.tyreGain, now, 0.08);
    this.wetGain.gain.setTargetAtTime(m.wetGain, now, 0.08);

    if (feed.hit > 0.25 && this.bumpCool <= 0) {
      this.bumpCool = 0.28;
      const src = this.ctx.createBufferSource();
      src.buffer = this.bank.thump;
      src.playbackRate.value = 0.9 + Math.random() * 0.2;
      const g = this.ctx.createGain();
      g.gain.value = clamp(feed.hit * 0.5, 0.12, 0.7);
      src.connect(g);
      g.connect(this.out);
      src.start(now);
    }
  }

  destroy() {
    try { this.engOsc1.stop(); this.engOsc2.stop(); this.tyreSrc.stop(); this.wetSrc.stop(); } catch {}
    this.out.disconnect();
  }
}
