/**
 * Facades of towers. The number of each matches buildings/kit/tower.py; 0 leaves the look to the kind of building.
 * A cell is one bay wide and one storey high. The opening in it is glass, sunk some metres; the rest is wall.
 * The tables sit at the end of the scene's uniforms: as constants in the shader they slow every wall down.
 */
//        left, sill, right, head (metres below the next floor), bay, sunk, gloss, frame, split, solid parapet, how far the wall between openings takes the colour of the glass, -
const SKINS = [
  [0.03, 0.04, 1.47, 0.02, 1.5, 0.04, 1.0, 0.0, 0.0, 0.0, 0.75, 0],      // 1 smooth glass
  [0.0, 1.15, 3.0, 0.45, 3.0, 0.3, 0.9, 0.04, 1.0, 0.0, 0.0, 0],         // 2 bands
  [0.3, 0.0, 1.35, 0.0, 1.35, 0.5, 0.9, 0.0, 0.0, 0.0, 0.0, 0],          // 3 fins
  [0.55, 0.95, 2.15, 0.6, 2.7, 0.25, 0.7, 0.0, 0.0, 0.0, 0.0, 0],        // 4 punched
  [0.3, 0.75, 3.0, 0.3, 3.3, 1.1, 0.5, 0.0, 0.0, 0.0, 0.0, 0],           // 5 deep grid
  [0.12, 0.15, 4.1, 0.28, 4.2, 0.9, 0.8, 0.06, 2.0, 1.05, 0.0, 0],       // 6 balconies
  [0.03, 0.32, 1.47, 0.0, 1.5, 0.35, 1.0, 0.0, 0.0, 0.0, 0.0, 0],        // 7 ledges
  [1.0, 0.0, 3.0, 0.0, 3.8, 0.4, 0.8, 0.0, 1.0, 0.0, 0.0, 0],            // 8 piers
  [0.03, 0.04, 1.47, 0.02, 1.5, 0.04, 1.0, 0.0, 0.0, 0.0, 0.75, 0],      // 9 smooth glass with pale panels
  [0.12, 0.1, 2.88, 0.35, 3.0, 0.5, 0.9, 0.0, 0.0, 0.0, 0.0, 0],         // the lobby of any of them
];
const TINTS = [0x5d6f7e, 0x3a648c, 0x25476f, 0x356755, 0x36575d, 0x525c64, 0x584b41, 0x2b3238, 0x8c9ca6, 0x7299b6];
export const SKIN_BYTES = (SKINS.length * 3 + TINTS.length) * 16;
export const SKIN_FIELDS = `skins: array<vec4f, ${SKINS.length * 3}>, tints: array<vec4f, ${TINTS.length}>,`;
/** What the shader's hex() makes of the tints, so they arrive ready to use. */
const linear = (c: number) => [16, 8, 0].map((s) => ((c >>> s & 255) / 255) ** 2.2);
export const skinTable = () => new Float32Array([...SKINS.flat(), ...TINTS.flatMap((t) => [...linear(t), 0])]);

export const FACADES = /* wgsl */`
/** What the glass shows besides its tint: a spandrel at each floor, and pale panels where there are any. p is the place in the cell, near is 0 where cells are too small to tell apart. */
fn skinGlass(k: u32, glass: vec3f, p: vec2f, id: vec2f, seed: f32, w: f32, near: f32) -> vec3f {
  var c = glass;
  if (k == 1u || k == 9u || k == 7u) { c *= mix(0.95, mix(0.8, 1.0, clamp((p.y - 0.85) / max(w, 0.02) + 0.5, 0.0, 1.0)), near); }
  if (k == 8u) { c = mix(c * 0.8, mix(vec3f(0.035), c, clamp((p.y - 1.0) / max(w, 0.02) + 0.5, 0.0, 1.0)), near); }
  if (k == 9u) { let run = floor(id.x / 3.0); let on = step(0.8, hash(vec2f(run + seed * 131.0, id.y + seed * 71.0))) * step(p.y, 1.5); c = mix(c, vec3f(0.62, 0.66, 0.68), mix(0.09, on, near)); }
  return c;
}
`;
