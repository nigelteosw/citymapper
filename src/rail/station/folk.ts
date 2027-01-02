/** The people of the stations and trains, on screen: lets `Passengers` run on the trains' clock, says who can be seen, and has them drawn with the trains. */
import type { Renderer, Way } from '../../engine/renderer.ts';
import type { Camera } from '../../view/camera.ts';
import type { Crowd } from '../../street/crowd.ts';
import { CLOSE, Figures, MIDDLE, sight } from '../../street/figures.ts';
import type { RouteBinding } from '../schedule.ts';
import { edges, trainsNear, type Running } from './berths.ts';
import type { Book } from './book.ts';
import { Passengers, STEP } from './passengers.ts';
import type { Room } from './room.ts';

/** How far off (m) those in a train are still to be made out through its windows, as far as its cabin is drawn; and how far off trains fill. */
const ABOARD = 75, REACH = 430;

export class Folk {
  readonly sim: Passengers; count = 0; /** Milliseconds the last step took, drawing list and all. */ ms = 0;
  private figures: Figures; private trains: readonly Running[]; private bare: (x: number, y: number) => number; private t0 = -1; private at = 1; private room: Room | null = null; private stops: ReturnType<typeof edges> = new Map(); private near: number; private range = 200;
  constructor(r: Renderer, trains: readonly Running[], bare: (x: number, y: number) => number, touch: boolean, wake: () => void) {
    this.trains = trains; this.bare = bare; this.near = touch ? 60 : ABOARD; this.sim = new Passengers(touch ? 280 : 420, Date.now() & 0xffff); this.figures = new Figures(r, touch ? 380 : 700, true, wake);
  }
  get ready() { return this.figures.ready; }
  /** A station has opened, with the lines people follow in it; or it has shut. `street` is the height of what one walks on outside. */
  enter(room: Room | null, book?: Book, bindings: readonly RouteBinding[] = [], lines = 1, street: (x: number, y: number) => number = this.bare) {
    this.room = room && book ? room : null; if (!room || !book) { this.stops = new Map(); this.sim.enter(null); return; }
    this.stops = edges(book, bindings); this.figures.open(room.openings); const { m } = room.plan;
    this.sim.enter({ book, out: m.out, ground: m.ground, street: (x, y) => { const z = street(x, y) + .06, q = room.plan.stoop(x, y, z); return Number.isNaN(q) ? z : Math.max(z, q); }, gate: (row, lane, paid) => room.gate(row, lane, paid), busy: .55 + .25 * lines });
  }
  /** Up to `time` on the trains' clock. True while anyone can be seen. */
  advance(time: number, cam: Camera, inside: boolean, about: { hour: number; rain: number }, crowd: Crowd | null, mine?: Running): boolean {
    if (this.t0 < 0 || time - this.t0 > 1.5 || time < this.t0) this.t0 = time - STEP; let moved = false;
    while (time - this.t0 >= STEP) { this.t0 += STEP; moved = true; const s = this.sim; s.hour = about.hour; s.rain = about.rain; s.step(this.t0, trainsNear(this.trains, this.t0, cam.eye, REACH, this.stops, mine), cam.eye, crowd); }
    this.at = (time - this.t0) / STEP; this.range = sight(cam); if (moved) { const t = performance.now(); this.list(cam, inside, mine); this.ms = this.sim.ms + performance.now() - t; } return this.figures.ready;
  }
  private list(cam: Camera, inside: boolean, mine?: Running) {
    const [ex, ey, ez] = cam.eye as unknown as [number, number, number], cuts = this.room?.openings, ground = this.room?.plan.m.ground ?? 0;
    const [n, mid, near] = this.sim.write(this.figures.data, cam.eye, CLOSE, MIDDLE, 420, (p, far) => {
      if (p.train && far > this.near && p.train !== mine) return true; const x = p.x - ex, y = p.y - ey, z = p.z + 1 - ez; if (cam.planes.some((q) => q[0]! * x + q[1]! * y + q[2]! * z + q[3]! < -5)) return true;
      const g = this.bare(p.x, p.y); if (inside) return p.outdoors && p.z > ground - .5 && far > 30; if (p.z > g - 1.2) return false;
      // under the street: only what is to be seen down the stairs
      if (far > 70 || !cuts || p.z < g - 11) return true; for (let i = 0; i < cuts.length; i += 8) if (Math.hypot(cuts[i]! - p.x, cuts[i + 1]! - p.y) < Math.hypot(cuts[i + 4]!, cuts[i + 5]!) + 7) return false; return true;
    }); this.count = n; this.figures.load(n, mid, near);
  }
  prepare() { this.figures.tick(this.at, this.range); }
  draw(p: GPURenderPassEncoder, way: Way, room = false) { this.figures.draw(p, way, room); }
  mend(p: GPURenderPassEncoder) { this.figures.mend(p); }
  destroy() { this.sim.enter(null); this.figures.destroy(); }
}
