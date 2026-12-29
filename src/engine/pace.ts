/** Resolutions to choose from while moving. */
const STEPS = [.5, .6, .7, .8, .9, 1];

/**
 * How good the picture can be while the map moves. When frames arrive late because the GPU is behind, smooth edges go first, then resolution.
 * A late frame alone proves nothing: a phone saving power shows 30 pictures a second whatever they cost, and work on the processor holds frames
 * up too. Nor does a slow GPU timing alone: a lightly loaded GPU lowers its clock. So both are asked for.
 */
export class Pace {
  scale = 1; sharp: boolean;
  /** Milliseconds between the screen's refreshes; 60 a second or faster, since a GPU that is always behind makes a 60 Hz screen look like a 30 Hz one. */
  beat = 1000 / 60;
  private gaps: number[] = [];
  private late = 0; private calm = 0; private since = 0; private patience = 90;
  /** For smooth edges: how often refreshes were missed; frames with time to spare; and how many of those it takes to try again. */
  private missed = 0; private easy = 0; private trust = 90;
  constructor(sharp: boolean) { this.sharp = sharp; }

  /** Each refresh, whether or not a frame is drawn. */
  tick(gap: number) {
    if (gap < 4 || gap > 100) return; this.gaps.push(gap);
    if (this.gaps.length === 24) { this.beat = Math.min(1000 / 60, this.gaps.sort((a, b) => a - b)[6]!); this.gaps = []; }
  }
  /** Movement starts after a rest: the only time that edges turn smooth again, so that it is not seen. */
  begin() { if (!this.sharp && this.scale === 1 && this.easy >= this.trust) { this.sharp = true; this.easy = this.missed = 0; } }
  /** A frame drawn while moving, this long (ms) after the one before; `took` is how long the GPU had the last one. */
  frame(gap: number, took: number) {
    if (gap > 250) { this.late = this.calm = this.missed = 0; return; }   // a pause, not a slow frame
    const behind = took > gap * .8, slow = behind && gap > 21;
    if (this.sharp) {
      this.missed = Math.max(0, this.missed + (behind && gap > this.beat * 1.5 ? 1 : -.04)); if (this.missed < 3) return;
      this.sharp = false; this.missed = this.easy = this.late = this.calm = 0; this.trust = Math.min(3000, this.trust * 2); return;
    }
    this.easy = took < this.beat * .45 ? this.easy + 1 : Math.max(0, this.easy - 2);
    this.late = Math.max(0, this.late + (slow ? 1 : -.04)); this.calm = slow ? 0 : this.calm + 1; const at = STEPS.indexOf(this.scale);
    if (this.late >= 3 && at > 0) { this.patience = this.since < 120 ? Math.min(1200, this.patience * 2) : 90; this.scale = STEPS[at - (gap > 33 && at > 1 ? 2 : 1)]!; this.late = this.calm = this.since = 0; }
    else if (this.calm > this.patience && at < STEPS.length - 1) { this.scale = STEPS[at + 1]!; this.calm = this.since = 0; } else this.since++;
  }
}
