import type { StationFact } from './types.ts';
import { NS } from './NS.ts';
import { EW } from './EW.ts';
import { NE } from './NE.ts';
import { CC } from './CC.ts';
import { DT } from './DT.ts';
import { TE } from './TE.ts';
import { LRT } from './LRT.ts';

export type { Fact, StationFact, ArtFact } from './types.ts';

/** All station facts by slug. */
export const FACTS: Record<string, StationFact> = { ...NS, ...EW, ...NE, ...CC, ...DT, ...TE, ...LRT };

export const slugOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const factsFor = (name: string): StationFact => FACTS[slugOf(name)] ?? {};
export const stationsOfLine = (line: string): Record<string, StationFact> => line === 'BP' || line === 'SK' || line === 'PG' || line === 'SE' ? LRT : ({ NS, EW, NE, CC, DT, TE } as Record<string, Record<string, StationFact>>)[line] ?? {};
