/** Named finishes, ceilings, columns and sign styles, and one plain style for each line.
 * Every station is drawn in its style unless its facts name another. Colours are sRGB hex. */

export type CeilingKind = 'flat' | 'slats' | 'coffer' | 'ribbed' | 'truss';
export interface Finish { color: string; speckle?: boolean; joint?: string }
export interface Ceiling { kind: CeilingKind; color: string; light: string; spacing?: number }
export interface ColumnStyle { shape: 'round' | 'ribbed' | 'square'; color: string; band?: string }
export interface SignStyle { bg: string; fg: string; accent: string; exit: string; exitInk: string }
export interface Style {
  id: string; line: string;
  floor: Finish; walls: Finish; ceiling: Ceiling; columns: ColumnStyle; sign: SignStyle;
  platform: { edge: string; tactile: string; frame: string; glass: string; wall: string; soffit: string };
  seats: string; trim: string;
  /** Bayfront's own round concourse light and rings, and its artwork wall. */
  rotunda?: boolean; art?: boolean;
}

/** Named finishes. */
export const FINISHES: Record<string, Finish> = {
  terrazzo: { color: '#bcbab3', speckle: true },
  'terrazzo-grey': { color: '#93948f', speckle: true },
  'terrazzo-charcoal': { color: '#6f7270', speckle: true },
  dark: { color: '#51565a', speckle: true },
  white: { color: '#dddbd3', speckle: true },
  granite: { color: '#a8a6a0', speckle: true },
  'granite-warm': { color: '#b7ae9f', speckle: true },
  'granite-cool': { color: '#9fa5a8', speckle: true },
  panel: { color: '#c4c7c8', joint: '#8f9394' },
  'panel-cream': { color: '#ded9ca', joint: '#a9a394' },
  'panel-white': { color: '#e4e1d8', joint: '#b5b1a7' },
  concrete: { color: '#aaa9a4' },
  tile: { color: '#d9d5cb', joint: '#a9a59b' },
  plastic: { color: '#d8d8d2' },
};

/** Named ceilings. */
export const CEILINGS: Record<string, Ceiling> = {
  flat: { kind: 'flat', color: '#c9c9c5', light: '#fff6e2', spacing: 4.5 },
  slats: { kind: 'slats', color: '#d9d8d2', light: '#fff6e2', spacing: 4.2 },
  coffer: { kind: 'coffer', color: '#cfcfc9', light: '#fff6e2', spacing: 5.0 },
  ribbed: { kind: 'ribbed', color: '#d4d3cc', light: '#fff3da', spacing: 4.8 },
  truss: { kind: 'truss', color: '#c7c8c4', light: '#fff6e2', spacing: 5.5 },
  'flat-warm': { kind: 'flat', color: '#d8d2c4', light: '#fff2d8', spacing: 4.8 },
  'cream-slats': { kind: 'slats', color: '#d9cdb4', light: '#fff4dc', spacing: 4.0 },
  'white-ribbed': { kind: 'ribbed', color: '#efede6', light: '#fff5e4', spacing: 4.6 },
  'concrete-ribbed': { kind: 'ribbed', color: '#b9b6ae', light: '#fff3dd', spacing: 4.2 },
  'teal-slats': { kind: 'slats', color: '#4d837a', light: '#fff1c7', spacing: 3.6 },
  'dark-slats': { kind: 'slats', color: '#4e5356', light: '#fff3d6', spacing: 4.4 },
  'pink-flat': { kind: 'flat', color: '#e2d4cc', light: '#fff5e2', spacing: 4.4 },
  'coffer-grey': { kind: 'coffer', color: '#596164', light: '#f6efcf', spacing: 4.4 },
};

export const COLUMNS: Record<string, ColumnStyle> = {
  'ribbed-steel': { shape: 'ribbed', color: '#b4b9bc', band: '#777d81' },
  'round-steel': { shape: 'round', color: '#b4b9bc', band: '#777d81' },
  granite: { shape: 'square', color: '#a8a6a0', band: '#777d81' },
  'round-cream': { shape: 'round', color: '#dedbd2', band: '#9d9b95' },
  'square-cream': { shape: 'square', color: '#e2dfd7', band: '#9d9b95' },
  'navy-square': { shape: 'square', color: '#1d3050', band: '#14233a' },
  'navy-round': { shape: 'round', color: '#1d3050', band: '#14233a' },
  'teal-square': { shape: 'square', color: '#7ab5ae', band: '#4b817c' },
  'pale-green-round': { shape: 'round', color: '#d5dbd2', band: '#4c857a' },
  'steel-dark': { shape: 'round', color: '#7d8386', band: '#4b5154' },
};

