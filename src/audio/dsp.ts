import { clamp } from '../engine/math.ts';

export interface TrainFeed {
  /** 3D distance from listener to nearest train (m). */
  dist: number;
  /** Stereo pan -1 (left) to +1 (right). */
  pan: number;
  /** Train speed (m/s). */
  speed: number;
  /** Door opening amount 0..1. */
  doors: number;
  /** True when the listener is riding inside this train. */
  riding: boolean;
  /** True when the train is underground (tunnel/station). */
  under: boolean;
  /** True for rubber-tyred LRT people movers. */
  lrt: boolean;
}

export interface VehicleFeed {
  speed: number;
  load: number;
  braking: boolean;
  hit: number;
  kind: number;
  inside: boolean;
}

export interface TrainMix {
  gain: number;
  motorFreq: number;
  motorGain: number;
  rumbleGain: number;
  rumbleFreq: number;
  clackPeriod: number;
}

/** Speed-of-sound delay in seconds for thunder at distance `dist` metres. */
export const thunderDelay = (dist: number) => Math.min(8, Math.max(0, dist) / 340);

/** Compute procedural train synth parameters from proximity and motion telemetry. */
export function trainAudioMix(f: TrainFeed): TrainMix {
  const maxDist = f.under && !f.riding ? 75 : 165;
  if (!f.riding && f.dist >= maxDist) {
    return { gain: 0, motorFreq: 90, motorGain: 0, rumbleGain: 0, rumbleFreq: 220, clackPeriod: 0 };
  }
  const ref = f.riding ? 1 : 10;
  const atten = f.riding ? 0.85 : Math.min(1, ref / (ref + 0.9 * Math.max(0, f.dist - ref))) * clamp((maxDist - f.dist) / 35, 0, 1);
  const v = Math.abs(f.speed);
  const vNorm = clamp(v / 22, 0, 1.2);
  // Iconic VVVF traction inverter whine rises with speed and peaks during acceleration/braking
  const motorFreq = (f.lrt ? 120 : 88) + vNorm * (f.lrt ? 320 : 480);
  const motorGain = v > 0.35 ? clamp(v / 3.5, 0, 1) * (0.22 + 0.25 * Math.sin(clamp(vNorm, 0, 1) * Math.PI)) : 0;
  // Steel-wheel rail rumble vs quieter rubber-tyred LRT; deeper resonance in tunnels
  const rumbleGain = v > 0.25 ? Math.pow(vNorm, 1.25) * (f.lrt ? 0.28 : 0.62) * (f.under ? 1.25 : 1) : 0;
  const rumbleFreq = f.riding ? (f.under ? 240 : 320) : (f.under ? 190 : 480) + vNorm * 360;
  // Steel-wheel MRT rail joints every ~18 m
  const clackPeriod = !f.lrt && v > 2.5 ? 18 / v : 0;
  return { gain: atten, motorFreq, motorGain, rumbleGain, rumbleFreq, clackPeriod };
}

/** Compute procedural vehicle engine & road parameters. */
export function engineAudioMix(f: VehicleFeed, wet: number) {
  const v = Math.abs(f.speed);
  const heavy = f.kind >= 4; // van, lorry, truck, bus
  const bus = f.kind === 7;
  // Simulate 5-speed automatic shift sawtooth so RPM rises and drops naturally with speed
  const kmh = v * 3.6;
  const gears = [0, 18, 36, 58, 84, 120];
  let g = 0;
  while (g < gears.length - 2 && kmh >= gears[g + 1]!) g++;
  const lo = gears[g]!, hi = gears[g + 1]!;
  const rpm = clamp((kmh - lo) / Math.max(12, hi - lo) * 0.72 + 0.14 + f.load * 0.18, 0.12, 1.05);
  const baseHz = bus ? 44 : heavy ? 52 : 68;
  const freq = baseHz + rpm * (heavy ? 115 : 165);
  const cutoff = (f.inside ? 380 : 1200) + rpm * (f.inside ? 450 : 1400) + f.load * 500;
  const tyreGain = v > 0.5 ? Math.pow(clamp(v / 22, 0, 1.2), 1.3) * (f.inside ? 0.16 : 0.24) : 0;
  const wetGain = wet > 0.03 && v > 0.8 ? wet * Math.pow(clamp(v / 20, 0, 1.2), 1.1) * (f.inside ? 0.12 : 0.26) : 0;
  return { rpm, freq, cutoff, tyreGain, wetGain, heavy, bus };
}

/** Deterministic PRNG for procedural noise buffers. */
function prng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return (s / 4294967296) * 2 - 1; };
}

export interface NoiseBank {
  white: AudioBuffer;
  pink: AudioBuffer;
  clack: AudioBuffer;
  step: AudioBuffer;
  thump: AudioBuffer;
  thunder: AudioBuffer;
}

/** Synthesise all reusable noise & impulse buffers in memory (zero network assets). */
export function buildBank(ctx: AudioContext): NoiseBank {
  const sr = ctx.sampleRate;
  const make = (sec: number, fill: (d: Float32Array, sr: number) => void) => {
    const b = ctx.createBuffer(1, Math.max(1, Math.round(sr * sec)), sr);
    fill(b.getChannelData(0), sr);
    return b;
  };
  const rnd = prng(2026);
  const white = make(3, (d) => { for (let i = 0; i < d.length; i++) d[i] = rnd(); });

  // Paul Kellet's 3-pole pink noise approximation, cross-faded for seamless looping
  const pink = make(4, (d) => {
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < d.length; i++) {
      const w = rnd();
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.96300 * b1 + w * 0.2965164;
      b2 = 0.57000 * b2 + w * 1.0526913;
      d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.14;
    }
    const n = Math.min(2048, d.length >> 3);
    for (let i = 0; i < n; i++) { const t = i / n; d[i] = d[i]! * t + d[d.length - n + i]! * (1 - t); }
  });

  // Double metallic bogie rail-joint clack ("ba-dum")
  const clack = make(0.22, (d) => {
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      const e1 = Math.exp(-t * 48);
      const e2 = t > 0.085 ? Math.exp(-(t - 0.085) * 44) : 0;
      const ring = Math.sin(t * 2 * Math.PI * 185) * 0.45 + Math.sin(t * 2 * Math.PI * 520) * 0.25 + rnd() * 0.45;
      d[i] = (e1 + e2 * 0.85) * ring * 0.5;
    }
  });

  // Soft shoe-on-pavement footstep
  const step = make(0.09, (d) => {
    let lp = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      lp += (rnd() - lp) * 0.22;
      d[i] = (lp * 0.8 + Math.sin(t * 2 * Math.PI * 110) * 0.35) * Math.exp(-t * 42) * 0.7;
    }
  });

  // Low kerb / bump thump
  const thump = make(0.18, (d) => {
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      const f = 95 * Math.exp(-t * 14) + 38;
      d[i] = (Math.sin(t * 2 * Math.PI * f) * 0.8 + rnd() * 0.25) * Math.exp(-t * 18) * 0.85;
    }
  });

  // Rolling tropical thunder burst
  const thunder = make(4.2, (d) => {
    let lp1 = 0, lp2 = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      const env = Math.min(1, t / 0.14) * Math.exp(-t * 0.72) * (0.65 + 0.35 * Math.sin(t * 5.2) * Math.cos(t * 2.1));
      lp1 += (rnd() - lp1) * 0.03;
      lp2 += (lp1 - lp2) * 0.025;
      d[i] = lp2 * env * 14;
    }
  });

  return { white, pink, clack, step, thump, thunder };
}
