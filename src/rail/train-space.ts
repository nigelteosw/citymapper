/** Walkable interior space for MRT/LRT trains: floor, walls, benches, open gangways and open doorway thresholds.
 * Pure geometry, so it can be tested without WebGPU or station meshes. */
import { doorCenters, doorWidth, section, type Stock } from './fleet.ts';
import type { Kind } from './model.ts';
import type { Space } from '../view/walk.ts';

export interface CarPose {
  x: number; y: number; z: number; yaw: number;
  kind: Kind; offset: number;
}

export interface TrainView {
  stock: Stock;
  cars: readonly CarPose[];
  /** 0 = closed, 1 = fully open. Left is +y in car frame, right is -y. */
  doorLeft: number;
  doorRight: number;
}

export interface TrainHit {
  train: TrainView;
  car: CarPose;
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

const DOOR_OPEN = .62;

/** Test whether world point (x, y, z) is on a walkable floor of `train`, returning local car coords if so. */
export function probeTrain(train: TrainView, x: number, y: number, z: number, allowBridge = true): TrainHit | null {
  const s = train.stock, t = section(s), Wi = t.half - t.wall, hw = doorWidth(s) / 2;
  const nl = s.look.face.length, cab = s.look.interior.cab;
  let best: TrainHit | null = null;

  for (const car of train.cars) {
    const floorZ = car.z + t.floor;
    if (Math.abs(z - floorZ) > 1.35) continue;
    const len = car.kind === 'mid' ? s.length : s.endLength, half = len / 2;
    const dx = x - car.x, dy = y - car.y;
    if (Math.abs(dx) > half + 2.5 || Math.abs(dy) > half + 2.5) continue;
    const cy = Math.cos(car.yaw), sy = Math.sin(car.yaw);
    const lx = cy * dx + sy * dy, ly = -sy * dx + cy * dy;

    const ahead = car.kind === 'front' || car.kind === 'both';
    const behind = car.kind === 'back' || car.kind === 'both';
    const bodyX0 = behind ? -half + nl : -half + .3;
    const bodyX1 = ahead ? half - nl : half - .3;
    // Walkable longitudinal limits inside the car
    const minX = behind ? (cab ? bodyX0 + .25 : -half + .65) : (s.family === 'metro' ? -half - .05 : bodyX0 + .25);
    const maxX = ahead ? (cab ? bodyX1 - .25 : half - .65) : (s.family === 'metro' ? half + .05 : bodyX1 - .25);
    if (lx < minX || lx > maxX) continue;

    const doors = doorCenters(s, car.kind).filter((d) => d - hw > bodyX0 + .15 && d + hw < bodyX1 - .15);
    const nearDoor = doors.some((d) => Math.abs(lx - d) <= hw - .18);
    const inVestibule = doors.some((d) => Math.abs(lx - d) <= hw + .14);
    const inGangway = s.family === 'metro' && ((!behind && lx < bodyX0 + .15) || (!ahead && lx > bodyX1 - .15));
    const inNose = (!cab) && ((behind && lx < bodyX0) || (ahead && lx > bodyX1));

    const openSide = (ly >= 0 && train.doorLeft > DOOR_OPEN) || (ly <= 0 && train.doorRight > DOOR_OPEN);
    const inOpenDoor = nearDoor && openSide && Math.abs(ly) <= t.half + .45;

    let inside = false;
    if (inGangway) {
      inside = Math.abs(ly) <= .56;
    } else if (inNose) {
      inside = Math.abs(ly) <= Math.max(.45, Wi * s.look.face.taper - .22);
    } else if (inVestibule) {
      inside = Math.abs(ly) <= Wi - .22;
    } else {
      // Seating bay: keep walker in the aisle between the facing benches
      inside = Math.abs(ly) <= Wi - .46;
    }

    if (inside || (allowBridge && inOpenDoor)) {
      const hit: TrainHit = { train, car, lx, ly, u: car.offset + lx, inside, inOpenDoor, floorZ };
      if (!best || (hit.inside && !best.inside)) best = hit;
    }
  }
  return best;
}

/** Composite walkable space combining a station (if loaded) and all nearby trains. */
export class TrainSpace implements Space {
  base: Space | null;
  private trains: () => readonly TrainView[];

  constructor(base: Space | null, trains: () => readonly TrainView[]) {
    this.base = base;
    this.trains = trains;
  }

  probe(x: number, y: number, z: number, allowBridge = true): TrainHit | null {
    for (const tr of this.trains()) {
      const h = probeTrain(tr, x, y, z, allowBridge);
      if (h) return h;
    }
    return null;
  }

  floor(x: number, y: number, z: number): number {
    const h = this.probe(x, y, z, true);
    if (h) return h.floorZ;
    return this.base ? this.base.floor(x, y, z) : NaN;
  }

  tread(ax: number, ay: number, bx: number, by: number, z: number): number | undefined {
    const ha = this.probe(ax, ay, z, true);
    const hb = this.probe(bx, by, z, true);
    if (!ha && !hb) return this.base?.tread(ax, ay, bx, by, z);

    // Substep along the segment so walls and closed doors cannot be tunnelled through
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / .12));
    let curZ = z;
    let onTrain = !!ha;
    for (let i = 1; i <= n; i++) {
      const px = ax + (bx - ax) * (i - 1) / n, py = ay + (by - ay) * (i - 1) / n;
      const qx = ax + (bx - ax) * i / n, qy = ay + (by - ay) * i / n;
      const hq = this.probe(qx, qy, curZ, true);
      if (hq) {
        // Stepping from platform into train: must enter via an open doorway bridge or already be on the train
        if (!onTrain && !hq.inOpenDoor) return NaN;
        // If crossing from platform to train, ensure station has no closed PSD blocking the edge
        if (!onTrain && this.base) {
          const baseZ = this.base.floor(px, py, curZ);
          if (!Number.isNaN(baseZ)) {
            const step = this.base.tread(px, py, qx, qy, curZ);
            // base.tread returns NaN both for a solid PSD and for stepping off the platform edge;
            // the open doorway bridge is only present when doors > 0.5 (and PSD solid turns off at > 0.6).
            void step;
          }
        }
        curZ = hq.floorZ;
        onTrain = true;
      } else {
        // Stepping off the train back onto the platform (only allowed if we were at an open doorway)
        const hp = this.probe(px, py, curZ, true);
        if (onTrain && hp && !hp.inOpenDoor) return NaN;
        const baseFloor = this.base ? this.base.floor(qx, qy, curZ) : NaN;
        if (Number.isNaN(baseFloor)) return NaN;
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
    if (this.probe(x, y, z, true)) return true;
    return this.base ? this.base.owns(x, y, z) : false;
  }

  walls(z: number): [number, number, number, number][] {
    return this.base ? this.base.walls(z) : [];
  }

  carry(x: number, y: number, z: number): [number, number] | null {
    if (this.probe(x, y, z, false)) return null;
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
