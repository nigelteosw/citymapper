/** What every station must pass, in four parts so that they run side by side: test/unit/station[1-4].test.ts. */
import assert from 'node:assert/strict'; import { existsSync } from 'node:fs'; import { test } from 'node:test';
import type { RailData } from '../../src/rail/rail.ts'; import { mapOf, plain, plan as lay, settle } from '../../src/rail/station/refit.ts'; import { Rooms } from '../../src/rail/station/space.ts'; import { unreached } from './flood.ts'; import { load } from './stationdata.ts';

/** Ways in that do not lead to a platform, and platforms that no way in leads to, each looked into and left: our ground there is metres off the station's own, or the way in lies inside a building. */
const KNOWN: Record<string, string[]> = { 'pasir-ris': ['A'], 'kent-ridge': ['A'], 'buona-vista': ['A', 'B', 'P:EW/-1', 'P:EW/1'], 'bukit-panjang': ['B'], 'dhoby-ghaut': ['C-2'] };
const steepest = (r: RailData['routes'][number]) => { let m = 0; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1]!, b = r.pts[i]!; m = Math.max(m, Math.abs(b[2] - a[2]) / Math.max(.5, Math.hypot(b[0] - a[0], b[1] - a[1]))); } return m; };

export async function stations(part: number, of: number) {
  if (!existsSync('public/city/rail.bin')) { test('stations (no map data here)', { skip: true }, () => {}); return; }
  const { kit, net, facts, rail, ground } = await load(), data = rail();
  for (const slug of Object.keys(net.stations).filter((_, i) => i % of === part - 1)) test(slug, () => {
    const { net: fit, plan } = lay(kit, net, facts, slug, data.routes, ground), k = new kit.Kit({ text: new kit.Text() }); kit.draw(k, plan, { network: fit, facts });
    assert.ok(plan.exits.some((e) => !e.lost), 'has a way in');
    const miss = unreached(new Rooms(plan, k, (x, y) => ground(x, y), ground), ground); assert.deepEqual(miss, KNOWN[slug] ?? [], miss.join(' | '));
    // our trains stop where its platforms are, and the track is not bent into a ramp. Our guessed tunnel depths have steps of up to 23% to begin with
    const si = data.stations.findIndex((s) => plain(s.name) === plain(slug)); if (si < 0) return;
    const mine: RailData = { ...data, routes: structuredClone(data.routes.filter((r) => r.stops.some((q) => q[1] === si))) }, before = mine.routes.map(steepest); settle(mine, si, plan); const m = mapOf(plan);
    mine.routes.forEach((r, i) => {
      assert.ok(steepest(r) < Math.max(.075, before[i]! + .11), `${r.id}: slope ${steepest(r).toFixed(3)}, was ${before[i]!.toFixed(3)}`);
      const at = r.stops.find((q) => q[1] === si)![0], P = r.pts[Math.round(at / r.len * (r.pts.length - 1))]!, [s, t] = m.in(P[0], P[1]);
      const off = Math.min(...plan.platforms.flatMap((p) => p.tracks.map((q) => { const a = s - p.s, b = t - p.t, u = Math.cos(p.yaw) * a + Math.sin(p.yaw) * b, v = -Math.sin(p.yaw) * a + Math.cos(p.yaw) * b, e = q.edge.reduce((x, y) => Math.abs(y[0] - u) < Math.abs(x[0] - u) ? y : x); return Math.abs(v - e[1]) + Math.abs(P[2] - m.ground - e[2]); })));
      assert.ok(off < 1.2, `${r.id}: the train stops ${off.toFixed(1)} m off its track`);
    });
  });
}
