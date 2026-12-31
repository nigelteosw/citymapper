/** Distance along a platform centreline and offset to its left, and back to the map.
 * `u` is metres along the centreline, `v` metres to the left, so a straight platform is the simple case
 * curve = 0 and a curved one bends by a quadratic lateral offset c(u) = a*u*u + b*u. Pure maths, no browser. */
export interface Frame {
  /** Map position of u = 0, v = 0. */
  origin: [number, number];
  /** Heading of +u, radians anticlockwise from east. */
  bearing: number;
  /** Lateral bend: c(u) = a*u*u + b*u, metres to the left of the straight tangent. */
  bend?: [number, number];
}

export const straight = (origin: [number, number], bearing: number): Frame => ({ origin: [origin[0], origin[1]], bearing });

/** Lateral bend at u. */
export function bendAt(f: Frame, u: number): number {
  const b = f.bend; return b ? b[0] * u * u + b[1] * u : 0;
}

/** Heading of the centreline at u (before the lateral offset is applied). */
export function headingAt(f: Frame, u: number): number {
  const b = f.bend; return f.bearing + (b ? Math.atan(b[0] * 2 * u + b[1]) : 0);
}

/** Map position of (u, v). */
export function toWorld(f: Frame, u: number, v: number): [number, number] {
  const c = Math.cos(f.bearing), s = Math.sin(f.bearing);
  return [f.origin[0] + u * c - (v + bendAt(f, u)) * s, f.origin[1] + u * s + (v + bendAt(f, u)) * c];
}

/** Map position to (u, v). The longitudinal term projects out exactly because the bend is lateral only. */
export function toLocal(f: Frame, x: number, y: number): [number, number] {
  const c = Math.cos(f.bearing), s = Math.sin(f.bearing), dx = x - f.origin[0], dy = y - f.origin[1];
  const u = dx * c + dy * s, v = -dx * s + dy * c;
  return [u, v - bendAt(f, u)];
}

/** Fit a lateral quadratic to mapped points (map x, y) near a station, relative to a straight tangent through the stop. */
export function fitBend(origin: [number, number], bearing: number, pts: readonly (readonly [number, number])[], max: number[] = [.02, .05]): [number, number] | undefined {
  const c = Math.cos(bearing), s = Math.sin(bearing), rows: [number, number, number][] = [];
  for (const [x, y] of pts) {
    const dx = x - origin[0], dy = y - origin[1], u = dx * c + dy * s, v = -dx * s + dy * c;
    if (Math.abs(u) > 120) continue;
    rows.push([u * u, u, v]);
  }
  if (rows.length < 3) return undefined;
  let s11 = 0, s12 = 0, s13 = 0, s22 = 0, s23 = 0;
  for (const [a, b, v] of rows) { s11 += a * a; s12 += a * b; s13 += a * v; s22 += b * b; s23 += b * v; }
  const det = s11 * s22 - s12 * s12; if (Math.abs(det) < 1e-9) return undefined;
  const A = (s13 * s22 - s23 * s12) / det, B = (s11 * s23 - s12 * s13) / det;
  if (!Number.isFinite(A) || !Number.isFinite(B) || Math.abs(A) > max[0]! || Math.abs(B) > max[1]!) return undefined;
  // ignore bends smaller than a few centimetres over the station length
  return Math.abs(A) * 10000 + Math.abs(B) * 100 < .05 ? undefined : [A, B];
}
