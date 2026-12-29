/// <reference types="@webgpu/types" />
/** URA Master Plan land use, draped over the map on request. Nothing here is fetched, compiled or held in memory until it is switched on. */

/** public/city/masterplan.json, written by pipeline/masterplan.py. x, y is the north-west corner in SVY21 metres. */
export interface PlanInfo { v: string; x: number; y: number; cell: number; w: number; h: number; zones: [name: string, colour: string][]; ratios: string[]; updated: string; url: string }
export interface PlanGrids { zones: Uint8Array; levels: Uint8Array[]; lw: number; lh: number }
export interface Parcel { zone: string; colour: string; ratio: string }

/** The grid is wider than one texture may be, so it is held as two halves. */
export const HALVES = 2;
/** Cells averaged into one texel of the distant view. */
export const COARSE = 4;

const CODES: Record<string, string> = { SDP: 'subject to detailed planning', EVA: '', LND: '' };   // as on URA's own map, which shows no ratio for the last two

export class MasterPlan {
  info?: PlanInfo;
  private worker?: Worker; private n = 0; private waiting = new Map<number, { ok: (v: never) => void; no: (e: Error) => void }>();
  private base: string;
  constructor(base: string) { this.base = base; }

  private ask<T>(message: object): Promise<T> {
    this.worker ??= this.spawn(); const id = ++this.n;
    return new Promise<T>((ok, no) => { this.waiting.set(id, { ok, no }); this.worker!.postMessage({ id, ...message }); });
  }
  private spawn() {
    const w = new Worker(new URL('./masterplan.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<{ id: number; value?: never; error?: string }>) => { const p = this.waiting.get(e.data.id); this.waiting.delete(e.data.id); if (e.data.error) p?.no(new Error(e.data.error)); else p?.ok(e.data.value!); };
    w.onerror = (e) => { this.waiting.forEach((p) => p.no(new Error(e.message))); this.waiting.clear(); w.terminate(); this.worker = undefined; };
    return w;
  }
  private url(f: string) { return `${this.base}${f}?v=${this.info!.v}`; }

  /** Fetch and unpack the grids. The caller hands them to the GPU and lets go of them. */
  async load(): Promise<PlanGrids> {
    if (!this.info) {
      const res = await fetch(`${this.base}masterplan.json`, { cache: 'no-cache' });
      if (!res.ok || !res.headers.get('content-type')?.includes('json')) throw new Error('masterplan.json is missing');
      this.info = await res.json() as PlanInfo;
    }
    return this.ask<PlanGrids>({ load: this.url('masterplan.bin'), info: this.info });
  }
  /** The distant view again, with only some zones coloured (by number, from 1), or all of them if none are given. */
  levels(only: number[]): Promise<Uint8Array[]> { return this.ask({ load: this.url('masterplan.bin'), info: this.info, only }); }
  /** The zones at some points, most frequent first. Read from a thinned grid, so it is quick but only good for a summary. */
  async tally(points: [number, number][]): Promise<[name: string, colour: string][]> {
    const m = this.info; if (!m) return [];
    const cells = points.map(([x, y]) => [Math.floor((x - m.x) / m.cell), Math.floor((m.y - y) / m.cell)] as const).filter(([c, r]) => c >= 0 && r >= 0 && c < m.w && r < m.h).map(([c, r]) => Math.floor(r / COARSE) * (m.w / COARSE) + Math.floor(c / COARSE));
    const count = new Map<number, number>(); for (const z of await this.ask<number[]>({ cells })) if (z) count.set(z, (count.get(z) ?? 0) + 1);
    return [...count].sort((a, b) => b[1] - a[1]).map(([z]) => m.zones[z - 1]!);
  }
  /** The zone and plot ratio at a point in SVY21 metres. */
  async at(x: number, y: number): Promise<Parcel | null> {
    const m = this.info; if (!m) return null;
    const c = Math.floor((x - m.x) / m.cell), r = Math.floor((m.y - y) / m.cell); if (c < 0 || r < 0 || c >= m.w || r >= m.h) return null;
    const [z, q] = await this.ask<[number, number]>({ at: r * m.w + c, urls: [this.url('masterplan.bin'), this.url('masterplan-ratio.bin')] }); if (!z) return null;
    const [zone, colour] = m.zones[z - 1]!, ratio = m.ratios[q] ?? '';
    return { zone, colour, ratio: CODES[ratio] ?? ratio };
  }
}
