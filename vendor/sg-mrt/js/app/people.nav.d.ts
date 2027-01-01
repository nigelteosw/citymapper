/** The part of people.nav.js that pipeline/footways.ts uses, typed by hand. Points are [along, up, across] in the station's frame. */
import type { Kit, P2, P3, PlanExit, PlanPlatform, PlanTrack, StationPlan, Walker } from '../../index.js';
type Frame = { s: number; t: number; yaw: number };
interface Link { up: boolean; y: number; f: Frame; a: P3; b: P3 }
export type NavPort = Link & ({ kind: 'lift' } | { kind: 'gate'; inn: boolean; g: unknown; lanes: { i: number; k: number; z: number; wide?: boolean }[] }
  | { kind: 'esc'; m: { width?: number; rise: number; run: number }; line: { L: number; run: number; at(d: number, out: number[]): void } }
  | { kind: 'stair'; m: { width?: number; rise: number; run: number }; line: { at(x: number, out: { y: number }): void } });
export interface NavTrack { p: PlanPlatform; tr: PlanTrack; side: number; y: number; c: number; doors: { /** across the door, and into the platform (m) */ pt(x: number, inward: number): P2; spots: P2[][] }[] }
export class Nav {
  constructor(built: { kit: Kit; plan: StationPlan });
  w: Walker; ports: NavPort[]; tracks: NavTrack[]; exits: { e: PlanExit; p: P3; c: number }[]; comp: Int32Array; clear: Uint8Array;
  make(): Iterable<void>; near(s: number, t: number, y: number, r?: number): number;
  path(from: number, to: number, strict?: boolean): [s: number, t: number, y: number][] | null;
  route(c0: number, from: P3, c1: number, to: P3, wobble?: number): NavPort[] | null;
}
