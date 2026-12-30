/** One figure about a station: a value with a source link, or marked judged. */
export interface Fact<T> { v: T; source?: string; judged?: boolean }
export interface ArtFact { title: string; artist?: string; where?: string }
export type Structure = 'underground' | 'elevated' | 'at-grade';
export type PlatformArrangement = 'island' | 'side' | 'stacked' | 'split-island';
export interface StationFact {
  name?: Fact<string>;
  /** True only when the layout has a source and the looks have been compared with photos. */
  researched?: boolean;
  /** Links supporting the layout; required when researched is true. */
  sources?: string[];
  /** Named style in styles.ts. */
  style?: Fact<string>;
  structure?: Fact<Structure>;
  platform?: Fact<PlatformArrangement>;
  /** Order of levels from top to bottom, e.g. ['B1','B2']. */
  levels?: Fact<string[]>;
  /** Platform depth below street level in metres (positive). */
  depth?: Fact<number>;
  /** Lines linked inside the fare gates. */
  linked?: Fact<string[]>;
  art?: Fact<ArtFact>;
  /** Sourced way in where the map has no exit. */
  ways?: Fact<{ code: string; x: number; y: number; z: number; to?: string }[]>;
  /** Replacement parts for the generated Site (a hand change). */
  override?: Partial<import('../site.ts').Site>;
  note?: string;
}
