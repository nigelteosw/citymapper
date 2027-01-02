/**
 * People in the MRT: in from the pavement, through the gates, down to the platform, aboard when the doors open, along with the train, and out again at
 * the other end. No drawing and no browser APIs here, so tests can run it.
 *
 * In a station people follow the lines of a book (pipeline/footways.ts worked them out from its floors and walls), so nothing is searched here.
 * Aboard they belong to their car. Everyone moves in steps of STEP seconds on the trains' own clock: each step gives where they are now and will be one
 * step on, and the graphics card does the rest. A train runs to a timetable, so where it will be is known exactly, and nobody slides in their seat.
 */
import { PERSON, SIT, someone, STAND, stir, WALK, type Walker as Taken } from '../../street/crowd.ts';
import type { Stock } from '../fleet.ts';
import type { Kind } from '../model.ts';
import { carLocalToWorld, DOOR_OPEN, type CarPose, doorsOf, worldToCarLocal, places } from '../train-space.ts';
import type { Book } from './book.ts';

export const STEP = .2;
/** Seconds between two people through one door, and how long before the doors shut nobody steps aboard any more. */
const APART = .85, LAST = 3.2;
/** How long (s) a way in waits for someone who walks past it anyway; then people come along the pavement for it. */
const PATIENCE = 4;
/** How near (m) to the eye or a station a train must be to have people in it, and where they are let go. */
const ABOARD = 330, GONE = 430;

/** A train as the rail layer hands it over for one step. */
export interface TrainNow {
  /** The same object every time. */
  id: object; stock: Stock; kinds: readonly Kind[];
  /** Its cars now and one step on; the same array length as `kinds`. */
  now: readonly CarPose[]; next: readonly CarPose[];
  /** Place in the book's `tracks` where it stands, or -1; whether the line ends here; how far its doors are open, and seconds until they begin to shut. */
  track: number; ends: boolean; open: number; shuts: number;
  /** Near the end of its line, where few are aboard. */ quiet: boolean;
  /** Someone is riding it: keep its people however far the station is. */
  mine: boolean;
}
/** The people on the pavements, with whom these change places. */
export interface Street {
  /** Someone who walks past this point of a pavement at this moment, taken out of the crowd, or null. */
  take(run: number, s: number): Taken | null;
  give(run: number, s: number, who: Taken): void;
  /** The way along a pavement to this point of it. */
  along(run: number, s: number, way: number, far: number): number[];
}
/** What a station lends to those who walk in it. */
export interface Hall { book: Book; out(s: number, t: number): [number, number]; ground: number; /** height of the pavement, or of the station's own steps where it has any */ street(x: number, y: number): number; gate(row: number, lane: number, paid: boolean): void; busy: number }

/** What the drawing may ask of someone. */
export interface Seen { readonly x: number; readonly y: number; readonly z: number; readonly train: object | null; /** between the pavement and the door */ readonly outdoors: boolean }

interface Line { key: string; p: Float32Array; cum: Float32Array; len: number; k: 'w' | 'e' | 's' | 'g' | 'x'; gate?: readonly [number, number, boolean] }
const FOOT = 0, FILE = 1, IN = 2, RIDE = 3, OUT = 4;
class Person {
  mode = FOOT; x = 0; y = 0; z = 0; turn = 0; stride = 0; pose = WALK; /** where they were a step ago */ px = 0; py = 0; pz = 0; pturn = 0; pstride = 0; /** steps lived, and whether they are on their way out of sight */ age = 0; gone = false;
  look: number; speed: number; side: number;
  /** On foot: the lines ahead, which one, and how far along it. */ legs: Line[] = []; leg = 0; d = 0; held = 0; /** how far from the end of this line they must stay, for those who are nearer to what comes next */ ahead = -1;
  /** What comes after the lines: a file at a door, or a pavement. */ track = -1; door = -1; file = 0; exit = -1;
  /** Aboard: the train, the car, where in it, and the way there or to the door. */ train: object | null = null; car = 0; lx = 0; ly = 0; face = 0; seat = -1; path: [number, number][] = []; wait = 0;
  get outdoors() { return this.mode === FOOT && this.legs[this.leg]?.k === 'x'; }
  constructor(random: () => number) { [this.look, this.speed] = someone(random); this.side = .15 + random() * .85; }
}
/** What is kept of a train near by. */
interface Load { at: TrainNow; seen: number; people: Person[]; taken: Set<number>; /** since its doors opened, and when each door is next free */ since: number; doors: Map<number, number>; called: boolean }

