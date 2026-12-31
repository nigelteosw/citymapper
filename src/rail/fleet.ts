/** Singapore's passenger trains in late December 2026. Sources for every figure are in docs/trains.md.
 * Metres. Sizes are published unless the figure's name is in the type's `judged` list; everything about colour,
 * window heights, door placing and nose shape is judged by eye from photographs. */

export type Figure = 'length' | 'endLength' | 'width' | 'height' | 'doors' | 'cars';
/** Metro cars on rails, the small rubber-tyred LRT cars, and the monorail that straddles its beam. */
export type Family = 'metro' | 'apm' | 'mono';
/** A painted stripe along the side: from and to in metres above the floor, and its colour. */
export type Stripe = [number, number, string];
export interface Interior {
  seat: string; priority: string; wall: string; floor: string; strap: string; pole: string;
  /** True for driver-operated trains with a cab bulkhead; false for driverless trains with an open front saloon. */
  cab: boolean;
}
export interface Look {
  body: string; roof: string; door: string; glass: string;
  stripes: Stripe[];
  /** One unbroken dark strip of glass, or separate windows with body-colour pillars by the doors. */
  windows: 'ribbon' | 'panes';
  /** Window bottom and top, metres above the floor. */
  sill: number; head: number;
  /** The driving end. `length` is how far the nose reaches, `rake` how far its top leans back, `taper` the tip's width as
   * a share of the car's, `drop` how far the roof falls to the tip, and `mask` the dark glass: its width as a share of
   * the face, and its lowest point in metres above the floor. */
  face: { length: number; rake: number; taper: number; drop: number; mask: number; maskFrom: number; surround: string; black: string; chin: string };
  interior: Interior;
}
export interface Stock {
  id: string; name: string; lrt: boolean; family: Family;
  /** Cars in a train. */
  cars: number;
  /** Length over couplers of a car without a cab, and of a car with one. */
  length: number; endLength: number;
  width: number;
  /** Rail top (or running surface) to roof. */
  height: number;
  /** Doors on each side of a car. */
  doors: number;
  look: Look;
  judged: Figure[];
}

const WHITE = '#e9ebe8', SILVER = '#d3d6d6', ROOF = '#b9bec0', GLASS = '#1c252c', BLACK = '#121416', DOOR = '#c3c8ca', STEEL = '#cfd2d4';
const look = (o: Partial<Omit<Look, 'face' | 'interior'>> & { stripes: Stripe[]; face?: Partial<Look['face']>; interior?: Partial<Interior> }): Look => ({
  body: WHITE, roof: ROOF, door: DOOR, glass: GLASS, windows: 'ribbon', sill: .85, head: 1.9, ...o,
  face: { length: 1.5, rake: .7, taper: .82, drop: .25, mask: .78, maskFrom: .75, surround: WHITE, black: BLACK, chin: '#5d6366', ...o.face },
  interior: { seat: '#2848c0', priority: '#c3222b', wall: '#eae9e4', floor: '#8d9194', strap: '#e6e5e0', pole: STEEL, cab: false, ...o.interior },
});

/* North-South and East-West lines */
const red: Stripe[] = [[.15, .75, '#d4352b']];
const C151A = look({ body: SILVER, windows: 'panes', stripes: red, face: { length: 1.3, rake: .55, taper: .86, mask: .74, maskFrom: .8, surround: SILVER },
  interior: { seat: '#2848c0', priority: '#d8437f', wall: '#e9e8e3', floor: '#9b9d9e', strap: '#e9e8e4', cab: true } });
const C151B = look({ body: SILVER, windows: 'panes', stripes: [[.3, .72, '#e2582a'], [.12, .3, '#b92d2a']], face: { length: 1.3, rake: .55, taper: .86, mask: .74, maskFrom: .8, surround: SILVER },
  interior: { seat: '#1f9c96', priority: '#d8437f', wall: '#e9e8e3', floor: '#9b9d9e', strap: '#e9e8e4', cab: true } });
const greenRed: Stripe[] = [[.5, .72, '#1d9a50'], [.12, .34, '#c8322c']];
const C151C = look({ stripes: greenRed, face: { length: 1.4, rake: .6, taper: .84, mask: .8, maskFrom: .8 },
  interior: { seat: '#2f62c8', priority: '#d8437f', wall: '#e9e8e3', floor: '#a9b4ba', strap: '#ece9e2', cab: true } });
const R151 = look({ stripes: greenRed, sill: .8, face: { length: 1.7, rake: .8, taper: .8, mask: .84, maskFrom: .25 },
  interior: { seat: '#17a39b', priority: '#8f1638', wall: '#ebebe8', floor: '#6b6f74', strap: '#1fb3a9', cab: true } });
/* North East line */
const C751 = look({ stripes: [[.42, .58, '#d8602c'], [.16, .42, '#5b2a72']], face: { length: 2.3, rake: 1.5, taper: .66, drop: .45, mask: .84, maskFrom: 1.05 },
  interior: { seat: '#6a3fa8', priority: '#c3222b', wall: '#eae6dc', floor: '#727880', strap: '#5a55b4' } });
