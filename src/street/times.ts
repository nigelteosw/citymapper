/** Seconds each approach to a junction has at its lights, and how much of that is clearing time. */
export const TURN = 14, CLEAR = 3;
/** Seconds by which each junction's lights run behind those of the one numbered before it. */
export const STAGGER = 7.7;
/** The turn of a pedestrian crossing away from any junction, as in pipeline/traffic.py: 7 turns, which no junction has. */
export const WALK = 7 << 3 | 1;
/** Its lights go round in CROSS seconds: cars have green until GO, amber until RED, then red. Walkers have their green man from MAN to MAN_END. */
export const CROSS = 56, GO = 42, RED = 44, MAN = 45, MAN_END = 53;
/** Seconds for which the green man flashes, while the crossing counts down to its red one. */
export const FLASH = 6;
/** Seconds left of the green man at time t at the lights numbered `lamp`, 0 while it is red. Walkers at a junction go with the traffic beside them, whose turn is `code`. The shader in signals.ts does the same sums. */
export function manLeft(code: number, lamp: number, t: number): number {
  if (code === WALK) { const at = (t + lamp * STAGGER) % CROSS; return at >= MAN && at < MAN_END ? MAN_END - at : 0; }
  if (!code) return 0; const into = (t + lamp * STAGGER) % ((code >> 3) * TURN) - ((code & 7) - 1) * TURN; return into >= 0 && into < TURN - CLEAR ? TURN - CLEAR - into : 0;
}
/** What the countdown beside the green man says: whole seconds left once it flashes, 0 when it is dark. */
export function countdown(code: number, lamp: number, t: number): number { const left = manLeft(code, lamp, t); return left > FLASH ? 0 : Math.ceil(left); }
/** Whether cars must stop at time t at the lights numbered `lamp`, on a road whose turn there is `code` (1 + turn | turns << 3). */
export function held(code: number, lamp: number, t: number): boolean {
  if (code === WALK) return (t + lamp * STAGGER) % CROSS > GO;
  const into = (t + lamp * STAGGER) % ((code >> 3) * TURN) - ((code & 7) - 1) * TURN; return into < 0 || into >= TURN - CLEAR;
}
