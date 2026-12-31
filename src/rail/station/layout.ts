/** Facts, mapped tracks and exits in; a Site out. Pure, deterministic, no browser.
 * Every station with a line gets blocks (one per line, or stacked platforms), a concourse, flights,
 * passages at any angle and ways out at the mapped exits. Researched facts and named styles override the plain defaults. */
import type { RailData, Route } from '../rail.ts';
import { LINE_STOCK, STOCK, section } from '../fleet.ts';
import { factsFor, type StationFact } from './facts/index.ts';
import { fitBend, toLocal as fToLocal, toWorld as fToWorld, type Frame } from './frame.ts';
import { BAYFRONT, SILL, type Block, type Flight, type Level, type Shape, type Site, type Track, type Way } from './site.ts';
import { styleFor } from './styles.ts';

export interface LayoutResult { site?: Site; reason?: string }

const CLEAR = 1.78;              // track centre to platform edge (widest car 1.6, plus a little room for curves)
const LRT_LINES = new Set(['BP', 'SK', 'PG', 'SE']);
const CODE_LINE: Record<string, string> = { NS: 'NS', EW: 'EW', NE: 'NE', CC: 'CC', CE: 'CC', DT: 'DT', TE: 'TE', BP: 'BP', SW: 'SK', SE: 'SK', ST: 'SK', PW: 'PG', PE: 'PG', PT: 'PG' };
const isLrt = (line: string) => LRT_LINES.has(line);
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] ?? 0; };

/** Longest train that runs on a line, over couplers, from fleet.ts. */
export function trainLength(line: string): number {
  const stocks = (LINE_STOCK[line] ?? LINE_STOCK.NS!).map((id) => STOCK[id]).filter(Boolean);
  return Math.max(20, ...stocks.map((s) => (s!.cars <= 1 ? s!.endLength : s!.cars === 2 ? s!.endLength * 2 : s!.endLength * 2 + (s!.cars - 2) * s!.length)));
}
/** Door middles along a stopped train of the longest stock on a line. */
export function doorOffsets(line: string): number[] {
  const ids = (LINE_STOCK[line] ?? LINE_STOCK.NS!).map((id) => STOCK[id]).filter(Boolean);
  const s = ids.sort((a, b) => trainLengthOne(b!) - trainLengthOne(a!))[0]!;
  return trainDoorOffsets(s);
}
const trainLengthOne = (s: NonNullable<(typeof STOCK)[string]>) => (s.cars <= 1 ? s.endLength : s.cars === 2 ? s.endLength * 2 : s.endLength * 2 + (s.cars - 2) * s.length);
function trainDoorOffsets(s: NonNullable<(typeof STOCK)[string]>): number[] {
  const out: number[] = [];
  const kinds = Array.from({ length: s.cars }, (_, i) => (s.cars === 1 ? s.endLength : i === 0 || i === s.cars - 1 ? s.endLength : s.length));
  const total = kinds.reduce((a, b) => a + b, 0); let at = -total / 2;
  for (let c = 0; c < s.cars; c++) {
    const len = kinds[c]!, mid = at + len / 2;
    for (let i = 0; i < s.doors; i++) out.push(mid + (i - (s.doors - 1) / 2) * (len / s.doors));
    at += len;
  }
  return out.sort((a, b) => a - b);
}

interface Pose { x: number; y: number; z: number; yaw: number; above: boolean }
function routeAt(r: Route, s: number): Pose {
  const L = r.len, n = r.pts.length, d = r.loop ? ((s % L) + L) % L : Math.max(0, Math.min(L, s));
  const f = d / (L / Math.max(1, n - 1)), i = Math.max(0, Math.min(n - 2, Math.floor(f))), t = f - i, a = r.pts[i]!, b = r.pts[i + 1]!;
  const lo = Math.max(0, i - 1), hi = Math.min(n - 2, i + 1), ta = r.pts[lo]!, tb = r.pts[hi + 1]!;
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t, yaw: Math.atan2(tb[1] - ta[1], tb[0] - ta[0]), above: t < .5 ? a[3] === 1 : b[3] === 1 };
}
interface TrackSample { line: string; route: Route; stopS: number; p: Pose; above: boolean; to: string; dir: 1 | -1; v?: number }
interface SlabSpec { v0: number; v1: number; tracks: TrackSample[] }
interface BlockPlan { line: string; samples: TrackSample[]; frame: Frame; origin: [number, number]; bearing: number; half: number; tracks: TrackSample[]; platformWidth: number; stacked: boolean; slabsSpec: SlabSpec[]; slabs: { level: string; v0: number; v1: number; tracks: TrackSample[]; v: number }[]; hallU: number; hallV: number; concoursePoly: [number, number][]; isPrimary: boolean }

