/** Walkable interior space for MRT/LRT trains: floor, walls, benches, open gangways and open doorway thresholds.
 * Pure geometry, so it can be tested without WebGPU or station meshes. */
import { doorCenters, doorWidth, section, type Stock } from './fleet.ts';
import type { Kind } from './model.ts';
import type { Space } from '../view/walk.ts';

export interface CarPose {
  x: number; y: number; z: number; yaw: number;
  pitch?: number;
  kind: Kind; offset: number;
}

export interface TrainView {
  stock: Stock;
  cars: readonly CarPose[];
  /** 0 = closed, 1 = fully open. Left is +y in car frame, right is -y. */
  doorLeft: number;
  doorRight: number;
  /** True while the train is in motion (doors cannot be exited). */
  moving?: boolean;
}

export interface TrainHit {
  train: TrainView;
  car: CarPose;
  carIdx: number;
  /** Local coordinates inside the car: lx forward, ly left. */
  lx: number; ly: number;
  /** Longitudinal offset from the train's centre. */
  u: number;
  /** True if standing inside the car body (not on the outer platform-gap bridge). */
  inside: boolean;
  /** True if inside a doorway aperture whose doors are open. */
  inOpenDoor: boolean;
  /** Floor elevation in world z. */
  floorZ: number;
}

export const DOOR_OPEN = .62;

/** Rigid car-frame local (lx, ly, localZ) to world (x, y, z), matching the vertex shader. */
export function carLocalToWorld(car: CarPose, lx: number, ly: number, localZ: number): [number, number, number] {
  const pitch = car.pitch ?? 0, cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cy = Math.cos(car.yaw), sy = Math.sin(car.yaw);
  const rx = cp * lx - sp * localZ, rz = sp * lx + cp * localZ;
  return [car.x + cy * rx - sy * ly, car.y + sy * rx + cy * ly, car.z + rz];
}

/** World (x, y) to car-frame local (lx, ly) at floor height `localZ`. */
export function worldToCarLocal(car: CarPose, x: number, y: number, localZ: number): [number, number] {
  const pitch = car.pitch ?? 0, cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cy = Math.cos(car.yaw), sy = Math.sin(car.yaw);
  const dx = x - car.x, dy = y - car.y;
  const rx = cy * dx + sy * dy, ly = -sy * dx + cy * dy;
  const lx = cp > .1 ? (rx + sp * localZ) / cp : rx;
  return [lx, ly];
}

function carLimits(s: Stock, kind: Kind) {
  const t = section(s), Wi = t.half - t.wall, hw = doorWidth(s) / 2;
  const len = kind === 'mid' ? s.length : s.endLength, half = len / 2;
  const nl = s.look.face.length, cab = s.look.interior.end === 'cab';
  const ahead = kind === 'front' || kind === 'both';
  const behind = kind === 'back' || kind === 'both';
  const bodyX0 = behind ? -half + nl : -half + .3;
  const bodyX1 = ahead ? half - nl : half - .3;
  const minX = behind ? (cab ? bodyX0 + .32 : -half + .72) : (s.family === 'metro' ? -half - .05 : bodyX0 + .32);
  const maxX = ahead ? (cab ? bodyX1 - .32 : half - .72) : (s.family === 'metro' ? half + .05 : bodyX1 - .32);
  const doors = doorCenters(s, kind).filter((d) => d - hw > bodyX0 + .15 && d + hw < bodyX1 - .15);
  return { t, Wi, hw, half, ahead, behind, bodyX0, bodyX1, minX, maxX, doors, cab };
}

/** Allowed lateral half-width inside the car at longitudinal position `lx`. */
function lateralLimit(s: Stock, kind: Kind, lx: number): number {
  const { Wi, hw, ahead, behind, bodyX0, bodyX1, doors, cab } = carLimits(s, kind);
  const inGangway = s.family === 'metro' && ((!behind && lx < bodyX0 + .15) || (!ahead && lx > bodyX1 - .15));
  if (inGangway) return .52;
  const inNose = (!cab) && ((behind && lx < bodyX0) || (ahead && lx > bodyX1));
  if (inNose) return .42;   // between the cabinets on either side
  const inVestibule = doors.some((d) => Math.abs(lx - d) <= hw + .14);
  return inVestibule ? Wi - .28 : Wi - .50;
}

/** Clamp local (lx, ly) strictly inside the walkable interior of a car (with margin so the camera cannot clip walls). */
export function clampInsideCar(s: Stock, kind: Kind, lx: number, ly: number): [number, number] {
  const { minX, maxX } = carLimits(s, kind);
  const cx = Math.max(minX + .02, Math.min(maxX - .02, lx));
  const lim = Math.max(.2, lateralLimit(s, kind, cx) - .02);
  const cy = Math.max(-lim, Math.min(lim, ly));
  return [cx, cy];
}

