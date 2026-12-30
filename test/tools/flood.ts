/** Every place someone can get to on foot from each way in of a station, by the walking layer's own rule for each step. */
import type { Rooms } from '../../src/rail/station/space.ts';

type Cell = [number, number, number]; const STEP = .3, MOST = 260_000;
/** The ways in from which no platform can be reached, then the platforms' sides that no way in reaches: two lines need not be joined inside the gates. Ways in that meet share what they have found. */
export function unreached(R: Rooms, ground: (x: number, y: number) => number): string[] {
  const { plan } = R, out: string[] = [], [ox, oy] = R.m.origin, key = (i: number, j: number, z: number) => (i + 5000) * 1e8 + (j + 5000) * 1e4 + Math.round((z + 100) / 1.5);
  const goals = plan.platforms.flatMap((p) => p.tracks.map((t) => { const v = t.edge[12]![1] - t.side * 2.6, u = t.stop + 1.5, c = Math.cos(p.yaw), n = Math.sin(p.yaw), [x, y] = R.m.out(p.s + c * u - n * v, p.t + n * u + c * v); return { id: `${p.id}/${t.side}`, x, y, z: p.y + plan.ground }; }));
  const owner = new Map<number, number>(), found: Set<string>[] = [];
  for (const e of plan.exits) {
    if (e.lost || e.style === 'over' || e.style === 'lift') continue;
    const door = e.style === 'door', far = door ? -1 : 6, [x, y] = R.m.out(e.top.s + Math.cos(e.top.yaw) * far, e.top.t + Math.sin(e.top.yaw) * far), i0 = Math.round((x - ox) / STEP), j0 = Math.round((y - oy) / STEP), at = (i: number, j: number) => [ox + i * STEP, oy + j * STEP] as const, z0 = door ? R.floor(...at(i0, j0), e.top.y + plan.ground + .3) : ground(...at(i0, j0));
    const me = found.length, got = new Set<string>(); found.push(got); const Q: Cell[] = [[i0, j0, z0]]; owner.set(key(i0, j0, z0), me); let near = goals;
    for (let q = 0; q < Q.length && q < MOST && got.size < goals.length; q++) {
      const [i, j, z] = Q[q]!, [px, py] = at(i, j), street = Number.isNaN(R.floor(px, py, z));
      near = goals.filter((g) => !got.has(g.id)); for (const g of near) if (Math.abs(g.z - z) < .4 && Math.hypot(g.x - px, g.y - py) < 1.2) got.add(g.id);
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
        if (!a && !b || street && Math.hypot(i + a - i0, j + b - j0) > 30) continue; const [nx, ny] = at(i + a, j + b), h = R.tread(px, py, nx, ny, z), w = h === undefined ? ground(nx, ny) : h; if (Number.isNaN(w)) continue;
        const c = key(i + a, j + b, w), o = owner.get(c); if (o === undefined) { owner.set(c, me); Q.push([i + a, j + b, w]); } else if (o !== me) for (const g of found[o]!) got.add(g);
      }
    }
    if (!got.size) out.push(e.id);
  }
  return [...out, ...goals.filter((g) => !found.some((f) => f.has(g.id))).map((g) => g.id)];
}
