/** Singapore's passenger trains in late December 2026. Sources for every figure are in docs/trains.md.
 * Metres. Sizes are published unless the figure's name is in the type's `judged` list; everything about colour,
 * window heights, door placing and nose shape is judged by eye from photographs. */

export type Figure = 'length' | 'endLength' | 'width' | 'height' | 'doors' | 'cars';
/** Metro cars on rails, the small rubber-tyred LRT cars, and the monorail that straddles its beam. */
export type Family = 'metro' | 'apm' | 'mono';
/** A painted stripe along the side: from and to in metres above the floor, and its colour. */
export type Stripe = [number, number, string];
/** A region of the driving end, as corners in [share of the half width from the middle, metres above the floor], going round a convex shape.
 * `hex` null is a window that can be seen through; `both` draws it on either side; `glow` makes it a lamp or a lit display. */
export interface Paint { hex: string | null; at: [number, number][]; both?: true; glow?: number }
export interface Interior {
  /** Seat colours of each car in turn, from the end of the train to its middle: the common seats, and those next to the doors. */
  seats: [string, string][];
  /** How many seats at each end of a bench have the second colour. */
  accent: number;
  /** Moulded single seats, or one smooth bench. */
  bench: 'bucket' | 'smooth';
  /** What the bench stands on: a box, or nothing but its brackets. */
  under: string | null;
  wall: string; floor: string; /** the floor at the doors, where it differs */ floor2?: string; ceiling: string;
  /** Hand straps: a colour, or `seat` for that of the car's seats. */
  strap: string; pole: string;
  /** Poles in the middle: one bar that parts in three, or a plain one. */
  poles: 'three' | 'one';
  /** Lettering of the displays that hang from the ceiling. */
  led: string;
  /** Lines on the route maps over the doors. */
  route: string[];
  /** Alstom's grey-blue door pods and its glass screens with frosted lines. */
  alstom?: true;
  /** What is at the end of the train: the wall of a driver's cab, a saloon with a window to look out of, or one with a closed emergency door between two small windows. */
  end: 'cab' | 'window' | 'door';
}
export interface Look {
  body: string; roof: string; door: string; glass: string;
  /** Painted from the bottom up; the first that covers a height counts. They may run up over the edge of the roof. */
  stripes: Stripe[];
  /** One unbroken dark strip of glass, or separate windows with body-colour pillars by the doors; and how many panes lie between two doors. */
  windows: 'ribbon' | 'panes'; split: 1 | 2;
  /** Window bottom and top, metres above the floor. */
  sill: number; head: number;
  /** Height over which the side curves in to the top of the roof (m). */
  crown: number;
  /** Equipment on the roof: long low boxes, flush grilles, or a hump at each end. */
  top: 'boxes' | 'flush' | 'humps'; /** pantograph for the overhead wire, on the second car from each end */ wire?: true;
  /** Two-colour hexagons scattered along the side. */
  hexes?: [string, string];
  /** The driving end. `length` is how far it reaches, `rake` how far its top leans back, `square` how boxy it is seen from above (2 is round),
   * `lower` how far it hangs below the floor, `wrap` from which share of the half width the side's stripes are carried on round it. */
  face: { length: number; rake: number; square: number; lower: number; wrap: number; base: string; paint: Paint[] };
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

const WHITE = '#eceeee', SILVER = '#d0d3d4', ROOF = '#c3c7c8', GLASS = '#1b2227', BLACK = '#17191c', DOOR = '#c9cdcf', STEEL = '#cfd2d4', DARK = '#2c3033';
/** A round lamp. */
const disc = (u: number, h: number, r: number, w = 1.6): [number, number][] => Array.from({ length: 10 }, (_, i) => [u + Math.cos(i * Math.PI / 5) * r / w, h + Math.sin(i * Math.PI / 5) * r]);
/** A shape that is the same on either side of the middle, from its right-hand corners, bottom to top. */
const even = (...p: [number, number][]): [number, number][] => [...p, ...p.slice().reverse().map(([u, h]): [number, number] => [-u, h])];
const HEAD = '#fff3d6', AMBER = '#ff9c22';
const lampPair = (h = .56): Paint[] => [{ hex: '#3a3f42', at: disc(.5, h, .1), both: true }, { hex: '#3a3f42', at: disc(.7, h + .02, .1), both: true }, { hex: '#c9ced0', at: disc(.5, h, .075), both: true }, { hex: HEAD, at: disc(.7, h + .02, .075), both: true, glow: 1 }];
const bumper: Paint = { hex: '#1d2022', at: even([.62, -.5], [.8, -.3], [.84, -.02]) };

type LookIn = Partial<Omit<Look, 'face' | 'interior'>> & { stripes: Stripe[]; face?: Partial<Look['face']>; interior: Partial<Interior> & { seats: [string, string][] } };
const look = (o: LookIn): Look => ({
  body: WHITE, roof: ROOF, door: DOOR, glass: GLASS, windows: 'ribbon', split: 1, sill: .85, head: 1.9, crown: .48, top: 'boxes', ...o,
  face: { length: 1.3, rake: .5, square: 5, lower: .6, wrap: .97, base: WHITE, paint: [], ...o.face },
  interior: { accent: 1, bench: 'bucket', under: '#8f9396', wall: '#eceae6', floor: '#8d9194', ceiling: '#e6e7e6', strap: 'seat', pole: STEEL, poles: 'three', led: AMBER, route: ['#d42e12', '#009645'], end: 'window', ...o.interior },
});
/** The dark band of glass that runs past windows and doors alike. */
const band = (from = .8, to = 2.0): Stripe => [from, to, GLASS];

/* North-South and East-West lines. Cars at the ends have red seats, the next ones blue, the middle ones green: docs/trains.md */
const KSF: [string, string][] = [['#e07ba0', '#c41f5d'], ['#6d95de', '#2b49cf'], ['#5cc4bd', '#0f938e']];
const ksf = { accent: 2, floor: '#a3a7aa', strap: '#e4e5e4', led: '#58d0ff', end: 'cab' as const, wall: '#e8e8e5', ceiling: '#dfe1e2' };
const C151A = look({ body: '#b9bdbf', door: '#b9bdbf', split: 2, stripes: [[.18, .8, '#c9322b'], [.8, 2.0, GLASS]], face: { length: 1.15, rake: .4, base: '#e7e9e9', paint: [
  bumper, { hex: '#2a2f32', at: even([.82, .86], [.88, 1.25], [.74, 2.14]) }, { hex: '#3f474c', at: [[.44, .96], [.76, .96], [.8, 1.28], [.7, 1.94], [.44, 1.94]], both: true }, { hex: '#101214', at: even([.34, .5], [.38, 1.0], [.35, 1.98]) }, ...lampPair(.5)] },
  interior: { ...ksf, seats: KSF } });
const C151B = look({ body: SILVER, door: SILVER, windows: 'panes', split: 2, stripes: [[-.15, .02, '#a42a26'], [.02, .34, '#d8412a'], [.34, .56, '#ea7a2c'], [.56, .68, '#f0b23a']], roof: '#d9dcdd', face: { length: 1.15, rake: .35, base: WHITE, paint: [
  bumper, { hex: '#aab0b3', at: even([.385, .06], [.385, 2.12]) }, { hex: '#f3f4f4', at: even([.365, .08], [.365, 2.1]) }, { hex: '#20282d', at: [[.45, .95], [.87, .95], [.85, 1.85], [.46, 1.85]], both: true }, { hex: '#1a1d20', at: [[.5, 1.93], [.76, 1.93], [.75, 2.06], [.5, 2.06]] }, { hex: AMBER, at: [[.55, 1.965], [.7, 1.965], [.7, 2.03], [.55, 2.03]], glow: .8 }, ...lampPair(.5)] },
  interior: { ...ksf, seats: KSF } });
const greenRed: Stripe[] = [[.52, .7, '#22a45a'], [.7, .77, '#d23a34'], band(.82, 1.98)];
const C151C = look({ stripes: greenRed, split: 2, roof: '#dcdfe0', face: { length: 1.25, rake: .45, paint: [
  bumper, { hex: '#1c2124', at: even([.9, .82], [.94, 1.35], [.8, 2.22]) }, { hex: '#39434a', at: [[.44, .92], [.82, .92], [.86, 1.3], [.76, 1.9], [.44, 1.9]], both: true }, { hex: '#b3b9bc', at: even([.385, .06], [.385, .84]) }, { hex: '#f1f2f2', at: even([.365, .08], [.365, .84]) }, { hex: '#0e1113', at: even([.37, .84], [.37, 1.98]) },
  { hex: AMBER, at: [[.5, 1.98], [.68, 1.98], [.67, 2.07], [.5, 2.07]], glow: .8 }, ...lampPair(.5)] },
  interior: { ...ksf, seats: [['#e58aa6', '#c62a3c'], ['#7fa4e4', '#2b52cc'], ['#6cc9be', '#149a90']], accent: 1, bench: 'smooth', floor: '#a9b3b9', under: null } });
const R151 = look({ stripes: [[.42, .6, '#1f9c52'], [.6, 2.04, '#191c20'], [2.04, 2.18, '#d33a37']], sill: .72, top: 'flush', roof: '#dfe2e3', face: { length: 1.6, rake: .75, square: 4.2, paint: [
  { hex: DARK, at: even([.99, -.6], [.96, -.24]) }, { hex: BLACK, at: even([.4, -.12], [.86, .68], [.92, 1.25], [.76, 2.36]) }, { hex: '#31383d', at: [[.5, .9], [.82, .9], [.86, 1.25], [.74, 1.86], [.5, 1.86]], both: true }, { hex: '#24272b', at: even([.38, .06], [.46, .8], [.42, 1.9]) },
  { hex: '#dfe9ef', at: even([.3, 2.0], [.29, 2.13]), glow: .5 }, { hex: HEAD, at: [[.5, .3], [.6, .3], [.86, .74], [.8, .78]], both: true, glow: 1 }] },
  interior: { seats: [['#e6286e', '#a31733'], ['#2f9fd8', '#1c62b8'], ['#3fc43a', '#0e8f63']], accent: 1, wall: '#eeeeec', floor: '#5f6366', under: '#3a3d40', led: '#eef3f6', end: 'cab' } });
/* North East line */
const metropolis = (paint: Paint[], base = WHITE): Partial<Look['face']> => ({ length: 2.1, rake: 1.15, square: 3.4, lower: .72, base, paint: [
  { hex: '#6d7175', at: even([1, -.72], [1, -.08]) }, { hex: '#232628', at: even([.46, -.72], [.5, -.1]) }, ...paint, { hex: '#3b3f42', at: [[.6, -.42], [.9, -.42], [.92, -.1], [.6, -.12]], both: true }, { hex: HEAD, at: [[.64, -.24], [.88, -.23], [.89, -.14], [.64, -.15]], both: true, glow: 1 }] });
const side = (hex: string): Paint => ({ hex, at: [[.52, .95], [.6, .5], [.99, .3], [1, 1.2], [.98, 2.42], [.38, 2.42]], both: true });
const wing: Paint = { hex: null, at: [[.6, 1.0], [.86, 1.0], [.8, 1.86], [.55, 1.86]], both: true };
const C751 = look({ stripes: [[.44, .8, '#d8622d'], [.18, .44, '#5b2a72'], band(.8, 2.02)], split: 2, top: 'flush', roof: '#2a2d31', wire: true, face: metropolis([side(BLACK), wing, { hex: '#c9cdcf', at: even([.52, -.02], [.4, 2.3]) }, { hex: '#f1f2f2', at: even([.505, 0], [.385, 2.28]) }]),
  interior: { seats: [['#7a1d80', '#9d9ae0']], accent: 1, wall: '#e9e6e0', floor: '#57534f', under: '#c9c9c6', strap: '#2b2d30', led: '#5ad1ff', route: ['#9900aa'], alstom: true, end: 'door' } });
const mask = (hex: string): Paint => ({ hex, at: even([.5, .1], [.86, .38], [.92, 1.2], [.84, 2.42]) });
const pane: Paint = { hex: null, at: even([.37, 1.0], [.33, 1.86]) };
const C851 = (stripe: string, dark: string): Pick<LookIn, 'stripes' | 'face' | 'split' | 'top' | 'roof'> => ({ stripes: [[-.02, .74, stripe], band(.78, 2.02)], split: 2, top: 'flush', roof: '#3a3e42', face: { ...metropolis([mask(dark), { hex: '#2b3034', at: even([.44, .2], [.4, 2.1]) }, pane, wing]), wrap: .93 } });
const C851E = look({ ...C851('#7d3aa0', '#15171a'), wire: true, interior: { seats: [['#4d5fe0', '#8c1626']], wall: '#e9e8e6', floor: '#68767f', under: '#c9c9c6', led: '#7be04a', route: ['#9900aa'], alstom: true } });
/* Circle line: each car has seats of its own colour */
const C830f = metropolis([side(BLACK), wing, { hex: '#c9cdcf', at: even([.52, -.02], [.4, 2.3]) }, { hex: '#eff0f0', at: even([.505, 0], [.385, 2.28]) }, { hex: '#1b1e21', at: even([.46, .85], [.4, 2.05]) }, pane]);
const C830 = look({ stripes: [[.4, .56, '#e98a22'], [-.15, .4, '#b8262b'], band(.8, 2.02)], split: 2, top: 'flush', roof: '#d3d6d7', face: C830f,
  interior: { seats: [['#b01c66', '#b01c66'], ['#2c57b4', '#2c57b4'], ['#0e8c94', '#0e8c94']], wall: '#ebe9e4', floor: '#6d8390', under: '#d7d6d2', strap: '#e2dcc8', poles: 'one', led: '#ff3f7a', route: ['#fa9e0d'], alstom: true } });
const C830C = look({ stripes: [[.42, .54, '#e98a22'], [-.15, .42, '#c22a2a'], band(.8, 2.02)], split: 2, top: 'flush', roof: '#d3d6d7', face: C830f,
  interior: { seats: [['#dcd22c', '#b71c28'], ['#a59a6a', '#b71c28'], ['#23408f', '#b71c28']], wall: '#eceae6', floor: '#6c7686', under: '#d7d6d2', led: '#ff4030', route: ['#fa9e0d'], alstom: true } });
const C851EC = look({ ...C851('#f0921e', '#2a2d31'), interior: { seats: [['#f39a1a', '#8c1626'], ['#f3da14', '#8c1626'], ['#b6cc2a', '#8c1626']], wall: '#eae9e6', floor: '#4a4e54', under: '#c9c9c6', strap: '#e6c51c', led: '#ff9c22', route: ['#fa9e0d'], alstom: true } });
/* Downtown and Thomson-East Coast lines */
const C951 = look({ stripes: [[.42, .56, '#1b4fb0'], [.56, .64, '#23a7c4'], band(.8, 2.0)], roof: '#e4e6e6', top: 'flush', face: { length: 2, rake: 1, square: 3.6, lower: .66, paint: [
  { hex: '#474c50', at: even([1, -.66], [1, -.26]) }, { hex: '#1d2022', at: even([.42, -.66], [.5, -.1]) }, { hex: BLACK, at: even([.88, .7], [.94, 1.25], [.78, 2.3]) }, { hex: '#a9afb2', at: even([.46, -.06], [.46, .74]) }, { hex: '#dfe2e3', at: even([.445, -.04], [.445, .74]) }, { hex: '#25292c', at: even([.43, .72], [.38, 2.02]) }, { hex: null, at: even([.35, .98], [.31, 1.86]) },
  { hex: null, at: [[.5, .96], [.82, .96], [.74, 1.82], [.47, 1.82]], both: true }, { hex: '#eef6ff', at: [[.72, .4], [.95, .02], [.98, .08], [.78, .46]], both: true, glow: 1 }] },
  interior: { seats: [['#f2c31c', '#b8202c'], ['#8fe06a', '#b8202c'], ['#62bfe6', '#b8202c']], bench: 'smooth', wall: '#edecea', floor: '#b9bab6', floor2: '#5b5e61', under: '#54585b', led: '#4fe06a', route: ['#005ec4'] } });
const T251 = look({ windows: 'panes', door: WHITE, stripes: [[.5, .74, '#b5722a'], [.4, .5, '#f0c02a']], roof: '#e3e5e5', top: 'boxes', face: { length: 1.2, rake: .5, square: 5, lower: .66, wrap: .72, paint: [
  { hex: BLACK, at: even([.48, -.3], [.76, .6], [.88, 1.2], [.76, 2.26]) }, { hex: '#0d0f11', at: even([.42, -.06], [.42, 1.98]) }, { hex: null, at: even([.3, .98], [.3, 1.74]) }, { hex: null, at: [[.53, .92], [.78, .92], [.75, 1.74], [.53, 1.74]], both: true },
  { hex: '#22262a', at: [[.64, .2], [.88, .2], [.95, .6], [.78, .62]], both: true }, { hex: '#f4fbff', at: [[.7, .25], [.84, .25], [.9, .5], [.8, .54]], both: true, glow: 1 }, { hex: '#1b1e20', at: [[.6, -.36], [.93, -.36], [.93, -.14], [.6, -.14]], both: true }, { hex: AMBER, at: even([.14, 2.06], [.14, 2.18]), glow: .9 }] },
  interior: { seats: [['#f4c416', '#b8202c'], ['#5aa9dd', '#b8202c'], ['#7cc46a', '#b8202c'], ['#e98a3a', '#b8202c']], bench: 'smooth', wall: '#ecece9', floor: '#92a7cf', under: '#8f9498', led: '#ff4a3a', route: ['#9d5b25'], ceiling: '#d9dbdc' } });
/* LRT */
const C801A = look({ windows: 'panes', body: WHITE, door: WHITE, stripes: [[.42, .62, '#e8b81e'], [.06, .42, '#c92a35'], [-.15, .06, '#222427']], sill: .75, head: 1.95, crown: .3, top: 'humps', roof: '#dfe1e1', face: { length: .75, rake: .4, square: 7, lower: .5, wrap: .985, base: '#e9ebeb', paint: [
  { hex: '#1f2325', at: even([.54, -.5], [.5, -.06]) }, { hex: '#1d2225', at: even([.72, .7], [.8, 1.0], [.72, 2.0]) }, { hex: null, at: even([.68, .78], [.75, 1.05], [.68, 1.93]) }, { hex: '#dfe6e8', at: disc(.8, .42, .07, 1.4), both: true, glow: .9 }, { hex: '#7e2226', at: disc(.62, .42, .07, 1.4), both: true }] },
  interior: { seats: [['#b9cf22', '#b8202c']], bench: 'bucket', under: null, wall: '#e9e9e7', floor: '#9fa3a4', strap: '#f2c312', poles: 'one', led: '#ff3350', route: ['#718472'] } });
const C801B = look({ body: WHITE, door: '#1b2023', stripes: [[.02, 2.02, '#1b2023']], sill: .75, head: 1.92, crown: .34, top: 'flush', roof: '#e8eaea', hexes: ['#25b8bf', '#e9eded'], face: { length: .85, rake: .5, square: 6, lower: .5, wrap: 1.1, paint: [
  { hex: '#1d2124', at: even([.6, -.5], [.56, -.12]) }, { hex: '#15181b', at: even([.8, .2], [.9, .7], [.84, 2.36]) }, { hex: '#e5e8e8', at: even([.62, .22], [.72, .62]) }, { hex: null, at: even([.7, .8], [.76, 1.1], [.68, 2.0]) }, { hex: '#eef6ff', at: [[.7, .16], [.9, .34], [.92, .46], [.74, .3]], both: true, glow: 1 }] },
  interior: { seats: [['#22b9cc', '#c22a30']], accent: 0, bench: 'smooth', under: '#e4e5e4', wall: '#eceeec', floor: '#8b8d8c', poles: 'one', led: '#ff4a3a', route: ['#718472'], strap: '#25aedb' } });
const NAVY = '#20304f';
const crystal = (dark: string): Paint[] => [{ hex: '#22262a', at: even([.5, -.6], [.5, -.24]) }, { hex: dark, at: even([.56, -.24], [.62, .8], [.52, 2.6]) }, { hex: null, at: even([.24, .85], [.22, 1.85]) }, { hex: null, at: [[.3, .85], [.56, .85], [.49, 1.85], [.27, 1.85]], both: true }];
const C810 = look({ body: NAVY, door: NAVY, windows: 'panes', stripes: [[-.15, -.08, WHITE]], sill: .85, head: 1.85, crown: .42, roof: '#e6e8e8', top: 'humps', face: { length: .85, rake: .55, square: 3.2, lower: .55, wrap: 1.1, base: '#e9ebec', paint: [...crystal(NAVY), { hex: HEAD, at: disc(.74, -.22, .06, 1.35), both: true, glow: 1 }, { hex: '#d5dadc', at: disc(.86, -.22, .06, 1.35), both: true }] },
  interior: { seats: [['#2f5a9c', '#2f5a9c']], bench: 'bucket', under: '#dcdcd8', wall: '#e3e3de', floor: '#8f9088', strap: '#5c6063', pole: '#a5203c', led: '#ff4030', route: ['#718472'], ceiling: '#dcdcd6' } });
const C810D = look({ body: '#161b2c', door: '#161b2c', windows: 'panes', stripes: [[-.15, .02, '#3a4048']], sill: .8, head: 1.88, crown: .42, roof: '#dfe2e2', top: 'flush', face: { length: .95, rake: .6, square: 3.4, lower: .55, wrap: 1.1, base: '#e9ebec', paint: [...crystal('#121623'), { hex: '#eef6ff', at: [[.68, -.1], [.92, .1], [.92, .2], [.7, 0]], both: true, glow: 1 }] },
  interior: { seats: [['#1f43b8', '#1f43b8']], bench: 'bucket', under: '#dfe0de', wall: '#e9eae8', floor: '#86898c', strap: '#b01834', poles: 'one', led: '#f2f4f5', route: ['#718472'] } });

const metro = (id: string, name: string, cars: number, l: Look, o: Partial<Stock> = {}): Stock =>
  ({ id, name, lrt: false, family: 'metro', cars, length: 22.8, endLength: 23.65, width: 3.2, height: 3.7, doors: 4, look: l, judged: [], ...o });
const apm = (id: string, name: string, cars: number, length: number, width: number, height: number, l: Look, judged: Figure[] = []): Stock =>
  ({ id, name, lrt: true, family: 'apm', cars, length, endLength: length, width, height, doors: 2, look: l, judged });
/** Each Sentosa train wears its own colour over a wavy orange and darker skirt. */
const sentosa = (colour: string, hex: string): Stock => ({
  id: 'SENTOSA-' + colour, name: `Sentosa Express (${colour})`, lrt: true, family: 'mono', cars: 2, length: 12.5, endLength: 12.5, width: 2.7, height: 3.2, doors: 2,
  look: look({ body: hex, roof: hex, door: hex, windows: 'panes', stripes: [[.25, .45, '#e8862c'], [-.15, .25, '#2c3766']], sill: .8, head: 1.7, crown: .6, top: 'flush',
    face: { length: 2, rake: 1.3, square: 3, lower: .5, wrap: .9, base: hex, paint: [{ hex: '#2c3766', at: even([1, -.5], [1, .1]) }, { hex: BLACK, at: even([.74, .75], [.82, 1.1], [.6, 2.1]) }, { hex: null, at: even([.62, .85], [.68, 1.1], [.52, 1.7]) }, { hex: HEAD, at: [[.62, .42], [.86, .42], [.86, .56], [.62, .56]], both: true, glow: 1 }] },
    interior: { seats: [['#3a7fc0', '#e8862c']], bench: 'smooth', under: '#d9dad8', floor: '#7f868b', strap: '#f0f0ee', poles: 'one', route: [hex] } }),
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
    /** Where the side wall starts to curve in to the roof, the top of the roof, and the top of the equipment on it. */
    shoulder: roof - s.look.crown, roof, top,
  };
}
/** Half the width of a car at a height above the rail top: straight sides, and a roof that curves in over `crown`. */
export function halfAt(s: Stock, z: number): number {
  const t = section(s); if (z <= t.shoulder) return z < t.bottom ? t.half * (1 - .05 * ((t.bottom - z) / .6) ** 2) : t.half;
  const v = Math.min(1, (z - t.shoulder) / (t.roof - t.shoulder)); return t.half * (1 - v ** 2.3) ** (1 / 2.3);
}
