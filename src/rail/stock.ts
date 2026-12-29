/**
 * MRT and LRT rolling stock in service in December 2026: sizes, car counts, doors and liveries.
 * Facts follow public train records; the stock table and simplified exterior parameters are adapted from sg-mrt (MIT, © Satvik Sinha)
 * and LTA/operator public information. Only the outside is drawn here; everything is generated in code.
 */
export interface Stock {
  id: string; name: string; lines: string[];
  cars: number; width: number; height: number;
  carLen: number; module: number;
  lrt: boolean; apm: boolean;
  profile: [number, number][];        // half width at each height, bottom to top
  sideTop: number; roof: string;
  bands: [number, number, string][];   // livery bands from bottom to top
  edge: string;                         // door and doorway colour
  windows: { y0: number; y1: number };
  doors: number; doorW: number; doorPitch: number[]; doorTop: number;
  nose: number;                         // metres of tapered nose at each end of an end car
  noseW: number; noseH: number;         // width and height of the tip as a share of the body
  head: string; tail: string;
}

const heavy = { width: 3.2, height: 3.7, carLen: 22.8, module: 22.8, lrt: false, apm: false, doors: 4, doorW: 1.45, doorTop: 3.0 };
const four = [-8.55, -2.85, 2.85, 8.55], five = [-9.12, -4.56, 0, 4.56, 9.12];
const KAWA: [number, number][] = [[1.5, .86], [1.56, 1.1], [1.6, 1.7], [1.6, 2.1], [1.5, 3.02], [1.42, 3.28], [1.26, 3.45], [.95, 3.57], [.5, 3.63], [0, 3.65]];
const ALSTOM: [number, number][] = [[1.46, .86], [1.54, 1.1], [1.6, 1.62], [1.59, 2], [1.44, 3.02], [1.33, 3.3], [1.14, 3.48], [.8, 3.6], [.4, 3.65], [0, 3.66]];
const MOVIA: [number, number][] = [[1.5, .89], [1.55, 1.1], [1.6, 1.7], [1.6, 2.05], [1.5, 3.02], [1.43, 3.33], [1.28, 3.52], [1, 3.62], [.5, 3.68], [0, 3.7]];
const APM: [number, number][] = [[1.3, .72], [1.38, 1.1], [1.4, 1.5], [1.4, 2.6], [1.34, 3.05], [1.22, 3.24], [1, 3.33], [.5, 3.38], [0, 3.4]];
const MHI: [number, number][] = [[1.2, .78], [1.26, 1.1], [1.345, 1.5], [1.33, 1.9], [1.13, 3.05], [1.06, 3.3], [.92, 3.46], [.6, 3.56], [.3, 3.6], [0, 3.615]];
const BLK = '#17191d';
const T = (id: string, name: string, lines: string[], cars: number, o: Partial<Stock> & { profile: [number, number][]; bands: [number, number, string][]; roof: string }): Stock =>
  ({ ...heavy, sideTop: 3.04, edge: BLK, windows: { y0: 2.08, y1: 2.88 }, doorPitch: four, nose: 1.25, noseW: .34, noseH: .9, head: '#fff1c8', tail: '#c81e12', ...o, id, name, lines, cars });

