import { fetchGzJson, openStore, type Manifest, type TileData, type TileInfo } from './format.ts';
import type { Renderer } from './renderer.ts';
import type { Raised, Surfaces } from '../land/surfaces.ts';
import { away, CLOSE, corner, type View, type Want, wants } from './stream.ts';

const BASE = `${import.meta.env.BASE_URL}city/`;
/** Megabytes on their way at once: enough to keep the line busy, few enough that a new view is served soon. */
const FLIGHT = 2;
/** Files on their way at once. Over HTTP/1 a browser runs six and holds back the rest in no fair order, so what matters most could wait longest. */
const files = () => /^h[23]/.test((performance.getEntriesByName(cityUrl('manifest.json'))[0] as PerformanceResourceTiming | undefined)?.nextHopProtocol ?? '') ? 32 : 6;
/** The walls of one level of a tile. `key` is the tile's, as its buildings may be spread over levels. */
interface Walls { x: number; y: number; key: number; walls: Uint32Array }
/** name, address, postal code, OSM id, latitude, longitude. Index 0 is a placeholder for tile infrastructure. */
export type Meta = [string, string, string, string, number, number];
interface Job { tile: TileInfo; level: number; k: string }
/** What a worker sends back. */
interface Done { id: string; tile?: TileData; raised?: Raised | null; error?: string }

/** Streams what the view needs through a small worker pool into the renderer, most useful first. What fails is retried until it arrives. */
export class Loader {
  readonly tiles: Walls[] = [];
  /** Files needed for what is in view and not here yet, and all that are. */
  remaining = 1; inView = 1;
  /** Megabytes still to download for the view, and downloaded since the last view was complete. */
  left = 0; got = 0;
  /** Has any view been completed? */
  settled = false;
  private most = files(); private queue: Want[] = []; private last = '';
  private have = new Set<string>(); private cached = new Set<string>();
  private tries = new Map<string, number>(); private resting = new Set<string>();
  private busy = new Map<Worker, Map<string, Job>>();
  /** Unpacked files that wait for their turn to be handed to the GPU. */
  private landed: { job: Job; tile: TileData; raised?: Raised | null }[] = [];
  private base = new Map<TileInfo, number>(); private at = new Map<string, TileInfo>();
  private records = new Map<TileInfo, Uint32Array>(); private metas = new Map<TileInfo, Promise<Meta[]>>();
  private m: Manifest; private r: Renderer; private surfaces: Surfaces; private view: () => View; private onTile: () => void;

  constructor(m: Manifest, r: Renderer, surfaces: Surfaces, view: () => View, onTile: () => void) {
    this.m = m; this.r = r; this.surfaces = surfaces; this.view = view; this.onTile = onTile;
    let n = 0; for (const t of m.tiles) { this.base.set(t, n); n += t.n[0]; this.at.set(t.id, t); }
    addEventListener('online', () => { this.resting.clear(); this.fill(); });
    void this.start();
  }
  private async start() {
    const store = await openStore(), old = (await store?.keys().catch(() => []) ?? []).map((q) => q.url);
    const files = new Map(this.m.tiles.flatMap((t) => t.gz.flatMap((g, level) => g ? [[partUrl(t, level), key({ tile: t, level })] as const] : [])));
    // every other file of the city is named with the checksum the manifest gives it, so one that the manifest no longer knows is of an older city
    const metas = new Set(this.m.tiles.map(metaUrl)), now = new Set([...Object.values(this.m), ...Object.values(this.m.streets ?? {})].filter((v) => typeof v === 'string'));
    for (const u of old) { const k = files.get(u); if (k) this.cached.add(k); else if (!metas.has(u) && !u.includes('/masterplan') && !now.has(new URL(u).searchParams.get('v') ?? '')) void store!.delete(u); }
    this.last = ''; this.look();   // count again, now that it is known what this browser holds
    const n = Math.min(6, Math.max(2, (navigator.hardwareConcurrency || 4) - 2));
    for (let i = 0; i < n; i++) this.spawn();
    this.onTile();
  }
  private spawn() {
    const w = new Worker(new URL('./tile.worker.ts', import.meta.url), { type: 'module' });
    this.busy.set(w, new Map());
    w.onmessage = (e: MessageEvent<Done>) => this.done(w, e.data);
    w.onerror = (e) => {   // the worker itself died: hand its files back and replace it
      const lost = this.busy.get(w); if (!lost) return;
      this.busy.delete(w); w.terminate(); for (const k of lost.keys()) this.failed(k, e.message); setTimeout(() => this.spawn(), 2000);
    };
    this.fill();
  }
  /** Files that have failed several times in a row and are still being retried. */
  get stuck() { let n = 0; for (const c of this.tries.values()) if (c >= 3) n++; return n; }

