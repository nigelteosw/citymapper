/**
 * The one catalogue of street objects for the city and for station street furniture.
 * Dimensions, colours, placed advert panels and procedural variants come from objects.json, so the pipeline (Python),
 * the city renderer (TS/WGSL) and the station kit (JS) all build the same kinds of thing from the same numbers.
 */
import OBJECTS from './objects.json' with { type: 'json' };

export const DECOR = OBJECTS;
export type StreetKind = keyof typeof OBJECTS.station;
type Loose = Record<string, unknown>;

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const isObj = (v: unknown): v is Loose => !!v && typeof v === 'object' && !Array.isArray(v);

/** Deep merge of user options over a catalogue entry; user options win, and arrays are kept whole. */
export function merge<T extends Loose>(base: T, over: Loose = {}): T {
  const out: Loose = clone(base);
  for (const [k, v] of Object.entries(over)) {
    if (v === undefined) continue;
    out[k] = isObj(v) && isObj(out[k]) ? merge(out[k] as Loose, v) : clone(v);
  }
  return out as T;
}

/** Stable hash used for procedural variants, matching adverts.hashSeed's spirit but independent of string length limits. */
export function streetSeed(seed: string | number): number {
  const s = String(seed); let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function streetPick<T>(seed: string | number, list: readonly T[]): T {
  return list[streetSeed(seed) % list.length]!;
}

/** Colours offered for procedurally varied street furniture when a seed is given. */
export const STREET_PALETTES = {
  lampPost: ['#9aa1a3', '#8e9598', '#a4aaac', '#7f878a'],
  shelterRoof: ['#8b979c', '#7f8f96', '#969b94', '#788b8f'],
  busSeat: ['#e07b2c', '#3f6f8f', '#4c7d58', '#b8553e'],
  planterWall: ['#8b8782', '#99958e', '#7d7a76'],
  guardRail: ['#2f6b4f', '#3d5f78', '#5a5d60'],
} as const;

/** Resolve a station street object's options from the unified catalogue, with seeded procedural variation where called for. */
export function streetSpec<K extends StreetKind>(kind: K, opts: Loose = {}): Loose {
  const base = clone((OBJECTS.station as Record<string, Loose>)[kind as string] ?? {}) as Loose;
  const out = merge(base, opts);
  if (kind === 'busStop' || kind === 'taxiStand') {
    const seed = opts['seed'];
    if (seed !== undefined) {
      out['color'] ??= streetPick(`${seed}:color`, ['#4b5b63', '#465a4d', '#5a4b46', '#4a5568']);
      out['roof'] ??= streetPick(`${seed}:roof`, STREET_PALETTES.shelterRoof);
      out['seatColor'] ??= streetPick(`${seed}:seat`, STREET_PALETTES.busSeat);
    }
  }
  if (kind === 'lamp') {
    const seed = opts['seed'];
    if (seed !== undefined && opts['h'] === undefined) {
      const h = Number(out['h'] ?? 9), jitter = (streetSeed(`${seed}:lamp`) % 5 - 2) * .12;
      out['h'] = Math.round((h + jitter) * 10) / 10;
    }
  }
  if (kind === 'guardRail' && opts['seed'] !== undefined && opts['color'] === undefined) out['color'] = streetPick(`${opts['seed']}:rail`, STREET_PALETTES.guardRail);
  if (kind === 'planter' && opts['seed'] !== undefined && opts['wall'] === undefined) out['wallColor'] = streetPick(`${opts['seed']}:planter`, STREET_PALETTES.planterWall);
  return out;
}

/** City shader: the 51 surface colours, generated as a WGSL array from the catalogue. */
export function cityMaterialsWGSL(): string {
  const m = DECOR.city.materials;
  return `array<u32, ${m.length}>(${m.map((v) => typeof v === 'number' ? `${v >>> 0}u` : (v.endsWith('u') ? v : `${v}u`)).join(', ')})`;
}

/** Hex colour string or number -> 0xRRGGBB u32 for WGSL. */
export function colourHex(c: string | number): number {
  if (typeof c === 'number') return c >>> 0;
  return parseInt(c.replace('#', ''), 16) >>> 0;
}

export function wgslArray(name: string, values: readonly number[]): string {
  return `const ${name} = array<f32, ${values.length}>(${values.map((v) => v.toFixed(4).replace(/0+$/, '').replace(/\.$/, '.0')).join(', ')});`;
}

/** Lamp spec helpers used by src/street/lamps.ts and pipeline/traffic.py. */
export const LAMP_SPEC = DECOR.city.lamp;
/** Traffic-signal spec helpers used by src/street/signals.ts. */
export const SIGNAL_SPEC = DECOR.city.signal;
/** Tunnel exit-sign dimensions used by src/street/signs.ts and pipeline/roads/signs.py. */
export const SIGN_SPEC = DECOR.city.sign;
/** Bus-shelter and advert panel dimensions used by pipeline/walkways.py and the shader. */
export const SHELTER_SPEC = DECOR.city.shelter;
