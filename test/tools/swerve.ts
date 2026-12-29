// Runs the real traffic at places all over the island and counts vehicles that swerve: turning harder than any driver would at that speed, or slipping sideways.
// node test/tools/swerve.ts [places] [map folder]. LIST=1 prints the worst spots as x, y.
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { decode, KINDS, TICK, Traffic } from '../../src/street/traffic.ts';

const places = +(process.argv[2] ?? 60), file = `${process.argv[3] ?? new URL('../../public/city', import.meta.url).pathname}/traffic.bin`, b = fs.readFileSync(file), net = decode(new Uint8Array(b[0] === 0x1f ? gunzipSync(b) : b));
let seed = 11; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647, bend = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const HARD = 4, spots = new Map<string, number>(), kinds: Record<string, number> = {}; let metres = 0, seconds = 0, swerves = 0, wild = 0, slips = 0, flips = 0; const pull: number[] = [], who = new Set<string>(); let vehicles = 0;
for (let n = 0; n < places; n++) {
  const e = Math.floor(random() * net.roads), k = net.first[e]!, t = new Traffic(net, 1500, n + 1), eye = { x: net.px[k]!, y: net.py[k]!, z: 400, dx: 0, dy: 1, wide: 3.2, px: 900 }, last = new Map<number, { x: number; y: number; rx: number; ry: number; yaw: number; rate: number; road: number; kind: number }>(), seen = new Set<number>();
  for (let s = 0; s < 45 / TICK; s++) {
    t.step(eye); const now = t.list(), here = new Set<number>();
    for (const v of now) {
      here.add(v.id); const yaw = Math.atan2(v.x - v.rx, v.y - v.ry), o = last.get(v.id), moved = o ? Math.hypot(v.x - o.x, v.y - o.y) : 0; let rate = 0;
      if (o && o.kind === v.kind && moved < 9 && moved > .15) {
        seen.add(v.id); const turn = bend(yaw - o.yaw), speed = moved / TICK, g = Math.abs(turn) / TICK * speed; rate = turn; metres += moved; seconds += TICK; pull.push(g);
        const slip = Math.abs(bend(Math.atan2(v.x - o.x, v.y - o.y) - o.yaw)), side = Math.sin(slip) * moved, hard = g > HARD && Math.abs(turn) > .035, jump = side > .5 && slip > .5 && speed > 5;
        if (hard) swerves++; if (g > 9 && Math.abs(turn) > .06) wild++; if (jump) slips++; if (Math.abs(turn) > .05 && Math.abs(o.rate) > .05 && turn * o.rate < 0) flips++;
        if (hard || jump) { who.add(`${n},${v.id}`); const at = `${Math.round(v.x / 10) * 10},${Math.round(v.y / 10) * 10}`; spots.set(at, (spots.get(at) ?? 0) + 1); const kind = v.road === o.road ? 'along a road' : 'at a join or turn'; kinds[kind] = (kinds[kind] ?? 0) + 1; }
      }
      last.set(v.id, { x: v.x, y: v.y, rx: v.rx, ry: v.ry, yaw, rate, road: v.road, kind: v.kind });
    }
    for (const id of last.keys()) if (!here.has(id)) last.delete(id);
  }
  vehicles += seen.size;
}
pull.sort((a, b) => a - b); const q = (f: number) => pull[Math.floor(f * (pull.length - 1))]!.toFixed(2), km = metres / 1000;
console.log(`${places} places, ${vehicles} vehicles, ${km.toFixed(0)} km, ${(seconds / 3600).toFixed(1)} hours`);
console.log(`swerves (over ${HARD} m/s2 sideways) ${swerves}, ${(swerves / km).toFixed(2)} a km; wild (over 9) ${wild}, ${(wild / km).toFixed(2)} a km; sideways slips ${slips}, ${(slips / km).toFixed(2)} a km; one way then the other ${flips}, ${(flips / km).toFixed(2)} a km`);
console.log(`vehicles that swerved in 45 s: ${(who.size / vehicles * 100).toFixed(1)}%; places ${spots.size};`, kinds, `sideways pull, half / 95% / 99% / 99.9%: ${[.5, .95, .99, .999].map(q).join(' / ')}`);
if (process.env['LIST']) console.log(JSON.stringify([...spots].sort((a, b) => b[1] - a[1]).slice(0, 40)));
void KINDS;
