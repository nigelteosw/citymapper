import { fetchGzJson, openStore, type Manifest, type TileData, type TileInfo } from './format.ts';
import type { Renderer } from './renderer.ts';

const BASE = `${import.meta.env.BASE_URL}city/`;
interface Loaded { base: number; count: number; info: TileInfo; x: number; y: number; walls: Uint32Array; meta?: Promise<Meta[]> }
/** name, address, postal code, OSM id, latitude, longitude. Index 0 is a placeholder for tile infrastructure. */
export type Meta = [string, string, string, string, number, number];

/** Streams tiles nearest-first through a small worker pool into the renderer. A tile that fails is retried until it arrives. */
export class Loader {
  readonly tiles: Loaded[] = [];
  /** Megabytes to download on this visit, and how much of that has arrived. */
  need = 0; got = 0;
  private queue: TileInfo[];
  private tries = new Map<TileInfo, number>();
  private busy = new Map<Worker, Set<TileInfo>>();
  private fresh = new Set<TileInfo>();
  private m: Manifest; private r: Renderer; private focus: () => [number, number]; private onTile: () => void;

  constructor(m: Manifest, r: Renderer, focus: () => [number, number], onTile: () => void) {
    this.m = m; this.r = r; this.focus = focus; this.onTile = onTile;
    this.queue = [...m.tiles];
    addEventListener('online', () => { for (const t of this.tries.keys()) this.requeue(t); });
    void this.start();
  }
  private async start() {
    const store = await openStore(), old = new Set((await store?.keys().catch(() => []) ?? []).map((q) => q.url));
    for (const t of this.m.tiles) if (!old.has(tileUrl(t))) { this.fresh.add(t); this.need += t.gz / 1e6; }
    const keep = new Set([...this.m.tiles.flatMap((t) => [tileUrl(t), tileUrl(t, 'meta')]), ...['search.bin', 'terrain.bin'].map((f) => cityUrl(f, this.m.v))]);
    for (const u of old) if (!keep.has(u) && !u.includes('/masterplan')) void store!.delete(u);
    const n = Math.min(6, Math.max(2, (navigator.hardwareConcurrency || 4) - 2));
    for (let i = 0; i < n; i++) this.spawn();
    this.onTile();
  }
  private spawn() {
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    this.busy.set(w, new Set());
    w.onmessage = (e: MessageEvent<{ id: string; tile?: TileData; error?: string }>) => this.done(w, e.data);
    w.onerror = (e) => {   // the worker itself died: hand its tiles back and replace it
      const lost = this.busy.get(w); if (!lost) return;
      this.busy.delete(w); w.terminate(); lost.forEach((t) => this.failed(t, e.message)); setTimeout(() => this.spawn(), 2000);
    };
    this.fill();
  }
  get remaining() { return this.m.tiles.length - this.tiles.length; }
  /** Tiles that have failed several times in a row and are still being retried. */
  get stuck() { let n = 0; for (const c of this.tries.values()) if (c >= 3) n++; return n; }

  private fill() { for (const [w, jobs] of this.busy) while (jobs.size < 2 && this.queue.length) this.next(w, jobs); }
  private next(w: Worker, jobs: Set<TileInfo>) {
    const [x, y] = this.focus();
    let best = 0, bd = Infinity;
    this.queue.forEach((t, i) => {
      const [a, b] = t.id.split('_').map(Number) as [number, number];
      const d = Math.hypot(this.m.x0 + (a + .5) * this.m.tile - x, this.m.y0 + (b + .5) * this.m.tile - y) + (t.sg ? 0 : 1e5);
      if (d < bd) { bd = d; best = i; }
    });
    const t = this.queue[best]!; this.queue[best] = this.queue.at(-1)!; this.queue.pop();
    jobs.add(t); w.postMessage({ id: t.id, url: tileUrl(t), n: t.n });
  }
  private done(w: Worker, e: { id: string; tile?: TileData; error?: string }) {
    const jobs = this.busy.get(w), info = [...jobs ?? []].find((t) => t.id === e.id); if (!jobs || !info) return;
    jobs.delete(info);
    if (e.tile) {
      const [tx, ty] = info.id.split('_').map(Number) as [number, number];
      this.tiles.push({ base: this.r.addTile(e.tile), count: e.tile.buildings.length / 4, info, x: this.m.x0 + tx * this.m.tile, y: this.m.y0 + ty * this.m.tile, walls: e.tile.prims[0] });
      this.records.set(this.tiles.at(-1)!, e.tile.buildings);
      this.tries.delete(info); if (this.fresh.has(info)) this.got += info.gz / 1e6;
    } else this.failed(info, e.error);
    this.fill(); this.onTile();
  }
  private failed(t: TileInfo, why?: string) {
    const n = (this.tries.get(t) ?? 0) + 1; this.tries.set(t, n);
    if (n === 3) console.warn('tile keeps failing', t.id, why);
    setTimeout(() => this.requeue(t), Math.min(30_000, 500 * 2 ** (n - 1)) * (.75 + Math.random() / 2));
  }
  private requeue(t: TileInfo) {
    if (!this.tries.has(t) || this.queue.includes(t)) return;
    for (const jobs of this.busy.values()) if (jobs.has(t)) return;
    this.queue.push(t); this.fill();
  }

  private records = new Map<Loaded, Uint32Array>();
  /** Everything known about a global building id. */
  async lookup(id: number): Promise<{ meta: Meta; rec: Uint32Array } | null> {
    const t = this.tiles.find((t) => id > t.base && id < t.base + t.count); if (!t) return null;
    t.meta ??= fetchGzJson<Meta[]>(tileUrl(t.info, 'meta'));
    t.meta.catch(() => { t.meta = undefined; });
    const i = id - t.base;
    return { meta: (await t.meta)[i]!, rec: this.records.get(t)!.subarray(i * 4, i * 4 + 4) };
  }
}
export const cityUrl = (f: string, v = '') => new URL(BASE + f + (v && `?v=${v}`), location.href).href;
const tileUrl = (t: TileInfo, ext = 'bin') => cityUrl(`${t.id}.${ext}`, t.v);
