/** The sums behind the thumb controls, free of the page so that they can be tested. */
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** How far the nub travels, how much of that is ignored, and how far off straight still counts as straight (radians). */
export const REACH = 54, DEAD = 6, STRAIGHT = .16;

/** A walking joystick. It starts from wherever the thumb comes down, so touching it never moves you; only the slide from there does. Once the thumb is past the end of the travel the centre follows it, so turning back answers at once. */
export class Stick {
  held = false;
  /** Right and up, each -1 to 1. */
  x = 0; y = 0;
  /** Where the nub is from the centre, in pixels across and down. */
  dx = 0; dy = 0;
  ox = 0; oy = 0;
  press(x: number, y: number) { this.held = true; this.ox = x; this.oy = y; this.x = this.y = this.dx = this.dy = 0; }
  slide(x: number, y: number) {
    if (!this.held) return; const d = Math.hypot(x - this.ox, y - this.oy);
    if (d > REACH) { this.ox = x - (x - this.ox) * REACH / d; this.oy = y - (y - this.oy) * REACH / d; }
    this.dx = x - this.ox; this.dy = y - this.oy; const r = Math.min(d, REACH), push = clamp((r - DEAD) / (REACH - DEAD), 0, 1) ** 1.7;   // a small slide is a slow step, the whole of it a full stride
    // a thumb swings in an arc: close to straight ahead, back or sideways is taken as straight, and eases out of that without a jump
    const a = Math.atan2(this.dx, -this.dy), near = Math.round(a / (Math.PI / 2)) * Math.PI / 2, off = a - near, b = near + Math.sign(off) * Math.max(0, Math.abs(off) - STRAIGHT) * (Math.PI / 4) / (Math.PI / 4 - STRAIGHT);
    this.x = push * Math.sin(b); this.y = push * Math.cos(b);
  }
  release() { this.held = false; this.x = this.y = this.dx = this.dy = 0; }
}

/** The wheel under two buttons, a moment later: -1 left to 1 right. A tap is a small correction and holding turns on; the last part of the lock is left out at speed. Letting go brings it back to the middle quickly. */
export function steerBy(now: number, left: boolean, right: boolean, v: number, dt: number): number {
  const way = +right - +left; if (!way) return Math.abs(now) < .01 ? 0 : now * Math.exp(-9 * dt);
  const most = clamp(1.1 - v / 60, .6, 1), s = now * way; if (s < 0) return now * Math.exp(-14 * dt) + way * 2 * dt;
  return s > most ? way * Math.max(most, s - 2 * dt) : way * Math.min(most, s + (1.3 + 2.2 * s) * dt);
}
