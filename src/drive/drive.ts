import './drive.css';
import { BODY, CORNER, model, seat } from '../street/bodywork.ts';
import type { Camera, Mount } from '../view/camera.ts';
import { Car, crosses, HANDLING, Obstacles, type Side, STEP, type Walls, type World } from './car.ts';
import type { VehicleFeed } from '../audio/dsp.ts';
import { clamp, Follower, type Vec3 } from '../engine/math.ts';
import type { Layer, Renderer, Way } from '../engine/renderer.ts';
import { Roads } from '../land/roads.ts';
import type { Surfaces } from '../land/surfaces.ts';
import { CAR, KINDS, type Net, type You } from '../street/traffic.ts';
import { VEHICLES } from '../street/vehicle-spec.ts';
import { Mirrors } from './mirrors.ts';
import type { Vehicles } from '../street/vehicles.ts';

/** What can be driven, in the order they are offered: kind, name and paint. */
const GARAGE: [number, string, number][] = VEHICLES.map((v, i) => [i, v.name, v.paint]);
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);

const SHADER = 'diagnostic(off, derivative_uniformity);' + BODY + /* wgsl */`
@group(0) @binding(4) var<storage, read> shapes: array<vec4f>;
@group(0) @binding(5) var<uniform> mine: Rig;
@vertex fn vsBody(@builtin(vertex_index) vi: u32) -> V { let a = shapes[vi * 2u]; return body(mine, a.xyz, bitcast<u32>(a.w), shapes[vi * 2u + 1u].xyz); }
@vertex fn vsShade(@builtin(vertex_index) vi: u32) -> V { return shade(mine, vi); }
`;
/** The vehicle you drive. It is drawn with the city, so at rest it costs nothing. */
class Mine implements Layer {
  readonly rig = new Float32Array(20); inside = false;
  private r: Renderer; private layout: GPUBindGroupLayout; private uniform: GPUBuffer; private shapes?: GPUBuffer; private bind?: GPUBindGroup; private pipes?: Record<Way, GPURenderPipeline[]>; private size = { open: 0, shut: 0, all: 0 };
  constructor(r: Renderer, wake: () => void) {
    this.r = r; const { device } = r; this.uniform = device.createBuffer({ size: 80, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.layout = r.layerLayout([{ type: 'read-only-storage' }, { type: 'uniform' }], GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT);
    void r.layerPipes(device.createShaderModule({ code: SHADER }), this.layout, ['vsShade', 'vsBody'], false, 0).then((p) => { this.pipes = p; wake(); }).catch(console.error);
  }
  use(kind: number) {
    const m = model(kind), data = Float32Array.from(m.v), old = this.shapes; this.size = { open: m.open, shut: m.shut, all: data.length / CORNER };
    this.shapes = this.r.device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }); this.r.device.queue.writeBuffer(this.shapes, 0, data); this.bind = this.r.layerBind(this.layout, [this.shapes, this.uniform]);
    if (old) void this.r.device.queue.onSubmittedWorkDone().then(() => old.destroy());
  }
  prepare() { this.r.device.queue.writeBuffer(this.uniform, 0, this.rig); }
  draw(p: GPURenderPassEncoder, way: Way) {
    if (!this.pipes || !this.bind) return; const [shade, body] = this.pipes[way], { open, shut, all } = this.size; p.setBindGroup(0, this.bind); p.setPipeline(shade!); p.draw(36); p.setPipeline(body!);
    if (!this.inside) p.draw(shut); else { if (open) p.draw(open); p.draw(all - shut, 1, shut); }
  }
  destroy() { void this.r.device.queue.onSubmittedWorkDone().then(() => { this.uniform.destroy(); this.shapes?.destroy(); }); }
}

export interface Place { x: number; y: number; z: number; yaw: number }
export interface Host {
  r: Renderer; cam: Camera; surfaces: Surfaces; net: Net; touch: boolean;
  tiles(): readonly Walls[]; ground(x: number, y: number): number;
  /** Has the map under a point arrived? */
  arrived(x: number, y: number): boolean;
  cars(): Vehicles | undefined; wake(): void; leave(): void; say(text: string, ms?: number): void;
}