const inPoly = (poly: [number, number][], u: number, v: number) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!, [xj, yj] = poly[j]!;
    if ((yi > v) !== (yj > v) && u < (xj - xi) * (v - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
function nearestOnPoly(poly: [number, number][], u: number, v: number): [number, number] {
  let best: [number, number] = [poly[0]![0], poly[0]![1]], bd = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!, b = poly[(i + 1) % poly.length]!, dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((u - a[0]) * dx + (v - a[1]) * dy) / l2));
    const px = a[0] + dx * t, py = a[1] + dy * t, d = Math.hypot(u - px, v - py);
    if (d < bd) { bd = d; best = [px, py]; }
  }
  return best;
}
function segCross(a: [number, number], b: [number, number], c: [number, number], d: [number, number]) {
  const o = (p: [number, number], q: [number, number], r: [number, number]) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const o1 = o(a, b, c), o2 = o(a, b, d), o3 = o(c, d, a), o4 = o(c, d, b);
  return o1 * o2 < 0 && o3 * o4 < 0;
}
function distPointSeg(px: number, py: number, a: [number, number], b: [number, number]) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2));
  return Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t);
}
function segDist(a: [number, number], b: [number, number], c: [number, number], d: [number, number]) {
  if (segCross(a, b, c, d)) return 0;
  return Math.min(distPointSeg(a[0], a[1], c, d), distPointSeg(b[0], b[1], c, d), distPointSeg(c[0], c[1], a, b), distPointSeg(d[0], d[1], a, b));
}
/** Rectangle in a block frame, mapped into the site frame as a polygon (curves sampled along u). */
function rectPoly(bf: Frame, pf: Frame, u0: number, u1: number, v0: number, v1: number): [number, number][] {
  if (bf.origin[0] === pf.origin[0] && bf.origin[1] === pf.origin[1] && bf.bearing === pf.bearing && (bf.bend?.[0] ?? 0) === (pf.bend?.[0] ?? 0) && (bf.bend?.[1] ?? 0) === (pf.bend?.[1] ?? 0)) return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  const P = (u: number, v: number): [number, number] => { const [x, y] = fToWorld(bf, u, v); return fToLocal(pf, x, y); };
  const n = 4, out: [number, number][] = [];
  for (let i = 0; i <= n; i++) out.push(P(u0 + (u1 - u0) * i / n, v0));
  for (let i = 1; i <= n; i++) out.push(P(u1, v0 + (v1 - v0) * i / n));
  for (let i = 1; i <= n; i++) out.push(P(u1 + (u0 - u1) * i / n, v1));
  for (let i = 1; i < n; i++) out.push(P(u0, v1 + (v0 - v1) * i / n));
  return out;
}
const sameFrame = (a: Frame, b: Frame) => a.origin[0] === b.origin[0] && a.origin[1] === b.origin[1] && a.bearing === b.bearing && (a.bend?.[0] ?? 0) === (b.bend?.[0] ?? 0) && (a.bend?.[1] ?? 0) === (b.bend?.[1] ?? 0);
const ptInAny = (polys: [number, number][][], u: number, v: number) => polys.some((p) => inPoly(p, u, v));
const stripPoly = (a: [number, number], b: [number, number], hw: number): [number, number][] => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dl = Math.hypot(dx, dy) || 1, nx = -dy / dl * hw, ny = dx / dl * hw;
  return [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]];
};

