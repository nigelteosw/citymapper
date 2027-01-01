/** Runs people through stations without a browser and lists what they do wrong. node test/tools/commute.ts [minutes] [slug,slug | every=N] */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { load } from './stationdata.ts';
import { bookFile, type Book } from '../../src/rail/station/book.ts';
import { edges, trainsNear, type Running } from '../../src/rail/station/berths.ts';
import { MODES, Passengers, STEP } from '../../src/rail/station/passengers.ts';
import { mapOf, plain, plan as lay, settle, slugs } from '../../src/rail/station/refit.ts';
import { Rooms } from '../../src/rail/station/space.ts';
import { buildSchedule } from '../../src/rail/schedule.ts';
import { LINE_STOCK, STOCK } from '../../src/rail/fleet.ts';
import { carLayout } from '../../src/rail/model.ts';
import { DOOR_OPEN } from '../../src/rail/train-space.ts';

export async function commute(minutes: number, only: string[] | number) {
  let why = 0; const D = await load(), names = slugs(D.net), out = [], base = D.rail(); const every = typeof only === 'number' ? only : 1;
  const all = base.stations.map((s, i) => ({ i, slug: names.get(plain(s.name)), lines: s.lines.length })).filter((q) => q.slug && q.lines).filter((q, k) => typeof only === 'number' ? k % every === 0 : only.includes(q.slug!));
  for (const { i, slug } of all) {
    const rail = D.rail(), { net: fit, plan } = lay(D.kit, D.net, D.facts, slug!, rail.routes, D.ground), bindings = settle(rail, i, plan), m = mapOf(plan), book = JSON.parse(gunzipSync(readFileSync(`public/city/${bookFile(plain(slug!))}`)).toString()) as Book;
    const g = (x: number, y: number) => D.ground(x, y), kitOf = new D.kit.Kit({ text: new D.kit.Text() }); D.kit.draw(kitOf, plan, { network: fit, facts: D.facts }); const rooms = new Rooms(plan, kitOf, g, g); const trains: Running[] = []; for (const route of rail.routes) { if (!route.stops.some((q) => q[1] === i)) continue; const sched = buildSchedule(route), stock = STOCK[(LINE_STOCK[route.line] ?? LINE_STOCK.NS!)[0]!]!; for (const phase of sched.phases) trains.push({ route, sched, phase, stock, layout: carLayout(stock), hide: false }); }
    const P = new Passengers(420, 7), stops = edges(book, bindings); P.hour = 8.3; let gates = 0; P.time = 5000;
    P.enter({ book, out: m.out, ground: m.ground, street: (x, y) => { const z = g(x, y) + .06, q = rooms.stoop(x, y, z); return Number.isNaN(q) ? z : Math.max(z, q); }, gate: () => { gates++; }, busy: 1 });
    const bad = new Map<string, number>(), note = (w: string) => bad.set(w, (bad.get(w) ?? 0) + 1), was = new Map<object, { mode: number; x: number; y: number; z: number; ly: number }>(); let boarded = 0, off = 0, left = 0, seen = 0, close = 0, ms = 0, peak = 0;
    for (let n = 0; n < minutes * 60 / STEP; n++) {
      const time = 5000 + n * STEP, near = trainsNear(trains, time, [...m.origin, 0], 300, stops); P.step(time, near, [m.origin[0], m.origin[1], m.ground], null); ms += P.ms; const L = P.list(); peak = Math.max(peak, L.length); const now = new Map(was); was.clear();
      const foot = L.filter((p) => p.mode === MODES.FOOT || p.mode === MODES.FILE);
      for (const p of L) {
        const o = now.get(p.who); was.set(p.who, p); if (!o) continue; const d = Math.hypot(p.x - o.x, p.y - o.y), up = Math.abs(p.z - o.z);
        if (!Number.isFinite(p.x + p.y + p.z)) { note('nowhere'); if (process.env.WHY && why++ < 6) console.log('NaN', slug, JSON.stringify({ ...p, who: 0, train: 0 }), 'was', JSON.stringify({ ...o, who: 0, train: 0 })); } if (o.mode === MODES.FILE && p.mode === MODES.IN) boarded++; if (o.mode === MODES.OUT && p.mode === MODES.FOOT) off++;
        if (p.mode !== MODES.RIDE && o.mode !== MODES.RIDE) { if (d > .62) { note(`jumps ${o.mode}>${p.mode}`); if (process.env.WHY && why++ < 25) console.log(slug, d.toFixed(2), (o as unknown as { leg: string; d: number }).leg, (o as unknown as { d: number }).d.toFixed(2), p.leg, p.d.toFixed(2), 'age', p.age, p.gone, 'train', !!p.train, 'track', p.track); }; if (up > .5) { note(`drops ${o.mode}>${p.mode}`); if (process.env.WHY && why++ < 400) console.log('drop', slug, (p.z - o.z).toFixed(2), (o as unknown as { leg: string }).leg, p.leg); } }
        if (p.mode === MODES.IN || p.mode === MODES.OUT) { const t = near.find((q) => q.id === p.train), half = t ? t.stock.width / 2 : 1.5; if (t && Math.abs(p.ly) > half - .35 && Math.abs(p.ly) < half + .35 && t.open < DOOR_OPEN) note('through a closed door'); if (t && t.now[0] !== t.next[0] && Math.abs(p.ly) > half - .35) note('beside a moving train'); }
      }
      for (const o of now.keys()) if (!was.has(o)) left++;
      if (n % 10 === 0) for (const p of foot) { const k = (p as unknown as { k: string }).k; if (p.mode === MODES.FOOT && k !== 'w') continue; if (Number.isNaN(rooms.floor(p.x, p.y, p.z + .2))) { if (Math.abs(p.z - g(p.x, p.y)) < .6) continue; /* on the doorstep */ note('no floor'); if (process.env.WHY && why++ < 400) console.log('no floor', slug, [p.x - m.origin[0], p.y - m.origin[1], p.z - m.ground].map((v) => v.toFixed(1)).join(), p.mode, (p as unknown as { leg: string }).leg, (p as unknown as { d: number }).d.toFixed(1)); } else { const [q, w] = rooms.m.in(p.x, p.y), v = rooms.tight(q, w, p.z - m.ground); if (v > .2) { note('in a wall'); if (process.env.WHY && why++ < 400) console.log('wall', slug, v.toFixed(2), p.mode, (p as unknown as { leg: string }).leg, (p as unknown as { d: number }).d.toFixed(1)); } } }
      if (n % 10 === 0) for (let a = 0; a < foot.length; a++) { seen++; for (let b = a + 1; b < foot.length; b++) if (Math.abs(foot[a]!.z - foot[b]!.z) < .5 && Math.hypot(foot[a]!.x - foot[b]!.x, foot[a]!.y - foot[b]!.y) < .28) { close++; break; } }
    }
    out.push({ slug: slug!, tracks: book.tracks.length, bound: stops.size, boarded, off, left, gates, peak, overlap: +(100 * close / Math.max(1, seen)).toFixed(1), ms: +(ms / (minutes * 60 / STEP)).toFixed(3), now: P.count(), bad: Object.fromEntries(bad) });
  }
  return out;
}
if (import.meta.main) { const a = process.argv[3] ?? 'every=20'; for (const r of await commute(+(process.argv[2] ?? 6), a.startsWith('every=') ? +a.slice(6) : a.split(','))) console.log(JSON.stringify(r)); }
