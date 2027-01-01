/**
 * The road vehicles of the map: one catalogue that drives traffic, driving, handling, close-up bodies and the simpler distant shapes.
 * Add a vehicle by adding an entry to VEHICLES. Its dimensions, palette, road share, handling and body recipe all follow from here;
 * `body` names the reusable builder (car, van, truck, bus) and the measurements that builder uses.
 */
export type P3 = [number, number, number];
export interface Seat { x: number; y: number; z: number; foot: P3; head: P3 }
export type BodyStyle = 'car' | 'van' | 'truck' | 'bus';

/** Windows, doors and destination board of the large vehicles, in absolute metres. */
export interface CoachStyle {
  /** Lower and upper side window bands: bottom, top, rear x, front x. */
  side1?: [number, number, number, number]; side2?: [number, number, number, number];
  /** Windscreen and rear window panels: bottom, top, half-width share of HALF. */
  front1?: [number, number, number]; front2?: [number, number, number];
  rear1?: [number, number, number]; rear2?: [number, number, number];
  /** Passenger doors: height range, and up to two x ranges. */
  doors?: { z: [number, number]; x: [number, number][] };
  /** Destination board: bottom z, height, half-width share of HALF. */
  board?: [number, number, number];
  /** Window pillar spacing and half width; spacing > 100 means one unbroken pane. */
  pane?: [number, number];
}

export interface VehicleBody {
  clearance: number;
  waist: number; roof: number; noseZ: number; tailZ: number;
  /** Rear window foot, roof rear, roof front, windscreen foot (x positions) for car-like bodies. */
  line?: [number, number, number, number];
  /** Door seams (x) painted on car-like bodies. */
  seams?: number[];
  /** Van: side glass ends behind this x; the rest of the side is a painted cargo panel. */
  panel?: number;
  /** Cab and cargo box of lorries and trucks. */
  cab?: { back: number; top: number; r: number; lean: number; taper?: number };
  cargo?: { x0: number; x1: number; floor: number; top: number; r: number; painted: boolean; rib: number; ribFreq: number };
  /** Roof pod (bus air conditioning). */
  pod?: { x0: number; x1: number; w: number; z0: number; z1: number };
  /** Rounded body radius, lean (top rearward) and inward taper toward the roof for buses and coaches. */
  shell?: { r: number; lean: number; taper?: number };
  coach?: CoachStyle;
  /** Front and rear lights: y metres from the middle line, z, half width, half height. */
  lamps: { front: [number, number, number, number]; rear: [number, number, number, number] };
  /** Number plates: front and rear z. */
  plates: [number, number];
  taxi?: boolean;
  /** Up to where (z) the foot of a car or van is unpainted. */
  sill?: number;
}

export interface VehicleSpec {
  /** Name in the garage and on the card. */
  name: string;
  /** Paint used when driving this vehicle. */
  paint: number;
  /** Traffic colours; the first eight are repeated to fill each kind's colour slots. */
  palette: readonly number[];
  colours: number;
  /** Share of traffic on local roads, main roads and expressways. */
  share: readonly [number, number, number];
  // Traffic and driving dimensions: metres, degrees, km/h, m/s and m/s2.
  long: number; base: number; nose: number;
  half: number; tall: number;
  top: number; pull: number;
  heavy: boolean;
  /** Lorry and above: taller camera, fewer small details in the simple view. */
  large: boolean;
  style: BodyStyle;
  wheel: { r: number; w: number; axles: number[]; spokes: number };
  /** Handling in car mode. */
  handling: { pull: number; brake: number; top: number; turn: number };
  body: VehicleBody;
  seat: Seat;
}

export const CAR = 0, SUV = 1, TAXI = 2, VAN = 3, LORRY = 4, TRUCK = 5, BUS = 6, DECKER = 7;

