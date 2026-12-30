/** Seconds each approach to a junction has at its lights, and how much of that is clearing time. */
export const TURN = 14, CLEAR = 3;
/** Seconds by which each junction's lights run behind those of the one numbered before it. */
export const STAGGER = 7.7;
/** The turn of a pedestrian crossing away from any junction, as in pipeline/traffic.py: 7 turns, which no junction has. */
export const WALK = 7 << 3 | 1;
/** Its lights go round in CROSS seconds: cars have green until GO, amber until RED, then red. Walkers have their green man from MAN to MAN_END. */
export const CROSS = 56, GO = 42, RED = 44, MAN = 45, MAN_END = 53;
/** Whether cars must stop at time t at the lights numbered `lamp`, on a road whose turn there is `code` (1 + turn | turns << 3). */
export function held(code: number, lamp: number, t: number): boolean {
  if (code === WALK) return (t + lamp * STAGGER) % CROSS > GO;
  const into = (t + lamp * STAGGER) % ((code >> 3) * TURN) - ((code & 7) - 1) * TURN; return into < 0 || into >= TURN - CLEAR;
}
