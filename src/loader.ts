import { fetchGzJson, type Manifest, type TileData, type TileInfo } from './format.ts';
import type { Renderer } from './renderer.ts';

const BASE = `${import.meta.env.BASE_URL}city/`;
interface Loaded { base: number; count: number; info: TileInfo; x: number; y: number; walls: Uint32Array; meta?: Promise<Meta[]> }
/** name, address, postal code, OSM id, latitude, longitude. Index 0 is a placeholder for tile infrastructure. */
export type Meta = [string, string, string, string, number, number];

/** Streams tiles nearest-first through a small worker pool into the renderer. */
export class Loader {
  readonly tiles: Loaded[] = [];
  failed = 0;
  private queue: TileInfo[];
  private jobs = new Map<number, { info: TileInfo; tries: number }>();
  private seq = 0;
  private m: Manifest; private r: Renderer; private focus: () => [number, number]; private onTile: () => void;

  constructor(m: Manifest, r: Renderer, focus: () => [number, number], onTile: () => void) {
    this.m = m; this.r = r; this.focus = focus; this.onTile = onTile;
    this.queue = [...m.tiles];
    const n = Math.min(6, Math.max(2, (navigator.hardwareConcurrency || 4) - 2));
    for (let i = 0; i < n; i++) {
      const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<{ job: number; tile?: TileData; error?: string }>) => this.done(w, e.data);
      this.next(w); this.next(w);
    }
  }
  get remaining() { return this.queue.length + this.jobs.size; }

  private next(w: Worker, retry?: { info: TileInfo; tries: number }) {
    let job = retry;
    if (!job) {
      if (!this.queue.length) return;
      const [x, y] = this.focus();
      let best = 0, bd = Infinity;
      this.queue.forEach((t, i) => {
        const [a, b] = t.id.split('_').map(Number) as [number, number];
        const d = Math.hypot(this.m.x0 + (a + .5) * this.m.tile - x, this.m.y0 + (b + .5) * this.m.tile - y) + (t.sg ? 0 : 1e5);
        if (d < bd) { bd = d; best = i; }
      });
      job = { info: this.queue[best]!, tries: 0 };
      this.queue[best] = this.queue.at(-1)!; this.queue.pop();
    }
    const id = this.seq++; this.jobs.set(id, job);
    w.postMessage({ job: id, url: new URL(`${BASE}${job.info.id}.bin`, location.href).href });
  }
  private done(w: Worker, e: { job: number; tile?: TileData; error?: string }) {
    const job = this.jobs.get(e.job)!; this.jobs.delete(e.job);
    if (e.tile) {
      const [tx, ty] = job.info.id.split('_').map(Number) as [number, number];
      this.tiles.push({ base: this.r.addTile(e.tile), count: e.tile.buildings.length / 4, info: job.info, x: this.m.x0 + tx * this.m.tile, y: this.m.y0 + ty * this.m.tile, walls: e.tile.prims[0] });
      this.records.set(this.tiles.at(-1)!, e.tile.buildings);
      this.next(w); this.onTile();
    } else if (job.tries < 3) setTimeout(() => this.next(w, { info: job.info, tries: job.tries + 1 }), 500 * 2 ** job.tries);
    else { this.failed++; console.error('tile failed', job.info.id, e.error); this.next(w); this.onTile(); }
  }

  private records = new Map<Loaded, Uint32Array>();
  /** Everything known about a global building id. */
  async lookup(id: number): Promise<{ meta: Meta; rec: Uint32Array } | null> {
    const t = this.tiles.find((t) => id > t.base && id < t.base + t.count); if (!t) return null;
    t.meta ??= fetchGzJson<Meta[]>(`${BASE}${t.info.id}.meta`);
    t.meta.catch(() => { t.meta = undefined; });
    const i = id - t.base;
    return { meta: (await t.meta)[i]!, rec: this.records.get(t)!.subarray(i * 4, i * 4 + 4) };
  }
}
export const cityUrl = (f: string) => BASE + f;
