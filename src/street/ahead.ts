import type { Net } from './traffic.ts';

/** How far ahead (m) a driver looks for traffic lights. */
const SIGHT = 120;

/** For each directed road, the lit road that traffic on it must come to (itself, or one further on with no choice of way before it; -1 = none in sight), and how far that one's stop line is from where this road starts.
 *  Roads are cut wherever anything about them changes, so the last piece before the lights is often too short to stop in. */
export function lights(n: Net): { lit: Int32Array; run: Float32Array } {
  const count = 2 * n.roads, lit = new Int32Array(count).fill(-1), run = new Float32Array(count);
  for (let d = 0; d < count; d++) {
    if (d & 1 && n.oneway[d >> 1]) continue;
    for (let q = d, far = -n.start[d]!, k = 0; k < 8 && far < SIGHT; k++) {
      far += n.length[q >> 1]!; if (n.phase[q]) { lit[d] = q; run[d] = far - n.stop[q]!; break; }
      const node = n.to[q]!; let on = -1, ways = 0;
      for (let o = n.outAt[node]!; o < n.outAt[node + 1]!; o++) { const w = n.outs[o]!; if (w !== (q ^ 1) && !n.bans.has(q * 2 * n.roads + w)) { on = w; ways++; } }
      if (ways !== 1) break; q = on;
    }
  }
  return { lit, run };
}
