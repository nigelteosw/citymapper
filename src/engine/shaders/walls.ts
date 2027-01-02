/** Walls: ten facades with real windows, lit from within after dark. */
import { FACADES } from '../facades.ts';
import { advertWGSL } from '../../decor/adverts.ts';

export const WALLS = /* wgsl */`/** Box-filtered stripe: coverage of [a,b] within a unit cell, for filter width w. */
fn band(x: f32, a: f32, b: f32, w: f32) -> f32 {
  let f = fract(x); let hw = max(w, 1e-4) * 0.5;
  let c = clamp((min(f + hw, b) - max(f - hw, a)) / (2.0 * hw), 0.0, 1.0);
  return mix(c, b - a, smoothstep(0.35, 0.9, w));
}

const SEA = vec3f(0.061, 0.207, 0.284); const POND = vec3f(0.075, 0.245, 0.205);
struct Surf { col: vec3f, glow: vec3f, gloss: f32, shade: f32, bump: f32 }
${advertWGSL()}
/** Coverage of the box lo..hi at p, softened by the pixel footprint w. */
fn inbox(p: vec2f, lo: vec2f, hi: vec2f, w: vec2f) -> f32 {
  let q = clamp((min(p - lo, hi - p)) / max(w, vec2f(1e-3)) + 0.5, vec2f(0.0), vec2f(1.0)); return q.x * q.y;
}
struct Hole { open: f32, back: f32, sun: f32, q: vec2f }
/** An opening lo..hi (metres within a cell of size c) sunk d metres into the wall. ray and sun are offsets per metre of depth. */
fn hole(p: vec2f, c: vec2f, lo: vec2f, hi: vec2f, d: f32, ray: vec2f, sun: vec2f, w: vec2f) -> Hole {
  var h: Hole;
  h.open = band(p.x / c.x, lo.x / c.x, hi.x / c.x, w.x / c.x) * band(p.y / c.y, lo.y / c.y, hi.y / c.y, w.y / c.y);
  h.q = fract(p / c) * c + ray * d;
  let keep = 1.0 - smoothstep(0.12, 0.4, max(w.x / c.x, w.y / c.y));      // too small to resolve: average it
  let size = max(hi - lo, vec2f(0.01));
  let vis = clamp(1.0 - abs(ray * d) / size, vec2f(0.0), vec2f(1.0)); let lit = clamp(1.0 - abs(sun * d) / size, vec2f(0.0), vec2f(1.0));
  h.back = mix(vis.x * vis.y, inbox(h.q, lo, hi, w), keep);
  h.sun = mix(lit.x * lit.y, inbox(h.q + sun * d, lo, hi, w + 0.03), keep);
  return h;
}
${FACADES}
fn facade(v: V, b: Building, fw: vec2f) -> Surf {
  let kind = (b.wall >> 24u) & 15u; let rnd = hash(vec2f(f32(v.id % 4096u), f32(v.id / 4096u))); let rn2 = fract(rnd * 57.31);
  let H = f32(b.size & 0xffffu) * 0.1; let n = f32(max((b.size >> 16u) & 255u, 1u)); let year = b.extra & 0xffffu;
  let base = (f32(b.extra >> 16u) - 600.0) * 0.1; let y = max(v.uv.y - base, 0.0);
  var s: Surf; s.shade = 1.0;
  let tagged = (b.wall & 0x40000000u) != 0u;
  s.col = select(kindColour(kind, rnd), rgb(b.wall), tagged);
  if (NIGHT && scene.mode == 0u && v.id != 0u) { let at = placed(v.rel); if (byBay(at)) { s.glow = washed(at, y, H, fract(rnd * 17.77), select(0.3, 1.0, kind == 3u && H > 45.0)) * scene.night; } }
  let plain = v.id == 0u || kind == 13u || (b.wall >> 31u) == 1u || kind == 10u || kind == 9u || y > H - 0.35;
  if (plain && kind == 1u && v.id != 0u && !tagged && y < H + 0.1) {
    s.col = mix(s.col, hdb(rnd), 0.8);
  }
  if (plain) { s.col *= mix(0.72, 1.0, smoothstep(0.0, 9.0, y)); return s; }
  let fh = H / n; let floor_ = floor(y / fh); let L = v.len;
  let e = vec2f(-v.normal.y, v.normal.x);
  let dn = max(-dot(v.rel, v.normal), 1e-3); let ray = clamp(vec2f(dot(v.rel.xy, e), v.rel.z) / dn, vec2f(-6.0), vec2f(6.0));
  let sn = max(dot(scene.sun.xyz, v.normal), 0.02); let sun = clamp(vec2f(dot(scene.sun.xy, e), scene.sun.z) / sn, vec2f(-8.0), vec2f(8.0));
  if (((b.size >> 24u) & 15u) == 10u) { return shophouse(vec2f(v.uv.x, y), L, H, n, rnd, ray, sun, fw); }
  let masonry = kind == 3u && ((b.wall >> 29u) & 1u) == 1u; let skin = (b.size >> 24u) & 15u; let tower = kind == 3u && H > 45.0 && !masonry && skin == 0u; let flats = kind == 1u || (kind == 0u && H > 14.0);
  let ground = floor_ < 1.0; let edge = select(1.0, 0.0, L < 1.2);

  var bay = 3.0; var lo = vec2f(0.7, 0.95); var hi = vec2f(2.3, fh - 0.45); var d = 0.18;
  var glass = hex(0x4c5f6du); var gloss = 0.45; var frame = 0.05; var split = 1.0; var solid = 0.0;   // solid: part of the opening behind a parapet
  var paint = s.col;
  if (kind == 1u) {
    // HDB: painted accents, long common corridors on older slab blocks, window walls elsewhere
    let accent = hdb(rnd);
    if (!tagged) {   // white walls with painted trim: roofline, a band every eight floors or so, some recessed bays
      paint = mix(paint, hex(0xf3f2eeu), 0.6);
      if (n > 9.0 && floor_ < floor(n * 0.4)) { paint = mix(paint, hex(0xb9bbbdu), 0.3 * step(0.5, rn2)); }
      if (L > 2.0 && L < 5.0 && rn2 > 0.35) { paint = mix(paint, accent, 0.6); }
      else if (L > 14.0 && rn2 > 0.3 && fract(floor(v.uv.x / (L / max(round(L / 3.4), 1.0))) * 0.2 + rnd * 5.0) < 0.19) { paint = mix(paint, mix(accent, hdb(fract(rnd * 31.7)), step(0.75, rn2)), 0.5); }      // a painted bay in every five or so
    }
    bay = 3.4; lo.x = 0.55; hi.x = 2.85; hi.y = fh - 0.5;
    if (L > 34.0 && year > 0u && year < 1992u && v.normal.x + v.normal.y * 0.7 > 0.0) { bay = 7.2; lo = vec2f(0.18, 1.05); hi = vec2f(7.02, fh - 0.3); d = 1.4; glass = mix(paint, hex(0x6a6e70u), 0.45); gloss = 0.0; frame = 0.0; }
  } else if (flats) {
    // condominiums: balconies alternate with windows
    if (!tagged) { paint = mix(hex(CONDO[u32(rnd * 7.99)]), hdb(rn2), 0.55 * step(0.8, fract(floor(v.uv.x / 8.4) * 0.38 + rnd)) * step(0.45, rn2)); s.col = paint; }
    bay = 4.2; let k = floor(v.uv.x / (L / max(round(L / bay), 1.0)));
    if (fract((k + floor(rnd * 3.0)) / 3.0) < 0.3) { lo = vec2f(0.15, 0.2); hi = vec2f(4.05, fh - 0.25); d = 1.3; solid = 1.05; frame = 0.07; split = 2.0; }
    else { lo.x = 0.7; hi.x = 3.5; lo.y = 0.7; split = 2.0; }
  } else if (tower) { bay = 1.5; lo = vec2f(0.05, 0.75); hi = vec2f(1.45, fh - 0.06); d = 0.07; frame = 0.0; gloss = 1.0; glass = mix(hex(0x54758cu), hex(0x64827eu), rnd); split = 0.0; }
  else if (masonry && H > 20.0) { bay = 3.0; lo = vec2f(0.75, 1.0); hi = vec2f(2.25, fh - 0.75); split = 0.0; gloss = 0.6; }
  else if (kind == 3u) { bay = select(3.6, 7.5, rn2 > 0.5); lo = vec2f(0.25, 1.0); hi = vec2f(bay - 0.25, fh - 0.5); split = 2.0; gloss = 0.6; }
  else if (kind == 4u) { bay = 6.0; lo = vec2f(0.3, 1.5); hi = vec2f(5.7, fh - 0.6); split = 3.0; }
  else if (kind == 8u) { bay = 8.0; lo = vec2f(0.2, 1.1); hi = vec2f(7.8, fh - 0.35); d = 5.0; glass = hex(0x3a3c3fu); gloss = 0.0; frame = 0.0; split = 0.0; }
  else if (kind == 11u) { bay = 4.0; lo = vec2f(0.25, 0.1); hi = vec2f(3.75, fh - 0.3); d = 2.5; glass = hex(0x55504au); gloss = 0.0; frame = 0.0; split = 0.0; }
  else if (kind == 2u || kind == 12u) { bay = 3.2; lo = vec2f(0.75, 0.85); hi = vec2f(2.45, fh - 0.5); split = 1.0; }
  var shop = false;
  if (ground) {
    if (kind == 1u && fh > 2.0) { bay = 6.6; lo = vec2f(0.45, -0.1); hi = vec2f(6.15, fh - 0.4); d = 4.5; glass = hex(0x8d877du); gloss = 0.0; frame = 0.0; split = 0.0; solid = 0.0; }   // void deck
    else if (kind == 3u || (kind == 5u && H > 12.0)) { shop = true; bay = 5.0; lo = vec2f(0.2, 0.25); hi = vec2f(4.8, fh - 0.75); d = 0.35; glass = hex(0x53626au); gloss = 0.7; frame = 0.05; split = 2.0; solid = 0.0; }
  }
  var seam = select(0.0, 0.6, tower);
  if (skin != 0u) {
    let at = select(skin - 1u, 9u, ground) * 3u; let u = scene.skins[at]; let w = scene.skins[at + 1u]; let z = scene.skins[at + 2u];
    lo = u.xy; hi = vec2f(u.z, fh - u.w); bay = w.x; d = w.y; gloss = w.z; frame = w.w; split = z.x; solid = z.y; seam = z.z; glass = scene.tints[b.size >> 28u].rgb; shop = false;
  }
  hi.y = max(hi.y, lo.y + 0.4);
  let c = vec2f(L / max(round(L / bay), 1.0), fh); let k = c.x / bay; lo.x *= k; hi.x *= k;
  let p = vec2f(v.uv.x, y); let near = 1.0 - smoothstep(0.12, 0.4, max(fw.x / c.x, fw.y / c.y));
  let h = hole(p, c, lo, hi, d, ray, sun, fw);
  let id = floor(p / c); let r3 = hash(id + vec2f(rnd * 311.0, rnd * 97.0));
  // what is seen at the back of the opening
  var inner = glass * mix(1.0, 0.75 + 0.5 * r3, near); var g = gloss;
  if (skin != 0u) { inner = skinGlass(skin, inner, fract(p / c) * c, id, rnd, fw.y, near); }
  if (gloss > 0.0 && !tower && !shop && (skin == 0u || skin == 6u)) { inner = mix(inner, hex(0xb9b2a6u), step(0.72, fract(r3 * 7.7)) * 0.55); }        // curtains
  if (near > 0.0 && gloss == 0.0 && kind == 1u && !ground) {                                                                      // front doors along a corridor
    let u = fract(p.x / (c.x * 0.5)) * c.x * 0.5 + ray.x * d; let door = inbox(vec2f(u, h.q.y), vec2f(0.7, 0.0), vec2f(1.65, 2.1), fw); let win = inbox(vec2f(u, h.q.y), vec2f(2.1, 1.0), vec2f(3.2, 2.0), fw);
    inner = mix(mix(inner, hex(0x6b5646u), door * near), hex(0x4c5f6du), win * near);
    inner *= mix(0.62, 1.05, clamp(1.0 - (h.q.y - 1.05) / max(fh - 1.4, 0.5), 0.0, 1.0)); inner = mix(inner, hex(0x3f6b4cu), inbox(vec2f(u, h.q.y), vec2f(1.72, 0.9), vec2f(2.02, 1.35), fw) * near * step(0.6, fract(r3 * 5.3)));       // the ceiling in shade, and a plant by some doors
  }
  if (frame > 0.0 && near > 0.0) {
    var bars = 1.0 - inbox(h.q, lo + frame, hi - frame, fw);
    if (split > 0.0) { let sw = (hi.x - lo.x) / (split + 1.0); let m = abs(fract((h.q.x - lo.x) / sw + 0.5) - 0.5) * sw; bars = max(bars, 1.0 - clamp((m - frame * 0.5) / max(fw.x, 1e-3) + 0.5, 0.0, 1.0)); }
    inner = mix(inner, select(hex(0xd9d9d5u), hex(0x45494cu), rn2 > 0.55 || shop), bars * near); g *= 1.0 - bars * near;
  }
  if (shop && near > 0.0 && fract(r3 * 3.7) < mix(0.16, 0.45, scene.night)) {                                                        // a roller shutter let down
    let slats = 0.84 + 0.16 * mix(1.0, smoothstep(0.1, 0.5, abs(fract(h.q.y / 0.11) - 0.5) * 2.0), 1.0 - smoothstep(0.03, 0.09, fw.y)); inner = mix(inner, hex(0xa9aeb0u) * slats, near); g *= 1.0 - near;
  }
  if (ground && kind == 1u && d > 4.0) {   // void deck: pale walls, with pillars standing inside
    let u = abs(fract(h.q.x / 3.3) - 0.5) * 3.3; inner = mix(paint * 0.8, paint * 0.5, clamp((u - 0.35) / max(fw.x * 2.0, 0.02), 0.0, 1.0) * near);
  }
  let reveal = paint * 0.62;
  let m = h.open * edge;
  s.col = mix(paint, mix(reveal, inner, h.back), m);
  s.gloss = m * h.back * g;
  s.shade = mix(1.0, h.sun, m);
  s.bump = m * clamp(d * 0.35, 0.0, 0.45);                                  // deeper openings get less sky light
  if (solid > 0.0) {                                                         // glass balustrade in the wall plane
    let q = fract(p / c) * c; let bal = inbox(q, vec2f(lo.x, 0.0), vec2f(hi.x, solid), fw) * edge * near;
    let rail = inbox(q, vec2f(lo.x, solid - 0.07), vec2f(hi.x, solid), fw) * edge * near;
    s.col = mix(mix(s.col, hex(0x9fb4b8u), bal * 0.45), hex(0x6d7173u), rail); s.gloss = mix(s.gloss, 0.5, bal); s.shade = mix(s.shade, 1.0, bal * 0.5);
  }
  // slab lines, sills and signboards on the wall itself
  let q = fract(p / c) * c; let wall = (1.0 - m) * near;
  if (kind == 1u || flats) { s.col *= 1.0 - 0.13 * wall * inbox(q, vec2f(-1.0, 0.0), vec2f(99.0, 0.12), fw); }
  else if (seam > 0.0) { s.col = mix(s.col, inner * 0.8, seam * (1.0 - m)); s.gloss = max(s.gloss, 0.75 * seam * (1.0 - m)); }
  else if (kind == 4u) { s.col *= 1.0 - 0.1 * wall * (1.0 - smoothstep(0.02, 0.05 + fw.x, abs(fract(p.x / 0.6) - 0.5) * 0.6)); }
  if (kind == 1u && !tagged) {
    let trim = max(smoothstep(H - 1.5, H - 1.4, y), select(0.0, inbox(q, vec2f(-1.0, 0.0), vec2f(99.0, 0.42), fw), n > 9.0 && floor_ == floor(n * 0.4)));
    s.col = mix(s.col, hdb(rnd), 0.8 * trim * (1.0 - m));
  }
  if (d < 0.3 && !tower && !shop && (skin == 0u || skin == 4u)) { s.col = mix(s.col, paint * 1.12, near * edge * inbox(q, vec2f(lo.x - 0.12, lo.y - 0.12), vec2f(hi.x + 0.12, lo.y), fw)); }
  if (shop) { var sg = array<u32, 5>(0x9c4a3cu, 0x3f5f7au, 0xc79a4au, 0x4d6b57u, 0x5a5560u); s.col = mix(s.col, hex(sg[u32(r3 * 4.99)]), 0.75 * near * edge * inbox(q, vec2f(lo.x, hi.y + 0.08), vec2f(hi.x, hi.y + 0.62), fw)); }
  if (near > 0.0) { s.col *= 1.0 - 0.07 * near * noise(vec2f(p.x * 0.9, p.y * 0.12) + rnd * 50.0) * (1.0 - s.gloss); }   // weathering
  let lit = step(0.62, r3);
  let on = select(1.0, 0.0, kind == 11u) * select(1.0, 0.55, d > 1.0);
  if (NIGHT && scene.night > 0.0) {
    // windows too small to draw leave one average light: less of it for walls that are nearly all glass, and on tall ones broken into storeys and runs (rooms() in bay.ts), so they are not one block
    let open = (hi.x - lo.x) * (hi.y - lo.y) / (c.x * c.y); var one = 1.0; var many = 1.0;
    if (H > 45.0) {
      let bayside = byBay(placed(v.rel)); let tone = select(1.0, 0.68, bayside && ((b.wall >> 28u) & 1u) == 1u);
      if (bayside) { one = rooms(id.x, floor_, c, rnd, fw, vec3f(0.45, 1.35, 0.55)) * tone; many = one; }
      if (open > 0.6) { many = rooms(id.x, floor_, c, rnd, fw, vec3f(0.29, 2.67, 0.3)) / 0.924 * tone; }   // 0.924: what rooms() averages beyond its runs
    }
    s.glow += mix(hex(0xffd29au), hex(0xe8f0ffu), f32((b.wall >> 28u) & 1u)) * m * h.back * mix(mix(0.38, 0.15, smoothstep(0.6, 0.9, open)) * many, select(lit, 1.0, d > 1.0 || shop) * one, near) * scene.night * 0.75 * on;
  }
  s.col *= mix(0.78, 1.0, smoothstep(0.0, 7.0, y));
  return s;
}

@fragment fn fsWall(w: WallV) -> @location(0) vec4f {
  let v = wallIn(w);
  let b = buildings[v.id]; let fw = fwidth(v.uv);
  var s = facade(v, b, fw);
  if (scene.mode != 0u && v.id != 0u && ((b.wall >> 24u) & 15u) != 13u) { s.col = themed(b, s.col) * (0.7 + 0.3 * dot(s.col, vec3f(0.4))); s.gloss = 0.0; }
  if (scene.mode == 0u) { s.col = zoned(s.col, v.rel, -2.5 * v.normal.xy, 0.4, true); }
  if (v.id >= scene.selected && v.id < scene.selectedEnd) { s.col = mix(s.col, hex(0xff7a1au), 0.65); }
  let sun = sunlight(v.rel, v.normal) * s.shade;
  var c = s.col * (ambient(v.normal) * (1.0 - s.bump) + scene.sunCol.rgb * sun);
  let dir = normalize(v.rel); let r = reflect(dir, v.normal);
  let fres = 0.12 + 0.88 * pow(1.0 - abs(dot(dir, v.normal)), 4.0);
  c = mix(c, sky(vec3f(r.xy, abs(r.z))), s.gloss * fres * 0.8);
  return finish(c + s.glow, v.rel);
}

`;
