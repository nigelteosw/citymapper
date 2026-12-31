/** Looks for holes in the tunnels: from places on the track near every platform it looks out all round, and counts the looks that meet nothing.
 * Usage: node test/tools/leaks.ts [--i/n] [station ...] */
import { buildTunnelWindow, type TrackBox } from '../../src/rail/tunnels.ts';
import { plain, plan as lay, settle, troughs } from '../../src/rail/station/refit.ts';
import { sampleTrack } from '../../src/rail/track.ts';
import type { RailData } from '../../src/rail/rail.ts';
import { load } from './stationdata.ts';

type V = [number, number, number];
/** Triangles worth hitting, as corner and two sides. The stations' own troughs are taken as closed. */
export function solid(verts: Float32Array, boxes: TrackBox[]): number[] {
  const T: number[] = [], add = (a: V, b: V, c: V) => T.push(...a, b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]);
  for (let i = 0; i < verts.length; i += 30) { const p = (k: number): V => [verts[i + k]!, verts[i + k + 1]!, verts[i + k + 2]!], a = p(0), b = p(10), c = p(20); if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) + Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]) > 1.2) add(a, b, c); }
  for (const { ends } of boxes) {
    const [m, n] = ends, rim = (e: typeof m, flip: number): V[] => { const l = flip ? -e.right : e.left, r = flip ? e.left : -e.right, at = (d: number, z: number): V => [e.x - e.oy * d, e.y + e.ox * d, e.z + z]; return [at(r, -.55), at(l, -.55), at(l, e.top), at(r, e.top)]; }, A = rim(m, 0), B = rim(n, 1);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; add(A[i]!, A[j]!, B[j]!); add(A[i]!, B[j]!, B[i]!); }
  }
  return T;
}
export function meets(T: number[], o: V, d: V): boolean {
  for (let i = 0; i < T.length; i += 9) {
    const ex = T[i + 3]!, ey = T[i + 4]!, ez = T[i + 5]!, fx = T[i + 6]!, fy = T[i + 7]!, fz = T[i + 8]!, px = d[1] * fz - d[2] * fy, py = d[2] * fx - d[0] * fz, pz = d[0] * fy - d[1] * fx, det = ex * px + ey * py + ez * pz; if (Math.abs(det) < 1e-12) continue;
    const tx = o[0] - T[i]!, ty = o[1] - T[i + 1]!, tz = o[2] - T[i + 2]!, u = (tx * px + ty * py + tz * pz) / det; if (u < -1e-6 || u > 1 + 1e-6) continue;
    const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (v < -1e-6 || u + v > 1 + 1e-6) continue; if ((fx * qx + fy * qy + fz * qz) / det > 0) return true;
  }
  return false;
}
/** Shares of looks out that meet nothing, by distance from the mouths of the station's troughs. */
export function leaks(data: RailData, boxes: TrackBox[], looks = 160, reach = 60): { looks: number; lost: number; where: string[] } {
  let all = 0, lost = 0; const where: string[] = [], t = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true }, seen = new Set<string>();
  for (const b of boxes) for (const m of b.ends) {
    const key = `${m.x.toFixed(0)} ${m.y.toFixed(0)}`; if (seen.has(key)) continue; seen.add(key); const T = solid(buildTunnelWindow(data, m.x, m.y, reach + 70, boxes), boxes);
    for (const r of data.routes) { if (r.line !== b.line) continue; const h = r.len / (r.pts.length - 1); let last = -99; for (let i = 0; i < r.pts.length - 1; i++) { const s = i * h, p = r.pts[i]!; if (p[3] || Math.hypot(p[0] - m.x, p[1] - m.y) > reach || Math.abs(p[2] - m.z) > 6 || s - last < 9) continue; sampleTrack(r, s, t); if (t.above) continue; last = s;
      let miss = 0, some = ''; for (let k = 0; k < looks; k++) { const z = 1 - 2 * (k + .5) / looks, a = k * 2.399963, q = Math.sqrt(1 - z * z), d: V = [q * Math.cos(a), q * Math.sin(a), z]; if (Math.abs(d[0] * Math.cos(t.yaw) + d[1] * Math.sin(t.yaw)) > .985) continue; all++; if (!meets(T, [t.x, t.y, t.z + 2.2], d)) { miss++; some ||= `side ${(-Math.sin(t.yaw) * d[0] + Math.cos(t.yaw) * d[1]).toFixed(1)} up ${z.toFixed(1)}`; } }
      if (miss) { lost += miss; where.push(`${r.id} s ${s.toFixed(0)}, ${((t.x - m.x) * m.ox + (t.y - m.y) * m.oy).toFixed(0)} m out: ${miss} (${some})`); }
    } }
  }
  return { looks: all, lost, where };
}
if (import.meta.main) {
  const { kit, net, facts, rail, ground } = await load(), args = process.argv.slice(2), part = args[0]?.startsWith('--') ? args.shift()!.slice(2).split('/').map(Number) : [0, 1];
  for (const slug of args.length ? args : Object.keys(net.stations).filter((_, i) => i % part[1]! === part[0])) {
    const data = rail(), { plan } = lay(kit, net, facts, slug, data.routes, ground), si = data.stations.findIndex((s) => plain(s.name) === plain(slug)); if (si < 0) continue; settle(data, si, plan); const boxes = troughs(plan); if (!boxes.length) continue;
    const q = leaks(data, boxes); console.log(slug, boxes.length, 'troughs', q.looks, 'looks', q.lost, 'lost'); for (const w of q.where.slice(0, 6)) console.log('   ', w);
  }
}