const C851E = look({ stripes: [[0, .72, '#7b2f8e']], sill: .8, head: 1.95, face: { length: 1.9, rake: 1, taper: .74, mask: .86, maskFrom: .55 },
  interior: { seat: '#3f64c8', priority: '#c3222b', wall: '#eceae6', floor: '#8b949c', strap: '#3a55b8' } });
/* Circle line */
const C830 = look({ stripes: [[.3, .55, '#e98a22'], [-.15, .3, '#b8262b']], face: { length: 2.1, rake: 1.3, taper: .7, drop: .4, mask: .76, maskFrom: .7 },
  interior: { seat: '#3c63b8', priority: '#c3222b', wall: '#ebe9e2', floor: '#6f8792', strap: '#d9d3c4' } });
const C830C = look({ stripes: [[.35, .5, '#e98a22'], [-.15, .35, '#c22a2a']], face: { length: 2.1, rake: 1.3, taper: .7, drop: .4, mask: .8, maskFrom: .6 },
  interior: { seat: '#d8d23a', priority: '#c3222b', wall: '#eceae6', floor: '#76838f', strap: '#cfc8b2' } });
const C851EC = look({ stripes: [[0, .72, '#eda41c']], sill: .8, head: 1.95, face: { length: 1.9, rake: 1, taper: .74, mask: .86, maskFrom: .55 },
  interior: { seat: '#f0c21c', priority: '#c3222b', wall: '#eceae6', floor: '#5c646c', strap: '#e9c02c' } });
/* Downtown and Thomson-East Coast lines */
const C951 = look({ stripes: [[.5, .68, '#1466b0'], [-.15, .2, '#9ba2a6']], face: { length: 2.4, rake: 1.5, taper: .66, drop: .5, mask: .82, maskFrom: .7 },
  interior: { seat: '#8edc50', priority: '#cc2229', wall: '#edece9', floor: '#c9c5b8', strap: '#9be05c' } });
const T251 = look({ windows: 'panes', door: WHITE, stripes: [[.52, .72, '#e0a020'], [.38, .52, '#8a5a2c']], face: { length: 1.2, rake: .5, taper: .86, drop: .2, mask: .7, maskFrom: -.15 },
  interior: { seat: '#f2c012', priority: '#cf2f22', wall: '#ebebea', floor: '#8ea3c4', strap: '#eec21c' } });
/* LRT */
const C801A = look({ stripes: [[.66, .82, '#e8b81e'], [.4, .66, '#c92a35'], [.28, .4, '#222427']], sill: .9, head: 1.95, face: { length: .9, rake: .45, taper: .78, mask: .8, maskFrom: .85 },
  interior: { seat: '#b7c92c', priority: '#c0202c', wall: '#e8e8e6', floor: '#8c8f90', strap: '#e8b820' } });
const C801B = look({ stripes: [[.12, .34, '#1f9fb4'], [-.15, .12, '#2b3034']], sill: .55, head: 2.05, face: { length: 1, rake: .5, taper: .76, mask: .84, maskFrom: .5 },
  interior: { seat: '#19b4b4', priority: '#c0202c', wall: '#eaeae8', floor: '#878b8e', strap: '#1fb0b4' } });
const NAVY = '#20284f';
const C810 = look({ body: NAVY, door: '#2b355f', stripes: [[1.98, 2.3, WHITE]], sill: .9, head: 1.9, roof: WHITE, face: { length: .7, rake: .45, taper: .74, mask: .66, maskFrom: -.15, black: NAVY },
  interior: { seat: '#2f56b0', priority: '#c3222b', wall: '#e6e3da', floor: '#b9ae98', strap: '#e6e2d8', pole: '#c41f3a' } });
const C810D = look({ body: '#171b2e', door: '#2a3048', stripes: [[2.0, 2.3, WHITE]], sill: .75, head: 1.95, roof: WHITE, face: { length: .8, rake: .5, taper: .76, mask: .8, maskFrom: -.15, black: '#10131f' },
  interior: { seat: '#2748b0', priority: '#c3222b', wall: '#ebebe9', floor: '#8a8e92', strap: '#c41f3a' } });

const metro = (id: string, name: string, cars: number, l: Look, o: Partial<Stock> = {}): Stock =>
  ({ id, name, lrt: false, family: 'metro', cars, length: 22.8, endLength: 23.65, width: 3.2, height: 3.7, doors: 4, look: l, judged: [], ...o });
const apm = (id: string, name: string, cars: number, length: number, width: number, height: number, l: Look, judged: Figure[] = []): Stock =>
  ({ id, name, lrt: true, family: 'apm', cars, length, endLength: length, width, height, doors: 2, look: l, judged });