type Draft = Omit<VehicleSpec, 'colours' | 'body' | 'seat' | 'wheel'> & {
  wheel: Omit<VehicleSpec['wheel'], 'axles'> & { axles: number[] | ((ax: number) => number[]) };
  body: (x0: number, x1: number, w: number) => VehicleBody;
  seat: Seat | ((x0: number, x1: number, w: number) => Seat);
};
const V = (d: Draft): VehicleSpec => {
  const x1 = d.base / 2 + d.nose, x0 = x1 - d.long, ax = d.base / 2, axles = typeof d.wheel.axles === 'function' ? d.wheel.axles(ax) : d.wheel.axles;
  return { ...d, colours: d.palette.length, wheel: { ...d.wheel, axles }, body: d.body(x0, x1, d.half), seat: typeof d.seat === 'function' ? d.seat(x0, x1, d.half) : d.seat };
};
const seat = (x: number, y: number, z: number, foot: P3, head: P3): Seat => ({ x, y, z, foot, head });
const WHEEL = (r: number, w: number, spokes = 5): Draft['wheel'] => ({ r, w, spokes, axles: (ax) => [-ax, ax] });
const carSeat = (x: number, y: number, z: number, x1: number, w: number, foot: P3, head: P3): Seat => seat(x, y, z, [x1 - foot[0], w * foot[1], foot[2]], [x1 - head[0], w * head[1], head[2]]);