/** Car mode: takes the camera, reads keys and touches, and shows the speed. Everything it makes goes away with `destroy`. */
export class Drive {
  readonly car = new Car(CAR); readonly roads: Roads;
  private h: Host; private mine: Mine; private mirrors: Mirrors; private walls: Obstacles; private pick = 0; private fresh = true; private stop = new AbortController();
  private keys = new Set<string>(); private pad = { steer: 0, go: 0, gasDown: false, brakeDown: false, gas: 0, brake: 0, leftDown: false, rightDown: false, mode: 'wheel' as 'wheel' | 'buttons' | 'tilt', ang: 0, wheelActive: false, tilt: 0, tiltOn: false, tiltSeen: false }; private steer = 0; private lastGo = 0; private lastHit = 0;
  private wheelSvg: SVGElement | null = null;
  private left = 0; private was = { x: 0, y: 0, yaw: 0, front: 0, rear: 0 }; private quiet = 0; private put?: Place;
  /** The camera: from inside or behind; which way it faces; how far it has been turned by hand and when; how far back it is; and shake after a knock. */
  private inside = false; private swing = new Follower(); private nod = new Follower(); private pitch = 0; private look = { yaw: 0, pitch: 0, at: -1e9 }; private back = 1; private shake = 0; private now = 0;
  private hud: HTMLElement; private shown = ''; private mount: Mount;
  private world: World;

  constructor(h: Host) {
    this.h = h; this.roads = new Roads(h.net); this.walls = new Obstacles(h.tiles); this.mine = new Mine(h.r, h.wake); h.r.scenery.push(this.mine); h.r.whole = true;
    this.mirrors = new Mirrors(h.r); h.r.mirrors = this.mirrors;
    this.world = { floor: (x, y, z) => { const f = this.roads.floor((a, b, c, up) => h.surfaces.at(a, b, c, up), x, y, z); return f.deck ? f : { ...f, wet: h.ground(x, y) < .03 }; }, sides: [], others: [] };
    this.mount = { eye: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, fov: 1, near: .3, moving: true, vx: 0, vy: 0, look: (x, y) => { this.look.yaw = clamp(this.look.yaw + x, -2.8, 2.8); this.look.pitch = clamp(this.look.pitch + y, -.5, .9); this.look.at = this.now; h.wake(); } };
    this.hud = this.panel(); this.bind(); this.choose(0);
  }

  /** Put the vehicle down. */
  place(p: Place) {
    this.walls.ready(p.x, p.y, 99); this.car.place(p.x, p.y, p.z, p.yaw, this.world); this.put = this.h.arrived(p.x, p.y) ? undefined : p; this.hold(); this.left = 0; this.fresh = true; this.quiet = 0; this.swing.set(p.yaw); this.pitch = 0; this.look = { yaw: 0, pitch: 0, at: -1e9 }; this.back = 1;
    this.h.cam.walk = true; this.h.cam.mount = this.mount; this.view(0); this.h.wake();
  }
  /** Back onto the nearest road, facing the way its traffic goes. */
  reset() { const c = this.car, p = this.roads.lane(c.x, c.y, c.yaw, c.z); if (p) this.place(p); }
  choose(i: number) {
    this.pick = (i + GARAGE.length) % GARAGE.length; const [kind, name] = GARAGE[this.pick]!; this.car.kind = kind; this.mine.use(kind); this.hud.querySelector('.kind')!.textContent = name; this.h.wake();
  }
  turnView() { this.inside = !this.inside; this.look = { yaw: 0, pitch: 0, at: -1e9 }; this.swing.set(this.car.yaw); this.hud.querySelector('.view span')!.textContent = this.inside ? 'Outside' : 'Driver'; this.h.wake(); }
  private hold() { const { x, y, yaw, front, rear } = this.car; this.was = { x, y, yaw, front, rear }; }
  /** What the traffic needs to know about you. */
  you(): You {
    const c = this.car, dx = Math.sin(c.yaw), dy = Math.cos(c.yaw), K = KINDS[c.kind]!, fresh = this.fresh; this.fresh = false;
    return { x: c.x + dx * c.lead, y: c.y + dy * c.lead, z: c.z, dx, dy, long: K.long / 2, wide: HANDLING[c.kind]!.wide, v: c.speed, fresh };
  }

