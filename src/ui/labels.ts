import type { Camera } from '../view/camera.ts';

/** name, detail, x, y, type, rank, z */
export type Entry = [string, string, number, number, string, number, number];
/** Furthest distance (m) each label type shows at. */
const REACH: Record<string, number> = { area: 6000, subzone: 7000, station: 6500, landmark: 4500, school: 2600 };

const FACE = "'Hanken Grotesk', system-ui, sans-serif", PILL = `700 11px ${FACE}`;
/** Town signs show only while the camera is between these distances (m), and fade at either end: closer in you are inside the town, further out they would hide the island. */
const NEAR = 3500, FAR = 38000;
/** Room round a painted sign for its shadow. */
const EDGE = 5;
const FONT: Record<string, string> = { subzone: `650 13px ${FACE}`, station: `650 13px ${FACE}`, landmark: `600 12px ${FACE}`, school: `600 12px ${FACE}` };
/** Colours of the rail lines, as on the network map; darkened where white text would not read. */
const LINES: Record<string, string> = { NS: '#d42e12', EW: '#00793a', CG: '#00793a', NE: '#8f1fa6', CC: '#8a5200', CE: '#8a5200', DT: '#005ec4', TE: '#8a4d1c' };

/** Planning areas that are not towns, or are small ones in the centre: larger towns are named first where there is not room for all. */
const MINOR = new Set(['Boon Lay', 'Central Water Catchment', 'Changi Bay', 'Lim Chu Kang', 'Mandai', 'Marina East', 'Marina South', 'Museum', 'Newton', 'North-Eastern Islands', 'Novena', 'Outram', 'Paya Lebar', 'Pioneer', 'River Valley', 'Rochor', 'Seletar', 'Simpang', 'Singapore River', 'Southern Islands', 'Straits View', 'Sungei Kadut', 'Tanglin', 'Western Islands', 'Western Water Catchment']);