export class Passengers {
  /** Seconds on the trains' clock, as of the last step; 0 to 24, and how wet it is. */
  time = 0; hour = 12; rain = 0; steps = 0; /** Milliseconds the last step took. */ ms = 0;
  readonly people = new Set<Person>(); private loads = new Map<object, Load>(); private hall: Hall | null = null; private lines = new Map<string, Line>(); private files = new Map<string, Person[]>(); private due: number[] = []; private wish = new Map<number, number>(); private most: number; private seed: number; private back = new Map<number, [number, (number | number[])[]][]>(); /** how many are on foot in the station */ private afoot = 0; private busyLanes = new Map<string, Person[]>(); private heads = new Map<string, Person[]>();
  constructor(most = 420, seed = 1) { this.most = most; this.seed = seed; }
  private random = () => { let t = this.seed = this.seed + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  private pick<T>(l: readonly T[]): T { return l[Math.floor(this.random() * l.length)]!; }

  // --- the station
  /** Move into another station, or none: whoever walks in the old one is let go, and those aboard stay. */
  enter(hall: Hall | null) {
    for (const p of [...this.people]) if (p.mode === FOOT || p.mode === FILE || p.mode === OUT) this.drop(p); else if (p.mode === IN) this.settle(p);
    this.hall = hall; this.afoot = 0; this.lines.clear(); this.files.clear(); this.wish.clear(); this.back.clear(); if (!hall) return; const b = hall.book;
    this.due = b.tracks.map(() => this.random() * 8); b.out.forEach(([t, e, c]) => { const l = this.back.get(t); if (l) l.push([e, c]); else this.back.set(t, [[e, c]]); });
    for (const l of this.loads.values()) l.called = false;
    // as if it had been open all along: people wait, and others are on their way in and out
    b.tracks.forEach((_, i) => { const rate = this.rate(i), n = Math.min(60, Math.round(rate * 75 * (.5 + this.random()))), m = Math.round(rate * 90); for (let k = 0; k < n; k++) this.arrive(i, 1); for (let k = 0; k < m; k++) this.arrive(i, this.random()); for (let k = 0; k < m; k++) this.depart(i, this.random()); });
  }
  /** People a second who come for a track's trains. */
  private rate(track: number) { const h = this.hall!, doors = h.book.tracks[track]!.doors.length; return (doors > 12 ? .26 : .15) * stir(this.hour) * h.busy * (1 - .2 * this.rain); }
  private line(key: string): Line | null {
    let l = this.lines.get(key); if (l) return l; const h = this.hall!, b = h.book; let p: number[], k: Line['k'] = 'w', gate: Line['gate'];
    if (key[0] === 'p' && !key.includes('>')) { const q = b.ports[+key.slice(1)]!; p = q.line; k = q.k; if (q.gate) gate = [q.gate[0], q.gate[1], false]; }
    else if (key[0] === 'e') {   // from a way in to the pavement, or `in` from there
      const e = b.exits[+key.slice(2)]!; if (!e.walk) return null; const P: number[] = []; for (let i = 0; i < e.walk.length; i += 2) P.push(b.origin[0] + e.walk[i]! / 10, b.origin[1] + e.walk[i + 1]! / 10); if (key[1] === 'i') { const R: number[] = []; for (let i = P.length - 2; i >= 0; i -= 2) R.push(P[i]!, P[i + 1]!); P.splice(0, P.length, ...R); }
      if (P.length === 2) P.push(P[0]! + .01, P[1]!);   // a door that opens onto the pavement itself
      // close enough together to follow the ground, and the steps up to the door
      const q: number[] = [], n = P.length / 2; for (let i = 0; i < n; i++) { const x = P[i * 2]!, y = P[i * 2 + 1]!, w = i && i < n - 1 ? .25 : 0; if (i) { const X = P[i * 2 - 2]!, Y = P[i * 2 - 1]!, m = Math.ceil(Math.hypot(x - X, y - Y) / .5); for (let k = 1; k < m; k++) { const u = X + (x - X) * k / m, v = Y + (y - Y) * k / m; q.push(u, v, h.street(u, v), .25); } } q.push(x, y, h.street(x, y), w); }
      this.lines.set(key, l = measured(key, new Float32Array(q), 'x')); return l;
    } else { const q = b.ways[key]; if (!q) return null; p = q; }
    const n = p.length / 4, out = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const [x, y] = h.out(p[i * 4]! / 100, p[i * 4 + 1]! / 100); out.set([x, y, p[i * 4 + 2]! / 100 + h.ground, p[i * 4 + 3]! / 100], i * 4); }
    this.lines.set(key, l = measured(key, out, k, gate)); return l;
  }
  /** Ports in turn, one lane of each row of gates: the one with the fewest on it. */
  private chain(from: string, ports: (number | number[])[], to: (last: string) => string | null, inward: boolean): Line[] | null {
    const legs: Line[] = []; let at = from;
    for (const c of ports) {
      const all = (Array.isArray(c) ? [...c] : [c]).filter((p) => this.hall!.book.ways[`${at}>p${p}`]); if (!all.length) return null;
      const load = (p: number) => (this.busyLanes.get(`p${p}`)?.length ?? 0) + (this.busyLanes.get(`${at}>p${p}`)?.length ?? 0) * .5 + this.random() * 1.5; let p = all[0]!, best = 1e9; for (const q of all) { const v = load(q); if (v < best) { best = v; p = q; } }
      const a = this.line(`${at}>p${p}`), b = this.line(`p${p}`); if (!a || !b) return null; if (b.gate) (b as { gate: Line['gate'] }).gate = [b.gate[0], b.gate[1], !inward]; legs.push(a, b); at = `p${p}`;
    }
    const key = to(at), last = key === null ? null : this.line(key); if (key === null) return null; if (!last) return null; legs.push(last); return legs;
  }
  /** Someone for a track: from the pavement (`done` 0), from part of the way, or already waiting (1). */
  private arrive(track: number, done: number, who?: Taken, exit = -1, from: Line | null = null): boolean {
    const b = this.hall!.book, ways = b.into.filter((q) => q[1] === track && (exit < 0 || q[0] === exit)); if (!ways.length || this.afoot >= this.most) return false; const [x, , ports] = this.pick(ways);
    const spot = this.place(track); if (!spot) return false; const [door, file] = spot;
    const legs = this.chain(`x${x}`, ports, (at) => { for (const q of [`${at}>t${track}d${door}${'ab'[file]}`]) if (b.ways[q]) return q; return null; }, true); if (!legs) return false;
    const walk = this.line(`ei${x}`); if (walk) legs.unshift(walk); if (walk && from) legs.unshift(from); const p = new Person(this.random); if (who) { p.look = who.look; p.speed = who.speed; }
    this.afoot++; p.legs = legs; p.track = track; p.door = door; p.file = file; this.people.add(p); this.files.get(this.key(p))!.push(p);
    if (done >= 1) { p.mode = FILE; const [X, Y, Z] = this.spot(p); p.x = X; p.y = Y; p.z = Z; p.turn = this.faces(p); p.pose = STAND; p.age = 9; }
    else { this.forward(p, done); if (who) { p.x = who.x; p.y = who.y; p.z = who.z; p.turn = who.turn; p.stride = who.stride; p.age = 9; } else if (done) p.age = 9; }
    this.keep(p); return true;
  }
  /** Someone on the way out, part of the way from a track; for the first moments of a station. */
  private depart(track: number, done: number) {
    if (this.afoot >= this.most) return; const d = Math.floor(this.random() * this.hall!.book.tracks[track]!.doors.length), w = this.wayOut(track, d); if (!w) return; const p = new Person(this.random); this.leave(p, w); this.people.add(p); this.afoot++; p.age = 9; this.forward(p, .02 + done * .97); this.keep(p);
  }
  private forward(p: Person, done: number) { let all = 0; for (const l of p.legs) all += l.len; let d = all * done; p.leg = 0; while (p.leg < p.legs.length - 1 && d > p.legs[p.leg]!.len) d -= p.legs[p.leg++]!.len; p.d = Math.min(d, p.legs[p.leg]!.len); this.stand(p); }
  /** A door and a file with room, the emptier the likelier. */
  private place(track: number): [number, number] | null {
    const doors = this.hall!.book.tracks[track]!.doors; let best: [number, number] | null = null, load = 1e9;
    for (let k = 0; k < 7; k++) { const d = Math.floor(this.random() * doors.length), f = this.random() < .5 ? 0 : 1, room = doors[d]!.f[f]!.length / 2, id = `${track}/${d}/${f}`; let q = this.files.get(id); if (!q) this.files.set(id, q = []); if (q.length < room) { const v = q.length + this.random() * 1.4; if (v < load) { load = v; best = [d, f]; } } } return best;
  }
  private key(p: Person) { return `${p.track}/${p.door}/${p.file}`; }
  /** Where the place of someone in a file is. Whoever gets there first stands at the front. */
  private spot(p: Person): [number, number, number] {
    const h = this.hall!, d = h.book.tracks[p.track]!.doors[p.door]!, q = this.files.get(this.key(p))!, f = d.f[p.file]!, i = Math.min(f.length / 2 - 1, q.filter((o) => o.mode === FILE).indexOf(p)); const [x, y] = h.out(f[Math.max(0, i) * 2]! / 100, f[Math.max(0, i) * 2 + 1]! / 100); return [x, y, d.e[2] / 100 + h.ground];
  }
  private edge(track: number, door: number): { x: number; y: number; z: number; nx: number; ny: number } { const h = this.hall!, d = h.book.tracks[track]!.doors[door]!, [x, y] = h.out(d.e[0] / 100, d.e[1] / 100), [a, b] = h.out((d.e[0] + d.n[0]) / 100, (d.e[1] + d.n[1]) / 100), l = Math.hypot(a - x, b - y) || 1; return { x, y, z: d.e[2] / 100 + h.ground, nx: (a - x) / l, ny: (b - y) / l }; }
  private faces(p: Person) { const e = this.edge(p.track, p.door); return Math.atan2(-e.ny, -e.nx); }
  /** From a door to a way out of the station, or to another line. */
  private wayOut(track: number, door: number): { legs: Line[]; exit: number; to?: [number, number, number] } | null {
    const b = this.hall!.book, from = `t${track}d${door}o`, change = b.change.filter((c) => c[0] === track);
    if (change.length && this.random() < .35) { const [, to, ports] = this.pick(change), spot = this.place(to); if (spot) { const legs = this.chain(from, ports, (at) => { const q = `${at}>t${to}d${spot[0]}${'ab'[spot[1]]}`; return b.ways[q] ? q : null; }, true); if (legs) return { legs, exit: -1, to: [to, ...spot] }; } }
    const all = this.back.get(track) ?? []; for (let k = 0; k < 5 && all.length; k++) { const [e, ports] = this.pick(all), legs = this.chain(from, ports, (at) => b.ways[`${at}>x${e}`] ? `${at}>x${e}` : null, false); if (!legs) continue; const walk = this.line(`eo${e}`); if (walk) legs.push(walk); return { legs, exit: e }; } return null;
  }
  private leave(p: Person, w: NonNullable<ReturnType<Passengers['wayOut']>>) { p.legs = w.legs; p.leg = 0; p.d = 0; p.exit = w.exit; p.mode = FOOT; p.train = null; p.track = -1; if (w.to) { [p.track, p.door, p.file] = w.to; this.files.get(this.key(p))!.push(p); } }
  private drop(p: Person) { this.people.delete(p); if (p.track >= 0) { const q = this.files.get(this.key(p)), i = q ? q.indexOf(p) : -1; if (i >= 0) q!.splice(i, 1); } const l = p.train && this.loads.get(p.train); if (l) { l.people = l.people.filter((o) => o !== p); if (p.seat >= 0) l.taken.delete(p.car * 1000 + p.seat); } }
  private keep(p: Person) { p.px = p.x; p.py = p.y; p.pz = p.z; p.pturn = p.turn; p.pstride = p.stride; }

