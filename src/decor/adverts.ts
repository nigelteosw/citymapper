/**
 * Procedural street adverts: every advert in the map — station walls, platform doors and bus shelters — is drawn from here.
 * A seed picks an invented local brand, palette, layout and motif; paintAdvert draws it for any panel size or aspect ratio.
 * The same catalogue feeds the city shader for baked bus-shelter panels, so one palette table serves the whole map.
 */
import OBJECTS from './objects.json' with { type: 'json' };

export const ADVERT_DATA = OBJECTS.adverts;
export const ADVERT_COUNT = ADVERT_DATA.brands.length;

export interface AdvertDesign {
  index: number;
  name: string;
  line: string;
  motif: string;
  layout: string;
  palette: [string, string, string, string];
}

/** Stable 32-bit hash for strings and numbers. */
export function hashSeed(value: string | number): number {
  const s = String(value); let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** The invented advert chosen by a seed. The same seed always gives the same poster. */
export function advertDesign(seed: string | number): AdvertDesign {
  const h = hashSeed(seed), r = rng(h);
  const index = Math.floor(r() * ADVERT_COUNT);
  const [name, line] = ADVERT_DATA.brands[index]!;
  const palette = ADVERT_DATA.palettes[Math.floor(r() * ADVERT_DATA.palettes.length)]! as [string, string, string, string];
  const motif = ADVERT_DATA.motifs[Math.floor(r() * ADVERT_DATA.motifs.length)]!;
  const layout = ADVERT_DATA.layouts[Math.floor(r() * ADVERT_DATA.layouts.length)]!;
  return { index, name, line, motif, layout, palette };
}

/** Unique key for the station sign-atlas cache. */
export function advertKey(seed: string | number, w: number, h: number, prefix = 'ad'): string {
  return `${prefix}:${String(seed)}:${w.toFixed(2)}x${h.toFixed(2)}`;
}

const FONT = '"Hanken Grotesk","Noto Sans","Helvetica Neue",Arial,sans-serif';
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
type G = CanvasRenderingContext2D | any;

function fit(ctx: G, text: string, maxW: number, px: number, weight = 800): number {
  ctx.font = `${weight} ${px}px ${FONT}`;
  const w = ctx.measureText(text).width;
  return w > maxW && w > 0 ? px * maxW / w : px;
}

function wrapText(ctx: G, text: string, maxW: number, px: number, weight: number, maxLines: number): string[] {
  ctx.font = `${weight} ${px}px ${FONT}`;
  const words = text.split(/\s+/), out: string[] = []; let line = '';
  for (const word of words) {
    const tryLine = line ? `${line} ${word}` : word;
    if (ctx.measureText(tryLine).width <= maxW || !line) line = tryLine;
    else { out.push(line); line = word; if (out.length === maxLines - 1) break; }
  }
  if (line && out.length < maxLines) out.push(line);
  return out;
}

function roundRect(ctx: G, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

function drawMotif(ctx: G, kind: string, x: number, y: number, s: number, p: [string, string, string, string], r: () => number) {
  const [, ink, accent, soft] = p;
  ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  switch (kind) {
    case 'leaf': {
      ctx.fillStyle = accent;
      for (let i = 0; i < 5; i++) {
        const a = -1.3 + i * .64 + (r() - .5) * .08, L = s * (1.55 + (i % 2) * .12);
        ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(L * .45, -L * .42, L, 0); ctx.quadraticCurveTo(L * .45, L * .42, 0, 0); ctx.fill();
        ctx.strokeStyle = soft; ctx.lineWidth = s * .045; ctx.beginPath(); ctx.moveTo(s * .08, 0); ctx.lineTo(L * .86, 0); ctx.stroke(); ctx.restore();
      }
      ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(0, 0, s * .16, 0, 7); ctx.fill(); break;
    }
    case 'cup': {
      ctx.fillStyle = soft; ctx.beginPath(); ctx.ellipse(0, s * .72, s * 1.05, s * .24, 0, 0, 7); ctx.fill();
      ctx.fillStyle = ink; ctx.fillRect(-s * .13, -s * .96, s * .26, s * .36); ctx.beginPath(); ctx.arc(s * .18, -s * .78, s * .18, 0, 7); ctx.fill();
      ctx.fillStyle = accent; ctx.beginPath(); ctx.moveTo(-s * .62, -s * .2); ctx.lineTo(s * .62, -s * .2); ctx.lineTo(s * .42, s * .74); ctx.lineTo(-s * .42, s * .74); ctx.closePath(); ctx.fill();
      ctx.fillStyle = ink; ctx.fillRect(-s * .72, -s * .31, s * 1.44, s * .14); ctx.strokeStyle = soft; ctx.lineWidth = s * .07; ctx.beginPath(); ctx.arc(-s * .2, s * .34, s * .09, 0, 7); ctx.fill(); break;
    }
    case 'book': {
      const cols = [accent, soft, ink];
      for (let i = 0; i < 3; i++) { ctx.fillStyle = cols[i]!; const w = s * .66, h = s * (1.15 + (i % 2) * .2), x0 = (i - 1) * s * .58; roundRect(ctx, x0 - w / 2, s * .58 - h, w, h, s * .07); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x0 - w * .32, s * .36 - h * .86, w * .64, s * .06); }
      break;
    }
    case 'wave': {
      ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(s * .35, -s * .55, s * .36, 0, 7); ctx.fill();
      for (let i = 0; i < 4; i++) { ctx.strokeStyle = i % 2 ? soft : ink; ctx.lineWidth = s * .13; ctx.beginPath(); for (let j = 0; j <= 22; j++) { const px = -s * 1.5 + j * s * 3 / 22, py = s * (.05 + i * .27) + Math.sin(j * .55 + i * .8) * s * .13; j ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); }
      break;
    }
    case 'bowl': {
      ctx.fillStyle = soft; ctx.beginPath(); ctx.arc(0, s * .42, s * .98, 0, 7); ctx.fill();
      ctx.fillStyle = ink; ctx.beginPath(); ctx.ellipse(0, s * .35, s * 1.02, s * .36, 0, 0, 7); ctx.fill();
      ctx.fillStyle = accent; ctx.beginPath(); ctx.ellipse(0, s * .29, s * .86, s * .27, 0, 0, 7); ctx.fill();
      ctx.fillStyle = soft; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse((i - 1.5) * s * .34, s * (.2 + (i % 2) * .1), s * .11, s * .07, .2, 0, 7); ctx.fill(); }
      ctx.strokeStyle = ink; ctx.lineWidth = s * .09; for (const dx of [-.38, .05, .48]) { ctx.beginPath(); ctx.moveTo(dx * s, -s * .18); ctx.bezierCurveTo(dx * s - s * .18, -s * .42, dx * s + s * .18, -s * .58, dx * s, -s * .85); ctx.stroke(); }
      break;
    }
    case 'flower': {
      ctx.fillStyle = soft; ctx.beginPath(); ctx.ellipse(0, s * .9, s * .8, s * .18, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = s * .11; ctx.beginPath(); ctx.moveTo(0, s * .84); ctx.quadraticCurveTo(s * .08, s * .2, 0, -s * .1); ctx.stroke();
      const pet = [accent, accent, soft, soft, accent];
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5 - 1.1; ctx.fillStyle = pet[i]!; ctx.beginPath(); ctx.ellipse(Math.cos(a) * s * .42, -s * .28 + Math.sin(a) * s * .42, s * .34, s * .24, a, 0, 7); ctx.fill(); }
      ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(0, -s * .28, s * .2, 0, 7); ctx.fill(); break;
    }
    case 'boat': {
      ctx.fillStyle = soft; for (let i = 0; i < 3; i++) { ctx.beginPath(); for (let j = 0; j <= 24; j++) { const px = -s * 1.5 + j * s * 3 / 24, py = s * (.35 + i * .2) + Math.sin(j * .6 + i) * s * .08; j ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.lineTo(s * 1.5, s * 1.2); ctx.lineTo(-s * 1.5, s * 1.2); ctx.fill(); }
      ctx.fillStyle = accent; ctx.beginPath(); ctx.moveTo(-s * .95, s * .08); ctx.lineTo(s * .95, s * .08); ctx.lineTo(s * .55, s * .48); ctx.lineTo(-s * .6, s * .48); ctx.closePath(); ctx.fill();
      ctx.fillStyle = ink; ctx.beginPath(); ctx.moveTo(-s * .05, -s * 1.02); ctx.lineTo(-s * .05, s * .02); ctx.lineTo(s * .86, s * .02); ctx.closePath(); ctx.fill();
      ctx.fillStyle = soft; ctx.beginPath(); ctx.moveTo(-s * .17, -s * .78); ctx.lineTo(-s * .17, 0); ctx.lineTo(-s * .78, 0); ctx.closePath(); ctx.fill(); break;
    }
    case 'lantern': {
      ctx.strokeStyle = ink; ctx.lineWidth = s * .08; ctx.beginPath(); ctx.moveTo(0, -s * 1.25); ctx.lineTo(0, -s * .85); ctx.stroke();
      ctx.fillStyle = accent; ctx.beginPath(); ctx.ellipse(0, 0, s * .68, s * .86, 0, 0, 7); ctx.fill();
      ctx.fillStyle = soft; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.ellipse(0, 0, Math.abs(i) * s * .12 + s * .04, s * .84, 0, 0, 7); ctx.fill(); }
      ctx.fillStyle = ink; ctx.fillRect(-s * .38, -s * .98, s * .76, s * .15); ctx.fillRect(-s * .32, s * .82, s * .64, s * .15);
      ctx.strokeStyle = accent; ctx.lineWidth = s * .07; ctx.beginPath(); ctx.moveTo(0, s * .98); ctx.lineTo(0, s * 1.28); ctx.stroke(); break;
    }
    case 'bike': {
      ctx.strokeStyle = ink; ctx.lineWidth = s * .12; ctx.beginPath(); ctx.arc(-s * .82, s * .45, s * .48, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(s * .82, s * .45, s * .48, 0, 7); ctx.stroke();
      ctx.strokeStyle = accent; ctx.lineWidth = s * .13; ctx.beginPath(); ctx.moveTo(-s * .82, s * .45); ctx.lineTo(-s * .25, -s * .36); ctx.lineTo(s * .34, s * .45); ctx.lineTo(-s * .82, s * .45); ctx.moveTo(-s * .25, -s * .36); ctx.lineTo(s * .55, -s * .36); ctx.lineTo(s * .82, s * .45); ctx.moveTo(s * .55, -s * .36); ctx.lineTo(s * .34, s * .45); ctx.stroke();
      ctx.strokeStyle = soft; ctx.lineWidth = s * .09; ctx.beginPath(); ctx.moveTo(-s * .52, -s * .58); ctx.lineTo(-s * .12, -s * .58); ctx.stroke(); ctx.beginPath(); ctx.moveTo(s * .48, -s * .68); ctx.lineTo(s * .86, -s * .68); ctx.stroke(); break;
    }
    case 'radio': {
      roundRect(ctx, -s * 1.05, -s * .55, s * 2.1, s * 1.25, s * .16); ctx.fillStyle = accent; ctx.fill();
      ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(-s * .35, s * .1, s * .4, 0, 7); ctx.fill(); ctx.fillStyle = soft; ctx.beginPath(); ctx.arc(-s * .35, s * .1, s * .17, 0, 7); ctx.fill();
      ctx.fillStyle = soft; ctx.fillRect(s * .2, -s * .25, s * .64, s * .18); ctx.fillStyle = ink; ctx.fillRect(s * .2, s * .12, s * .64, s * .12);
      ctx.strokeStyle = ink; ctx.lineWidth = s * .09; ctx.beginPath(); ctx.moveTo(s * .72, -s * .55); ctx.lineTo(s * .98, -s * 1.15); ctx.stroke(); break;
    }
    case 'bus': {
      roundRect(ctx, -s * 1.18, -s * .55, s * 2.36, s * 1.18, s * .18); ctx.fillStyle = accent; ctx.fill();
      ctx.fillStyle = soft; roundRect(ctx, -s * .98, -s * .36, s * .72, s * .42, s * .08); ctx.fill(); roundRect(ctx, -s * .12, -s * .36, s * .72, s * .42, s * .08); ctx.fill();
      ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(-s * .65, s * .62, s * .23, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(s * .65, s * .62, s * .23, 0, 7); ctx.fill();
      ctx.fillStyle = soft; ctx.fillRect(-s * .95, s * .1, s * 1.9, s * .1); break;
    }
    case 'kite': {
      ctx.fillStyle = accent; ctx.beginPath(); ctx.moveTo(0, -s * 1.05); ctx.lineTo(s * .62, -s * .12); ctx.lineTo(0, s * .78); ctx.lineTo(-s * .62, -s * .12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = soft; ctx.beginPath(); ctx.moveTo(0, -s * 1.05); ctx.lineTo(s * .62, -s * .12); ctx.lineTo(0, -s * .12); ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = s * .07; ctx.beginPath(); ctx.moveTo(0, -s * 1.05); ctx.lineTo(0, s * .78); ctx.moveTo(-s * .62, -s * .12); ctx.lineTo(s * .62, -s * .12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, s * .78); ctx.bezierCurveTo(s * .35, s * 1.05, -s * .25, s * 1.25, s * .18, s * 1.55); ctx.stroke(); break;
    }
    case 'camera': {
      roundRect(ctx, -s * 1.05, -s * .5, s * 2.1, s * 1.32, s * .18); ctx.fillStyle = accent; ctx.fill();
      ctx.fillStyle = ink; ctx.beginPath(); ctx.moveTo(-s * .48, -s * .5); ctx.lineTo(-s * .32, -s * .8); ctx.lineTo(s * .38, -s * .8); ctx.lineTo(s * .54, -s * .5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = soft; ctx.beginPath(); ctx.arc(0, s * .16, s * .47, 0, 7); ctx.fill(); ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(0, s * .16, s * .26, 0, 7); ctx.fill();
      ctx.fillStyle = soft; ctx.beginPath(); ctx.arc(-s * .14, s * .04, s * .07, 0, 7); ctx.fill(); ctx.fillStyle = ink; ctx.fillRect(s * .58, -s * .31, s * .28, s * .14); break;
    }
    case 'sun': default: {
      ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(0, 0, s * .62, 0, 7); ctx.fill();
      ctx.strokeStyle = accent; ctx.lineWidth = s * .12; for (let i = 0; i < 10; i++) { const a = i * Math.PI * 2 / 10; ctx.beginPath(); ctx.moveTo(Math.cos(a) * s * .82, Math.sin(a) * s * .82); ctx.lineTo(Math.cos(a) * s * 1.12, Math.sin(a) * s * 1.12); ctx.stroke(); }
      ctx.strokeStyle = ink; ctx.lineWidth = s * .12; ctx.beginPath(); ctx.arc(0, s * .18, s * .92, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      ctx.fillStyle = soft; ctx.fillRect(-s * 1.15, s * .58, s * 2.3, s * .1); ctx.fillRect(-s * .95, s * .8, s * 1.9, s * .08); break;
    }
  }
  ctx.restore();
}

/** Draw an advert on a 2D canvas. Works for any aspect ratio; opts.tight trims padding for door-side panels. */
export function paintAdvert(ctx: G, W: number, H: number, seed: string | number, opts: { ppm?: number; tight?: boolean } = {}): AdvertDesign {
  const d = advertDesign(seed), r = rng(hashSeed(`${seed}:paint`)), [bg, ink, accent, soft] = d.palette;
  const portrait = H > W * 1.15, wide = W > H * 1.25, pad = clamp(Math.min(W, H) * (opts.tight ? .05 : .075), 4, 42);
  ctx.save(); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  // background shapes: diagonal bands, a corner disc, or a ruled grid, chosen by layout
  ctx.save(); ctx.globalAlpha = .16;
  if (d.layout === 'band' || d.layout === 'frame') {
    ctx.fillStyle = soft; for (let i = 0; i < 6; i++) { const x = W * (-.15 + i * .27 + r() * .05); ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + W * .12, H); ctx.lineTo(x + W * .38, 0); ctx.lineTo(x + W * .26, 0); ctx.closePath(); ctx.fill(); }
  } else if (d.layout === 'corner' || d.layout === 'split') {
    ctx.fillStyle = soft; ctx.beginPath(); ctx.arc(W * (wide ? .78 : .86), H * (portrait ? .2 : .18), Math.min(W, H) * .42, 0, 7); ctx.fill();
  } else {
    ctx.strokeStyle = soft; ctx.lineWidth = Math.max(1, W * .006); for (let y = H * .12; y < H; y += H * .14) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  }
  ctx.restore();

  const motifX = wide ? W * .73 : W * .5, motifY = wide ? H * .44 : portrait ? H * .44 : H * .42, motifS = wide ? H * .2 : Math.min(W, H) * .19;
  ctx.save(); ctx.globalAlpha = .95; drawMotif(ctx, d.motif, motifX, motifY, motifS, d.palette, r); ctx.restore();

  const textW = wide ? W * .52 : W - pad * 2;
  const lines = wrapText(ctx, d.name, textW, fit(ctx, d.name, textW, wide ? H * .2 : Math.min(W * .22, H * .19)), 800, 2);
  const linePx = clamp(Math.min(W, H) * .075, 7, 64);
  const tagLines = wrapText(ctx, d.line, textW, fit(ctx, d.line, textW, linePx, 500), 500, 2);
  const blockH = lines.length * (wide ? H * .2 : Math.min(W * .22, H * .19)) * 1.04 + tagLines.length * linePx * 1.28;
  let ty: number, align: CanvasTextAlign = 'left';
  if (wide) { ty = H / 2 - blockH / 2 + H * .04; }
  else if (portrait) { ty = H * .62; if (d.layout === 'stack' || d.layout === 'band') ty = H * .7; align = d.layout === 'frame' || d.layout === 'corner' ? 'center' : 'left'; }
  else { ty = H * .63; align = 'left'; }
  const tx = align === 'center' ? W / 2 : pad + (d.layout === 'frame' ? W * .02 : 0);
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = ink;
  let y = ty;
  ctx.font = `800 ${fit(ctx, d.name, textW, wide ? H * .2 : Math.min(W * .22, H * .19))}px ${FONT}`;
  for (const line of lines) { ctx.fillText(line, tx, y + (wide ? H * .2 : Math.min(W * .22, H * .19)) * .86); y += (wide ? H * .2 : Math.min(W * .22, H * .19)) * 1.04; }
  ctx.fillStyle = soft; ctx.globalAlpha = .95;
  for (const line of tagLines) { ctx.font = `500 ${fit(ctx, line, textW, linePx, 500)}px ${FONT}`; ctx.fillText(line, tx, y + linePx * .8); y += linePx * 1.28; }
  ctx.globalAlpha = 1;
  // bottom / top accent rule and small badge
  ctx.fillStyle = accent; ctx.fillRect(pad, H - pad * .65, W - pad * 2, clamp(H * .018, 2, 14));
  ctx.fillStyle = accent; roundRect(ctx, W - pad - clamp(W * .19, 18, 120), pad * .65, clamp(W * .19, 18, 120), clamp(W * .075, 10, 42), 8); ctx.fill();
  ctx.fillStyle = bg; ctx.font = `800 ${clamp(W * .042, 5, 26)}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('SG', W - pad - clamp(W * .19, 18, 120) / 2, pad * .65 + clamp(W * .075, 10, 42) * .74);
  ctx.restore();
  return d;
}

/** Hex colour table for the WGSL bus-shelter advert shader, generated from the same palettes. */
export function advertWGSL(): string {
  const table = ADVERT_DATA.palettes.flatMap((p) => p.map((c) => '0x' + c.slice(1) + 'u'));
  const n = ADVERT_DATA.palettes.length;
  return /* wgsl */`
const AD_PAL = array<u32, ${table.length}>(${table.join(', ')});
const AD_N = ${n}u;
fn adHash(p: vec2f) -> f32 { let q = fract(vec3f(p.xyx) * 0.1031); let qq = q + dot(q, q.yzx + 33.33); return fract((qq.x + qq.y) * qq.z); }
/** Procedural poster on the bus-shelter advert panels (material 41), seeded from the panel plane. */
fn advertSurface(world: vec2f, z: f32, n: vec3f) -> Surf {
  let nn = normalize(n.xy); let t = vec2f(-nn.y, nn.x); let along = dot(world, t); let plane = dot(world, nn);
  let seed = floor(abs(plane) * 2.0 + 0.5);
  let pick = u32(adHash(vec2f(seed, 3.1)) * f32(AD_N)); let b = (pick % AD_N) * 4u;
  let bg = hex(AD_PAL[b]); let ink = hex(AD_PAL[b + 1u]); let accent = hex(AD_PAL[b + 2u]); let soft = hex(AD_PAL[b + 3u]);
  let u = fract((along + 70.0) / 1.5); let v = fract((z + 60.0) / 2.0);
  var c = bg;
  let motif = pick % 4u;
  if (motif == 0u) { let d = length(vec2f(u - 0.5, v - 0.56) * vec2f(1.0, 0.75)); c = mix(c, accent, 1.0 - smoothstep(0.2, 0.23, d)); c = mix(c, ink, (1.0 - smoothstep(0.075, 0.09, d))); }
  else if (motif == 1u) { c = mix(c, soft, step(0.5, fract(v * 5.0 + u * 1.5)) * step(v, 0.62) * 0.55); c = mix(c, accent, (1.0 - smoothstep(0.0, 0.02, abs(u - 0.2 - v * 0.25) - 0.06)) * step(v, 0.7) * 0.85); }
  else if (motif == 2u) { let band = step(0.16, v) * step(v, 0.7); c = mix(c, accent, band * step(0.5, fract(u * 6.0)) * 0.8); c = mix(c, soft, band * step(fract(u * 6.0), 0.12)); }
  else { let q = abs(vec2f(u, v) - 0.5); c = mix(c, soft, step(max(q.x, q.y), 0.4) * step(max(q.x, q.y), 0.36) * 0.8); c = mix(c, accent, step(length(vec2f(u, v) - vec2f(0.5, 0.55)), 0.22)); }
  let top = 1.0 - smoothstep(0.75, 0.78, v); let bot = smoothstep(0.08, 0.11, v);
  c = mix(c, ink, (1.0 - top) * 0.9 + (1.0 - bot) * 0.9);
  c = mix(c, accent, (1.0 - smoothstep(0.0, 0.015, abs(v - 0.84) - 0.02)) * 0.95);
  var s: Surf; s.col = c; s.glow = c * 0.22 * scene.night; s.gloss = 0.15; s.shade = 1.0; s.bump = 0.0; return s;
}
`;
}

/** Numeric palette table for tests and shaders. */
export const ADVERT_PALETTES: readonly string[][] = ADVERT_DATA.palettes;
