import { AmbienceAudio, type AmbienceFeed } from './ambience.ts';
import { buildBank, type TrainFeed, type VehicleFeed } from './dsp.ts';
import { TrainAudio } from './train.ts';
import { VehicleAudio } from './vehicle.ts';

export type { AmbienceFeed, TrainFeed, VehicleFeed };

export interface SoundFrame {
  ambience: AmbienceFeed;
  train: TrainFeed | null;
  vehicle: VehicleFeed | null;
  wet: number;
}

/**
 * Zero-asset procedural Web Audio soundscape for Singapore 3D:
 * trains (VVVF inverter, rail rumble, clacks, door chimes), vehicles, rain, thunder, city ambience, and footsteps.
 */
export class Soundscape {
  private ctx: AudioContext;
  private master: GainNode;
  private train: TrainAudio;
  private vehicle: VehicleAudio;
  private ambience: AmbienceAudio;
  private muted = false;

  constructor() {
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(this.ctx.destination);

    const bank = buildBank(this.ctx);
    this.train = new TrainAudio(this.ctx, bank, this.master);
    this.vehicle = new VehicleAudio(this.ctx, bank, this.master);
    this.ambience = new AmbienceAudio(this.ctx, bank, this.master);
  }

  async unlock() {
    if (this.ctx.state === 'suspended') await this.ctx.resume();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(muted ? 0 : 0.85, now, 0.08);
  }

  update(dt: number, frame: SoundFrame) {
    if (this.muted || this.ctx.state !== 'running') return;
    this.ambience.update(dt, frame.ambience);
    this.train.update(dt, frame.train);
    this.vehicle.update(dt, frame.vehicle, frame.wet);
  }

  destroy() {
    this.train.destroy();
    this.vehicle.destroy();
    this.ambience.destroy();
    void this.ctx.close();
  }
}
