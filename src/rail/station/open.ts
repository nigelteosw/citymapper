/** Opens a station: fetches what sg-mrt's builder needs once, plans the station at our heights, bends our tracks onto its platforms, builds and draws it.
 * Loaded on coming near the first station. */
import { buildStationSliced, LINES, planStation, setArrivals, useLines, type Facts, type Net, type StationPlan } from '../../../vendor/sg-mrt/index.js';
import { BASE } from '../../../vendor/sg-mrt/base.js';
import type { Renderer } from '../../engine/renderer.ts';
import type { RailData } from '../rail.ts';
import type { TrackBox } from '../tunnels.ts';
import type { ArrivalQuery, RouteBinding } from '../schedule.ts';
import { mapOf, plan as lay, plain, settle, slugs, troughs } from './refit.ts';
import { Room, type Fleet } from './room.ts';
import { Rooms } from './space.ts';

export interface Ground { /** the ground itself */ bare(x: number, y: number): number; /** what is underfoot near a height: ground, bridge or road */ street(x: number, y: number, z: number): number;
  /** the city's own buildings for a station, to put away while it is drawn */ marked(mark: string, x: number, y: number): Promise<number> }
useLines(LINES);
const SETS = ['NS', 'EW', 'NE', 'CC', 'DT', 'TE', 'LRT'];
let kept: Promise<{ net: Net; facts: Facts }> | undefined;
const json = async <T>(f: string): Promise<T> => { const r = await fetch(new URL(f, BASE)); if (!r.ok) throw Error(`${f}: ${r.status}`); return r.json() as Promise<T>; };
const files = () => kept ??= Promise.all([json<Net>('data/network.json'), ...SETS.map((l) => json<Facts[string]>(`data/facts/${l}.json`))] as const).then(([net, ...f]) => ({ net: net as Net, facts: Object.fromEntries(f.map((q, i) => [SETS[i]!, q as Facts[string]])) })).catch((e) => { kept = undefined; throw e; });
const plans = new Map<string, { net: Net; plan: StationPlan }>();

/** The station with this place in `data.stations`, or null if sg-mrt has none by its name. Bends `data`'s tracks the first time. */
export async function openStation(
  r: Renderer,
  data: RailData,
  station: number,
  ground: Ground,
  fleet: Fleet,
  wake: () => void,
  onSettled?: (plan: StationPlan, bindings: RouteBinding[], boxes: TrackBox[]) => ((q: ArrivalQuery) => number[] | null),
): Promise<Room | null> {
  const { net, facts } = await files(), slug = slugs(net).get(plain(data.stations[station]!.name)); if (!slug) return null;
  let p = plans.get(slug); if (!p) { p = lay({ planStation }, net, facts, slug, data.routes, ground.bare); plans.set(slug, p); }
  const bindings = settle(data, station, p.plan);
  if (onSettled) setArrivals(onSettled(p.plan, bindings, troughs(p.plan)));
  // built in slices, so the picture keeps moving; the fonts for the signs are fetched on the way
  const away = await ground.marked(`mrt:${slug}`, ...mapOf(p.plan).origin).catch(() => 0), built = await buildStationSliced(p.plan, { network: p.net, facts });
  return new Room(r, built, new Rooms(p.plan, built.kit, ground.street, ground.bare), ground.bare, fleet, away, wake);
}
