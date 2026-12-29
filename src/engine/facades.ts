/**
 * Facades of towers. The number of each matches buildings/kit/tower.py; 0 leaves the look to the kind of building.
 * A cell is one bay wide and one storey high. The opening lo..hi in it is glass, sunk d metres; the rest is wall.
 */
export const FACADES = /* wgsl */`
struct Skin { lo: vec2f, hi: vec2f, bay: f32, d: f32, gloss: f32, frame: f32, split: f32, solid: f32, seam: f32 }   // seam: how far the wall between openings takes the colour of the glass
fn skinOf(k: u32, fh: f32) -> Skin {
  switch k {
    case 1u: { return Skin(vec2f(0.03, 0.04), vec2f(1.47, fh - 0.02), 1.5, 0.04, 1.0, 0.0, 0.0, 0.0, 0.75); }                 // smooth glass
    case 2u: { return Skin(vec2f(0.0, 1.15), vec2f(3.0, fh - 0.45), 3.0, 0.3, 0.9, 0.04, 1.0, 0.0, 0.0); }                   // bands
    case 3u: { return Skin(vec2f(0.3, 0.0), vec2f(1.35, fh), 1.35, 0.5, 0.9, 0.0, 0.0, 0.0, 0.0); }                         // fins
    case 4u: { return Skin(vec2f(0.55, 0.95), vec2f(2.15, fh - 0.6), 2.7, 0.25, 0.7, 0.0, 0.0, 0.0, 0.0); }                 // punched
    case 5u: { return Skin(vec2f(0.3, 0.75), vec2f(3.0, fh - 0.3), 3.3, 1.1, 0.5, 0.0, 0.0, 0.0, 0.0); }                    // deep grid
    case 6u: { return Skin(vec2f(0.12, 0.15), vec2f(4.1, fh - 0.28), 4.2, 0.9, 0.8, 0.06, 2.0, 1.05, 0.0); }                // balconies
    case 7u: { return Skin(vec2f(0.03, 0.32), vec2f(1.47, fh), 1.5, 0.35, 1.0, 0.0, 0.0, 0.0, 0.0); }                       // ledges
    case 8u: { return Skin(vec2f(1.0, 0.0), vec2f(3.0, fh), 3.8, 0.4, 0.8, 0.0, 1.0, 0.0, 0.0); }                           // piers
    default: { return Skin(vec2f(0.03, 0.04), vec2f(1.47, fh - 0.02), 1.5, 0.04, 1.0, 0.0, 0.0, 0.0, 0.75); }                // smooth glass with pale panels
  }
}
fn glassTint(k: u32) -> vec3f { var t = array<u32, 10>(0x5d6f7eu, 0x3a648cu, 0x25476fu, 0x356755u, 0x36575du, 0x525c64u, 0x584b41u, 0x2b3238u, 0x8c9ca6u, 0x7299b6u); return hex(t[min(k, 9u)]); }
/** What the glass shows besides its tint: a spandrel at each floor, and pale panels where there are any. p is the place in the cell, near is 0 where cells are too small to tell apart. */
fn skinGlass(k: u32, glass: vec3f, p: vec2f, id: vec2f, seed: f32, w: f32, near: f32) -> vec3f {
  var c = glass;
  if (k == 1u || k == 9u || k == 7u) { c *= mix(0.95, mix(0.8, 1.0, clamp((p.y - 0.85) / max(w, 0.02) + 0.5, 0.0, 1.0)), near); }
  if (k == 8u) { c = mix(c * 0.8, mix(vec3f(0.035), c, clamp((p.y - 1.0) / max(w, 0.02) + 0.5, 0.0, 1.0)), near); }
  if (k == 9u) { let run = floor(id.x / 3.0); let on = step(0.8, hash(vec2f(run + seed * 131.0, id.y + seed * 71.0))) * step(p.y, 1.5); c = mix(c, vec3f(0.62, 0.66, 0.68), mix(0.09, on, near)); }
  return c;
}
`;