  // --- aboard
  private settle(p: Person) { const l = p.train && this.loads.get(p.train); if (!l) { this.drop(p); return; } const q = places(l.at.stock, l.at.kinds[p.car]!)[p.seat]; if (!q) { this.drop(p); return; } p.mode = RIDE; p.lx = q.x; p.ly = q.y; p.face = q.turn; p.pose = q.sit ? SIT : STAND; p.path = []; }
  /** A free place in a car, near a door if there is one. */
  private free(l: Load, car: number, near: number, seatsFirst = .7): number {
    const all = places(l.at.stock, l.at.kinds[car]!); let best = -1, load = 1e9; const sit = this.random() < seatsFirst; all.forEach((q, i) => { if (l.taken.has(car * 1000 + i)) return; const v = Math.abs(q.x - near) * .25 + (q.sit === sit ? 0 : 3) + this.random() * 2.5; if (v < load) { load = v; best = i; } }); return best;
  }
  private board(t: TrainNow): Load {
    const l: Load = { at: t, seen: this.time, people: [], taken: new Set(), since: -1, doors: new Map(), called: false }; this.loads.set(t.id, l); const full = (t.quiet ? .16 : .5) * stir(this.hour) * (.6 + this.random() * .5);
    t.kinds.forEach((kind, car) => { const all = places(t.stock, kind); for (let n = Math.round(all.length * full * (.7 + this.random() * .6)); n-- > 0;) { const s = this.free(l, car, (this.random() - .5) * 18); if (s < 0) break; const p = new Person(this.random); p.train = t.id; p.car = car; p.seat = s; l.taken.add(car * 1000 + s); l.people.push(p); this.people.add(p); this.settle(p); p.age = 9; this.ride(p, t, true); this.keep(p); } }); return l;
  }
  private ride(p: Person, t: TrainNow, first = false) { const car = t.next[p.car]!, [x, y, z] = carLocalToWorld(car, p.lx, p.ly, floorOf(t.stock)); p.x = x; p.y = y; p.z = z; const to = car.yaw + p.face; p.turn = first ? to : p.pturn + wrap(to - p.pturn); }
  /** The car and door of a train that stands at a platform door, and the side it is on. */
  private doorAt(t: TrainNow, x: number, y: number): { car: number; at: number; side: number } | null {
    for (let c = 0; c < t.now.length; c++) { const [lx, ly] = worldToCarLocal(t.now[c]!, x, y, floorOf(t.stock)); for (const d of doorsOf(t.stock, t.kinds[c]!)) if (Math.abs(d - lx) < .6 && Math.abs(ly) < t.stock.width / 2 + 1) return { car: c, at: d, side: Math.sign(ly) }; } return null;
  }
  /** Trains at the platforms: who gets off is chosen as it draws up, and then the doors let them through one by one, first off, then on. */
  private serve(l: Load) {
    const t = l.at, h = this.hall; if (!h || t.track < 0) { if (l.called) { l.since = -1; l.doors.clear(); l.called = false; for (const p of l.people) if (p.mode === OUT && !p.path.length) this.settle(p); } return; }
    const doors = h.book.tracks[t.track]!.doors;
    if (!l.called) {
      l.called = true; const map = doors.map((_, i) => { const e = this.edge(t.track, i), q = this.doorAt(t, e.x, e.y); return q && { ...q, i }; }).filter((q) => !!q), share = t.ends ? 1 : Math.min(.6, this.rate(t.track) * 130 * (.7 + this.random() * .6) / Math.max(1, l.people.length)); const load = new Map<number, number>();
      for (const p of l.people) { if (p.mode !== RIDE || this.random() > share) continue; let best = -1, v = 1e9; for (const q of map) if (q.car === p.car) { const w = Math.abs(q.at - p.lx) + (load.get(q.i) ?? 0) * 2.5; if (w < v) { v = w; best = q.i; } } if (best < 0) continue; load.set(best, (load.get(best) ?? 0) + 1); p.mode = OUT; p.door = best; p.path = []; p.wait = 0; p.track = -1; }
    }
    if (t.open < DOOR_OPEN) { if (l.since >= 0 && t.shuts <= 0) for (const p of l.people) if (p.mode === OUT && !p.path.length) this.settle(p); return; } if (l.since < 0) l.since = this.time;
    const free = (i: number) => this.time >= (l.doors.get(i) ?? 0);
    for (let i = 0; i < doors.length; i++) {
      if (!free(i)) continue; const e = this.edge(t.track, i), q = this.doorAt(t, e.x, e.y); if (!q) continue;
      const off = l.people.filter((p) => p.mode === OUT && p.door === i), next = off.filter((p) => !p.path.length).sort((a, b) => Math.abs(a.lx - q.at) - Math.abs(b.lx - q.at))[0], ly = q.side * (t.stock.width / 2 - .55);
      if (next && t.shuts > 1 + (Math.abs(next.lx - q.at) + 3) / next.speed) {
        const w = this.wayOut(t.track, i); if (w && this.busyLanes.get(w.legs[0]!.key)?.some((o) => o.d < .7)) continue; if (!w) { this.settle(next); l.doors.set(i, this.time + .2); continue; } this.release(l, next); next.legs = w.legs; next.exit = w.exit; if (w.to) { [next.track, next.door, next.file] = w.to; this.files.get(this.key(next))!.push(next); } else next.track = -1;
        const lane = (this.random() - .5) * .5; next.path = [[next.lx, Math.sign(next.ly) * Math.min(.25, Math.abs(next.ly))], [q.at + lane, q.side * .2], [q.at + lane, ly], [q.at + lane * .7, q.side * (t.stock.width / 2 + .75)]]; next.pose = WALK; l.doors.set(i, this.time + APART); continue;
      }
      // those who get on wait until the door is clear, though not for ever
      if (off.length && this.time - l.since < 9 || t.shuts < LAST) continue;
      const one = [0, 1].map((f) => this.files.get(`${t.track}/${i}/${f}`)?.find((p) => p.mode === FILE && p.held > 2)).filter((p) => !!p).sort((a, b) => b!.held - a!.held)[0]; if (!one || t.shuts < 1 + (Math.hypot(one.x - e.x, one.y - e.y) + 1.6) / one.speed) continue; const car = q.car, seat = this.free(l, car, q.at, .92); if (seat < 0) continue;
      const file = this.files.get(this.key(one))!; file.splice(file.indexOf(one), 1); const s = places(t.stock, t.kinds[car]!)[seat]!, lane = (one.file ? -1 : 1) * .3 * 1, [lx, ly0] = worldToCarLocal(t.now[car]!, one.x, one.y, floorOf(t.stock)); void ly0;
      one.train = t.id; one.car = car; one.seat = seat; l.taken.add(car * 1000 + seat); l.people.push(one); one.track = -1; one.mode = IN; const out = q.side * (t.stock.width / 2 + .7), to = lx < q.at ? -Math.abs(lane) : Math.abs(lane); one.lx = lx; one.ly = worldToCarLocal(t.now[car]!, one.x, one.y, floorOf(t.stock))[1]; one.path = [[q.at + to, out], [q.at + to * .8, ly], [q.at, q.side * .2], [s.x, Math.sign(s.y) * Math.min(.25, Math.abs(s.y))], [s.x, s.y]]; l.doors.set(i, this.time + APART * .8);
    }
  }
  private release(l: Load, p: Person) { if (p.seat >= 0) { l.taken.delete(p.car * 1000 + p.seat); p.seat = -1; } }

