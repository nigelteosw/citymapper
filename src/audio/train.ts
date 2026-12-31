import { clamp } from '../engine/math.ts';
import { trainAudioMix, type NoiseBank, type TrainFeed } from './dsp.ts';

/**
 * Procedural Singapore MRT/LRT train audio:
 * - VVVF traction inverter whine (dual harmonic oscillators)
 * - Steel-wheel rolling rumble (or quieter rubber-tyred LRT hum) with tunnel resonance
 * - Rhythmic rail-joint clacks
 * - Station door opening/closing chimes and pneumatic door hiss
 */
export class TrainAudio {
  private ctx: AudioContext;
  private bank: NoiseBank;
  private pan: StereoPannerNode;
  private master: GainNode;
  private motorOsc1: OscillatorNode;
  private motorOsc2: OscillatorNode;
  private motorFilter: BiquadFilterNode;
  private motorGain: GainNode;
  private rumbleSrc: AudioBufferSourceNode;
  private rumbleFilter: BiquadFilterNode;
  private rumbleGain: GainNode;

  private clackTimer = 0;
  private prevDoors = 0;
  private chimeCool = 0;

  constructor(ctx: AudioContext, bank: NoiseBank, dest: AudioNode) {
    this.ctx = ctx;
    this.bank = bank;

    this.pan = ctx.createStereoPanner();
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.pan);
    this.pan.connect(dest);

    // Traction inverter whine
    this.motorOsc1 = ctx.createOscillator();
    this.motorOsc1.type = 'triangle';
    this.motorOsc1.frequency.value = 90;
    this.motorOsc2 = ctx.createOscillator();
    this.motorOsc2.type = 'sine';
    this.motorOsc2.frequency.value = 270;

    this.motorFilter = ctx.createBiquadFilter();
    this.motorFilter.type = 'bandpass';
    this.motorFilter.frequency.value = 340;
    this.motorFilter.Q.value = 1.4;

    this.motorGain = ctx.createGain();
    this.motorGain.gain.value = 0;
    this.motorOsc1.connect(this.motorFilter);
    this.motorOsc2.connect(this.motorFilter);
    this.motorFilter.connect(this.motorGain);
    this.motorGain.connect(this.master);

    // Rolling rail rumble
    this.rumbleSrc = ctx.createBufferSource();
    this.rumbleSrc.buffer = bank.pink;
    this.rumbleSrc.loop = true;

    this.rumbleFilter = ctx.createBiquadFilter();
    this.rumbleFilter.type = 'lowpass';
    this.rumbleFilter.frequency.value = 320;
    this.rumbleFilter.Q.value = 1.2;

    this.rumbleGain = ctx.createGain();
    this.rumbleGain.gain.value = 0;
    this.rumbleSrc.connect(this.rumbleFilter);
    this.rumbleFilter.connect(this.rumbleGain);
    this.rumbleGain.connect(this.master);

    this.motorOsc1.start();
    this.motorOsc2.start();
    this.rumbleSrc.start();
  }

  update(dt: number, feed: TrainFeed | null) {
    const now = this.ctx.currentTime;
    this.chimeCool = Math.max(0, this.chimeCool - dt);

    if (!feed) {
      this.master.gain.setTargetAtTime(0, now, 0.15);
      this.prevDoors = 0;
      return;
    }

    const mix = trainAudioMix(feed);
    this.master.gain.setTargetAtTime(mix.gain * 0.45, now, 0.08);
    this.pan.pan.setTargetAtTime(clamp(feed.pan, -0.9, 0.9), now, 0.06);

    this.motorOsc1.frequency.setTargetAtTime(mix.motorFreq, now, 0.08);
    this.motorOsc2.frequency.setTargetAtTime(mix.motorFreq * 2.5, now, 0.08);
    this.motorFilter.frequency.setTargetAtTime(mix.motorFreq * 1.6, now, 0.08);
    this.motorGain.gain.setTargetAtTime(mix.motorGain * 0.24, now, 0.08);

    this.rumbleFilter.frequency.setTargetAtTime(mix.rumbleFreq, now, 0.1);
    this.rumbleFilter.Q.setTargetAtTime(feed.under ? 2.6 : 1.0, now, 0.12);
    this.rumbleGain.gain.setTargetAtTime(mix.rumbleGain * 0.85, now, 0.08);

    // Rhythmic track-joint clacks
    if (mix.gain > 0.04 && mix.clackPeriod > 0) {
      this.clackTimer -= dt;
      if (this.clackTimer <= 0) {
        this.clackTimer = mix.clackPeriod * (0.92 + Math.random() * 0.16);
        this.playClack(mix.gain * clamp(feed.speed / 16, 0.25, 1));
      }
    } else {
      this.clackTimer = 0.2;
    }

    // Door chimes & pneumatic hiss when train doors open or close nearby
    if (mix.gain > 0.12 && this.chimeCool <= 0) {
      if (this.prevDoors <= 0.02 && feed.doors > 0.02) {
        this.playDoorChime(true, mix.gain);
        this.chimeCool = 1.6;
      } else if (this.prevDoors >= 0.98 && feed.doors < 0.98) {
        this.playDoorChime(false, mix.gain);
        this.chimeCool = 1.6;
      }
    }
    this.prevDoors = feed.doors;
  }

  private playClack(level: number) {
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.bank.clack;
    src.playbackRate.value = 0.94 + Math.random() * 0.12;
    const g = this.ctx.createGain();
    g.gain.value = level * 0.34;
    src.connect(g);
    g.connect(this.master);
    src.start(now);
  }

  private playDoorChime(opening: boolean, level: number) {
    const now = this.ctx.currentTime;
    // Two-tone MRT chime on open (E5 -> C5), triple alert beep on close (B5)
    const notes: [number, number, number][] = opening
      ? [[659.25, 0, 0.24], [523.25, 0.2, 0.35]]
      : [[987.77, 0, 0.12], [987.77, 0.18, 0.12], [987.77, 0.36, 0.14]];
    for (const [freq, off, dur] of notes) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + off);
      g.gain.exponentialRampToValueAtTime(Math.max(0.001, level * 0.16), now + off + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + dur);
      osc.connect(g);
      g.connect(this.pan);
      osc.start(now + off);
      osc.stop(now + off + dur + 0.02);
    }
    // Soft pneumatic door air hiss
    const hiss = this.ctx.createBufferSource();
    hiss.buffer = this.bank.white;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2800;
    bp.Q.value = 1.6;
    const hg = this.ctx.createGain();
    hg.gain.setValueAtTime(0.0001, now + 0.08);
    hg.gain.linearRampToValueAtTime(level * 0.06, now + 0.18);
    hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    hiss.connect(bp);
    bp.connect(hg);
    hg.connect(this.pan);
    hiss.start(now + 0.08);
    hiss.stop(now + 0.75);
  }

  destroy() {
    try { this.motorOsc1.stop(); this.motorOsc2.stop(); this.rumbleSrc.stop(); } catch {}
    this.master.disconnect();
    this.pan.disconnect();
  }
}
