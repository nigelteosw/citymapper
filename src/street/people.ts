import type { Layer, Renderer, Way } from '../engine/renderer.ts';
import type { Camera } from '../view/camera.ts';
import { type Call, Crowd, PACE, type Watcher } from './crowd.ts';
import { CLOSE, Figures, MIDDLE, sight } from './figures.ts';
import type { Life } from './life.ts';

/** Everyone on foot, drawn in three calls. They stand in the city's depth, so they go behind trees, cars and one another as they should. */
export class People implements Layer {
  readonly crowd: Crowd; count = 0; /** How many are drawn with the finest figure. */ near = 0; /** Milliseconds the last step took. */ ms = 0; readonly triangles: number[];
  private figures: Figures; private at = 1; private last = 0; private eye: Watcher | null = null;

  constructor(r: Renderer, life: Life, ground: (x: number, y: number) => number, most: number, wake: () => void) { this.crowd = new Crowd(life, ground, most, Date.now() & 0xffff); this.figures = new Figures(r, most, false, wake); this.triangles = this.figures.triangles; }
  get deep() { return this.figures.ready; }
  private write(eye: Watcher) { const [n, mid, near] = this.crowd.write(this.figures.data, eye, CLOSE, MIDDLE); this.count = n; this.near = near; this.figures.load(n, mid, near); }
  /** Move on to time `now` (ms). True while there is anyone to see. */
  advance(now: number, eye: Watcher, about: { hour: number; rain: number; calls: readonly Call[]; clock: number }): boolean {
    this.at += Math.min(.1, Math.max(0, now - this.last) / 1000) / PACE; this.last = now; this.eye = eye;
    if (this.at >= 1) { this.at = this.at < 2 ? this.at - 1 : 0; const t = performance.now(), c = this.crowd; c.hour = about.hour; c.rain = about.rain; c.step(eye, about.calls, about.clock); this.write(eye); this.ms = performance.now() - t; }
    this.crowd.shown = Math.min(1, this.at); return this.figures.ready;
  }
  prepare(cam: Camera) { if (this.crowd.changed && this.eye) this.write(this.eye); this.figures.tick(this.at, sight(cam)); }
  draw(p: GPURenderPassEncoder, way: Way) { this.figures.draw(p, way); }
  /** Vehicles are drawn after people and may pass behind them, so the city's depth goes back only once those are done. */
  after(p: GPURenderPassEncoder) { this.figures.mend(p); }
  destroy() { this.count = 0; this.figures.destroy(); }
}