  // --- a step
  /** Move everyone on. `trains` are those near by; `eye` is where the view is; `street` the crowd on the pavements, while it can be seen. */
  step(time: number, trains: readonly TrainNow[], eye: readonly number[], street: Street | null) {
    const t0 = typeof performance === 'undefined' ? 0 : performance.now(), dt = STEP; this.time = time; this.steps++; for (const p of this.people) { this.keep(p); if (p.age < 250) p.age++; if (p.gone) this.drop(p); }
    for (const t of trains) { let l = this.loads.get(t.id); const c = t.now[t.now.length >> 1]!, far = Math.hypot(c.x - eye[0]!, c.y - eye[1]!); if (!l) { if (far > ABOARD && !t.mine && t.track < 0 || this.people.size - this.afoot > this.most * 1.6) continue; l = this.board(t); } l.at = t; if (far < GONE || t.mine || t.track >= 0) l.seen = time; }
    for (const [id, l] of this.loads) if (l.seen < time - .01) { for (const p of l.people) this.people.delete(p); this.loads.delete(id); }
    this.busyLanes.clear(); this.afoot = 0; for (const p of this.people) if (p.mode === FILE) this.afoot++; else if (p.mode === FOOT) { this.afoot++; const k = p.legs[p.leg]!.key, q = this.busyLanes.get(k); if (q) q.push(p); else this.busyLanes.set(k, [p]); } for (const q of this.busyLanes.values()) if (q.length > 1) q.sort((a, b) => b.d - a.d);
    // whoever makes for the same gate, escalator or stairs, from whichever side, falls in behind those nearer to it
    this.heads.clear(); for (const p of this.people) { p.ahead = -1; const next = p.mode === FOOT ? p.legs[p.leg + 1] : undefined; if (!next || next.k === 'w' || next.k === 'x') continue; const left = p.legs[p.leg]!.len - p.d; if (left > 7) continue; const q = this.heads.get(next.key); if (q) q.push(p); else this.heads.set(next.key, [p]); }
    for (const q of this.heads.values()) { const left = (p: Person) => p.legs[p.leg]!.len - p.d; q.sort((a, b) => left(a) - left(b)); const gap = q[0]!.legs[q[0]!.leg + 1]!.k === 's' ? .32 : .6; for (let i = 1; i < q.length; i++) q[i]!.ahead = left(q[i - 1]!) + gap; }
    for (const l of this.loads.values()) this.serve(l);
    if (this.hall) this.come(eye, street);
    for (const q of [...this.busyLanes.values()]) q.forEach((p, i) => { if (p.mode === FOOT) this.walk(p, dt, q, i, street); });
    for (const p of this.people) if (p.mode === FILE) this.queue(p, dt); else if (p.mode === IN || p.mode === OUT || p.mode === RIDE) this.within(p, dt);
    this.ms = typeof performance === 'undefined' ? 0 : performance.now() - t0;
  }
  /** New people at the ways in. One in sight is taken from those who walk past; elsewhere they set out from the pavement. */
  private come(eye: readonly number[], street: Street | null) {
    const b = this.hall!.book;
    b.tracks.forEach((_, i) => { const r = this.rate(i); this.due[i]! -= STEP; if (this.due[i]! > 0 || r <= 0) return; this.due[i] = -Math.log(1 - this.random() * .98) / r; const ways = b.into.filter((q) => q[1] === i); if (!ways.length) return; const e = this.pick(ways)[0]; const exit = b.exits[e]!, walk = this.line(`ei${e}`);
      if (!walk) { this.arrive(i, 0, undefined, e); return; } const near = street && Math.hypot(walk.p[0]! - eye[0]!, walk.p[1]! - eye[1]!) < 170 && exit.run !== undefined; if (!near) this.arrive(i, 0, undefined, e); else this.wish.set(e * 100 + i, this.time); });
    for (const [k, since] of this.wish) { const e = Math.floor(k / 100), i = k % 100, exit = b.exits[e]!, who = street?.take(exit.run!, exit.s!); if (who) { this.wish.delete(k); if (!this.arrive(i, 0, who, e)) street!.give(exit.run!, exit.s!, who); } else if (this.time - since > PATIENCE || !street) { this.wish.delete(k); if (street) this.arrive(i, 0, undefined, e, this.approach(street, e)); } }
  }
  /** The last stretch of pavement before a way in, for those who come along it to this station: on whichever side it is longer, or either. */
  private approach(street: Street, e: number): Line | null {
    const x = this.hall!.book.exits[e]!, walk = this.line(`ei${e}`)!, ends = [-1, 1].map((way) => { const key = `ea${e}${way}`, had = this.lines.get(key); if (had) return had; const P = street.along(x.run!, x.s!, way, 45), q: number[] = []; for (let i = 0; i < P.length; i += 2) q.push(P[i]!, P[i + 1]!, this.hall!.street(P[i]!, P[i + 1]!), .5); q.push(walk.p[0]!, walk.p[1]!, walk.p[2]!, 0); if (q.length < 8) return null; const l = measured(key, new Float32Array(q), 'x'); this.lines.set(key, l); return l; }).filter((l) => !!l);
    const long = ends.filter((l) => l!.len > 18); return long.length ? this.pick(long) : ends.sort((a, b) => b!.len - a!.len)[0] ?? null;
  }
  /** Along the lines, behind whoever is ahead on the same one. */
  private walk(p: Person, dt: number, row: Person[], i: number, street: Street | null) {
    const l = p.legs[p.leg]!, tight = l.k === 'e' || l.k === 'g'; let v = (l.k === 'e' ? .75 : p.speed * (l.k === 's' ? .62 : 1)) * dt; const was = p.d;
    for (let k = i - 1; k >= 0 && k > i - 5; k--) { const o = row[k]!; if (o.mode !== FOOT || o.legs[o.leg] !== l) continue; const gap = o.d - p.d; if (gap > 1.3) break; if (tight || Math.hypot(o.x - p.x, o.y - p.y) < .48 + gap * .2) { const room = gap - (tight ? .78 : .62); if (room < v) { v = Math.max(0, room); if (!tight && p.held++ > 12) { p.side = this.random(); p.held = 0; v = p.speed * dt * .5; } } } }
    if (p.ahead >= 0) v = Math.max(0, Math.min(v, l.len - p.ahead - p.d));
    if (!p.d && l.gate) this.hall?.gate(l.gate[0], l.gate[1], l.gate[2]);
    let d = p.d + v;
    while (d >= p.legs[p.leg]!.len) {
      const next = p.legs[p.leg + 1]; if (!next) { this.arrived(p, street); return; }
      if (next.k === 'e' || next.k === 'g') { const q = this.busyLanes.get(next.key); let last = 1e9; if (q) for (const o of q) if (o !== p && o.legs[o.leg] === next) last = Math.min(last, o.d); if (last < .8) { d = p.legs[p.leg]!.len - .001; break; } }
      d -= p.legs[p.leg]!.len; p.leg++; p.held = 0; if (next.gate) this.hall?.gate(next.gate[0], next.gate[1], next.gate[2]); const q = this.busyLanes.get(next.key); if (!q) this.busyLanes.set(next.key, [p]);
    }
    p.d = d; this.stand(p, Math.max(.1, v * 1.5)); const gone = Math.hypot(p.x - p.px, p.y - p.py); p.pose = l.k === 'e' && p.legs[p.leg]!.k === 'e' || v < .03 && p.d - was < .03 ? STAND : WALK; if (p.pose === WALK) p.stride += gone * 4.5;
  }
  /** Put someone where their line says, to the left of its middle as the custom is on stairs. */
  private stand(p: Person, most = 1e9) {
    const l = p.legs[p.leg]!, c = l.cum, P = l.p; let a = 0; const n = c.length - 2; while (a < n && c[a + 1]! < p.d) a++; const len = c[a + 1]! - c[a]! || 1, f = Math.min(1, Math.max(0, (p.d - c[a]!) / len)), i = a * 4, dx = P[i + 4]! - P[i]!, dy = P[i + 5]! - P[i + 1]!, h = Math.hypot(dx, dy) || 1, room = (P[i + 3]! + (P[i + 7]! - P[i + 3]!) * f) * (l.k === 'e' ? .6 : 1) * (l.k === 'g' ? 0 : p.side);
    let x = P[i]! + dx * f - dy / h * room, y = P[i + 1]! + dy * f + dx / h * room; if (most < 1e3) { const a = x - p.x, b = y - p.y, r = Math.hypot(a, b); if (r > most) { x = p.x + a * most / r; y = p.y + b * most / r; } }
    const z = P[i + 2]! + (P[i + 6]! - P[i + 2]!) * f, climb = Math.max(.2, most); p.x = x; p.y = y; p.z = most < 1e3 ? p.z + Math.max(-climb, Math.min(climb, z - p.z)) : z; if (len > .02) this.face(p, Math.atan2(dy, dx), l.k === 'e' ? .5 : .9);
  }
  private face(p: Person, to: number, most: number) { const d = wrap(to - p.turn); p.turn += p.age ? Math.max(-most, Math.min(most, d)) : d; }
  /** At the end of the lines: into the file at a door, or out on the pavement. */
  private arrived(p: Person, street: Street | null) {
    if (p.track >= 0) { const q = this.files.get(this.key(p))!; q.splice(q.indexOf(p), 1); let k = q.findIndex((o) => o.mode !== FILE); if (k < 0) k = q.length; q.splice(k, 0, p); p.mode = FILE; p.held = 0; p.d = 0; this.queue(p, STEP); return; }
    const e = p.exit >= 0 ? this.hall!.book.exits[p.exit]! : undefined; if (street && e?.run !== undefined) { street.give(e.run, e.s!, { x: p.x, y: p.y, z: p.z, turn: p.turn, stride: p.stride, look: p.look, speed: p.speed }); this.drop(p); } else p.gone = true;
  }
  /** In a file: up to the place that has come free, then face the train. */
  private queue(p: Person, dt: number) {
    const [x, y, z] = this.spot(p), dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy), v = p.speed * .8 * dt; p.z = z; if (d > .03) { const f = Math.min(1, v / d); p.x += dx * f; p.y += dy * f; if (d > .25) this.face(p, Math.atan2(dy, dx), .9); else this.face(p, this.faces(p), .5); p.stride += Math.min(v, d) * 4.5; p.pose = WALK; p.held = d < .3 ? p.held + dt : 0; } else { p.pose = STAND; p.held += dt; this.face(p, this.faces(p), .5); }
  }
  /** In a car: sitting, standing, or on the way from or to its door. */
  private within(p: Person, dt: number) {
    const l = p.train && this.loads.get(p.train); if (!l) { this.drop(p); return; } const t = l.at;
    if (p.path.length) {
      let v = p.speed * (p.mode === OUT ? 1 : .95) * dt; const ax = p.lx, ay = p.ly; while (p.path.length && v > 0) { const [x, y] = p.path[0]!, dx = x - p.lx, dy = y - p.ly, d = Math.hypot(dx, dy); if (d <= v) { p.lx = x; p.ly = y; v -= d; p.path.shift(); } else { p.lx += dx / d * v; p.ly += dy / d * v; v = 0; } }
      const dx = p.lx - ax, dy = p.ly - ay, far = Math.hypot(dx, dy); p.pose = WALK; p.stride += far * 4.5; if (far > .02) { const car = t.next[p.car]!; p.face = wrap(p.turn - car.yaw); const to = Math.atan2(dy, dx), d = wrap(to - p.face); p.face += Math.max(-.9, Math.min(.9, d)); }
      this.ride(p, t);
      if (!p.path.length) { if (p.mode === IN) this.settle(p); else { l.people = l.people.filter((o) => o !== p); const legs = p.legs; p.train = null; p.mode = FOOT; p.leg = 0; p.d = 0; if (legs.length) { const q = legs[0]!; legs[0] = measured(q.key, join([p.x, p.y, p.z, 0], q.p), q.k); } } }
      return;
    }
    this.ride(p, t);
  }

  // --- for the drawing
  /** Write what the graphics card needs, farthest first in three bands, as the crowd does. `skip` leaves out whoever cannot be seen. */
  write(out: Float32Array, eye: readonly number[], close: number, mid: number, far: number, skip: (who: Seen, far: number) => boolean): [number, number, number] {
    const bits = new Uint32Array(out.buffer, out.byteOffset, out.length), most = Math.floor(out.length / PERSON), bands: Person[][] = [[], [], []];
    for (const p of this.people) { const d = Math.hypot(p.x - eye[0]!, p.y - eye[1]!, p.z - eye[2]!); if (d > far || skip(p, d)) continue; bands[d < close ? 2 : d < mid ? 1 : 0]!.push(p); }
    let n = 0; const all = [...bands[0]!, ...bands[1]!, ...bands[2]!]; if (all.length > most) all.splice(0, all.length - most);
    for (const p of all) { const o = n++ * PERSON; out[o] = p.px; out[o + 1] = p.py; out[o + 2] = p.pz; out[o + 3] = p.pturn; out[o + 4] = p.pstride; out[o + 5] = p.x; out[o + 6] = p.y; out[o + 7] = p.z; out[o + 8] = p.turn; out[o + 9] = p.stride; bits[o + 10] = p.look; bits[o + 11] = p.pose | (p.age <= 1 ? 1 : p.gone ? 2 : 0) << 2 | (this.rain > .15 && p.mode === FOOT && p.legs[p.leg]!.k === 'x' ? 16 : 0); }
    const c = Math.min(n, bands[2]!.length), b = Math.min(n, c + bands[1]!.length); return [n, b, c];
  }
  /** For tests. */
  count() { const c = { foot: 0, file: 0, in: 0, ride: 0, out: 0 }; for (const p of this.people) c[(['foot', 'file', 'in', 'ride', 'out'] as const)[p.mode]!]++; return c; }
  list() { return [...this.people].map((p) => ({ mode: p.mode, x: p.x, y: p.y, z: p.z, px: p.px, py: p.py, pz: p.pz, pose: p.pose, leg: p.legs[p.leg]?.key, k: p.legs[p.leg]?.k, d: p.d, train: p.train, track: p.track, age: p.age, gone: p.gone, lx: p.lx, ly: p.ly, car: p.car, look: p.look, who: p as object })); }
}
export const MODES = { FOOT, FILE, IN, RIDE, OUT } as const;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const floorOf = (s: Stock) => s.family === 'metro' ? 1.1 : s.family === 'apm' ? .85 : .4;
const join = (a: number[], b: Float32Array) => { const o = new Float32Array(b.length + 4); o.set(a); o.set(b, 4); return o; };
function measured(key: string, p: Float32Array, k: Line['k'], gate?: Line['gate']): Line { const n = p.length / 4, cum = new Float32Array(n); for (let i = 1; i < n; i++) cum[i] = cum[i - 1]! + Math.hypot(p[i * 4]! - p[i * 4 - 4]!, p[i * 4 + 1]! - p[i * 4 - 3]!, p[i * 4 + 2]! - p[i * 4 - 2]!); return { key, p, cum, len: cum[n - 1]!, k, ...(gate && { gate }) }; }