/** Test whether world point (x, y, z) is on a walkable floor of `train`, returning local car coords if so. */
export function probeTrain(train: TrainView, x: number, y: number, z: number, allowBridge = true): TrainHit | null {
  const s = train.stock, t = section(s);
  let best: TrainHit | null = null;

  for (let carIdx = 0; carIdx < train.cars.length; carIdx++) {
    const car = train.cars[carIdx]!;
    const { hw, half, doors, minX, maxX } = carLimits(s, car.kind);
    const dx = x - car.x, dy = y - car.y;
    if (Math.abs(dx) > half + 2.5 || Math.abs(dy) > half + 2.5) continue;
    const [lx, ly] = worldToCarLocal(car, x, y, t.floor);
    const pitch = car.pitch ?? 0;
    const floorZ = car.z + Math.sin(pitch) * lx + Math.cos(pitch) * t.floor;
    if (Math.abs(z - floorZ) > 1.35) continue;
    if (lx < minX || lx > maxX) continue;

    const nearDoor = doors.some((d) => Math.abs(lx - d) <= hw - .18);
    const openSide = !train.moving && ((ly >= 0 && train.doorLeft > DOOR_OPEN) || (ly <= 0 && train.doorRight > DOOR_OPEN));
    const inOpenDoor = nearDoor && openSide && Math.abs(ly) <= t.half + .45;
    const inside = Math.abs(ly) <= lateralLimit(s, car.kind, lx);

    if (inside || (allowBridge && inOpenDoor)) {
      const hit: TrainHit = { train, car, carIdx, lx, ly, u: car.offset + lx, inside, inOpenDoor, floorZ };
      if (!best || (hit.inside && !best.inside)) best = hit;
    }
  }
  return best;
}

/** Between the bodies of two cars. */
export const GAP = .6;
/** Stretches of bench between the doors of a car whose body runs from x0 to x1. */
export function baysOf(doors: readonly number[], hw: number, x0: number, x1: number): [number, number][] {
  const bays: [number, number][] = []; if (!doors.length) return bays; const f = doors[0]! - hw - .3, l = doors[doors.length - 1]! + hw + .3;
  if (f - x0 > .5) bays.push([x0 + .1, f]); for (let i = 0; i + 1 < doors.length; i++) bays.push([doors[i]! + hw + .3, doors[i + 1]! - hw - .3]); if (x1 - l > .5) bays.push([l, x1 - .1]); return bays;
}
/** Where someone can be in a car, along it and to the left, and which way they face. Seats are those of the benches that model.ts draws; the rest stand. */
export interface Place { x: number; y: number; turn: number; sit: boolean }
const placed = new Map<string, Place[]>();
export const doorsOf = (s: Stock, kind: Kind) => carLimits(s, kind).doors;
export function places(s: Stock, kind: Kind): readonly Place[] {
  const key = `${s.id}:${kind}`; let out = placed.get(key); if (out) return out; out = []; const { Wi, hw, half, ahead, behind, doors, minX, maxX } = carLimits(s, kind), nl = s.look.face.length, x0 = behind ? -half + nl : -half + GAP / 2, x1 = ahead ? half - nl : half - GAP / 2, metro = s.family === 'metro';
  const bays = baysOf(doors, hw, x0, x1); bays.forEach(([a, b], i) => { for (const k of [-1, 1]) {
    if (metro && kind === 'mid' && i === 1 && k > 0 && s.doors === 4) continue;   // kept for a wheelchair
    const n = Math.max(1, Math.round((b - a) / .46)), w = (b - a) / n; for (let j = 0; j < n; j++) out!.push({ x: a + (j + .5) * w, y: k * (Wi - .3), turn: -k * Math.PI / 2, sit: true });
  }
    // in the aisle by the straps, one side and the other in turn, and clear of the doors
    for (let j = 0, x = a + .5; x < b - .3; j++, x += .95) out!.push({ x, y: (j % 2 ? 1 : -1) * Math.min(.34, Wi - 1.05), turn: (j % 2 ? 1 : -1) * Math.PI / 2, sit: false });
  });
  for (const d of doors) for (const [dx, dy, t] of [[-hw + .12, .3, 0], [hw - .12, -.3, Math.PI]] as const) out.push({ x: d + dx, y: dy, turn: t, sit: false });
  out = out.filter((q) => q.x > minX + .2 && q.x < maxX - .2); placed.set(key, out); return out;
}

/** Composite walkable space combining a station (if loaded) and all nearby trains. */
export class TrainSpace implements Space {
  base: Space | null;
  private trains: () => readonly TrainView[];
  private lockedTrain: () => TrainView | null;

