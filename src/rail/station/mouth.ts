/** The ground a way in takes up at the street: the opening of its stairs or slope and the floor in front of it. The city keeps clear of it: no lamps, trees
 * or buildings there. Pure, in the station's frame. */
import type { StationPlan } from '../../../vendor/sg-mrt/index.js';
const APRON = 2.5, EDGE = .5;
export function mouth(plan: StationPlan, e: StationPlan['exits'][number]): [number, number][] | null {
  if (e.style === 'door' || e.lost) return null;
  const { s, t, yaw } = e.top, c = Math.cos(yaw), n = Math.sin(yaw), w = plan.wells.find((q) => q.id === e.move), half = (w ? w.w : Math.max(3, e.width)) / 2 + EDGE;
  // yaw points out of the station: an opening lies behind its top, while stairs down from a bridge end at theirs
  const back = w ? (e.style === 'underground' ? w.hF : e.style === 'bridge' ? Math.min(6, w.hC || 6) : 0) + EDGE : 1;
  return ([[APRON, -half], [APRON, half], [-back, half], [-back, -half]] as const).map(([u, v]) => [s + c * u - n * v, t + n * u + c * v]);
}