/** Plan one station from the map and its facts. */
export function layoutStation(data: RailData, index: number, factOverride?: StationFact): LayoutResult {
  const st = data.stations[index];
  if (!st) return { reason: 'no station' };
  if (!st.lines.length) return { reason: 'no line' };
  if (st.name === 'Bayfront') return { site: BAYFRONT };
  const fact = factOverride ?? factsFor(st.name);
  const styleId = fact.style?.v ?? (isLrt(st.lines[0]!) ? 'plain-LRT' : `plain-${st.lines[0]}`);
  void styleFor(styleId); // ensures the style exists
  try {
    // --- route stops and unique tracks by line
    const samples: TrackSample[] = [];
    for (const route of data.routes) {
      const stop = route.stops.find((q) => q[1] === index); if (!stop) continue;
      const p = routeAt(route, stop[0]);
      const prev = samples.find((q) => q.line === route.line && Math.hypot(q.p.x - p.x, q.p.y - p.y) < 3 && Math.cos(q.p.yaw - p.yaw) > .5);
      if (prev) continue;
      samples.push({ line: route.line, route, stopS: stop[0], p, above: p.above, to: route.to || '', dir: 1 });
    }
    if (!samples.length) return { reason: 'no mapped track through the station' };
    const lines = st.lines.filter((l) => samples.some((s) => s.line === l));
    if (!lines.length) return { reason: 'station lines do not match the mapped tracks' };
    const primaryLine = lines[0]!;
    // --- primary frame: through the primary line's track midpoint, along its heading, with any bend fitted
    const primaryTracks = samples.filter((s) => s.line === primaryLine);
    const origin: [number, number] = [primaryTracks.reduce((a, s) => a + s.p.x, 0) / primaryTracks.length, primaryTracks.reduce((a, s) => a + s.p.y, 0) / primaryTracks.length];
    const bearing = primaryTracks[0]!.p.yaw;
    const pts: [number, number][] = [];
    for (const s of primaryTracks) for (let d = -120; d <= 120; d += 12) { const q = routeAt(s.route, s.stopS + d); pts.push([q.x, q.y]); }
    const bend = fitBend(origin, bearing, pts);
    const pf: Frame = { origin, bearing, ...(bend ? { bend } : {}) };
    // --- one block per line (tracks on the same platform could share; lines here are kept as blocks linked by the concourse)
    const blocks: BlockPlan[] = [];
    for (const line of lines) {
      const tr = samples.filter((s) => s.line === line);
      tr.sort((a, b) => {
        const la = fToLocal(pf, a.p.x, a.p.y), lb = fToLocal(pf, b.p.x, b.p.y);
        return la[0] - lb[0] || la[1] - lb[1];
      });
      for (const s of tr) {
        const ahead = routeAt(s.route, s.stopS + 4), behind = routeAt(s.route, s.stopS - 4);
        const ua = fToLocal(pf, ahead.x, ahead.y)[0], ub = fToLocal(pf, behind.x, behind.y)[0];
        s.dir = ua >= ub ? 1 : -1;
      }
      const bOrigin: [number, number] = [tr.reduce((a, s) => a + s.p.x, 0) / tr.length, tr.reduce((a, s) => a + s.p.y, 0) / tr.length];
      const bBearing = tr[0]!.p.yaw;
      const bPts: [number, number][] = [];
      for (const s of tr) for (let d = -80; d <= 80; d += 10) { const q = routeAt(s.route, s.stopS + d); bPts.push([q.x, q.y]); }
      const bb = fitBend(bOrigin, bBearing, bPts);
      const bf: Frame = { origin: bOrigin, bearing: bBearing, ...(bb ? { bend: bb } : {}) };
      const isPrimary = line === primaryLine;
      const frame = isPrimary ? pf : bf;
      blocks.push({ line, samples: tr, frame, origin: isPrimary ? pf.origin : bOrigin, bearing: frame.bearing, half: 0, tracks: [], platformWidth: 0, stacked: false, slabsSpec: [], slabs: [], hallU: 20, hallV: 15, concoursePoly: [], isPrimary });
    }
    // --- arrangement per block
    const factArr = fact.platform?.v;
    for (const b of blocks) {
      const lrt = isLrt(b.line), half = trainLength(b.line) / 2 + 2.5;
      b.half = half;
      const tr = [...b.samples];
      // mapped lateral offsets in the block frame
      const mappedV = tr.map((s) => fToLocal(b.frame, s.p.x, s.p.y)[1]);
      const sortedV = [...mappedV].sort((a, c) => a - c);
      const gap = sortedV.length > 1 ? sortedV[sortedV.length - 1]! - sortedV[0]! : 0;
      let arr: 'island' | 'side' | 'stacked';
      if (factArr === 'stacked' && tr.length > 1) arr = 'stacked';
      else if (factArr === 'island' && tr.length >= 2) arr = 'island';
      else if (factArr === 'side' || factArr === 'split-island') arr = 'side';
      else arr = tr.length >= 2 && gap >= 2 * CLEAR + 4.5 ? 'island' : 'side';
      const order = tr.map((s, i) => [mappedV[i]!, s] as const).sort((a, c) => a[0] - c[0]).map((q) => q[1]);
      b.stacked = arr === 'stacked';
      if (arr === 'island') {
        const width = Math.max(lrt ? 6.0 : 9.2, Math.min(lrt ? 7.4 : 11.6, gap - 2 * CLEAR));
        const d = width / 2 + CLEAR;
        order.slice(0, 2).forEach((s, i) => { s.v = i === 0 ? -d : d; });
        b.tracks = order.slice(0, 2);
        b.platformWidth = width; b.slabsSpec = [{ v0: -width / 2, v1: width / 2, tracks: b.tracks }];
      } else if (arr === 'stacked') {
        b.tracks = order;
        b.platformWidth = lrt ? 5.0 : 6.4;
        b.slabsSpec = order.map((s) => { s.v = 0; return { v0: CLEAR, v1: CLEAR + (lrt ? 5.0 : 6.4), tracks: [s] }; });
      } else {
        const pw = lrt ? 5.0 : 6.4;
        if (order.length === 1) {
          order[0]!.v = 0; b.tracks = order;
          b.slabsSpec = [{ v0: CLEAR, v1: CLEAR + pw, tracks: [order[0]!] }];
          b.platformWidth = pw + CLEAR;
        } else {
          const tv = order.length === 2 ? [-1.9, 1.9] : order.map((_, i) => (i - (order.length - 1) / 2) * 3.8);
          order.forEach((s, i) => { s.v = tv[i]!; });
          b.tracks = order;
          b.slabsSpec = [];
          // outer tracks get side platforms; any extra tracks in between are through tracks without a platform
          order.forEach((s, i) => {
            const edge = tv[i]!;
            if (i === 0) b.slabsSpec.push({ v0: edge - CLEAR - pw, v1: edge - CLEAR, tracks: [s] });
            else if (i === order.length - 1) b.slabsSpec.push({ v0: edge + CLEAR, v1: edge + CLEAR + pw, tracks: [s] });
          });
          // middle tracks of >2 get a slab on the side nearer the outer wall? keep simple: only outer platforms
          b.platformWidth = Math.max(...b.slabsSpec.map((q) => Math.abs(q.v0)), ...b.slabsSpec.map((q) => Math.abs(q.v1))) * 2;
        }
      }
    }
    // --- heights and levels: each block keeps its mapped rail height unless a sourced fact gives a depth
    const exitPts = st.exits.filter((e) => !e[4]);
    const ground = exitPts.length ? median(exitPts.map((e) => e[3])) : median(samples.map((s) => s.p.z));
    const allAbove = samples.every((s) => s.above);
    const structure = fact.structure?.v ?? (allAbove ? 'elevated' : 'underground');
    const levelLabels: string[] = [...(fact.levels?.v ?? (structure === 'elevated' ? ['L1', 'L2', 'L3', 'L4', 'L5'] : ['B1', 'B2', 'B3', 'B4', 'B5', 'B6']))];
    const label = (idx: number) => { while (levelLabels.length < idx + 1) levelLabels.push((structure === 'elevated' ? 'L' : 'B') + (levelLabels.length + 1)); return levelLabels[idx]!; };
    const concourseId = label(0);
    interface LevelPlan { id: string; z: number; order: number }
    const platformLevels: LevelPlan[] = [];
    const blockSeg = (b: BlockPlan): [[number, number], [number, number]] => {
      const c = fToLocal(pf, b.frame.origin[0], b.frame.origin[1]), c2 = Math.cos(b.frame.bearing - pf.bearing), s2 = Math.sin(b.frame.bearing - pf.bearing), L = Math.min(b.half, 55);
      return [[c[0] - c2 * L, c[1] - s2 * L], [c[0] + c2 * L, c[1] + s2 * L]];
    };
    const segs = blocks.map(blockSeg), blockZ: number[] = [];
    const newLevel = (z: number): LevelPlan => {
      const order = platformLevels.length, id = label(1 + order);
      const lv = { id, z, order }; platformLevels.push(lv); return lv;
    };
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i]!, base = median(b.samples.map((s) => s.p.z)) + SILL;
      if (!Number.isFinite(base)) return { reason: 'platform height is not a number' };
      if (b.stacked) {
        let z = base;
        for (const sp of b.slabsSpec) {
          // stacked platforms: one level per track, each at least 6.2 m from the one above
          while (platformLevels.some((q) => Math.abs(q.z - z) < 6.0)) z += structure === 'elevated' ? 6.2 : -6.2;
          const lv = newLevel(z);
          b.slabs.push({ level: lv.id, v0: sp.v0, v1: sp.v1, tracks: sp.tracks, v: (sp.v0 + sp.v1) / 2 });
          z += structure === 'elevated' ? 6.2 : -6.2;
        }
        blockZ.push(b.slabs[0]!.level ? platformLevels.find((q) => q.id === b.slabs[0]!.level)!.z : base);
      } else {
        let z = base;
        if (blocks.length === 1 && structure === 'underground' && fact.depth?.v) z = ground - fact.depth.v;
        // crossing blocks need separate levels at least 6 m apart; non-crossing blocks at the same height may share
        const crossing = blocks.slice(0, i).filter((_, j) => segCross(segs[i]![0], segs[i]![1], segs[j]![0], segs[j]![1]));
        let level = crossing.length ? undefined : platformLevels.find((q) => Math.abs(q.z - z) < .05);
        if (!level) {
          // keep clear of every level already placed by at least 6 m
          let guard = 0;
          while (platformLevels.some((q) => Math.abs(q.z - z) < 6.0) && guard++ < 8) z += structure === 'elevated' ? 6.2 : -6.2;
          level = newLevel(z);
        }
        blockZ.push(level.z);
        for (const sp of b.slabsSpec) b.slabs.push({ level: level.id, v0: sp.v0, v1: sp.v1, tracks: sp.tracks, v: (sp.v0 + sp.v1) / 2 });
      }
    }
    void blockZ;
    const topPlatformZ = Math.max(...platformLevels.map((l) => l.z));
    const anyAbove = blocks.some((b) => b.samples.every((s) => s.above)), anyUnder = blocks.some((b) => !b.samples.every((s) => s.above));
    const underPlatforms = platformLevels.filter((l) => l.z < ground + 1).map((l) => l.z);
    let concourseZ: number;
    if (allAbove && structure === 'elevated') concourseZ = Math.min(ground + 8, topPlatformZ - 5.6);
    else if (anyAbove && anyUnder) concourseZ = ground - 1.5;
    else if (underPlatforms.length) {
      const hi = Math.max(...underPlatforms);
      concourseZ = Math.min(ground - 1.5, hi + 6.0);
      if (concourseZ < hi + 3.2) concourseZ = hi + 3.2;
    } else concourseZ = Math.min(ground + 8, topPlatformZ - 5.6);
    // the baked viaduct concourse floor, when rail.bin has one
    if (st.viaduct && allAbove && structure === 'elevated' && Number.isFinite(st.viaduct.z)) concourseZ = st.viaduct.z;
    // platform ceiling heights: up to the next level above, or 5 m
    const allZ = [{ id: concourseId, z: concourseZ }, ...platformLevels].sort((a, b) => b.z - a.z);
    const levels: Level[] = [{ id: concourseId, z: concourseZ, ceil: 4.2 }];
    for (const pl of platformLevels) {
      const atIdx = allZ.findIndex((q) => q.id === pl.id), above = allZ[atIdx - 1];
      const ceil = above ? Math.max(3.2, Math.min(6.4, above.z - pl.z - .6)) : 5.0;
      levels.push({ id: pl.id, z: pl.z, ceil });
    }
    // --- flights (compute longest run first so the concourse is wide enough)
    interface FlightSpec { a: [number, number]; b: [number, number]; hw: number; kind: 'stair' | 'escalator'; lo: string; hi: string }
    const flightSpecs: FlightSpec[] = [];
    let maxRun = 8;
    blocks.forEach((b) => {
      const metro = !isLrt(b.line);
      b.slabs.forEach((slab) => {
        const zSlab = platformLevels.find((l) => l.id === slab.level)!.z;
        const lowerPlatform = zSlab < concourseZ;
        const lo = lowerPlatform ? slab.level : concourseId, hi = lowerPlatform ? concourseId : slab.level;
        const rise = Math.abs(concourseZ - zSlab), fitRun = Math.max(6, 2 * (b.half - 1.5));
        const run = Math.min(fitRun, Math.max(4, rise / Math.tan(Math.PI / 6) + 3.4));
        maxRun = Math.max(maxRun, run);
        const width = slab.v1 - slab.v0, vc = (slab.v0 + slab.v1) / 2;
        const P = (u: number, v: number): [number, number] => { const [x, y] = fToWorld(b.frame, u, v); return fToLocal(pf, x, y); };
        const add = (vcOff: number, w: number, kind: 'stair' | 'escalator') => flightSpecs.push({ a: P(-run / 2, vcOff), b: P(run / 2, vcOff), hw: w / 2, kind, lo, hi });
        if (!metro) { add(vc, Math.min(2.0, Math.max(1.2, width - 2.2)), 'stair'); return; }
        const escW = width >= 8.4 ? 1.05 : .95, stairW = width >= 8.4 ? 2.15 : 1.75, gapW = .3, total = escW + gapW + stairW;
        const x0 = vc - total / 2;
        add(x0 + escW / 2, escW, 'escalator'); add(x0 + escW + gapW + stairW / 2, stairW, 'stair');
      });
    });
    // --- concourse rectangles and link corridors
    for (const b of blocks) {
      b.hallU = Math.max(20, maxRun / 2 + 11);
      let maxAbsV = 0;
      for (const sp of b.slabsSpec) maxAbsV = Math.max(maxAbsV, Math.abs(sp.v0), Math.abs(sp.v1));
      b.hallV = Math.max(13, maxAbsV + 9);
      b.concoursePoly = rectPoly(b.frame, pf, -b.hallU, b.hallU, -b.hallV, b.hallV);
    }
    // --- above-ground stations: the baked viaduct's concourse outline and columns, when present
    let viaductUsed = false; const viaductFloors: [number, number][][] = [];
    {
      const key = blocks.find((b) => b.isPrimary)!;
      const v = st.viaduct;
      if (v && allAbove && structure === 'elevated' && v.outline.length >= 3) {
        const poly = v.outline.map(([x, y]) => fToLocal(pf, x, y)) as [number, number][];
        const area = Math.abs(poly.reduce((a, p, i) => { const q = poly[(i + 1) % poly.length]!; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
        if (area > 40 && inPoly(poly, 0, 0)) { key.hallU = Math.max(key.hallU, ...poly.map((p) => Math.abs(p[0]))); key.hallV = Math.max(key.hallV, ...poly.map((p) => Math.abs(p[1]))); viaductFloors.push(poly); viaductUsed = true; }
      }
    }
    // --- assemble floors
    const floors: Record<string, Shape[]> = Object.fromEntries(levels.map((l) => [l.id, [] as Shape[]]));
    const addPoly = (level: string, poly: [number, number][]) => { floors[level]!.push({ poly }); };
    for (let bi = 0; bi < blocks.length; bi++) {
      const b = blocks[bi]!;
      for (const slab of b.slabs) {
        const poly = rectPoly(b.frame, pf, -b.half, b.half, slab.v0, slab.v1);
        if (b.isPrimary && sameFrame(b.frame, pf)) floors[slab.level]!.push([-b.half, b.half, slab.v0, slab.v1]);
        else addPoly(slab.level, poly);
      }
      const cp = b.concoursePoly;
      if (b.isPrimary && sameFrame(b.frame, pf)) floors[concourseId]!.push([-b.hallU, b.hallU, -b.hallV, b.hallV]);
      else addPoly(concourseId, cp);
      if (b.isPrimary) for (const vp of viaductFloors) addPoly(concourseId, vp);
    }
    if (blocks.length > 1) {
      const primary = blocks.find((b) => b.isPrimary)!;
      const pc = fToLocal(pf, primary.frame.origin[0], primary.frame.origin[1]);
      for (const b of blocks) {
        if (b.isPrimary) continue;
        const bc = fToLocal(pf, b.frame.origin[0], b.frame.origin[1]);
        const a = nearestOnPoly(b.concoursePoly, pc[0], pc[1]), c = nearestOnPoly(primary.concoursePoly, bc[0], bc[1]);
        // link the two concourses at any angle, reaching well into each so the floor cells overlap
        const dx = c[0] - a[0], dy = c[1] - a[1], dl = Math.hypot(dx, dy) || 1;
        if (dl > .5) {
          const ext = 4;
          addPoly(concourseId, stripPoly([a[0] - dx / dl * ext, a[1] - dy / dl * ext], [c[0] + dx / dl * ext, c[1] + dy / dl * ext], 3.2));
        }
      }
    }
    // --- flights
    const flights: Flight[] = flightSpecs.map((f) => {
      return { lo: f.lo, hi: f.hi, from: f.a[0], to: f.b[0], v: [f.a[1] - f.hw, f.a[1] + f.hw], kind: f.kind, a: f.a, b: f.b, hw: f.hw };
    });
    // --- ways out: one at each mapped exit that is not inside a building
    const concPolys = blocks.map((b) => b.concoursePoly);
    const ways: Way[] = [], placedRamps: [[number, number], [number, number]][] = [], avoidSegs: [[number, number], [number, number]][] = [];
    const exits = fact.ways?.v ?? st.exits.filter((e) => !e[4]).map((e) => ({ code: String(e[0]), x: e[1], y: e[2], z: e[3], to: '' }));
    for (const ex of exits) {
      const head = fToLocal(pf, ex.x, ex.y);
      const g = ex.z, run = Math.max(2, Math.abs(g - concourseZ) * 1.75 + .4);
      // nearest point of the concourse boundary, then find a stair foot outside the concourse at the right distance
      let start = nearestOnPoly(concPolys[0]!, head[0], head[1]), best = Infinity;
      for (const poly of concPolys) {
        const q = nearestOnPoly(poly, head[0], head[1]), d = Math.hypot(q[0] - head[0], q[1] - head[1]);
        if (d < best) { best = d; start = q; }
      }
      const centered = ptInAny(concPolys, head[0], head[1]);
      let chosen: { dir: [number, number]; start: [number, number]; foot: [number, number] } | null = null;
      for (const turn of [0, .35, -.35, .7, -.7, 1.06, -1.06, 1.45, -1.45, 1.9, -1.9, 2.4, -2.4, 2.8, -2.8]) {
        let dx = head[0] - (centered ? 0 : start[0]), dy = head[1] - (centered ? 0 : start[1]);
        const base = Math.atan2(dy, dx) + turn;
        // aim the flight from the concourse outward: dir points from foot toward head
        const d1: [number, number] = [Math.cos(base), Math.sin(base)];
        const foot: [number, number] = [head[0] - d1[0] * run, head[1] - d1[1] * run];
        if (ptInAny(concPolys, foot[0], foot[1])) continue;
        // keep flight shafts from crossing one another
        if (placedRamps.some(([ra, rb]) => segDist(foot, head, ra, rb) < 4.5)) continue;
        // passage starts on the concourse nearest the foot
        let s0 = nearestOnPoly(concPolys[0]!, foot[0], foot[1]), sd = Infinity;
        for (const poly of concPolys) { const q = nearestOnPoly(poly, foot[0], foot[1]), d = Math.hypot(q[0] - foot[0], q[1] - foot[1]); if (d < sd) { sd = d; s0 = q; } }
        chosen = { dir: [Math.cos(base), Math.sin(base)], start: s0, foot };
        break;
      }
      if (!chosen) chosen = { dir: [1, 0], start, foot: [head[0] - run, head[1]] };
      placedRamps.push([chosen.foot, head]); avoidSegs.push([chosen.start, chosen.foot], [chosen.foot, head]);
      ways.push({ code: ex.code, out: chosen.dir[0] >= 0 ? 1 : -1, start: chosen.start[0], to: ex.to || '', startUV: chosen.start, dir: chosen.dir, kind: structure === 'elevated' ? 'stair' : 'escalator' });
    }
    if (!ways.length) return { reason: 'no mapped exit' };
    // --- blocks (fixed furniture)
    const blocksOut: Block[] = [];
    const primary = blocks.find((b) => b.isPrimary)!;
    const H = primary.hallU, V = primary.hallV, ur = maxRun / 2, gateU = Math.max(-H + 5, -(ur + 4.5));
    const gateHalf = Math.max(2, Math.floor((V - 3.2) / 2) * 2);
    for (const sgn of [-1, 1]) blocksOut.push({ level: concourseId, rect: [gateU - .1, gateU + .1, sgn < 0 ? -V : gateHalf + .1, sgn < 0 ? -gateHalf - .1 : V], h: 1.2, kind: 'barrier' });
    for (let v = -gateHalf; v <= gateHalf + .01; v += 2) blocksOut.push({ level: concourseId, rect: [gateU - .9, gateU + .9, v - .1, v + .1], h: 1.05, kind: 'gate' });
    // keep furniture clear of the mouths and routes of the ways out
    const nearWay = (u: number, v: number, pad: number) => ways.some((w) => w.startUV && Math.hypot(w.startUV[0] - u, w.startUV[1] - v) < pad)
      || avoidSegs.some(([a, b]) => distPointSeg(u, v, a, b) < pad + .8)
      || flights.some((f) => f.a && f.b && distPointSeg(u, v, f.a, f.b) < (f.hw ?? 1) + pad);
    // booth near the paid side, machines along the opposite wall
    const boothU = Math.min(H - 4.5, ur + 6.5), boothV = V - 3.4;
    if (!nearWay(boothU, boothV, 6)) blocksOut.push({ level: concourseId, rect: [boothU - 2, boothU + 2, boothV - 1.4, boothV + 1.4], h: 3, kind: 'booth' });
    for (let k = 0; k < 3; k++) { const mu = -H + 2.5 + k * 1.3, mv = -V + .8; if (!nearWay(mu, mv, 4.5)) blocksOut.push({ level: concourseId, rect: [mu - .5, mu + .5, mv - .4, mv + .4], h: 2, kind: 'machine' }); }
    // concourse columns at the corners, clear of flights, gates and passage mouths
    for (const su of [-1, 1]) for (const sv of [-1, 1]) { const cu = su * (H - 2), cv = sv * (V - 2); if (!nearWay(cu, cv, 4)) blocksOut.push({ level: concourseId, rect: [cu - .5, cu + .5, cv - .5, cv + .5], h: 4.2, kind: 'column' }); }
    for (const [cu, cv] of [[0, V - 1.7], [0, -V + 1.7]] as [number, number][]) if (!nearWay(cu, cv, 4)) blocksOut.push({ level: concourseId, rect: [cu - .5, cu + .5, cv - .5, cv + .5], h: 4.2, kind: 'column' });
    // platform columns on the primary block, clear of the flight bank and the platform edge
    for (const slab of primary.slabs.slice(0, 2)) {
      const vc = slab.v, lvlZ = platformLevels.find((l) => l.id === slab.level)!;
      const ceil = levels.find((l) => l.id === slab.level)?.ceil ?? 4.4;
      for (const u of [-primary.half + 8, primary.half - 8]) {
        if (Math.abs(u) < ur + 2.5) continue;
        // clear of every track on this level, including other lines that share it
        const [cx, cy] = fToWorld(pf, u, vc);
        const blocked = blocks.some((b) => {
          const [bu, bv] = fToLocal(b.frame, cx, cy);
          if (Math.abs(bu) > b.half + 20) return false;
          const widest = Math.max(...(LINE_STOCK[b.line] ?? LINE_STOCK.NS!).map((id) => section(STOCK[id]!).half));
          return b.tracks.some((s) => b.slabs.some((sl) => sl.level === slab.level && sl.tracks.includes(s)) && Math.abs(bv - (s.v ?? 0)) < widest + .7);
        });
        if (!blocked) blocksOut.push({ level: slab.level, rect: [u - .45, u + .45, vc - .45, vc + .45], h: ceil, kind: 'column' });
      }
      void lvlZ;
    }
    if (st.viaduct && allAbove && structure === 'elevated' && viaductUsed) {
      const key = blocks.find((b) => b.isPrimary)!;
      for (const [x, y] of st.viaduct.columns ?? []) {
        const [u, vv] = fToLocal(pf, x, y);
        if (!inPoly(key.concoursePoly, u, vv) || nearWay(u, vv, 3)) continue;
        if (blocksOut.some((b) => b.level === concourseId && u > b.rect[0] - 1 && u < b.rect[1] + 1 && vv > b.rect[2] - 1 && vv < b.rect[3] + 1)) continue;
        blocksOut.push({ level: concourseId, rect: [u - .3, u + .3, vv - .3, vv + .3], h: 4.2, kind: 'column' });
      }
    }
    // --- tracks
    const tracks: Track[] = [];
    let letterI = 0;
    for (const b of blocks) {
      const bTracks = b.tracks.slice(0, 6);
      bTracks.sort((a, c) => (a.v ?? 0) - (c.v ?? 0));
      for (const s of bTracks) {
        const slab = b.slabs.find((sl) => sl.tracks.includes(s));
        const levelId = slab ? slab.level : b.slabs[0]!.level;
        // sample the centreline and the screen-door edge along the platform in the site frame
        const path: [number, number][] = [], edge: [number, number][] = [];
        const sv = s.v ?? 0, side = slab ? (slab.v0 + slab.v1) / 2 : 0;
        const edgeV = sv + (side > sv ? CLEAR : -CLEAR);
        for (let u = -b.half - 22; u <= b.half + 22 + .01; u += Math.max(8, (b.half + 22) * 2 / 24)) {
          const [x, y] = fToWorld(b.frame, u, sv);
          path.push(fToLocal(pf, x, y));
        }
        const served = b.slabs.some((sl) => sl.tracks.includes(s));
        const en = Math.max(2, Math.ceil(b.half * 2 / 10));
        if (served) for (let k = 0; k <= en; k++) {
          const u = -b.half + b.half * 2 * k / en, [ex, ey] = fToWorld(b.frame, u, edgeV);
          edge.push(fToLocal(pf, ex, ey));
        }
        const vv = fToLocal(pf, ...fToWorld(b.frame, 0, sv))[1];
        tracks.push({ line: b.line, dir: s.dir, v: vv, level: levelId, letter: String.fromCharCode(65 + letterI++), to: s.to, a: path[0], b: path[path.length - 1], path, ...(edge.length ? { edge } : {}) });
      }
    }
    const codes: [string, string][] = st.codes.map((c) => [c, CODE_LINE[(c.match(/^[A-Z]+/) || [''])[0]!] ?? primaryLine]);
    const art = fact.art?.v ? { title: fact.art.v.title, artist: fact.art.v.artist, where: fact.art.v.where } : undefined;
    const site: Site = {
      name: st.name, origin: pf.origin, bearing: pf.bearing, frame: pf, codes, names: ['', ''],
      levels, platform: { levels: platformLevels.map((l) => l.id), half: Math.max(...blocks.map((b) => b.half)), edge: CLEAR, wall: CLEAR + 4.64 },
      floors, voids: {}, flights, ways, blocks: blocksOut, tracks, style: styleId, ...(art ? { art } : {}),
      viaduct: undefined,
    };
    // --- light structural validation: finite numbers, flights for every platform, ways present
    const fin = (v: unknown): boolean => typeof v === 'number' ? Number.isFinite(v) : Array.isArray(v) ? v.every(fin) : v && typeof v === 'object' ? Object.values(v).every(fin) : true;
    if (!fin(site.levels) || !fin(site.flights) || !fin(site.tracks)) return { reason: 'non-finite layout' };
    if (site.flights.length < platformLevels.length) return { reason: 'missing flights' };
    // every platform level must have a flight and every way must point at a real exit point
    for (const pl of platformLevels) if (!flights.some((f) => f.lo === pl.id || f.hi === pl.id)) return { reason: `no flight to platform ${pl.id}` };
    const metroShelves = blocks.filter((b) => !isLrt(b.line));
    if (metroShelves.length && flights.length < 2) return { reason: 'fewer than two flights for a metro station' };
    return { site };
  } catch (e) {
    return { reason: 'layout error: ' + (e instanceof Error ? e.message : String(e)) };
  }
}