  constructor(base: Space | null, trains: () => readonly TrainView[], lockedTrain: () => TrainView | null = () => null) {
    this.base = base;
    this.trains = trains;
    this.lockedTrain = lockedTrain;
  }

  probe(x: number, y: number, z: number, allowBridge = true): TrainHit | null {
    for (const tr of this.trains()) {
      const h = probeTrain(tr, x, y, z, allowBridge);
      if (h) return h;
    }
    return null;
  }

  floor(x: number, y: number, z: number): number {
    const locked = this.lockedTrain();
    if (locked) {
      const h = probeTrain(locked, x, y, z, false);
      if (h) return h.floorZ;
      // Even if a trailing camera eye is slightly outside the wall, keep the train's floor elevation
      let best = Infinity, fz = NaN;
      const fl = section(locked.stock).floor;
      for (const car of locked.cars) {
        const d = Math.hypot(x - car.x, y - car.y);
        if (d < best) { best = d; fz = car.z + Math.cos(car.pitch ?? 0) * fl; }
      }
      if (!Number.isNaN(fz)) return fz;
    }
    const h = this.probe(x, y, z, true);
    if (h) return h.floorZ;
    return this.base ? this.base.floor(x, y, z) : NaN;
  }

  tread(ax: number, ay: number, bx: number, by: number, z: number): number | undefined {
    const locked = this.lockedTrain();
    if (locked) {
      // While riding a moving or closed-door train, every substep must remain strictly inside that train.
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / .10));
      let curZ = z;
      for (let i = 1; i <= n; i++) {
        const qx = ax + (bx - ax) * i / n, qy = ay + (by - ay) * i / n;
        const hq = probeTrain(locked, qx, qy, curZ, false);
        if (!hq) return NaN;
        curZ = hq.floorZ;
      }
      return curZ;
    }

    const ha = this.probe(ax, ay, z, true);
    const hb = this.probe(bx, by, z, true);
    if (!ha && !hb) return this.base?.tread(ax, ay, bx, by, z);

    // Substep along the segment so walls and closed doors cannot be tunnelled through
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / .10));
    let curZ = z;
    let onTrain = !!ha;
    for (let i = 1; i <= n; i++) {
      const px = ax + (bx - ax) * (i - 1) / n, py = ay + (by - ay) * (i - 1) / n;
      const qx = ax + (bx - ax) * i / n, qy = ay + (by - ay) * i / n;
      const hq = this.probe(qx, qy, curZ, true);
      if (hq) {
        // Stepping from platform into train: must enter via an open doorway bridge or already be on the train
        if (!onTrain && !hq.inOpenDoor) return NaN;
        curZ = hq.floorZ;
        onTrain = true;
      } else {
        // Stepping off the train back onto the platform (only allowed if we were at an open doorway)
        const hp = this.probe(px, py, curZ, true);
        if (onTrain && (!hp || !hp.inOpenDoor)) return NaN;
        const baseFloor = this.base ? this.base.floor(qx, qy, curZ) : NaN;
        if (Number.isNaN(baseFloor) || Math.abs(baseFloor - curZ) > 1.2) return NaN;
        curZ = baseFloor;
        onTrain = false;
      }
    }
    return curZ;
  }

  under(x: number, y: number, z: number): boolean {
    return this.base ? this.base.under(x, y, z) : false;
  }

  owns(x: number, y: number, z: number): boolean {
    if (this.lockedTrain()) return true;
    if (this.probe(x, y, z, true)) return true;
    return this.base ? this.base.owns(x, y, z) : false;
  }

  walls(z: number): [number, number, number, number][] {
    return this.base ? this.base.walls(z) : [];
  }

  carry(x: number, y: number, z: number): [number, number] | null {
    if (this.lockedTrain() || this.probe(x, y, z, false)) return null;
    return this.base ? this.base.carry(x, y, z) : null;
  }

  along(x: number, y: number, z: number, eye: readonly number[], dir: readonly number[]): [number, number][] | null {
    return this.base ? this.base.along(x, y, z, eye, dir) : null;
  }

  /** Ray-test against berthed train floors so click-to-walk can target inside an open train. */
  hit(eye: readonly number[], dir: readonly number[], far = 40): [number, number, number] | null {
    for (let d = .3; d < far; d += .25) {
      const x = eye[0]! + dir[0]! * d, y = eye[1]! + dir[1]! * d, z = eye[2]! + dir[2]! * d;
      const h = this.probe(x, y, z, true);
      if (h && z <= h.floorZ + .12 && z >= h.floorZ - .3) return [x, y, h.floorZ];
    }
    return null;
  }
}
