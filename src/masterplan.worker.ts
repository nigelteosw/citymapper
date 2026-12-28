import { fetchGz } from './format.ts';
import { COARSE, HALVES, type PlanInfo } from './masterplan.ts';

type Ask = { id: number; load?: string; info?: PlanInfo; at?: number; urls?: string[] };
self.onmessage = async (e: MessageEvent<Ask>) => {
  const { id, load, info, at, urls } = e.data;
  try {
    if (load) {
      const m = info!, all = await fetchGz(load, (raw) => { if (raw.length !== m.w * m.h) throw new Error('the Master Plan data is incomplete'); return raw; });
      const zones = halves(all, m), levels = shrink(all, m);
      self.postMessage({ id, value: { zones, levels, lw: m.w / COARSE, lh: m.h / COARSE } }, { transfer: [zones.buffer as ArrayBuffer, ...levels.map((l) => l.buffer as ArrayBuffer)] });
    } else self.postMessage({ id, value: await Promise.all(urls!.map((u) => fetchGz(u, (raw) => raw[at!]!))) });
  } catch (err) { self.postMessage({ id, error: String(err) }); }
};

/** Rows of the whole grid, regrouped so that each half is contiguous. */
function halves(all: Uint8Array, m: PlanInfo): Uint8Array {
  const o = new Uint8Array(all.length), hw = m.w / HALVES;
  for (let k = 0, i = 0; k < HALVES; k++) for (let r = 0; r < m.h; r++, i += hw) o.set(all.subarray(r * m.w + k * hw, r * m.w + (k + 1) * hw), i);
  return o;
}
/** Averaged colours for the distant view, where a pixel covers many parcels: RGBA, linear light stored as square roots, alpha is the share that is zoned. */
function shrink(all: Uint8Array, m: PlanInfo): Uint8Array[] {
  const pal = new Float32Array(256 * 3); m.zones.forEach(([, c], i) => { for (let k = 0; k < 3; k++) pal[(i + 1) * 3 + k] = (parseInt(c.slice(1 + k * 2, 3 + k * 2), 16) / 255) ** 2; });
  let w = m.w / COARSE, h = m.h / COARSE, a = new Float32Array(w * h * 4); const n = COARSE * COARSE;
  for (let r = 0, o = 0; r < h; r++) for (let c = 0; c < w; c++, o += 4) {
    let R = 0, G = 0, B = 0, A = 0;
    for (let y = 0; y < COARSE; y++) for (let x = 0, q = (r * COARSE + y) * m.w + c * COARSE; x < COARSE; x++, q++) { const z = all[q]! * 3; if (z) { R += pal[z]!; G += pal[z + 1]!; B += pal[z + 2]!; A++; } }
    if (A) { a[o] = R / n; a[o + 1] = G / n; a[o + 2] = B / n; a[o + 3] = A / n; }
  }
  const out: Uint8Array[] = [];
  for (;;) {
    const b8 = new Uint8Array(a.length); out.push(b8);
    for (let i = 0; i < a.length; i += 4) { const A = a[i + 3]!; if (A) { for (let k = 0; k < 3; k++) b8[i + k] = Math.sqrt(a[i + k]! / A) * 255 + .5; b8[i + 3] = A * 255 + .5; } }
    if (out.length === 6) return out;
    const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), b = new Float32Array(W * H * 4);
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) for (let k = 0; k < 4; k++) b[(r * W + c) * 4 + k] = (a[(r * 2 * w + c * 2) * 4 + k]! + a[(r * 2 * w + c * 2 + 1) * 4 + k]! + a[((r * 2 + 1) * w + c * 2) * 4 + k]! + a[((r * 2 + 1) * w + c * 2 + 1) * 4 + k]!) / 4;
    a = b; w = W; h = H;
  }
}