export const VEHICLES: readonly VehicleSpec[] = [
  V({
    name: 'Car', paint: 0xb3261e, palette: [0xe9e9e6, 0xd4d6d8, 0x8d9296, 0x2b2d30, 0x1f2124, 0x2f4f7f, 0xa32a26, 0xbfae92], share: [.5, .34, .33],
    long: 4.5, base: 2.65, nose: .9, half: .9, tall: 1.45, top: 200, pull: 2.2, heavy: false, large: false, style: 'car',
    wheel: WHEEL(.33, .2), handling: { pull: 4.8, brake: 11, top: 58, turn: 12.5 },
    body: (x0, x1, w) => {
      const line: [number, number, number, number] = [x0 + .78, x0 + 1.5, x1 - 1.9, x1 - 1];
      return {
        clearance: .2, waist: .92, roof: 1.43, noseZ: .7, tailZ: .96, line, seams: [(line[1] + line[2]) / 2 + .05, line[1] - .1],
        lamps: { front: [w * .66, .7 - .215, .17, .05], rear: [w * .68, .96 - .245, .17, .06] }, plates: [.42, .72],
      };
    },
    seat: (x0, x1, w) => carSeat(-.12, -.36, 1.17, x1, w, [1.15, .85, .95], [2.05, .66, 1.39]),
  }),
  V({
    name: 'SUV', paint: 0x2b4a3f, palette: [0xeeeeea, 0xc9ccce, 0x74797d, 0x26282b, 0x35383b, 0x2b4a3f, 0x3d587c, 0x7a2b2b], share: [.22, .18, .15],
    long: 4.7, base: 2.7, nose: .95, half: .94, tall: 1.72, top: 200, pull: 2, heavy: false, large: false, style: 'car',
    wheel: WHEEL(.37, .2), handling: { pull: 4.2, brake: 10, top: 52, turn: 11 },
    body: (x0, x1, w) => {
      const line: [number, number, number, number] = [x0 + .12, x0 + .5, x1 - 2.05, x1 - 1.2];
      return {
        clearance: .22, waist: 1.08, roof: 1.72, noseZ: .92, tailZ: 1.06, sill: .36, line, seams: [(line[1] + line[2]) / 2 + .05, line[1] - .1],
        lamps: { front: [w * .66, .9 - .215, .17, .05], rear: [w * .68, 1.05 - .245, .17, .06] }, plates: [.42, .72],
      };
    },
    seat: (x0, x1, w) => carSeat(-.05, -.38, 1.4, x1, w, [1.22, .86, 1.1], [2, .68, 1.62]),
  }),
  V({
    name: 'Taxi', paint: 0x2f74c4, palette: [0x2f74c4, 0x2f74c4, 0xe9c12e, 0xd6d9dc], share: [.08, .09, .08],
    long: 4.6, base: 2.7, nose: .9, half: .9, tall: 1.5, top: 200, pull: 2, heavy: false, large: false, style: 'car',
    wheel: WHEEL(.33, .2), handling: { pull: 4.2, brake: 10, top: 48, turn: 12 },
    body: (x0, x1, w) => {
      const line: [number, number, number, number] = [x0 + .65, x0 + 1.4, x1 - 2.05, x1 - 1.12];
      return {
        clearance: .2, waist: .92, roof: 1.48, noseZ: .7, tailZ: .96, line, seams: [(line[1] + line[2]) / 2 + .05, line[1] - .1], taxi: true,
        lamps: { front: [w * .66, .7 - .215, .17, .05], rear: [w * .68, .96 - .245, .17, .06] }, plates: [.42, .72],
      };
    },
    seat: (x0, x1, w) => carSeat(-.12, -.36, 1.17, x1, w, [1.15, .85, .95], [2.05, .66, 1.39]),
  }),
  V({
    name: 'Van', paint: 0xefefec, palette: [0xefefec, 0xf3f3f0, 0xd8dadb, 0x9fa4a7], share: [.11, .13, .17],
    long: 4.8, base: 2.9, nose: .8, half: .88, tall: 1.95, top: 70, pull: 1.6, heavy: false, large: false, style: 'van',
    wheel: WHEEL(.34, .22), handling: { pull: 3.3, brake: 9, top: 38, turn: 9 },
    body: (x0, x1, w) => {
      const line: [number, number, number, number] = [x0 + .04, x0 + .16, x1 - 1.35, x1 - .5];
      return {
        clearance: .24, waist: 1.12, roof: 1.93, noseZ: .86, tailZ: 1.1, line, seams: [line[2] - .75], panel: x1 - 2.1,
        lamps: { front: [w * .66, .86 - .215, .17, .05], rear: [w * .68, 1.1 - .245, .09, .06] }, plates: [.42, .6],
      };
    },
    seat: (x0, x1, w) => seat(.62, -.4, 1.5, [x1 - .52, w * .88, 1.14], [x1 - 1.3, w * .76, 1.84]),
  }),
  V({
    name: 'Lorry', paint: 0x3c6ea5, palette: [0xeceae4, 0x3c6ea5, 0xd9d6cc, 0x4d8a63, 0xc9782e, 0xe4e4e0], share: [.05, .07, .12],
    long: 6.2, base: 3.4, nose: 1.1, half: 1.02, tall: 2.9, top: 60, pull: 1.2, heavy: false, large: true, style: 'truck',
    wheel: WHEEL(.4, .28, 10), handling: { pull: 2.8, brake: 8, top: 30, turn: 7 },
    body: (x0, x1, w) => {
      const cab = 1.7, back = x1 - cab, top = 2.3, floor = .85;
      return {
        clearance: .42, waist: 1.2, roof: 2.3, noseZ: 2, tailZ: 2,
        cab: { back, top, r: .14, lean: .04, taper: .055 }, cargo: { x0, x1: back - .15, floor, top: 2.9, r: .03, painted: false, rib: .06, ribFreq: 2.2 },
        coach: { side1: [1.25, 2.05, x1 - 1.25, x1 - .3], front1: [1.25, 2.05, .88], pane: [999, .035] },
        lamps: { front: [w * .74, .72, .17, .08], rear: [w * .84, .78, .09, .07] }, plates: [.5, .62],
      };
    },
    seat: (x0, x1, w) => seat(x1 - 1, -w * .55, 1.75, [x1 - .08, w * .94, 1.13], [x1 - .3, w * .9, 2.15]),
  }),
  V({
    name: 'Truck', paint: 0xb23a2e, palette: [0xe8e6e0, 0xb23a2e, 0x2f5f93, 0xd7a32c, 0xe8e6e0, 0x4a4f54], share: [.01, .04, .11],
    long: 12.5, base: 7.2, nose: 1.4, half: 1.24, tall: 4, top: 60, pull: .9, heavy: true, large: true, style: 'truck',
    wheel: { r: .48, w: .28, spokes: 10, axles: (ax) => [-ax - .65, -ax + .65, ax] }, handling: { pull: 1.9, brake: 7, top: 25, turn: 5.5 },
    body: (x0, x1, w) => {
      const cab = 2.3, back = x1 - cab, top = 3.05, floor = 1.25;
      return {
        clearance: .42, waist: 1.5, roof: 3.05, noseZ: 2.6, tailZ: 2.6,
        cab: { back, top, r: .14, lean: .04, taper: .055 }, cargo: { x0, x1: back - .15, floor, top: 4, r: .03, painted: true, rib: .18, ribFreq: 3.4 },
        coach: { side1: [1.75, 2.75, x1 - 1.5, x1 - .3], front1: [1.75, 2.75, .88], pane: [999, .04] },
        lamps: { front: [w * .74, .72, .17, .08], rear: [w * .84, 1.05, .09, .2] }, plates: [.5, .62],
      };
    },
    seat: (x0, x1, w) => seat(x1 - 1, -w * .55, 2.35, [x1 - .08, w * .94, 1.73], [x1 - .3, w * .9, 2.85]),
  }),
  V({
    name: 'Bus', paint: 0x5aa02c, palette: [0x5aa02c, 0x5aa02c, 0xc23a34], share: [.02, .08, .03],
    long: 12, base: 5.9, nose: 2.7, half: 1.25, tall: 3.1, top: 60, pull: 1.1, heavy: true, large: true, style: 'bus',
    wheel: WHEEL(.48, .28, 10), handling: { pull: 2.3, brake: 7, top: 25, turn: 6 },
    body: (x0, x1, w) => ({
      clearance: .3, waist: 1.05, roof: 3.1, noseZ: 2.5, tailZ: 2.5, shell: { r: .16, lean: .012, taper: .07 },
      pod: { x0: x0 + 1, x1: x0 + 4.4, w: w - .4, z0: 3.08, z1: 3.32 },
      coach: { side1: [1.05, 2.45, x0 + .5, x1 - .45], front1: [.95, 2.42, .9], rear1: [1.7, 2.5, .72], doors: { z: [.36, 2.45], x: [[x1 - 1.75, x1 - .55], [x1 - 6.9, x1 - 5.5]] }, board: [2.5, .38, .78], pane: [1.42, .035] },
      lamps: { front: [w * .74, .72, .17, .08], rear: [w * .84, 1.05, .17, .2] }, plates: [.5, .62],
    }),
    seat: (x0, x1, w) => seat(x1 - 1, -w * .55, 2, [x1 - .08, w * .94, 1.38], [x1 - .16, w * .9, 2.62]),
  }),
  V({
    name: 'Double-decker', paint: 0x5aa02c, palette: [0x5aa02c, 0x5aa02c, 0x5aa02c], share: [.01, .05, .01],
    long: 12, base: 5.9, nose: 2.7, half: 1.25, tall: 4.4, top: 60, pull: 1, heavy: true, large: true, style: 'bus',
    wheel: WHEEL(.48, .28, 10), handling: { pull: 2, brake: 7, top: 22, turn: 5.5 },
    body: (x0, x1, w) => ({
      clearance: .3, waist: 1.05, roof: 4.4, noseZ: 3.5, tailZ: 3.5, shell: { r: .16, lean: .006, taper: .05 },
      coach: {
        side1: [1.05, 2, x0 + .5, x1 - .45], side2: [2.75, 3.75, x0 + .4, x1 - .35],
        front1: [.95, 2.02, .9], front2: [2.8, 3.95, .9], rear1: [2.8, 3.7, .72],
        doors: { z: [.36, 2], x: [[x1 - 1.75, x1 - .55], [x1 - 6.9, x1 - 5.5]] }, board: [2.1, .38, .78], pane: [1.42, .035],
      },
      lamps: { front: [w * .74, .72, .17, .08], rear: [w * .84, 1.05, .17, .2] }, plates: [.5, .62],
    }),
    seat: (x0, x1, w) => seat(x1 - 1, -w * .55, 1.85, [x1 - .08, w * .94, 1.23], [x1 - .16, w * .9, 2.47]),
  }),
];

export const KINDS = VEHICLES;
export const HALF = VEHICLES.map((v) => v.half), TALL = VEHICLES.map((v) => v.tall);
export const STYLE = VEHICLES.map((v) => ({ car: 0, van: 1, truck: 2, bus: 3 })[v.style]);
/** Eight paints for each kind in turn. */
export const VEHICLE_COLOURS = VEHICLES.flatMap((k) => Array.from({ length: 8 }, (_, i) => k.palette[i % k.palette.length]!));