  /** Telemetry for procedural vehicle audio. */
  audio(): VehicleFeed {
    const c = this.car, hit = this.lastHit; this.lastHit = 0;
    return { speed: c.speed, load: Math.abs(this.lastGo), braking: c.braking, hit, kind: c.kind, inside: this.inside };
  }
  /** True when in the driver's seat. */
  get isInside(): boolean { return this.inside; }

  /** Move on by dt seconds and point the camera. */
  advance(dt: number) {
    const c = this.car, k = this.keys, on = (...n: string[]) => +n.some((x) => k.has(x)); this.now += dt;
    // Progressive touch pedals ("squeeze first, stamp if held") and smooth rotary / button / tilt steering
    if (this.h.touch) {
      const p = this.pad, MAXA = 2.0;
      p.gas = p.gasDown ? Math.min(1, p.gas + dt * 3.5) : Math.max(0, p.gas - dt * 7);
      p.brake = p.brakeDown ? Math.min(1, p.brake + dt * (p.brake < 0.55 ? 3.5 : 0.95)) : Math.max(0, p.brake - dt * 8);
      p.go = p.gas - p.brake;
      if (p.mode === 'wheel') {
        if (!p.wheelActive) p.ang = Math.abs(p.ang) < 0.01 ? 0 : p.ang * Math.exp(-6 * dt);
        p.steer = Math.sign(p.ang) * Math.pow(Math.abs(p.ang) / MAXA, 1.15);
        if (this.wheelSvg) this.wheelSvg.style.transform = `rotate(${((p.ang * 180) / Math.PI).toFixed(1)}deg)`;
      } else if (p.mode === 'buttons') {
        const t = (p.rightDown ? 1 : 0) - (p.leftDown ? 1 : 0), d = t - p.steer;
        p.steer += clamp(d, -1, 1) * Math.min(1, dt * (t ? 3.2 : 7));
        if (!t && Math.abs(p.steer) < 0.01) p.steer = 0;
      } else {
        p.steer = Math.abs(p.tilt) < 0.06 ? 0 : p.tilt;
      }
    }
    const go = clamp(on('w', 'arrowup') - on('s', 'arrowdown') + this.pad.go, -1, 1), want = clamp(on('d', 'arrowright') - on('a', 'arrowleft') + this.pad.steer, -1, 1); this.steer = want; this.lastGo = go;
    const v = Math.hypot(c.vx, c.vy), s = Math.sin(c.yaw), q = Math.cos(c.yaw), ahead = 4 + v * .4, ready = this.h.arrived(c.x + s * ahead, c.y + q * ahead) && this.walls.ready(c.x, c.y);
    if (ready) {
      if (this.put) this.place(this.put);   // the flyover it was meant to stand on has only now arrived
      this.gather(v * dt + 1); this.left += dt; const input = { go, steer: this.steer, hand: k.has(' ') };
      while (this.left >= STEP) { this.hold(); c.step(input, this.world); this.left -= STEP; }
    }
    if (c.kerb > 0) {
      this.shake = Math.max(this.shake, clamp(c.kerb * 0.14, 0.06, 0.28));
      this.lastHit = Math.max(this.lastHit, c.kerb * 0.65);
      c.kerb = 0;
    }
    if (c.hit > 0) this.lastHit = Math.max(this.lastHit, c.hit);
    if (c.hit > 2.5) this.shake = Math.min(1, c.hit / 14); c.hit = 0;
    const still = !go && !want && v < .02 && Math.abs(c.steer) < .002 && Math.abs(c.roll) + Math.abs(c.dip) + Math.abs(c.heave) < .001; this.quiet = still ? this.quiet + dt : 0;
    this.view(dt); this.mount.moving = !ready || this.quiet < .8 || this.now - this.look.at < .3 || this.shake > .01; this.show(v, ready);
  }
  /** What is near enough to touch before the next frame. Where the map has a wall across a road, the road wins. */
  private gather(reach: number) {
    const c = this.car, H = HANDLING[c.kind]!, r = KINDS[c.kind]!.long / 2 + Math.abs(c.lead) + H.wide + reach, y = c.y, x = c.x, z = c.z, all: Side[] = this.walls.near(x, y, r, z + .5, z + Math.min(H.tall, 1.9));
    for (const [a, b, p, q] of this.h.surfaces.sides(x, y, z, r, .5, 1.7)) all.push([a, b, p, q]);
    this.world.sides = this.roads.clear(all, x, y, z, r); this.world.others = this.h.cars()?.around(x, y, r + 8) ?? [];
  }

