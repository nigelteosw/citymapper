/**
 * Facades of towers. The number of each matches buildings/kit/tower.py; 0 leaves the look to the kind of building.
 * A cell is one bay wide and one storey high. The opening in it is glass, sunk some metres; the rest is wall.
 * 10 is a shophouse, which has a pattern of its own below, lot by lot.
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
const linear = (c: number) => [16, 8, 0].map((s) => ((c >>> s & 255) / 255) ** 2);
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

// Paint as it is seen on Singapore's streets: shophouse rows, HDB trim and the walls of condominiums. Typical, not surveyed house by house.
const LOTS = array<u32, 14>(0xf3ead6u, 0xefd9a8u, 0xe8b9a0u, 0xb9d3c4u, 0xa9c8d6u, 0xf0e2b6u, 0xdc9c86u, 0xcfd9c2u, 0xe9e6dfu, 0x8fb6b0u, 0xd9c3dau, 0xf1c6b4u, 0x7fa3bdu, 0xd8b46au);
const TRIM = array<u32, 16>(0xb8694au, 0x3f78b0u, 0xd0a24eu, 0x6f9a86u, 0x4f9aa3u, 0x8d8a86u, 0xc0503fu, 0x2f8f8au, 0xe08a3cu, 0x7a5f9au, 0x5f8f4au, 0xd9738au, 0x3f5f8fu, 0xa8743fu, 0x55a0c8u, 0xc9a93au);
const CONDO = array<u32, 8>(0xece8deu, 0xe3ddd0u, 0xd6d3ccu, 0xf1eee8u, 0xcdbfa9u, 0xbcc3c5u, 0xe6d9c3u, 0xc8ccc4u);
fn hdb(r: f32) -> vec3f { return hex(TRIM[u32(r * 15.99)]); }
const LEAVES = array<u32, 8>(0x2f5d50u, 0x3a5f8au, 0x6e3b2cu, 0x8a5a36u, 0x4c7a6au, 0xe7e2d4u, 0x274a44u, 0xa1452fu);
const FASCIA = array<u32, 6>(0x9c4a3cu, 0x24495fu, 0xc79a4au, 0x3f6a53u, 0x5a4a5cu, 0xe5dcc6u);
/** One shophouse lot after another along a wall: a five-foot way open between its piers, with a shopfront or a roller shutter at the back of it, and timber shutters under fanlights upstairs. */
fn shophouse(uv: vec2f, L: f32, H: f32, n: f32, rnd: f32, ray: vec2f, sun: vec2f, fw: vec2f) -> Surf {
  var s: Surf; s.shade = 1.0; let wide = L / max(round(L / 5.6), 1.0); let fh = H / n; let lot = floor(uv.x / wide); let r = hash(vec2f(lot + rnd * 211.0, rnd * 77.0)); let r2 = fract(r * 41.7); let r3 = fract(r * 97.3);
  let paint = hex(LOTS[u32(r * 13.99)]); let leaf = hex(LEAVES[u32(r2 * 7.99)]); let floor_ = floor(uv.y / fh); let q = vec2f(fract(uv.x / wide) * wide, fract(uv.y / fh) * fh); let near = 1.0 - smoothstep(0.1, 0.35, max(fw.x / wide, fw.y / fh));
  let trim = mix(paint * 1.14, vec3f(0.86, 0.84, 0.78), 0.55); s.col = paint;
  if (L < 3.6) { s.col *= 1.0 - 0.1 * near * noise(uv * vec2f(0.9, 0.15) + rnd * 50.0); return s; }
  if (floor_ < 1.0) {
    let lo = vec2f(0.3, -0.1); let hi = vec2f(wide - 0.3, fh - 0.62); let d = 2.3; let h = hole(vec2f(uv.x, uv.y), vec2f(wide, fh), lo, hi, d, ray, sun, fw);
    var back = mix(hex(0xd9d2c2u), paint, 0.35); let door = inbox(h.q, vec2f(0.55, 0.0), vec2f(wide - 0.55, fh - 1.0), fw); var glow = 0.0;
    if (r3 < 0.38 || (NIGHT && r3 < 0.62 * scene.night)) {                       // let down for the day: slats of a roller shutter, with the box it rolls into
      let slats = 0.86 + 0.14 * mix(1.0, smoothstep(0.1, 0.5, abs(fract(h.q.y / 0.11) - 0.5) * 2.0), near * (1.0 - smoothstep(0.03, 0.09, fw.y))); back = mix(back, mix(hex(0xa9aeb0u), leaf, step(0.55, r2) * 0.6) * slats, door); back = mix(back, hex(0x7c8183u), inbox(h.q, vec2f(0.5, fh - 1.0), vec2f(wide - 0.5, fh - 0.74), fw) * near);
    } else if (r3 < 0.82) {                                                    // open: a deep shop, things on shelves, a counter
      let shelf = step(0.45, hash(floor(h.q * vec2f(5.2, 2.9)) + vec2f(lot, rnd * 31.0))); let goods = hex(FASCIA[u32(hash(floor(h.q * vec2f(5.2, 2.9)) + lot) * 5.99)]); var in_ = mix(hex(0x4a4038u), goods * 0.7, shelf * near * 0.42 * step(0.25, fract(h.q.y * 2.9))); in_ = mix(in_, hex(0x8a6a4au), inbox(h.q, vec2f(0.9, 0.0), vec2f(wide * 0.6, 0.95), fw) * near);
      back = mix(back, in_, door); glow = door;
    } else {                                                                   // folding timber doors
      let panel = smoothstep(0.02, 0.05 + fw.x, abs(fract(h.q.x / 0.62) - 0.5) * 0.62 - 0.02); back = mix(back, leaf * mix(0.7, 1.0, mix(1.0, panel, near)), door);
    }
    back = mix(back, mix(back, hex(0x7fa08eu), 0.6), inbox(h.q, vec2f(-1.0, 0.0), vec2f(99.0, 0.5), fw) * near * (1.0 - door)) * 0.78;
    s.col = mix(paint, back, h.open * h.back); s.col = mix(s.col, paint * 0.55, h.open * (1.0 - h.back)); s.shade = mix(1.0, h.sun, h.open); s.bump = 0.34 * h.open;
    let board = inbox(q, vec2f(0.45, fh - 0.56), vec2f(wide - 0.45, fh - 0.08), fw) * near * step(0.25, r2); let mark = inbox(q, vec2f(1.0, fh - 0.42), vec2f(wide - 1.0 - r3, fh - 0.22), fw) * step(0.35, hash(vec2f(floor(q.x / 0.24), lot + rnd * 9.0))) * (1.0 - smoothstep(0.05, 0.16, fw.x));
    s.col = mix(s.col, mix(hex(FASCIA[u32(fract(r * 23.1) * 5.99)]), hex(0xf2ead8u), mark), board);
    if (NIGHT) { s.glow = hex(0xffd29au) * (glow * h.open * h.back * 0.8 + board * 0.25) * scene.night; }
  } else {
    let cell = vec2f((wide - 0.7) / 3.0, fh); let p = vec2f(clamp(q.x - 0.35, 0.0, wide - 0.701), q.y); let on = step(0.35, q.x) * step(q.x, wide - 0.35); let w = cell.x; let lo = vec2f(0.16, 0.35); let hi = vec2f(w - 0.16, max(fh - 1.05, 1.2)); let h = hole(p, cell, lo, hi, 0.14, ray, sun, fw); let id = floor(p.x / w); let pick = hash(vec2f(id + lot * 3.0, floor_ + rnd * 19.0));
    let mid = abs(h.q.x - w * 0.5); let slat = 0.72 + 0.28 * smoothstep(0.15, 0.6, abs(fract(h.q.y / 0.085) - 0.5) * 2.0); let fine = near * (1.0 - smoothstep(0.02, 0.07, fw.y)); var leafs = leaf * mix(0.86, slat, fine); leafs *= mix(1.0, smoothstep(0.0, 0.03 + fw.x, mid), near * 0.6);
    let open = step(0.72, pick); let pane = mix(hex(0x3c4a52u), hex(0xb9b2a6u), step(0.5, fract(pick * 13.0)) * 0.5); let inner = mix(leafs, pane, open * step(mid, w * 0.24)); let m = h.open * on; s.col = mix(paint, mix(paint * 0.6, inner, h.back), m); s.shade = mix(1.0, h.sun, m); s.gloss = 0.35 * open * m * h.back * step(mid, w * 0.24);
    // a half-round fanlight over each, and the moulding round it
    let f = vec2f(fract(p.x / w) * w - w * 0.5, q.y - hi.y - 0.05); let rr = length(f); let rad = w * 0.5 - 0.16; let fan = clamp((rad - rr) / max(fw.x, 1e-3) + 0.5, 0.0, 1.0) * step(0.0, f.y) * on * near; let spoke = smoothstep(0.02, 0.05, abs(fract(atan2(f.y, f.x) / 0.628) - 0.5) * 0.628 * rr); s.col = mix(s.col, mix(trim, pane, spoke), fan);
    s.col = mix(s.col, trim, clamp(1.0 - abs(rr - rad - 0.05) / max(0.05, fw.x), 0.0, 1.0) * step(0.0, f.y) * on * near * 0.8);
    if (NIGHT) { s.glow = hex(0xffd29au) * m * h.back * open * step(0.5, fract(pick * 7.0)) * 0.6 * scene.night; }
  }
  let pier = 1.0 - inbox(q, vec2f(0.24, -9.0), vec2f(wide - 0.24, 99.0), fw); s.col = mix(s.col, trim, pier * near * 0.85);                      // party walls, cornices and the parapet
  s.col = mix(s.col, trim, near * 0.9 * max(inbox(q, vec2f(-1.0, 0.0), vec2f(99.0, 0.16), fw) * step(1.0, floor_), inbox(vec2f(q.x, uv.y), vec2f(-1.0, H - 0.3), vec2f(99.0, H - 0.08), fw)));
  s.col *= (1.0 - 0.1 * near * noise(uv * vec2f(0.9, 0.15) + rnd * 50.0)) * mix(0.84, 1.0, smoothstep(0.0, 5.0, uv.y)); return s;
}
`;