/** The outline of a street name sign w by h, drawn `inset` in from its edge: flat above and below, bowed at both ends. */
const signPath = (w: number, h: number, inset: number) => {
  const c = h * .26, m = h / 2, t = inset, b = h - inset, l = inset + c, r = w - inset - c;
  return `M${l} ${t}L${r} ${t}Q${r + 2 * c} ${m} ${r} ${b}L${l} ${b}Q${l - 2 * c} ${m} ${l} ${t}Z`;
};
const SIGN = '#007853', signFont = (px: number) => `700 ${px}px 'Alegreya Sans', ${FACE}`;
let ruler: CanvasRenderingContext2D | undefined;
/** Sizes of a sign with letters `px` high. Its lettering is set wide, as on the street. */
function signSize(name: string, px: number) {
  ruler ??= document.createElement('canvas').getContext('2d')!; const gap = px * .06;
  ruler.font = signFont(px); const text = ruler.measureText(name).width + gap * (name.length - 1);
  return { gap, w: Math.round(text + px * 1.9), h: Math.round(px * 1.56), base: px * 1.09, left: (Math.round(text + px * 1.9) - text) / 2 };
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const codesOf = (detail: string): string[] => detail.match(/\b[A-Z]{2}\d+\b/g) ?? [];
/** A place's name as HTML, in the same dress as its label on the map, and the detail to go with it. */
export function tag([name, detail, , , type]: Entry): [string, string] {
  if (type === 'area') {
    const { w, h, gap, base, left } = signSize(name, 15);
    return [`<svg class="sign" role="img" aria-label="${esc(name)}" width="${w}" height="${h}"><path fill="#fff" d="${signPath(w, h, 0)}"/><path fill="${SIGN}" d="${signPath(w, h, 1.5)}"/><text x="${left}" y="${base}" style="font:${esc(signFont(15))};letter-spacing:${gap}px">${esc(name)}</text></svg>`, detail];
  }
  if (type === 'landmark') return [`<span class="sight">${esc(name)}</span>`, detail];
  const codes = type === 'station' ? codesOf(detail) : [];
  if (codes.length) return [`<span class="codes">${codes.map((c) => `<i style="background:${LINES[c.slice(0, 2)] ?? '#5c6b64'}">${c}</i>`).join('')}</span>${esc(name)}`, detail.split(', ')[0]!];
  return [esc(name), detail];
}

/** Draws place names on a 2D overlay, highest rank first, skipping overlaps. */
export class Labels {
  private g: CanvasRenderingContext2D; private c: HTMLCanvasElement; private items: Entry[] = []; private width = new Map<string, Map<string, number>>();
  private shown: { box: [number, number, number, number]; e: Entry }[] = [];
  private codes = new WeakMap<Entry, string[]>(); private codesFor(e: Entry) { let c = this.codes.get(e); if (!c) this.codes.set(e, c = codesOf(e[1])); return c; }
  /** The label under a CSS pixel, if any. */
  hit(x: number, y: number): Entry | undefined { return this.shown.find(({ box: b }) => x > b[0] && x < b[2] && y > b[1] && y < b[3])?.e; }
  constructor(c: HTMLCanvasElement) { this.c = c; this.g = c.getContext('2d')!; }
  /** Widths measured before the web fonts arrived are wrong, so measure again. */
  remeasure() { this.width.clear(); this.signs.clear(); }
  set(all: Entry[]) {
    const late = (e: Entry) => +(e[4] === 'area' && MINOR.has(e[0]));
    this.items = all.filter((e) => e[4] in REACH && (e[4] !== 'landmark' || e[5] >= 5.1)).map((e): Entry => e[4] === 'subzone' ? [e[0].replace(/ Subzone$/, ''), ...e.slice(1)] as unknown as Entry : e);
    const areas = this.items.filter((e) => e[4] === 'area').sort((a, b) => late(a) - late(b)); this.items = [...areas, ...this.items.filter((e) => e[4] !== 'area')];
  }

  /** Each town's sign is painted once, then copied to the screen every frame. */
  private signs = new Map<string, { c: HTMLCanvasElement; w: number; h: number; post: number }>(); private signsAt = '';
  private sign(name: string, small: boolean, dpr: number) {
    if (this.signsAt !== `${small} ${dpr}`) { this.signs.clear(); this.signsAt = `${small} ${dpr}`; }
    let s = this.signs.get(name); if (s) return s;
    const px = small ? 12 : 13, post = small ? 6 : 8, { w, h, gap, base, left } = signSize(name, px), c = document.createElement('canvas'), g = c.getContext('2d')!;
    c.width = Math.ceil((w + 2 * EDGE) * dpr); c.height = Math.ceil((h + post + 2 * EDGE) * dpr); g.scale(dpr, dpr); g.translate(EDGE, EDGE);
    g.fillStyle = '#fff'; g.fillRect(w / 2 - 2.25, h - 1, 4.5, post + 1); g.fillStyle = '#5f6d66'; g.fillRect(w / 2 - 1.25, h - 1, 2.5, post + 1);
    g.shadowColor = '#06110d80'; g.shadowBlur = 3 * dpr; g.shadowOffsetY = dpr; g.fillStyle = '#fff'; g.fill(new Path2D(signPath(w, h, 0))); g.shadowColor = 'transparent';
    g.fillStyle = SIGN; g.fill(new Path2D(signPath(w, h, 1.5))); g.fillStyle = '#fff'; g.font = signFont(px);
    if ('letterSpacing' in g) { g.letterSpacing = `${gap}px`; g.fillText(name, left, base); } else (g as CanvasRenderingContext2D).fillText(name, left + gap * (name.length - 1) / 2, base);   // older browsers: normal spacing
    this.signs.set(name, s = { c, w, h, post }); return s;
  }

  /** The neighbourhood, planning area or island around a point. */
  nearest(x: number, y: number, wide: boolean): string | undefined {
    let best: Entry | undefined, bd = Infinity;
    for (const e of this.items) if (e[4] === 'subzone') { const d = (e[2] - x) ** 2 + (e[3] - y) ** 2; if (d < bd) { bd = d; best = e; } }
    if (!best || bd > 2.5e7) return undefined;
    return wide && best[1] !== 'Island' ? best[1].replace('Subzone, ', '') : best[0];
  }

  /** Screen areas under panels, where a label would be cut off. */
  covered: [number, number, number, number][] = [];

  /** How far each name has faded in, 0 to 1. Names on their way out are drawn too, but hold no place. */
  private fades = new Map<Entry, number>(); private drawn = 0;

  /** Names in the order they are given room: those of towns first, and within each kind the ones already on the screen, so that a small movement does not swap two that compete. */
  private orderBuf: [Entry[], Entry[], Entry[], Entry[]] = [[], [], [], []]; private ordered: Entry[] = [];
  private order(): Entry[] {
    if (!this.fades.size) return this.items;
    const [hadTowns, restTowns, hadOther, restOther] = this.orderBuf; hadTowns.length = restTowns.length = hadOther.length = restOther.length = 0;
    for (const e of this.items) { const shown = this.fades.has(e), town = e[4] === 'area'; (town ? (shown ? hadTowns : restTowns) : (shown ? hadOther : restOther)).push(e); }
    const out = this.ordered; out.length = 0;
    for (const list of this.orderBuf) for (const e of list) out.push(e);
    return out;
  }

  /** True while names are still fading in or out. Signs follow the ones on the street: green name signs on a post for towns, brown for attractions, line-coloured codes for stations. Schools are plain blue text. */
  /** `hide` leaves the page clear: inside a station the city's names would show through its walls. */
  draw(cam: Camera, night: boolean, hide = false, now = performance.now()): boolean {
    const step = Math.min(1, Math.max(0, now - this.drawn) / 180), first = now - this.drawn > 400 && !this.fades.size; this.drawn = now;
    const dpr = Math.min(devicePixelRatio, 2), W = Math.round(cam.w * dpr), H = Math.round(cam.h * dpr), g = this.g;
    if (this.c.width !== W || this.c.height !== H) { this.c.width = W; this.c.height = H; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, cam.w, cam.h);
    if (hide) { this.shown = []; this.fades.clear(); return false; }
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const small = cam.w <= 700 || cam.h <= 500, most = small ? 16 : 60, boxes: [number, number, number, number][] = [...this.covered], high = cam.cur.dist, budget = small ? 4 : Math.max(5, Math.min(8, cam.w * cam.h / 150000));
    const measure = (font: string, s: string) => { let col = this.width.get(font); if (!col) this.width.set(font, col = new Map()); let w = col.get(s); if (w === undefined) { g.font = font; col.set(s, w = g.measureText(s).width); } return w; };
    const plate = (x: number, y: number, w: number, h: number, r: number, c: string) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = c; g.fill(); };
    const towns = Math.min(1, Math.max(0, Math.min((high - NEAR) / 700, (FAR - high) / 6000))), said = new Set<string>(); let n = 0, sights = 0, busy = false; this.shown = [];
    const placed = new Set<Entry>(), order = this.order(), going: Entry[] = [], p: [number, number, number] = [0, 0, 0];
    for (const e of order) if (this.fades.has(e)) going.push(e);
    /** Give a name its place and draw it; or, on its way out, only draw it. */
    const put = (e: Entry, out: boolean) => {
      const [name, , x, y, type, , z] = e, had = this.fades.has(e), room = out ? -1e4 : had ? 0 : 6, hold = had ? 1.06 : 1;   // a new name needs more room than one that is already there
      if (!out && n >= most) return;
      if (type === 'area' ? !towns : type === 'subzone' ? high > 7000 || high < 1200 : false) return;
      if (!out && type === 'landmark' && sights >= budget) return;
      if (!out && type === 'subzone' && said.has(name)) return;   // its town or station is already named
      if (!cam.project(x, y, z, p)) return;
      const sx = p[0], sy = p[1], d = p[2], max = type === 'area' ? Math.max(REACH[type]!, high * 1.9) : type === 'subzone' ? Math.min(REACH[type]!, high * 1.7 + 500) : Math.min(REACH[type]!, high * 5 + 500);
      if (d > max * hold || sx < 0 || sy < 0 || sx > cam.w || sy > cam.h) return;
      if (type === 'area') {
        const s = this.sign(name, small, dpr), b: [number, number, number, number] = [sx - s.w / 2, sy - s.post - s.h, sx + s.w / 2, sy];
        if (b[0] < 4 || b[1] < 4 || b[2] > cam.w - 4 || boxes.some((o) => b[0] - 8 - room < o[2] && b[2] + 8 + room > o[0] && b[1] - 6 - room < o[3] && b[3] + 6 + room > o[1])) return;
        if (!out) { boxes.push(b); n++; said.add(name); this.shown.push({ box: b, e }); } g.globalAlpha = towns * fade(e, out) * Math.min(1, Math.max(0, 1 - d / max) * 12);
        g.drawImage(s.c, Math.round((b[0] - EDGE) * dpr) / dpr, Math.round((b[1] - EDGE) * dpr) / dpr, s.c.width / dpr, s.c.height / dpr); return;
      }
      const font = FONT[type]!, w = measure(font, name), codes = type === 'station' ? this.codesFor(e) : [];
      const pills = codes.map((c) => measure(PILL, c) + 10), side = pills.reduce((a, b) => a + b, 0), lead = type !== 'station' ? 0 : side ? side + 7 : 14;
      const pad = type === 'landmark' ? 7 : 0, half = 11, left = sx - (w + lead) / 2, b: [number, number, number, number] = [left - pad, sy - half, left + lead + w + pad, sy + half];
      if (b[0] < 4 || b[2] > cam.w - 4) return;   // no half names at the edges
      if (boxes.some((o) => b[0] - 5 - room < o[2] && b[2] + 5 + room > o[0] && b[1] - 4 - room < o[3] && b[3] + 4 + room > o[1])) return;
      if (!out) { boxes.push(b); n++; said.add(name); if (type === 'landmark') sights++; this.shown.push({ box: b, e }); }
      g.globalAlpha = fade(e, out) * Math.min(1, Math.max(0, 1 - d / max) * 5);
      if (type === 'landmark') plate(b[0], sy - 10, b[2] - b[0], 20, 4, '#74401c');
      const plain = type !== 'landmark';
      if (plain) {
        if (side) {
          plate(left - 1.5, sy - 10.5, side + 3, 21, 10.5, '#fff'); let at = left; g.font = PILL;
          codes.forEach((c, i) => { const r = [i ? 0 : 9, i === codes.length - 1 ? 9 : 0] as const; g.beginPath(); g.roundRect(at, sy - 9, pills[i]!, 18, [r[0], r[1], r[1], r[0]]); g.fillStyle = LINES[c.slice(0, 2)] ?? '#5c6b64'; g.fill(); g.fillStyle = '#fff'; g.fillText(c, at + 5, sy + .5); at += pills[i]!; });
        } else if (type === 'station') { g.beginPath(); g.arc(left + 5, sy, 4.5, 0, 7); g.fillStyle = '#5c6b64'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke(); }
      }
      g.font = font; if (plain) { g.strokeStyle = night ? '#06110dd9' : '#ffffffe6'; g.lineWidth = 3.5; g.strokeText(name, left + lead, sy + .5); }
      g.fillStyle = type === 'school' ? night ? '#a9d3f5' : '#1b4f80' : plain ? night ? '#eef4f0' : '#14231d' : '#fff'; g.fillText(name, left + lead, sy + .5);
    };
    const fade = (e: Entry, out: boolean) => { const f = first ? 1 : Math.min(1, Math.max(0, (this.fades.get(e) ?? 0) + (out ? -step : step))); if (f > 0 && f < 1) busy = true; this.fades.set(e, f); if (!out) placed.add(e); return f; };
    for (const e of order) put(e, false);
    for (const e of going) if (!placed.has(e)) { const f = this.fades.get(e)!; put(e, true); if (this.fades.get(e) === f || this.fades.get(e) === 0) this.fades.delete(e); }   // gone, or no longer anywhere to draw it
    g.globalAlpha = 1; return busy;
  }
}