  private view(dt: number) {
    const c = this.car, t = this.left / STEP, w = this.was, mix = (a: number, b: number) => a + (b - a) * t, x = mix(w.x, c.x), y = mix(w.y, c.y), yaw = w.yaw + turn(c.yaw - w.yaw) * t, zf = mix(w.front, c.front), zr = mix(w.rear, c.rear), half = c.base / 2, z = (zf + zr) / 2, slope = Math.atan2(zf - zr, c.base);
    const s = Math.sin(yaw), q = Math.cos(yaw), f: Vec3 = [s * Math.cos(slope), q * Math.cos(slope), Math.sin(slope)], l: Vec3 = [-q, s, 0], v = Math.hypot(c.vx, c.vy), m = this.mount, h = this.h, look = this.look;
    if (this.now - look.at > 1.2 && v > 2) { const k = ease(dt, 3); look.yaw -= look.yaw * k; look.pitch -= look.pitch * k; } this.shake *= Math.exp(-dt * 7); const jolt = Math.sin(this.now * 61) * this.shake;
    const aspect = h.cam.w / h.cam.h, wide = 2 * Math.atan(Math.tan(.47) / aspect), base = clamp(wide, this.inside ? 1.02 : .95, 1.5); m.fov = base + .1 * Math.min(1, v / 45) ** 2; m.vx = c.vx; m.vy = c.vy;
    if (dt) this.nod.to(c.dip - slope, dt, .22, .07); else this.nod.set(c.dip - slope);   // the driver's head rides over the start and end of a ramp
    if (this.inside) {
      const e = seat(c.kind), up: Vec3 = [-f[2] * s, -f[2] * q, Math.cos(slope)], ex = e.x + e.z * c.dip, ey = e.y - e.z * c.roll, ez = e.z - e.x * c.dip + e.y * c.roll + c.heave + jolt * .03;
      m.eye = [0, 1, 2].map((i) => [x, y, z][i]! + f[i]! * ex + l[i]! * ey + up[i]! * ez) as Vec3; this.swing.to(yaw, dt, .12, .2); m.yaw = this.swing.at + look.yaw;   // the head turns a moment after the car
      m.pitch = .02 + this.nod.at + look.pitch; m.roll = c.roll * .35 + jolt * .01; m.near = .08;
    } else {
      const K = KINDS[c.kind]!, large = K.large, tall = HANDLING[c.kind]!.tall, far = !large ? 2.4 + K.long * .95 : 5 + K.long * .9;
      this.swing.to(yaw, dt, .38, .7);   // no faster than the car turns, and never past it
      this.pitch += (-slope * .7 - this.pitch) * (dt ? ease(dt, 3) : 1);
      const a = this.swing.at + look.yaw, p = clamp((!large ? .17 : .24) + this.pitch + look.pitch, -.12, 1.2), from: Vec3 = [x + s * c.lead, y + q * c.lead, z + tall * .82 + .2], dir: Vec3 = [-Math.sin(a) * Math.cos(p), -Math.cos(a) * Math.cos(p), Math.sin(p)]; let room = 1;
      const end: Side = [from[0], from[1], from[0] + dir[0] * far, from[1] + dir[1] * far], mx = (end[0] + end[2]) / 2, my = (end[1] + end[3]) / 2, lo = from[2] + Math.min(0, dir[2]) * far, hi = from[2] + .3;
      for (const g of [...this.walls.near(mx, my, far / 2, lo, hi), ...h.surfaces.sides(mx, my, z, far / 2, tall, tall + 1)] as unknown as Side[]) if (crosses(g, end)) { const ux = end[2] - end[0], uy = end[3] - end[1], gx = g[2] - g[0], gy = g[3] - g[1], u = ((g[0] - end[0]) * gy - (g[1] - end[1]) * gx) / (ux * gy - uy * gx); room = Math.min(room, Math.max(.12, u - .5 / far)); }
      this.back += (room - this.back) * (dt ? ease(dt, room < this.back ? 10 : 2) : 1); this.back = Math.min(this.back, room + .4 / far); const d = far * this.back, e: Vec3 = [from[0] + dir[0] * d, from[1] + dir[1] * d, from[2] + dir[2] * d + (1 - this.back) * 1.9];   // with a wall close behind it looks down over the roof instead
      e[2] = Math.max(e[2], h.surfaces.at(e[0], e[1], from[2], .3).z + .5); const roof = h.surfaces.over(e[0], e[1], z, tall) - 2.1; if (roof > z + 1.2) e[2] = Math.min(e[2], roof); e[2] += jolt * .08;
      m.eye = e; m.yaw = a; m.pitch = p + .05 + (1 - this.back) ** 2 * .55; m.roll = 0; m.near = .2;
    }
    const H = HANDLING[c.kind]!;
    this.mirrors.pose = { active: this.inside, x, y, z: z + c.heave, yaw, slope, halfW: H.wide, tall: H.tall, lead: c.lead };
    const o = this.mine.rig, u = new Uint32Array(o.buffer), [ex, ey, ez] = m.eye; this.mine.inside = this.inside;
    o.set([x + s * half - ex, y + q * half - ey, zf + c.heave - ez, 0, x - s * half - ex, y - q * half - ey, zr + c.heave - ez], 0); u[7] = c.kind; u[8] = GARAGE[this.pick]![2]; o.set([c.spin, c.steer, c.steer * 5, c.roll, c.dip, +c.braking, +this.inside, 1, 1, 0], 9);
  }

