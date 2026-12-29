/**
 * Marina Bay after dark: landmarks lit in their own colours, tower tops, and the skyline mirrored in the water. Colours follow night photos; the real ones change
 * from night to night. Which tower has which colour is made up. Landmarks are known by the colours pipeline/models gives their parts, so change both together.
 */
const palette = [[1.0, .82, .55], [.62, .78, 1.0], [.95, .95, 1.0], [.55, .35, 1.0], [.3, .85, .8], [1.0, .62, .25], [.95, .35, .7]] as const;
/** What the water mirrors: metres east and north of (30000, 30000), height, half width, palette entry. */
const MIRRORED: [number, number, number, number, number][] = [
  [990, -543, 200, 38, 0], [1046, -442, 200, 38, 0], [1078, -344, 200, 34, 0], [886, -168, 60, 42, 6], [853, -394, 28, 150, 2], [699, -470, 16, 18, 0],
  [1317, 202, 165, 60, 3], [433, 198, 36, 50, 5], [473, 291, 36, 50, 5], [1488, -338, 38, 60, 0], [1640, -412, 58, 45, 0], [1420, -610, 48, 55, 3],
  [197, -150, 30, 50, 5], [299, -198, 14, 45, 0], [-28, -315, 283, 24, 2], [-120, -233, 280, 24, 0], [-46, -500, 280, 26, 1], [71, -481, 242, 28, 4],
  [93, -673, 245, 26, 2], [177, -699, 245, 24, 1], [325, -819, 245, 28, 4], [283, -885, 245, 28, 1], [393, -872, 245, 24, 2], [433, -876, 245, 22, 0],
  [161, -688, 240, 24, 5], [7, -948, 230, 28, 1], [236, 632, 226, 24, 0], [1003, 558, 223, 28, 1], [-132, -400, 280, 26, 4], [656, 170, 22, 40, 5],
];
const n = (v: number) => v.toFixed(4);