  /** Work out what the present view needs. Cheap to call when nothing has moved. */
  look() {
    const v = this.view(), id = [...v.eye, v.x, v.y, v.dist, v.px, ...v.planes.flat()].join(); if (id === this.last) return; this.last = id;
    const thrifty = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;   // asked to save data: nothing in advance
    const all = wants(this.m, v).filter((q) => q.seen || !thrifty);
    this.inView = all.filter((q) => q.seen).length;
    this.queue = all.filter((q) => !this.have.has(key(q))); this.count(); this.fill();
  }
  private count() {
    let n = 0, mb = 0; for (const q of this.queue) if (q.seen) { n++; if (!this.cached.has(key(q))) mb += size(q); }
    this.remaining = n; this.left = mb; if (!n) { this.got = 0; this.settled = true; }
  }
  /** Is everything near a point here, down to the smallest wall? */
  ready(x: number, y: number): boolean {
    const i = Math.floor((x - this.m.x0) / this.m.tile), j = Math.floor((y - this.m.y0) / this.m.tile);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
      const t = this.at.get(`${a}_${b}`); if (t && away(this.m, t, x, y) < CLOSE && t.gz.some((g, level) => g && !this.have.has(key({ tile: t, level })))) return false;
    }
    return true;
  }

  /** Is everything in the tile under a point here? True where there is no tile. */
  arrived(x: number, y: number): boolean {
    const t = this.at.get(`${Math.floor((x - this.m.x0) / this.m.tile)}_${Math.floor((y - this.m.y0) / this.m.tile)}`); return !t || t.gz.every((g, level) => !g || this.have.has(key({ tile: t, level })));
  }

  private fill() {
    let flying = 0; const here = new Set(this.landed.map((q) => key(q.job))), out = new Set<string>(); for (const jobs of this.busy.values()) for (const [k, j] of jobs) { out.add(k); flying += size(j); }
    for (const q of this.queue) {
      const k = key(q); if (out.has(k) || here.has(k) || this.resting.has(k)) continue;
      const free = [...this.busy].sort((a, b) => a[1].size - b[1].size)[0]; if (!free || flying > FLIGHT || out.size >= this.most) return;
      out.add(k); free[1].set(k, { tile: q.tile, level: q.level, k }); flying += size(q); free[0].postMessage({ id: k, url: partUrl(q.tile, q.level), v: q.tile.v[q.level] });
    }
  }
  private done(w: Worker, e: Done) {
    const jobs = this.busy.get(w), job = jobs?.get(e.id); if (!jobs || !job) return;
    jobs.delete(e.id);
    if (e.tile) this.landed.push({ job, tile: e.tile, raised: e.raised }); else this.failed(e.id, e.error);
    this.fill(); this.onTile();
  }
  /**
   * Hand unpacked files to the GPU, most useful first, and stop once this frame's share of time is spent; true if some are left for the next.
   * Several arrive at once, and taking them all in would hold up the frame. While the first view loads nothing moves yet, so that may take longer.
   */
  land(ms = this.settled ? 1.5 : 8): boolean {
    if (!this.landed.length) return false;
    const end = performance.now() + ms, rank = new Map(this.queue.map((q, i) => [key(q), i])), place = (q: { job: Job }) => rank.get(key(q.job)) ?? Infinity;
    this.landed.sort((a, b) => { const p = place(a), q = place(b); return p === q ? 0 : p - q; });
    do this.take(this.landed.shift()!); while (this.landed.length && performance.now() < end);
    this.count(); this.fill(); this.onTile(); return this.landed.length > 0;
  }
  private take({ job, tile: t, raised }: { job: Job; tile: TileData; raised?: Raised | null }) {
    const { tile, level } = job, id = key(job), [x, y] = corner(this.m, tile), base = this.base.get(tile)!;
    this.r.addTile(t, base); if (raised) this.surfaces.add(x, y, raised); this.have.add(id); this.tries.delete(id);
    this.tiles.push({ x, y, key: base, walls: t.prims[0] }); if (level === 0) this.records.set(tile, t.buildings);
    const at = this.queue.findIndex((q) => q.tile === tile && q.level === level), was = at < 0 ? undefined : this.queue.splice(at, 1)[0];
    if (was?.seen && !this.cached.has(id)) this.got += size(job);
    this.cached.add(id);
  }
  private failed(k: string, why?: string) {
    const n = (this.tries.get(k) ?? 0) + 1; this.tries.set(k, n); this.resting.add(k);
    if (n === 3) console.warn('tile keeps failing', k, why);
    setTimeout(() => { this.resting.delete(k); this.fill(); }, Math.min(30_000, 500 * 2 ** (n - 1)) * (.75 + Math.random() / 2));
  }

  /** The run of buildings that carry this mark near a place, as `first | count << 24`; 0 if there are none. A few metres decide which tile they are filed under, so near an edge the next ones are looked through too. */
  async marked(mark: string, x: number, y: number): Promise<number> {
    const at = (v: number) => Math.floor(v / this.m.tile), ids = new Set([0, 60, -60].flatMap((dx) => [0, 60, -60].map((dy) => `${at(x + dx - this.m.x0)}_${at(y + dy - this.m.y0)}`)));
    for (const id of ids) {
      const t = this.at.get(id); if (!t?.meta) continue; const all = await this.meta(t), a = all.findIndex((q) => q?.[3] === mark); if (a < 0) continue;
      let b = a; while (all[b]?.[3] === mark) b++; return (this.base.get(t)! + a | Math.min(255, b - a) << 24) >>> 0;
    }
    return 0;
  }
  private meta(t: TileInfo) { let meta = this.metas.get(t); if (!meta) { this.metas.set(t, meta = fetchGzJson<Meta[]>(metaUrl(t))); meta.catch(() => this.metas.delete(t)); } return meta; }

  /** Everything known about a global building id. */
  async lookup(id: number): Promise<{ meta: Meta; rec: Uint32Array; from: number; to: number } | null> {
    const t = this.m.tiles.find((t) => id > this.base.get(t)! && id < this.base.get(t)! + t.n[0]), rec = t && this.records.get(t); if (!t || !rec) return null;
    const meta = this.meta(t), i = id - this.base.get(t)!;
    const all = await meta, m = all[i]!, same = (o?: Meta) => o?.[4] === m[4] && o?.[5] === m[5]; let a = i, b = i + 1;   // a landmark is several records in a row, one for each colour
    while (same(all[a - 1])) a--; while (same(all[b])) b++;
    return { meta: all[i]!, rec: rec.subarray(i * 4, i * 4 + 4), from: id - i + a, to: id - i + b };
  }
}
export const cityUrl = (f: string, v = '') => new URL(BASE + f + (v && `?v=${v}`), location.href).href;
const key = (j: { tile: TileInfo; level: number; k?: string }) => j.k ?? `${j.tile.id}.${j.level}`, size = (j: { tile: TileInfo; level: number }) => j.tile.gz[j.level]! / 1e6;
const partUrl = (t: TileInfo, level: number) => cityUrl(`${t.id}.${level}.bin`, t.v[level]);
const metaUrl = (t: TileInfo) => cityUrl(`${t.id}.meta`, t.meta);