export const SIGNS: Record<string, SignStyle> = {
  plain: { bg: '#1b2436', fg: '#f4f2ec', accent: '#e8b34a', exit: '#f7c51e', exitInk: '#14171c' },
  bayfront: { bg: '#1b2436', fg: '#f4f2ec', accent: '#e8b34a', exit: '#1d4a70', exitInk: '#e8b34a' },
  warm: { bg: '#2a2118', fg: '#f5efe2', accent: '#e0b268', exit: '#f0c040', exitInk: '#201a12' },
  teal: { bg: '#123a3a', fg: '#f0f4ef', accent: '#8fd3c7', exit: '#f0d060', exitInk: '#142020' },
  ew: { bg: '#17212a', fg: '#f5f3ec', accent: '#35a35f', exit: '#f7c51e', exitInk: '#14171c' },
};

const LINE: Record<string, { colour: string; floor: string; ceiling: string; column: string; sign: string; plain: Partial<Style> }> = {
  NS: { colour: '#c4303a', floor: 'granite-warm', ceiling: 'flat', column: 'round-cream', sign: 'plain', plain: {} },
  EW: { colour: '#1f8a4c', floor: 'terrazzo-grey', ceiling: 'cream-slats', column: 'navy-square', sign: 'ew', plain: {} },
  NE: { colour: '#7a4c8f', floor: 'granite-cool', ceiling: 'flat', column: 'round-steel', sign: 'plain', plain: {} },
  CC: { colour: '#d98f2b', floor: 'granite', ceiling: 'flat', column: 'round-steel', sign: 'plain', plain: {} },
  DT: { colour: '#2f6db0', floor: 'granite-cool', ceiling: 'slats', column: 'round-cream', sign: 'teal', plain: {} },
  TE: { colour: '#9d5b25', floor: 'granite-warm', ceiling: 'slats', column: 'round-cream', sign: 'warm', plain: {} },
  BP: { colour: '#708270', floor: 'terrazzo', ceiling: 'truss', column: 'round-steel', sign: 'plain', plain: {} },
  SK: { colour: '#708270', floor: 'terrazzo', ceiling: 'truss', column: 'round-steel', sign: 'plain', plain: {} },
  PG: { colour: '#708270', floor: 'terrazzo', ceiling: 'truss', column: 'round-steel', sign: 'plain', plain: {} },
  SE: { colour: '#5a2d82', floor: 'terrazzo', ceiling: 'truss', column: 'round-steel', sign: 'plain', plain: {} },
};

const make = (line: string, id: string, o: Partial<Style> = {}): Style => {
  const L = LINE[line] ?? LINE.NS!, floor = FINISHES[L.floor]!, ceil = CEILINGS[L.ceiling]!, col = COLUMNS[L.column]!, sign = SIGNS[L.sign]!;
  return {
    id, line, floor, walls: { ...FINISHES.panel!, color: '#d6d5cf' }, ceiling: ceil, columns: col, sign: { ...sign },
    platform: { edge: '#53565a', tactile: '#8f918d', frame: '#2b2a28', glass: '#bcd8d4', wall: '#c4c7c8', soffit: '#c9c9c5' },
    seats: '#8b8a85', trim: L.colour, ...o,
  };
};

/** The East-West Line's half-height door frame and platform finishes. */
const ewPlatform = (o: Partial<Style['platform']> = {}): Style['platform'] => ({
  edge: '#50534f', tactile: '#d4b13d', frame: '#202936', glass: '#b9cac6', wall: '#ded9ca', soffit: '#dfd6c3', ...o,
});

/** Plain styles, one per line, used until a station has researched looks. */
export const PLAIN: Record<string, Style> = {
  NS: make('NS', 'plain-NS'), EW: make('EW', 'plain-EW', {
    walls: FINISHES['panel-cream']!, platform: ewPlatform(), seats: '#8f918d',
  }), NE: make('NE', 'plain-NE'), CC: make('CC', 'plain-CC'),
  DT: make('DT', 'plain-DT'), TE: make('TE', 'plain-TE'), BP: make('BP', 'plain-LRT'), SK: make('SK', 'plain-LRT'),
  PG: make('PG', 'plain-LRT'), SE: make('SE', 'plain-SE'),
};