/** Needs `view`, `scene`, hash(), noise() and noise3(). */
export const BAY = /* wgsl */`
const GLOWS = array<vec3f, ${palette.length}>(${palette.map((c) => `vec3f(${c.map(n).join(', ')})`).join(', ')});
const MIRRORED = array<vec4f, ${MIRRORED.length}>(${MIRRORED.map((m) => `vec4f(${m.slice(0, 4).map((v) => n(v)).join(', ')})`).join(', ')});
const MIRROR_HUE = array<u32, ${MIRRORED.length}>(${MIRRORED.map((m) => m[4] + 'u').join(', ')});
/** Metres from (30000, 30000), as v.uv has it for roofs and ground. */
fn placed(rel: vec3f) -> vec2f { return rel.xy + view.camFrac.xy + (view.camFloor.xy - 30000.0); }
fn byBay(p: vec2f) -> bool { return scene.night > 0.0 && p.x > -900.0 && p.x < 2100.0 && p.y > -1500.0 && p.y < 1000.0; }
/** 1 well inside the box, easing to 0 at its edges, so the water shows no line there. */
fn bayWeight(p: vec2f) -> f32 { return smoothstep(0.0, 350.0, min(min(p.x + 900.0, 2100.0 - p.x), min(p.y + 1500.0, 1000.0 - p.y))); }
/** How lit this part of a tower is: whole floors dark, and runs of a few bays on or off. Each step eases to its average before it is about two pixels. */
fn rooms(x: f32, floor_: f32, cell: vec2f, rnd: f32, fw: vec2f) -> f32 {
  let px = cell.y / max(fw.y, 1e-4); let seed = floor(rnd * 289.0);
  let dark = mix(0.84, select(1.0, 0.12, hash(vec2f(floor_, seed)) < 0.18), smoothstep(1.5, 3.0, px));
  let run = floor(x / (cell.x * 4.0) + hash(vec2f(seed, floor_ + 41.0)) * 4.0);
  let patch_ = mix(0.95, select(0.45, 1.35, hash(vec2f(run + seed * 7.0, floor(floor_ * 0.5))) > 0.45), smoothstep(1.5, 3.0, min(px, cell.x * 4.0 / max(fw.x, 1e-4))));
  let block = mix(1.0, 0.6 + 0.8 * hash(vec2f(seed + 17.0, floor(floor_ / 7.0))), smoothstep(1.5, 3.0, px * 7.0));
  return dark * patch_ * block * 1.1;
}

/** Light on a modelled landmark. up: height above its foot (m). */
fn landmark(part: u32, p: vec2f, up: f32, n: vec3f) -> vec3f {
  switch part {
    case 0xe8e5dfu: { return mix(vec3f(0.95, 0.30, 0.95), vec3f(0.30, 0.30, 1.10), smoothstep(8.0, 55.0, up + 14.0 * n.x)) * (0.5 + 0.35 * abs(n.z)); }     // ArtScience Museum
    case 0xd9dbdau: { return vec3f(0.34, 0.32, 0.85) * (0.75 - 0.35 * n.z); }                                                                              // the Sands: hull, rim, pool, garden terrace, tower ends, ledges, atrium
    case 0xe9eae8u: { return vec3f(1.0, 0.92, 0.78) * 0.9; }
    case 0x57bcd8u: { return vec3f(0.06, 0.55, 0.75); }
    case 0xc6beb0u: { return vec3f(0.34, 0.24, 0.13); }
    case 0xdfe1e0u: { return vec3f(0.40, 0.34, 0.80) * mix(0.75, 0.35, clamp(up / 190.0, 0.0, 1.0)); }
    case 0xdad9d3u: { return vec3f(0.30, 0.22, 0.13); }
    case 0x4b5d68u: { return vec3f(0.65, 0.48, 0.28); }
    case 0x3f5a59u: { return vec3f(1.0, 0.68, 0.30) * 0.82; }                                                                                               // Esplanade: glass, sunshades, ring and legs, lobby
    case 0xb9b5a4u: { return vec3f(0.42, 0.29, 0.12) * (0.3 + 0.45 * n.z) * (0.55 + 0.9 * noise(p * 0.11)); }
    case 0xe9e8e2u: { return vec3f(0.42, 0.36, 0.28); }
    case 0x4a5f66u: { return vec3f(1.0, 0.72, 0.38) * 0.8; }
    case 0xe9ebecu: { return mix(vec3f(0.95, 0.12, 0.45), vec3f(0.22, 0.28, 1.15), smoothstep(15.0, 150.0, up)) * 0.85; }                                      // the Flyer: wheel, capsules
    case 0x5b6a75u: { return vec3f(0.35, 0.45, 0.95); }
    case 0x587f8au, 0x4b727eu: { return mix(vec3f(0.62, 0.52, 0.26), vec3f(0.22, 0.42, 0.24), noise(p * 0.05)) * mix(0.75, 0.35, smoothstep(5.0, 45.0, up)); }     // the conservatories, lit from inside, and their ribs
    case 0xf1f2f0u: { return vec3f(0.50, 0.50, 0.48); }
    case 0xc3c9cdu: { return mix(vec3f(1.0, 0.10, 0.28), vec3f(0.50, 0.20, 1.10), smoothstep(0.35, 0.65, noise(p * 0.02))) * 0.8; }                             // the Helix
    case 0x8b7e70u: { return vec3f(0.35, 0.26, 0.16); }
    default: { return vec3f(0.0); }
  }
}
/** Light on the outside of an ordinary building by the bay: gilded stone low down, lit crowns and washes on towers. y: metres up, H: its height. */
fn washed(p: vec2f, y: f32, H: f32, rnd: f32, sheer: f32) -> vec3f {
  var c = vec3f(0.0);
  // floodlit in gold: the Fullerton Hotel, One Fullerton, Victoria Theatre, the Arts House, the Asian Civilisations Museum, old Parliament
  var gold = array<vec3f, 5>(vec3f(197.0, -150.0, 62.0), vec3f(299.0, -198.0, 60.0), vec3f(33.0, 84.0, 48.0), vec3f(-23.0, 118.0, 32.0), vec3f(13.0, -19.0, 55.0));
  for (var i = 0; i < 5; i++) { if (distance(p, gold[i].xy) < gold[i].z) { return vec3f(0.62, 0.38, 0.13) * mix(1.0, 0.45, clamp(y / 28.0, 0.0, 1.0)); } }
  if (H > 85.0) {
    // crowns mostly white, warm white or cool blue; one tower in six takes violet, teal or pink
    var crown = array<vec3f, 6>(vec3f(0.80, 0.82, 0.90), vec3f(1.0, 0.86, 0.62), vec3f(0.55, 0.72, 1.0), GLOWS[3], GLOWS[4], GLOWS[6]);
    let pick = fract(rnd * 37.3); let hue = crown[select(u32(rnd * 2.99), 3u + u32(rnd * 2.99), pick < 1.0 / 6.0)]; let down = H - y;
    c = hue * (0.7 * (1.0 - smoothstep(4.0, 6.5, down)) + step(0.45, fract(rnd * 91.7)) * 0.2 * exp(-max(down, 0.0) / 32.0) * (1.0 - 0.5 * sheer));
  }
  return c;
}
/** The skyline in the water: each light a narrow streak towards the eye, brightest near its own shore, broken into level dashes by ripples. */
fn mirrored(p: vec2f, rel: vec3f) -> vec3f {
  let flat = length(rel.xy); let ahead = rel.xy / max(flat, 0.1); let steep = -rel.z / max(flat, 0.1); let across = vec2f(-ahead.y, ahead.x);
  // ripples are laid out by bearing and distance from the eye, so their crests lie level on the screen; px: metres of water in one pixel, along the view
  let px = length(rel) * 0.0006 / max(steep, 0.05);
  let small = 1.0 - smoothstep(0.7, 1.8, px); let big = 1.0 - smoothstep(3.0, 8.0, px);
  let n1 = noise3(vec3f(ahead * 45.0, flat * 0.4)); let n2 = noise3(vec3f(ahead * 22.0 + 50.0, flat * 0.11));
  let wob = (n2 - 0.5) * 0.022 * big + (n1 - 0.5) * 0.012 * small;
  var sum = vec3f(0.0);
  for (var i = 0; i < ${MIRRORED.length}; i++) {
    let m = MIRRORED[i]; let to = m.xy - p; let on = dot(to, ahead); if (on <= 0.0) { continue; }
    let miss = abs(dot(to, across) / on + wob); let wide = 0.6 * m.w / on + 0.007; let high = m.z / on;
    sum += mix(GLOWS[MIRROR_HUE[i]], vec3f(1.0, 0.70, 0.38), 0.3) * exp(-miss * miss / (wide * wide)) * (1.0 - smoothstep(high * 0.6, high * 2.8, steep)) * (0.4 + 1.5 * exp(-on / 320.0));
  }
  let chop = mix(1.0, 0.25 + 1.5 * smoothstep(0.3, 0.7, n2), 0.8 * big) * mix(1.0, 0.35 + 1.3 * smoothstep(0.3, 0.7, n1), small);
  return sum * chop * 0.17 * scene.night;
}
`;