/** Each Sentosa train wears its own colour over a wavy orange and darker skirt. */
const sentosa = (colour: string, hex: string): Stock => ({
  id: 'SENTOSA-' + colour, name: `Sentosa Express (${colour})`, lrt: true, family: 'mono', cars: 2, length: 12.5, endLength: 12.5, width: 2.7, height: 3.2, doors: 2,
  look: look({ body: hex, roof: hex, door: hex, windows: 'panes', stripes: [[.25, .45, '#e8862c'], [-.15, .25, '#2c3766']], sill: .8, head: 1.7,
    face: { length: 2.1, rake: 1.5, taper: .68, drop: .5, mask: .72, maskFrom: .9, surround: hex, chin: '#2c3766' } }),
  judged: ['length', 'endLength', 'height', 'doors'],
});
const SENTOSA = [sentosa('green', '#5cab3c'), sentosa('blue', '#2f9fd6'), sentosa('purple', '#7a4a93'), sentosa('pink', '#d9629a'), sentosa('red', '#c73434'), sentosa('yellow', '#e6b526')];

const ALL: Stock[] = [
  metro('C151A', 'Kawasaki / CSR Sifang C151A', 6, C151A, { endLength: 23.83 }),
  metro('C151B', 'Kawasaki / CSR Sifang C151B', 6, C151B, { endLength: 23.83 }),
  metro('C151C', 'Kawasaki / CRRC Sifang C151C', 6, C151C, { endLength: 23.83 }),
  metro('R151', 'Alstom Movia R151', 6, R151, { endLength: 23.83 }),
  metro('C751A', 'Alstom Metropolis C751A', 6, C751),
  metro('C751C', 'Alstom Metropolis C751C', 6, C751),
  metro('C851E', 'Alstom Metropolis C851E (North East)', 6, C851E),
  metro('C830', 'Alstom Metropolis C830', 3, C830, { width: 3.21, height: 3.68 }),
  metro('C830C', 'Alstom Metropolis C830C', 3, C830C),
  metro('C851EC', 'Alstom Metropolis C851E (Circle)', 3, C851EC),
  metro('C951', 'Bombardier Movia C951', 3, C951, { height: 3.68 }),
  metro('T251', 'Kawasaki / CRRC Sifang T251', 4, T251, { doors: 5 }),
  apm('C801A', 'Bombardier Innovia APM 100 C801A', 2, 12.8, 2.8, 3.4, C801A),
  apm('C801B', 'Bombardier Innovia APM 300 C801B', 2, 12.8, 2.8, 3.4, C801B),
  apm('C810', 'Mitsubishi Crystal Mover C810', 1, 11.84, 2.69, 3.615, C810),
  apm('C810A', 'Mitsubishi Crystal Mover C810A', 2, 11.84, 2.69, 3.615, C810, ['length', 'endLength', 'width', 'height', 'doors', 'cars']),
  apm('C810D', 'Mitsubishi Crystal Mover C810D', 2, 11.75, 2.69, 3.615, C810D),
  ...SENTOSA,
];
export const STOCK: Record<string, Stock> = Object.fromEntries(ALL.map((s) => [s.id, s]));

const NSEW = ['C151A', 'C151B', 'C151C', 'R151'], SKPG = ['C810', 'C810A', 'C810D'];
export const LINE_STOCK: Record<string, string[]> = {
  NS: NSEW, EW: NSEW, NE: ['C751A', 'C751C', 'C851E'], CC: ['C830', 'C830C', 'C851EC'], DT: ['C951'], TE: ['T251'],
  BP: ['C801A', 'C801B'], SK: SKPG, PG: SKPG, SE: SENTOSA.map((s) => s.id),
};

/** Clear doorway width in metres, matching sg-mrt's platform door openings. */
export function doorWidth(s: Stock): number {
  if (s.family === 'metro') return 1.45;
  if (s.family === 'apm') return s.length > 12 ? 1.9 : 1.56;
  return 1.3;
}

/** Longitudinal door centres in a car's own frame, aligned to the train's even module rhythm so they match station platform doors. */
export function doorCenters(s: Stock, kind: 'mid' | 'front' | 'back' | 'both'): number[] {
  const base = s.family === 'metro'
    ? (s.doors === 5 ? [-9.12, -4.56, 0, 4.56, 9.12] : [-8.55, -2.85, 2.85, 8.55])
    : s.family === 'apm'
      ? (s.length > 12 ? [-2.65, 2.65] : [-2.0, 2.0])
      : [-2.6, 2.6];
  const shift = kind === 'front' ? -(s.endLength - s.length) / 2 : kind === 'back' ? (s.endLength - s.length) / 2 : 0;
  return base.map((x) => x + shift);
}

/** Heights of a car's cross-section above the rail top, worked out from its published width and height and a few judged proportions. */
export function section(s: Stock) {
  const floor = s.family === 'metro' ? 1.1 : s.family === 'apm' ? .85 : .4;
  const top = s.height, roof = top - .18;
  return {
    half: s.width / 2,
    /** Wall thickness from outer skin to inner saloon lining. */
    wall: .09,
    /** Bottom of the painted body, just under the floor. */
    bottom: floor - .15, floor, sill: floor + s.look.sill, head: floor + s.look.head,
    /** Interior ceiling height. */
    ceil: roof - .18,
    /** Where the side wall turns in to the roof, the roof itself, and the top of the equipment boxes on it. */
    shoulder: roof - .3, roof, top,
    /** How far the roof edge sits in from the side. */
    inset: s.width * .11,
  };
}