/** Named station styles, made from the same finishes. */
export const NAMED: Record<string, Style> = {
  bayfront: make('CC', 'bayfront', {
    floor: FINISHES.terrazzo!, walls: { ...FINISHES.panel!, color: '#c4c7c8' }, ceiling: CEILINGS.flat!, columns: COLUMNS['ribbed-steel']!,
    sign: SIGNS.bayfront!, platform: { edge: '#51565a', tactile: '#8f918d', frame: '#2b2a28', glass: '#bcd8d4', wall: '#c4c7c8', soffit: '#c9c9c5' },
    rotunda: true, art: true,
  }),
  'marine-parade': make('TE', 'marine-parade', {
    floor: FINISHES.granite!, walls: { ...FINISHES.panel!, color: '#d4cfc4' }, ceiling: CEILINGS.slats!, columns: COLUMNS['round-cream']!,
    sign: SIGNS.warm!, trim: '#9d5b25', platform: { edge: '#4a4a48', tactile: '#8f8f8a', frame: '#222426', glass: '#a9c4c0', wall: '#c8c4b9', soffit: '#c7c2b7' },
  }),
  eunos: make('EW', 'eunos', {
    floor: FINISHES['terrazzo-grey']!, walls: FINISHES['panel-cream']!, ceiling: CEILINGS['cream-slats']!, columns: COLUMNS['navy-square']!,
    sign: SIGNS.ew!, trim: '#1f8a4c',
    platform: ewPlatform({ edge: '#555854', frame: '#1f2b3e', glass: '#b8c9c5', wall: '#ded9ca', soffit: '#e2d8c0' }),
    seats: '#9a9992',
  }),
  tampines: make('EW', 'tampines', {
    floor: FINISHES['terrazzo-grey']!, walls: FINISHES['panel-white']!, ceiling: CEILINGS['white-ribbed']!, columns: COLUMNS['round-cream']!,
    sign: SIGNS.ew!, trim: '#a65a3b',
    platform: ewPlatform({ edge: '#686965', frame: '#2b2d2e', glass: '#c4d2ce', wall: '#e4e1d8', soffit: '#ebe7dd' }),
    seats: '#a3a19a',
  }),
  bedok: make('EW', 'bedok', {
    floor: FINISHES['terrazzo-grey']!, walls: FINISHES['panel-cream']!, ceiling: CEILINGS['concrete-ribbed']!, columns: COLUMNS['round-cream']!,
    sign: SIGNS.ew!, trim: '#b0603c',
    platform: ewPlatform({ edge: '#5b5d59', frame: '#22282c', glass: '#bccac7', wall: '#d9d7ce', soffit: '#ccc8bf' }),
    seats: '#93948f',
  }),
  'pasir-ris': make('EW', 'pasir-ris', {
    floor: FINISHES['terrazzo-grey']!, walls: FINISHES['panel-cream']!, ceiling: CEILINGS['pink-flat']!, columns: COLUMNS['round-cream']!,
    sign: SIGNS.ew!, trim: '#b98d80',
    platform: ewPlatform({ edge: '#5f625e', frame: '#34383a', glass: '#c3d1cf', wall: '#e0dbd1', soffit: '#dfd2c9' }),
    seats: '#9b9994',
  }),
  clementi: make('EW', 'clementi', {
    floor: FINISHES['terrazzo-charcoal']!, walls: { ...FINISHES['panel-cream']!, color: '#7db6b0', joint: '#548681' },
    ceiling: CEILINGS['coffer-grey']!, columns: COLUMNS['teal-square']!, sign: SIGNS.ew!, trim: '#2f8f88',
    platform: ewPlatform({ edge: '#4a4e4c', frame: '#272d30', glass: '#b6cac7', wall: '#7db6b0', soffit: '#596164' }),
    seats: '#2f6db0',
  }),
  'buona-vista': make('EW', 'buona-vista', {
    floor: FINISHES['terrazzo-grey']!, walls: { ...FINISHES['panel-white']!, color: '#d7dbd3', joint: '#aab0a8' },
    ceiling: CEILINGS['teal-slats']!, columns: COLUMNS['pale-green-round']!, sign: SIGNS.ew!, trim: '#2f8a72',
    platform: ewPlatform({ edge: '#5c605b', frame: '#d8dad6', glass: '#a9c6be', wall: '#d7dbd3', soffit: '#4f857b' }),
    seats: '#8e9a94',
  }),
  dover: make('EW', 'dover', {
    floor: FINISHES['terrazzo-grey']!, walls: { ...FINISHES['panel-white']!, color: '#c9ccc8', joint: '#989d99' },
    ceiling: CEILINGS['dark-slats']!, columns: COLUMNS['steel-dark']!, sign: SIGNS.ew!, trim: '#1f8a4c',
    platform: ewPlatform({ edge: '#555956', frame: '#33383b', glass: '#b4c4c3', wall: '#c9ccc8', soffit: '#4e5356' }),
    seats: '#8b8f8c',
  }),
  'dhoby-ghaut': make('NS', 'dhoby-ghaut', {
    floor: FINISHES.granite!, walls: { ...FINISHES.panel!, color: '#d4d2cb' }, ceiling: CEILINGS.flat!, columns: COLUMNS['round-steel']!,
    sign: SIGNS.plain!, trim: '#c4303a',
  }),
  'keat-hong': make('BP', 'keat-hong', {
    floor: FINISHES.terrazzo!, walls: { ...FINISHES.panel!, color: '#d6d8d4' }, ceiling: CEILINGS.truss!, columns: COLUMNS['round-steel']!,
    sign: SIGNS.plain!, trim: '#708270',
  }),
};

export function styleFor(line: string, name?: string): Style {
  return (name && NAMED[name]) || PLAIN[line] || PLAIN.NS!;
}
