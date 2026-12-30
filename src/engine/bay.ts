/**
 * Marina Bay after dark: landmarks lit in their own colours and tower tops (reflections.ts puts the skyline in the water). Colours follow night photos; the real ones change
 * from night to night. Which tower has which colour is made up. Landmarks are known by the colours buildings/landmarks gives their parts, so change both together.
 */
/** Needs `view`, `scene`, hash() and noise(). */
export const BAY = /* wgsl */`
/** Metres from (30000, 30000), as v.uv has it for roofs and ground. */
fn placed(rel: vec3f) -> vec2f { return rel.xy + view.camFrac.xy + (view.camFloor.xy - 30000.0); }
fn byBay(p: vec2f) -> bool { return scene.night > 0.0 && p.x > -900.0 && p.x < 2100.0 && p.y > -1500.0 && p.y < 1000.0; }
/** How lit this part of a tower is: whole storeys dark, and runs of three to six windows on or off. col: which window along the wall. k: how bright a run is when off, when on, and the share that are on.
 * Each step eases to its average before it is about two pixels. */
fn rooms(col: f32, floor_: f32, cell: vec2f, rnd: f32, fw: vec2f, k: vec3f) -> f32 {
  let px = cell.y / max(fw.y, 1e-4); let seed = floor(rnd * 289.0);
  let dark = mix(0.84, select(1.0, 0.12, hash(vec2f(floor_, seed)) < 0.18), smoothstep(1.5, 3.0, px));
  let len = 3.0 + floor(hash(vec2f(floor_, seed + 5.0)) * 4.0); let run = floor((col + floor(hash(vec2f(seed, floor_ + 41.0)) * len)) / len);
  let patch_ = mix(mix(k.x, k.y, k.z), select(k.x, k.y, hash(vec2f(run + seed * 7.0, floor_)) < k.z), smoothstep(1.5, 3.0, min(px, cell.x * len / max(fw.x, 1e-4))));
  let block = mix(1.0, 0.6 + 0.8 * hash(vec2f(seed + 17.0, floor(floor_ / 7.0))), smoothstep(1.5, 3.0, px * 7.0));
  return dark * patch_ * block * 1.1;
}

/** Light on a modelled landmark. up: height above its foot (m). */
fn landmarkGlow(part: u32, p: vec2f, up: f32, n: vec3f) -> vec3f {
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
    case 0xf1ece2u: { return vec3f(0.72, 0.54, 0.28) * mix(0.85, 0.38, clamp(up / 42.0, 0.0, 1.0)) * (0.6 + 0.4 * abs(n.z)); }     // Victoria Theatre and Concert Hall: warm floodlit stone, dimmer up the tower
    case 0xfbf9f3u: { return vec3f(0.9, 0.72, 0.42) * mix(0.9, 0.45, clamp(up / 50.0, 0.0, 1.0)) * (0.65 + 0.35 * abs(n.z)); }
    case 0xaeb4b8u: { return vec3f(0.5, 0.36, 0.16) * mix(0.9, 0.45, clamp(up / 30.0, 0.0, 1.0)); }
    case 0x8d9498u: { return vec3f(0.25, 0.18, 0.09); }
    case 0xc25a38u: { return vec3f(0.16, 0.07, 0.035) * (0.7 + 0.3 * abs(n.z)); }
    case 0x30454bu: { return vec3f(0.22, 0.18, 0.10) * (0.8 + 0.3 * noise(p * 0.5)); }
    case 0x2c3033u: { return vec3f(0.04, 0.035, 0.03); }
    case 0x83bca5u: { return vec3f(0.38, 0.62, 0.52) * (0.65 + 0.35 * abs(n.z)) * mix(0.9, 0.7, clamp(up / 54.0, 0.0, 1.0)); }
    case 0x5e9984u: { return vec3f(0.20, 0.38, 0.32); }
    case 0x23313bu: { return vec3f(0.45, 0.46, 0.36); }
    case 0xd9b56cu: { return vec3f(1.0, 0.78, 0.35); }
    case 0xf2eadbu: { return vec3f(0.78, 0.62, 0.38) * mix(0.85, 0.42, clamp(up / 45.0, 0.0, 1.0)) * (0.65 + 0.35 * abs(n.z)); }
    case 0xfaf5eau: { return vec3f(0.95, 0.82, 0.58) * mix(0.9, 0.48, clamp(up / 50.0, 0.0, 1.0)) * (0.7 + 0.3 * abs(n.z)); }
    case 0xd9d2c4u: { return vec3f(0.62, 0.50, 0.30) * mix(0.85, 0.42, clamp(up / 40.0, 0.0, 1.0)); }
    case 0xb9b8b2u: { return vec3f(0.45, 0.38, 0.24) * mix(0.85, 0.5, clamp(up / 35.0, 0.0, 1.0)); }
    case 0x94a68cu, 0xb65b3fu: { return vec3f(0.22, 0.11, 0.06) * (0.7 + 0.3 * abs(n.z)); }
    case 0x2f3236u, 0x3f4247u: { return vec3f(0.03, 0.03, 0.03); }
    case 0x3c535bu, 0x55606au: { return vec3f(0.20, 0.20, 0.16) * (0.8 + 0.3 * noise(p * 0.4)); }
    case 0xc8877au: { return vec3f(0.70, 0.42, 0.30) * mix(0.85, 0.5, clamp(up / 12.0, 0.0, 1.0)); }
    case 0xb46f63u: { return vec3f(0.55, 0.32, 0.23); }
    case 0x9b3f32u: { return vec3f(0.85, 0.22, 0.14) * (0.55 + 0.45 * abs(n.z)); }
    case 0x7a2f27u: { return vec3f(0.55, 0.13, 0.08); }
    case 0xad5546u: { return vec3f(0.95, 0.34, 0.22); }
    case 0x6f93aau: { return vec3f(0.28, 0.42, 0.60) * (0.8 + 0.3 * noise(p * 0.3)); }
    case 0x9aa4aau: { return vec3f(0.62, 0.66, 0.68) * (0.7 + 0.3 * abs(n.z)); }
    case 0x86a862u: { return vec3f(0.16, 0.28, 0.12); }
    case 0x7c8288u: { return vec3f(0.22, 0.24, 0.27); }
    case 0xefede6u: { return vec3f(0.9, 0.8, 0.6) * mix(0.85, 0.45, clamp(up / 36.0, 0.0, 1.0)); }
    case 0xc6c9cau: { return vec3f(0.42, 0.48, 0.50); }
    case 0xd94b3fu: { return vec3f(0.6, 0.18, 0.12); }
    case 0xef9c3au: { return vec3f(0.65, 0.35, 0.14); }
    case 0xf2cd4au: { return vec3f(0.65, 0.55, 0.20); }
    case 0x45a86au: { return vec3f(0.20, 0.50, 0.25); }
    case 0x2f8f9du: { return vec3f(0.15, 0.45, 0.45); }
    case 0x3f6fc4u: { return vec3f(0.20, 0.32, 0.65); }
    case 0x7353b8u: { return vec3f(0.35, 0.25, 0.60); }
    case 0xc44f9au: { return vec3f(0.60, 0.22, 0.45); }
    case 0x9bb9adu: { return vec3f(0.30, 0.42, 0.36) * (0.75 + 0.15 * abs(n.z)); }                             // Peranakan Museum: pale mint stucco, softly floodlit
    case 0x49c9d8u: { return vec3f(0.25, 0.78, 0.92) * 1.2; }                                                // Capitol Theatre neon
    case 0xf04b3au: { return vec3f(1.0, 0.16, 0.08) * 1.1; }
    case 0x79a85au, 0x5f8a45u, 0x6f9a4cu: { return vec3f(0.10, 0.20, 0.08) * (0.8 + 0.25 * noise(p * 0.3)); }      // Parkroyal and Marina Barrage planting
    default: { return vec3f(0.0); }
  }
}
/** The Singapore Chinese Cultural Centre is lit more gently than the rest of the bay (its colours are shared with other landmarks). */
fn landmark(part: u32, p: vec2f, up: f32, n: vec3f) -> vec3f {
  let q = p - vec2f(-198.0, -1300.0);
  return landmarkGlow(part, p, up, n) * mix(1.0, 0.45, step(dot(q, q), 75.0 * 75.0));
}
/** 1 within r metres of a building floodlit in gold, else 0. */
fn gilt(p: vec2f, x: f32, y: f32, r: f32) -> f32 { let q = p - vec2f(x, y); return step(dot(q, q), r * r); }
/** Light on the outside of an ordinary building by the bay: gilded stone low down, lit crowns and washes on towers. y: metres up, H: its height. */
fn washed(p: vec2f, y: f32, H: f32, rnd: f32, sheer: f32) -> vec3f {
  if (H > 85.0) {
    // crowns mostly white, warm white or cool blue; one tower in six takes violet, teal or pink
    let odd = fract(rnd * 37.3) < 1.0 / 6.0; let third = rnd * 2.99; let down = H - y;
    let hue = select(select(select(vec3f(0.55, 0.72, 1.0), vec3f(1.0, 0.86, 0.62), third < 2.0), vec3f(0.80, 0.82, 0.90), third < 1.0),
      select(select(vec3f(0.95, 0.35, 0.7), vec3f(0.3, 0.85, 0.8), third < 2.0), vec3f(0.55, 0.35, 1.0), third < 1.0), odd);
    return hue * (0.7 * (1.0 - smoothstep(4.0, 6.5, down)) + step(0.45, fract(rnd * 91.7)) * 0.2 * exp(-max(down, 0.0) / 32.0) * (1.0 - 0.5 * sheer));
  }
  // the Fullerton Hotel, One Fullerton, Victoria Theatre, the Arts House, the Asian Civilisations Museum, old Parliament
  let gold = gilt(p, 197.0, -150.0, 67.0) + gilt(p, 299.0, -198.0, 88.0) + gilt(p, 33.0, 84.0, 48.0) + gilt(p, -23.0, 118.0, 32.0) + gilt(p, 13.0, -19.0, 55.0);
  return vec3f(0.62, 0.38, 0.13) * (min(gold, 1.0) * mix(1.0, 0.45, clamp(y / 28.0, 0.0, 1.0)));
}
`;
