// Drives along real roads all over the island, without a browser, and reports where a car is held up, thrown off or sinks. node test/roadtest.ts [drives] [seed]
// KEYS=1 drives as with a keyboard: keys are fully down or up, and are changed eight times a second, a moment late. KIND=0 to 7 picks the vehicle.
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Car, Obstacles, type Side, STEP, type World } from '../src/car.ts';
import { decodeTile, type Manifest } from '../src/format.ts';
import { raised, Surfaces } from '../src/surfaces.ts';
import { Roads } from '../src/roads.ts';
import { Terrain } from '../src/terrain.ts';
import { decode } from '../src/traffic.ts';
const dir = new URL('../public/city/', import.meta.url), get = (f: string) => { const b = fs.readFileSync(new URL(f, dir)); return new Uint8Array(b[0] === 0x1f ? gunzipSync(b) : b); };
const m = JSON.parse(fs.readFileSync(new URL('manifest.json', dir), 'utf8')) as Manifest, terrain = new Terrain(m, get('terrain.bin')), surfaces = new Surfaces((x, y) => terrain.at(x, y)), tiles: { x: number; y: number; walls: Uint32Array }[] = [];
for (const t of m.tiles) { const [a, b] = t.id.split('_').map(Number) as [number, number], x = m.x0 + a * m.tile, y = m.y0 + b * m.tile; t.gz.forEach((g, l) => { if (!g) return; const d = decodeTile(get(`${t.id}.${l}.bin`)), r = raised(d.prims[1]); tiles.push({ x, y, walls: d.prims[0] }); if (r) surfaces.add(x, y, r); }); }
const net = decode(get('traffic.bin')), roads = new Roads(net), drives = +(process.argv[2] ?? 1500); let seed = +(process.argv[3] ?? 7); const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const faults = new Map<string, number[][]>(), fault = (what: string, c: Car, extra = 0) => { const l = faults.get(what) ?? []; l.push([Math.round(c.x), Math.round(c.y), +c.z.toFixed(1), +extra.toFixed(1)]); faults.set(what, l); }; let km = 0, raisedKm = 0, frames = 0, ms = 0, wide = 0, lost = 0, time = 0; const keys = !!process.env.KEYS, kind = +(process.env.KIND ?? 0);
for (let n = 0; n < drives; n++) {
  let d = Math.floor(random() * net.roads) * 2; if (!net.cls[d >> 1] && random() < .5) { n--; continue; } const path: [number, number, number, number][] = [];
  for (let k = 0, len = 0; k < 40 && len < 600; k++) {                      // where a careful driver would go: along the middle of the left lane
    const e = d >> 1, a = net.first[e]!, b = net.first[e + 1]!, side = net.oneway[e] ? 0 : net.half[e]! / 2, o = [...Array(b - a).keys()].map((i) => d & 1 ? b - 1 - i : a + i);
    for (let i = 0; i + 1 < o.length; i++) { const p = o[i]!, q = o[i + 1]!, l = Math.hypot(net.px[q]! - net.px[p]!, net.py[q]! - net.py[p]!) || 1, dx = (net.px[q]! - net.px[p]!) / l, dy = (net.py[q]! - net.py[p]!) / l; for (let u = 0; u < l; u += 2) path.push([net.px[p]! + dx * u - dy * side, net.py[p]! + dy * u + dx * side, net.pz[p]! + (net.pz[q]! - net.pz[p]!) * u / l, net.kmh[e]! / 3.6]); }
    len += net.length[e]!; const node = net.to[d]!, outs = [...net.outs.subarray(net.outAt[node]!, net.outAt[node + 1]!)].filter((q) => q !== (d ^ 1)); if (!outs.length) break; d = outs[Math.floor(random() * outs.length)]!;
  }
  if (path.length < 30) continue; const walls = new Obstacles(() => tiles.filter((t) => Math.abs(t.x + 500 - path[0]![0]) < 2200 && Math.abs(t.y + 500 - path[0]![1]) < 2200)), w: World = { floor: (x, y, z) => { const f = roads.floor((a, b, c, up) => surfaces.at(a, b, c, up), x, y, z); return { ...f, wet: !f.deck && terrain.at(x, y) < .03 }; }, sides: [], others: [] };
  const c = new Car(kind), [x0, y0, z0] = path[0]!, [x1, y1] = path[3]!; walls.ready(x0, y0, 99); c.place(x0, y0, z0, Math.atan2(x1 - x0, y1 - y0), w); if (Math.abs(c.z - z0) > .7) fault('starts at the wrong height', c, c.z - z0);
  let at = 0, slow = 0, off = 0, press = 0, foot = 0, next = [0, 0];
  for (let t = 0; t < 60 && at < path.length - 12; t += 1 / 60) {
    const t0 = performance.now(); walls.ready(c.x, c.y, 9); const v = Math.hypot(c.vx, c.vy), r = 5 + v / 60; const sides: Side[] = walls.near(c.x, c.y, r, c.z + .5, c.z + 1.45); for (const [a, b, p, q] of surfaces.sides(c.x, c.y, c.z, r, .5, 1.7)) sides.push([a, b, p, q]); w.sides = roads.clear(sides, c.x, c.y, c.z, r);
    while (at < path.length - 1 && Math.hypot(path[at + 1]![0] - c.x, path[at + 1]![1] - c.y) < Math.hypot(path[at]![0] - c.x, path[at]![1] - c.y) + .5) at++;
    const aim = path[Math.min(path.length - 1, at + 3 + Math.round(v * .25))]!, far = path[Math.min(path.length - 1, at + 8 + Math.round(v * .9))]!, dir = Math.atan2(aim[0] - c.x, aim[1] - c.y), bend = Math.abs(Math.atan2(Math.sin(Math.atan2(far[0] - aim[0], far[1] - aim[1]) - c.yaw), Math.cos(Math.atan2(far[0] - aim[0], far[1] - aim[1]) - c.yaw)));
    const err = Math.atan2(Math.sin(dir - c.yaw), Math.cos(dir - c.yaw)), want = Math.min(path[at]![3], 4 + 14 / Math.max(bend, .05)); const x = c.x, y = c.y; if (Math.round(t * 60) % 8 === 0) { [press, foot] = next as [number, number]; next = [Math.abs(err) > .07 ? Math.sign(err) : 0, v < want ? 1 : v > want + 4 ? -1 : 0]; }
    for (let k = 0; k < 2; k++) c.step(keys ? { go: foot, steer: press, hand: false } : { go: v < want ? .7 : v > want + 2 ? -.6 : 0, steer: Math.max(-1, Math.min(1, err * 4)), hand: false }, w, STEP);
    { let d = Infinity; for (let k = Math.max(0, at - 3); k < Math.min(path.length, at + 4); k++) d = Math.min(d, Math.hypot(path[k]![0] - c.x, path[k]![1] - c.y)); wide += d; if (d > 3) lost++; time += 1 / 60; }
    ms += performance.now() - t0; frames++; const moved = Math.hypot(c.x - x, c.y - y) / 1000; km += moved; const z = path[at]![2]; if (z - terrain.at(c.x, c.y) > 2) raisedKm += moved;
    if (c.hit > 4) { const away = ([a, b, p, q]: Side) => { const dx = p - a, dy = q - b, u = Math.min(1, Math.max(0, ((c.x - a) * dx + (c.y - b) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(c.x - a - dx * u, c.y - b - dy * u); };
      const bare = surfaces.sides(c.x, c.y, c.z, 5, .5, 1.7).some((s) => away([s[0], s[1], s[2], s[3]]) < 3.2), wall = walls.near(c.x, c.y, 5, c.z + .5, c.z + 1.45).some((s) => away(s) < 3.2), road = roads.nearest(c.x, c.y, 30, c.z), on = road && road.away < net.half[road.road]! - .8;
      if (process.env.WHERE) { const l = [...surfaces.sides(c.x, c.y, c.z, 5, .5, 1.7).map((s) => ['p', ...s] as const), ...walls.near(c.x, c.y, 5, c.z + .5, c.z + 1.45).map((s) => ['w', ...s] as const)].sort((a, b) => away(a.slice(1, 5) as unknown as Side) - away(b.slice(1, 5) as unknown as Side))[0]; if (l) { let near = 99; for (let u = 0; u <= 1; u += .02) near = Math.min(near, roads.nearest(+l[1]! + (+l[3]! - +l[1]!) * u, +l[2]! + (+l[4]! - +l[2]!) * u, 30, c.z)?.away ?? 99); console.log('AT', on ? 'on' : 'off', l[0], Math.round(c.x), Math.round(c.y), 'half', net.half[road?.road ?? 0]!.toFixed(1), 'wall from middle', near.toFixed(1), 'car from middle', (road?.away ?? 99).toFixed(1), 'path off', Math.hypot(path[at]![0] - c.x, path[at]![1] - c.y).toFixed(1)); } }
      fault(c.wet ? 'thought it was in the sea' : `hit ${bare ? 'a parapet or pier' : wall ? 'a building' : 'a step'} ${on ? 'on the road' : 'after leaving the road'}`, c, c.hit); break; } c.hit = 0; slow = v < .7 ? slow + 1 : 0; if (t > 2 && slow > 90) { fault('stuck', c); break; }
    off = Math.abs(c.z - z) > 2.5 ? off + 1 : 0; if (off > 20) { fault('wrong level', c, c.z - z); break; }
  }
}
console.log(`${km.toFixed(0)} km driven, ${raisedKm.toFixed(1)} km of it raised; ${(ms / frames).toFixed(3)} ms a frame; ${(wide / frames).toFixed(2)} m from the path on average, over 3 m from it ${(lost / frames * 100).toFixed(1)}% of the time, ${(km * 3600 / time).toFixed(0)} km/h`); for (const [k, l] of faults) console.log(k, l.length, JSON.stringify(l.slice(0, 12)));