  // --- what is on the screen
  private panel(): HTMLElement {
    const e = document.createElement('div'), icon = (d: string) => `<svg viewBox="0 0 24 24" width="20" height="20">${d}</svg>`; e.className = 'driving'; e.classList.toggle('touch', this.h.touch);
    const wheelSvg = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="43" fill="none" stroke="currentColor" stroke-opacity=".22" stroke-width="13.5"/><circle cx="50" cy="50" r="43" fill="none" stroke="currentColor" stroke-width="10"/><path d="M12 47c12-3 20-6 26-10h24c6 4 14 7 26 10v8c-12 0-18 2-23 7l-6 27h-18l-6-27c-5-5-11-7-23-7z" fill="currentColor" fill-opacity=".85"/><circle cx="50" cy="50" r="12" fill="var(--panel)"/><path d="M50 3.5v8" stroke="#ffab2e" stroke-width="5.5" stroke-linecap="round"/></svg>`;
    e.innerHTML = `<div class="dial panel" role="status" aria-label="Speed"><b>0</b><small>km/h</small><i class="limit" title="Speed limit" hidden></i></div>
      <div class="acts panel"><button class="view" title="Change view (C)">${icon('<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>')}<span>Driver</span></button><button class="swap" title="Change vehicle (V)">${icon('<path d="M4 16v-4l2-5h12l2 5v4zM4 12h16"/><circle cx="7.5" cy="17" r="1.5"/><circle cx="16.5" cy="17" r="1.5"/>')}<span class="kind"></span></button><button class="back" title="Back to the road (R)">${icon('<path d="M4 4v6h6M4.5 10a8 8 0 1 1-.5 4"/>')}<span>Reset</span></button><button class="exit" title="Leave car mode (Esc)">${icon('<path d="M6 6l12 12M18 6L6 18"/>')}<span>Exit</span></button></div>
      ${this.h.touch ? `<div class="wheel panel" aria-label="Steer">${wheelSvg}<div class="steer-pads" hidden><span class="pad-l" role="button" aria-label="Steer left">${icon('<path d="M15 6l-6 6 6 6"/>')}</span><span class="pad-r" role="button" aria-label="Steer right">${icon('<path d="M9 6l6 6-6 6"/>')}</span></div><span class="steer-mode" role="button" title="Switch steering mode">Wheel</span></div><div class="pedals"><button class="panel brake">Brake</button><button class="panel gas">Go</button></div>` : ''}`;
    document.body.append(e); document.body.classList.add('drive'); return e;
  }
  private bind() {
    const { signal } = this.stop, on = (s: string, f: () => void) => this.hud.querySelector<HTMLElement>(s)!.addEventListener('click', (e) => { f(); (e.currentTarget as HTMLElement).blur(); }, { signal });
    on('.view', () => this.turnView()); on('.swap', () => this.choose(this.pick + 1)); on('.back', () => this.reset()); on('.exit', () => this.h.leave());
    const KEYS = new Set('w a s d arrowup arrowdown arrowleft arrowright'.split(' ').concat(' ')), typing = (e: KeyboardEvent) => e.target instanceof HTMLElement && !!e.target.closest('input, select, textarea, dialog');
    addEventListener('keydown', (e: KeyboardEvent) => {
      const k = e.key.toLowerCase(); if (e.metaKey || e.ctrlKey || e.altKey || typing(e)) return;
      if (KEYS.has(k)) { e.preventDefault(); this.keys.add(k); this.h.wake(); } else if (!e.repeat && k === 'c') this.turnView(); else if (!e.repeat && k === 'v') this.choose(this.pick + 1); else if (!e.repeat && k === 'r') this.reset();
    }, { signal });
    addEventListener('keyup', (e: KeyboardEvent) => { this.keys.delete(e.key.toLowerCase()); }, { signal }); const drop = () => { this.keys.clear(); this.pad.go = this.pad.steer = this.pad.gas = this.pad.brake = 0; this.pad.gasDown = this.pad.brakeDown = this.pad.leftDown = this.pad.rightDown = this.pad.wheelActive = false; }; addEventListener('blur', drop, { signal }); document.addEventListener('visibilitychange', drop, { signal });
    if (!this.h.touch) return;
    const wheel = this.hud.querySelector<HTMLElement>('.wheel')!, svg = wheel.querySelector<SVGElement>('svg')!, pads = wheel.querySelector<HTMLElement>('.steer-pads')!, modeEl = wheel.querySelector<HTMLElement>('.steer-mode')!;
    this.wheelSvg = svg;
    const MAXA = 2.0, wrapA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    let wid = -1, lastA = 0, lx0 = 0, cx = 0, cy = 0, rad = 1;
    wheel.addEventListener('pointerdown', (e) => {
      if (this.pad.mode !== 'wheel' || (e.target as HTMLElement).closest('.steer-mode')) return;
      if (wid >= 0) return;
      wid = e.pointerId; this.pad.wheelActive = true; wheel.setPointerCapture(wid);
      const r = wheel.getBoundingClientRect(); cx = r.x + r.width / 2; cy = r.y + r.height / 2; rad = Math.min(r.width, r.height) / 2;
      lastA = Math.atan2(e.clientY - cy, e.clientX - cx); lx0 = e.clientX; this.h.wake();
    }, { signal });
    wheel.addEventListener('pointermove', (e) => {
      if (e.pointerId !== wid || this.pad.mode !== 'wheel') return;
      const a = Math.atan2(e.clientY - cy, e.clientX - cx);
      const far = Math.hypot(e.clientX - cx, e.clientY - cy) > rad * 0.35;
      // Near the hub, atan2 jumps erratically, so switch seamlessly to horizontal drag there
      this.pad.ang = clamp(this.pad.ang + (far ? wrapA(a - lastA) : ((e.clientX - lx0) / rad) * 1.4), -MAXA, MAXA);
      lastA = a; lx0 = e.clientX; this.h.wake();
    }, { signal });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) wheel.addEventListener(n, (e) => { if ((e as PointerEvent).pointerId === wid) { wid = -1; this.pad.wheelActive = false; } }, { signal });

    // Button steering pads
    const bindPad = (sel: string, set: (v: boolean) => void) => {
      const el = pads.querySelector<HTMLElement>(sel)!;
      el.addEventListener('pointerdown', (e) => { e.stopPropagation(); el.setPointerCapture(e.pointerId); el.classList.add('down'); set(true); this.h.wake(); }, { signal });
      for (const u of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(u, () => { el.classList.remove('down'); set(false); }, { signal });
    };
    bindPad('.pad-l', (v) => { this.pad.leftDown = v; });
    bindPad('.pad-r', (v) => { this.pad.rightDown = v; });

    // Tilt steering with 1.5 s fallback to wheel if deviceorientation never fires
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.beta === null && e.gamma === null) return;
      this.pad.tiltSeen = true;
      const a = screen.orientation?.angle ?? 0;
      const v = a === 90 ? e.beta : a === 270 || a === -90 ? -(e.beta ?? 0) : e.gamma;
      this.pad.tilt = clamp((v ?? 0) / 26, -1, 1);
      this.h.wake();
    };
    const setMode = (m: 'wheel' | 'buttons' | 'tilt') => {
      this.pad.mode = m; this.pad.ang = this.pad.steer = this.pad.tilt = 0; this.pad.leftDown = this.pad.rightDown = this.pad.wheelActive = false;
      svg.style.display = m === 'wheel' ? '' : 'none';
      pads.hidden = m !== 'buttons';
      modeEl.textContent = m === 'wheel' ? 'Wheel' : m === 'buttons' ? 'Btns' : 'Tilt';
      wheel.dataset.mode = m;
      if (this.pad.tiltOn && m !== 'tilt') { removeEventListener('deviceorientation', onTilt); this.pad.tiltOn = false; }
      if (m === 'tilt' && !this.pad.tiltOn) {
        this.pad.tiltOn = true; this.pad.tiltSeen = false;
        const D = (globalThis.DeviceOrientationEvent ?? {}) as unknown as { requestPermission?(): Promise<string> };
        Promise.resolve(D.requestPermission?.() ?? 'granted').then((res) => {
          if (res === 'granted' && this.pad.tiltOn) {
            addEventListener('deviceorientation', onTilt, { signal });
            setTimeout(() => { if (this.pad.tiltOn && !this.pad.tiltSeen) setMode('wheel'); }, 1500);
          } else if (this.pad.tiltOn) setMode('wheel');
        }, () => setMode('wheel'));
      }
    };
    modeEl.addEventListener('pointerdown', (e) => { e.stopPropagation(); }, { signal });
    modeEl.addEventListener('click', (e) => { e.stopPropagation(); const order = ['wheel', 'buttons', 'tilt'] as const; setMode(order[(order.indexOf(this.pad.mode) + 1) % 3]!); }, { signal });

    // Progressive gas & brake pedals
    const bindPedal = (sel: string, set: (v: boolean) => void) => {
      const b = this.hud.querySelector<HTMLElement>(sel)!;
      b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); b.classList.add('down'); set(true); this.h.wake(); }, { signal });
      for (const u of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(u, () => { b.classList.remove('down'); set(false); }, { signal });
    };
    bindPedal('.gas', (v) => { this.pad.gasDown = v; });
    bindPedal('.brake', (v) => { this.pad.brakeDown = v; });
    this.hud.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
  }
  private show(v: number, ready: boolean) {
    const c = this.car, on = this.roads.nearest(c.x, c.y, 14, c.z), kmh = on && on.away < this.h.net.half[on.road]! + 2 ? this.h.net.kmh[on.road]! : 0, text = `${Math.round(v * 3.6)}|${kmh}|${ready}`; if (text === this.shown) return; const was = this.shown.split('|'); this.shown = text;
    this.hud.querySelector('b')!.textContent = String(Math.round(v * 3.6)); const sign = this.hud.querySelector<HTMLElement>('.limit')!; if (kmh) sign.textContent = String(kmh); sign.hidden = !kmh; sign.classList.toggle('fast', v * 3.6 > kmh + 5);
    if (was[2] !== String(ready)) this.h.say(ready ? '' : 'Loading the road ahead…', 0);
  }
  destroy() {
    this.stop.abort(); this.hud.remove(); document.body.classList.remove('drive'); const { r, cam } = this.h; r.whole = false;
    if (r.mirrors === this.mirrors) r.mirrors = null; this.mirrors.destroy();
    const at = r.scenery.indexOf(this.mine); if (at >= 0) r.scenery.splice(at, 1); this.mine.destroy(); cam.mount = null; cam.walk = false;
  }
}