export const STOCK: Record<string, Stock> = {
  C151A: T('C151A', 'Kawasaki & CSR Sifang C151A', ['NS', 'EW'], 6, { profile: KAWA, roof: '#e6e5e1', bands: [[.86, .95, '#8d8e8c'], [.95, 1.84, '#d3d3d0'], [1.84, 2.02, '#c92a2f'], [2.02, 2.95, BLK], [2.95, 3.4, '#e9e7e2']] }),
  C151B: T('C151B', 'Kawasaki & CRRC Sifang C151B', ['NS', 'EW'], 6, { profile: KAWA, roof: '#dfe0e1', bands: [[.86, .95, '#77797b'], [.95, 1.72, '#b92c18'], [1.72, 1.9, '#f2a726'], [1.9, 1.95, '#ececec'], [1.95, 3.04, '#c6c9cd'], [3.04, 3.4, '#dfe0e1']] }),
  C151C: T('C151C', 'Kawasaki & CRRC Sifang C151C', ['NS', 'EW'], 6, { profile: KAWA, roof: '#e6e5e1', bands: [[.86, .95, '#8d8e8c'], [.95, 1.72, '#e8e7e2'], [1.72, 1.94, '#1f9a50'], [1.94, 2.02, '#cf2b2f'], [2.02, 2.95, BLK], [2.95, 3.4, '#e9e7e2']] }),
  R151: T('R151', 'Alstom Movia R151', ['NS', 'EW'], 6, { profile: MOVIA, roof: '#20232a', bands: [[.89, 1.1, '#7b8083'], [1.1, 1.86, '#eceae6'], [1.86, 1.95, '#1f9a50'], [1.95, 2.92, BLK], [2.92, 3.0, '#cf2b2f'], [3.0, 3.4, '#eceae6']], edge: '#e8e8e6', head: '#fff4d6' }),
  C751A: T('C751A', 'Alstom Metropolis C751A', ['NE'], 6, { profile: ALSTOM, roof: '#26282b', bands: [[.86, .98, '#55595d'], [.98, 1.64, '#eae7e0'], [1.64, 1.86, '#4a2a72'], [1.86, 1.98, '#dc4a2c'], [1.98, 3.4, '#191b1e']], edge: '#e8e6df' }),
  C751C: T('C751C', 'Alstom Metropolis C751C', ['NE'], 6, { profile: ALSTOM, roof: '#26282b', bands: [[.86, .98, '#55595d'], [.98, 1.64, '#eae7e0'], [1.64, 1.86, '#4a2a72'], [1.86, 1.98, '#dc4a2c'], [1.98, 3.4, '#191b1e']], edge: '#e8e6df' }),
  C851E_NE: T('C851E_NE', 'Alstom Metropolis C851E (North East Line)', ['NE'], 6, { profile: ALSTOM, roof: '#24272b', bands: [[.86, 1, '#7d8186'], [1, 1.78, '#5a2d8e'], [1.78, 1.92, '#ececec'], [1.92, 3.02, '#17191c'], [3.02, 3.1, '#ececec'], [3.1, 3.4, '#24272b']], edge: '#e9e9e8' }),
  C830: T('C830', 'Alstom Metropolis C830', ['CC'], 3, { profile: ALSTOM, roof: '#1c1d20', bands: [[.86, .98, '#8c8a86'], [.98, 1.62, '#cf3522'], [1.62, 3.4, '#141518']], edge: '#cfcac0' }),
  C830C: T('C830C', 'Alstom Metropolis C830C', ['CC'], 3, { profile: ALSTOM, roof: '#1c1d20', bands: [[.86, .98, '#8c8a86'], [.98, 1.72, '#e0452a'], [1.72, 3.4, '#141518']], edge: '#d8d4ca' }),
  C851E: T('C851E', 'Alstom Metropolis C851E (Circle Line)', ['CC'], 3, { profile: ALSTOM, roof: '#24272b', bands: [[.86, 1, '#7d8186'], [1, 1.78, '#f29a18'], [1.78, 1.92, '#ececec'], [1.92, 3.02, '#17191c'], [3.02, 3.1, '#ececec'], [3.1, 3.4, '#24272b']], edge: '#e9e9e8' }),
  C951: T('C951', 'Bombardier Movia C951', ['DT'], 3, { profile: MOVIA, roof: '#dfe2e4', bands: [[.89, 1, '#a2a5a7'], [1, 1.72, '#ecedec'], [1.72, 1.9, '#23338c'], [1.9, 1.98, '#46b4d4'], [1.98, 2.98, BLK], [2.98, 3.4, '#ecedec']], windows: { y0: 2.1, y1: 2.88 } }),
  T251: T('T251', 'Kawasaki & CRRC Sifang T251', ['TE'], 4, { profile: KAWA, roof: '#e6e6e2', bands: [[.86, .95, '#8d8e8c'], [.95, 1.66, '#ecebe7'], [1.66, 1.72, '#f2b51c'], [1.72, 1.92, '#b8652a'], [1.92, 2, '#ecebe7'], [2, 2.96, BLK], [2.96, 3.4, '#ecebe7']], doors: 5, doorPitch: five, windows: { y0: 2.08, y1: 2.88 } }),
  C801A: T('C801A', 'Bombardier Innovia APM 100 C801A', ['BP'], 1, { profile: APM, roof: '#e2e2e2', width: 2.8, height: 3.4, carLen: 12.8, module: 12.8, lrt: true, apm: true, doors: 2, doorW: 2, doorPitch: [-2.65, 2.65], doorTop: 2.85, bands: [[.72, .82, '#3a3c40'], [.82, 3.4, '#e9e8e9']], edge: '#26282a', windows: { y0: 1.78, y1: 2.88 }, nose: .55, noseW: .55, noseH: .86, sideTop: 3.02 }),
  C801B: T('C801B', 'Alstom Innovia APM 300R C801B', ['BP'], 2, { profile: APM, roof: '#e6e7e7', width: 2.8, height: 3.4, carLen: 12.8, module: 12.8, lrt: true, apm: true, doors: 2, doorW: 2, doorPitch: [-2.65, 2.65], doorTop: 2.85, bands: [[.72, .82, '#4a4d50'], [.82, 1.3, '#eef0f0'], [1.3, 3.05, '#17191c'], [3.05, 3.4, '#eef0f0']], edge: '#17191c', windows: { y0: 1.82, y1: 2.92 }, nose: .55, noseW: .5, noseH: .86, sideTop: 3.02 }),
  C810: T('C810', 'Mitsubishi Crystal Mover C810', ['SK', 'PG'], 1, { profile: MHI, roof: '#dfe2e6', width: 2.69, height: 3.615, carLen: 11.84, module: 11.84, lrt: true, doors: 2, doorW: 1.6, doorPitch: [-2, 2], doorTop: 2.85, bands: [[.78, .9, '#1a1d24'], [.9, 3.08, '#1b2540'], [3.08, 3.4, '#dfe2e6']], edge: '#10131c', windows: { y0: 1.92, y1: 2.92 }, nose: .5, noseW: .58, noseH: .86, sideTop: 3.06 }),
  C810A: T('C810A', 'Mitsubishi Crystal Mover C810A', ['SK', 'PG'], 2, { profile: MHI, roof: '#dfe2e6', width: 2.69, height: 3.615, carLen: 11.84, module: 11.84, lrt: true, doors: 2, doorW: 1.6, doorPitch: [-2, 2], doorTop: 2.85, bands: [[.78, .9, '#1a1d24'], [.9, 3.08, '#1b2540'], [3.08, 3.4, '#dfe2e6']], edge: '#10131c', windows: { y0: 1.92, y1: 2.92 }, nose: .5, noseW: .58, noseH: .86, sideTop: 3.06 }),
  C810D: T('C810D', 'Mitsubishi Crystal Mover C810D', ['SK', 'PG'], 2, { profile: MHI, roof: '#e2e5e8', width: 2.69, height: 3.615, carLen: 11.775, module: 11.775, lrt: true, doors: 2, doorW: 1.6, doorPitch: [-2, 2], doorTop: 2.85, bands: [[.78, .92, '#24272e'], [.92, 1.74, '#1c2745'], [1.74, 3, '#14181f'], [3, 3.4, '#e2e5e8']], edge: '#10131c', windows: { y0: 1.86, y1: 2.9 }, nose: .5, noseW: .58, noseH: .86, sideTop: 3.06 }),
  SE: T('SE', 'Sentosa Express monorail', ['SE'], 2, { profile: MHI, roof: '#d9dde0', width: 2.69, height: 3.615, carLen: 11.84, module: 11.84, lrt: true, doors: 2, doorW: 1.6, doorPitch: [-2, 2], doorTop: 2.85, bands: [[.78, .9, '#384447'], [.9, 1.7, '#eef1ef'], [1.7, 2.0, '#3aa6a0'], [2.0, 3.08, '#24303a'], [3.08, 3.4, '#d9dde0']], edge: '#24303a', windows: { y0: 1.9, y1: 2.85 }, nose: .5, noseW: .55, noseH: .86, sideTop: 3.06 }),
};

/** Most common first, as on the real lines. */
export const LINE_STOCK: Record<string, string[]> = {
  NS: ['R151', 'C151B', 'C151A', 'C151C'], EW: ['R151', 'C151B', 'C151A', 'C151C'],
  NE: ['C751A', 'C751C', 'C851E_NE'], CC: ['C830', 'C830C', 'C851E'], DT: ['C951'], TE: ['T251'],
  BP: ['C801B', 'C801A'], SK: ['C810', 'C810D', 'C810A'], PG: ['C810', 'C810D', 'C810A'], SE: ['SE'],
};
export const stockOf = (id: string) => STOCK[id]!;
