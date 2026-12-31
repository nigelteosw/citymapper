# Ideas to Adopt from `busdriver.sg`

Actionable checklist of techniques and details inspired by [zeyu2001/busdriver.sg](https://github.com/zeyu2001/busdriver.sg), mapped to our WebGPU codebase.

---

## 1. Atmosphere, Sky & Tropical Weather

- [x] **Amortised volumetric cumulus clouds**
  - Ray-march a 3D cumulus volume into a horizon-packed panorama texture a few rows per frame, then cross-fade and drift two panoramas in the sky pass (`src/engine/shaders.ts`, `src/engine/renderer.ts`).
  - Ref: `busdriver.sg/src/world/atmos/clouds.ts`.
- [x] **Altitude-aware aerial haze & tropical filmic tone curve**
  - Replace flat distance fog with height-exponential aerial haze tinted toward the sun direction (reads much better from high bird's-eye views).
  - Experiment with a Uchimura-style tone curve and subtle olive shift on saturated greens so tropical noon and foliage don't look grey or overly neon (`src/engine/shaders.ts`).
  - Ref: `busdriver.sg/src/world/atmos/haze.ts`.
- [x] **Tropical rain & wet-road reflections**
  - Add weather states (clear / cloudy / drizzle / storm) blending cloud cover, sun, haze, wind, and rain.
  - Render world-space wrapped rain streaks (with gust curtains and an inverted-matrix dry box inside the vehicle cab) plus ground-height splashes.
  - Add an optional half-res screen-space wet-road reflection pass gated on road wetness/gloss (`src/engine/renderer.ts`, `src/engine/reflections.ts`).
  - Ref: `busdriver.sg/src/world/weather.ts`, `busdriver.sg/src/world/post.ts`.
- [x] **Variable-radius sun shadows & multi-bounce GTAO**
  - Estimate blocker distance in the shadow pass so tall buildings and trees cast softer penumbras than kerbs and low walls.
  - Evaluate a half-res horizon-based AO pass with Jimenez's multi-bounce colour fit so pale HDB and concrete corners don't crush to muddy dark (`src/engine/shaders.ts`, `src/engine/renderer.ts`).
  - Ref: `busdriver.sg/src/world/atmos/haze.ts`, `busdriver.sg/src/world/post.ts`.

---

## 2. Driving Feel & Mobile Controls

- [x] **Round-robin live cockpit mirrors**
  - In driver's-seat view, update one small mirror render target per frame in turn (left → right → centre, ~128–200 px, shadows off) and map them onto the cab mirrors (`src/drive/drive.ts`, `src/street/bodywork.ts`, `src/engine/renderer.ts`).
  - Ref: `busdriver.sg/src/game/mirrors.ts`.
- [x] **Vehicle suspension & kerb feedback**
  - Layer a lightweight spring-damper pitch/roll/heave model onto `src/drive/car.ts` driven by longitudinal acceleration, lateral G, gear shifts, and per-frame wheel height steps (`fl - wasL` to distinguish kerbs from ramps).
  - Auto-toggle headlights at dusk/rain (with manual override).
  - Ref: `busdriver.sg/src/game/drive.ts`.
- [x] **Mobile touch driving & walking UX**
  - Support rotary steering wheel (switching to horizontal drag near the hub where `atan2` jumps), left/right buttons, and tilt steering (with a ~1.5 s fallback if `deviceorientation` never fires).
  - Use a progressive brake pedal (gentle squeeze first, hard stamp if held) and a floating left-thumb joystick for street-level walking (`src/drive/drive.ts`, `src/view/controls.ts`).
  - Ref: `busdriver.sg/src/ui/touch.ts`.

---

## 3. Zero-Asset Procedural Audio

- [x] **Optional Web Audio soundscape for Drive & Walk modes**
  - Synthesise engine RPM/load/EV whine, street ambience, wind/rain, speed-of-sound-delayed thunder (`dist / 340`), indicator ticks, kerb/bump SFX, and surface footsteps purely in Web Audio with no audio asset bloat.
  - Lazy-load and unlock on user interaction; keep silent and zero-cost in map/orbit mode.
  - Ref: `busdriver.sg/src/audio/` (`audio.ts`, `engine.ts`, `ambience.ts`, `sfx.ts`, `dsp.ts`).

---

## 4. Street-Level Singapore Details & Facade Variety

- [ ] **Expand street furniture catalogue**
  - Add more Singapore-specific street props to `src/decor/objects.json` / `src/decor/street.ts` and the bake pipeline: ERP gantries, green pedestrian guard rails, taxi stands, overhead green direction signs, postboxes, and hawker/kopi-table clusters.
  - Ref: `busdriver.sg/src/world/props/defs.ts`, `street.ts`, `places.ts`.
- [ ] **Expand procedural facade styles & local palettes**
  - Add shophouse timber shutters, open five-foot-way shopfronts, roller shutters, and recessed HDB corridors (`hdbCorr`) with tube depth to `src/engine/facades.ts` / `src/engine/shaders.ts` and `pipeline/skins.py`.
  - Tune HDB, shophouse, and condo accent/base palettes against local references.
  - Ref: `busdriver.sg/src/world/buildings/styles.ts`.
- [ ] **Pedestrian crossing countdowns**
  - Track the flashing-man phase duration on pedestrian signals (`src/street/signals.ts`) to display a live countdown.
  - Ref: `busdriver.sg/src/world/props.ts`.

---

## 5. Automated QA & Traffic Soak Testing

- [x] **Traffic gridlock soak test**
  - Add a long-running soak script (headless or worker-only) that cruises around the island and, whenever stalled for >45 s, writes a JSONL snapshot of nearby vehicles' blockers, gaps, lanes, and yield timers (`test/tools/`, `src/street/traffic.ts`).
  - Ref: `busdriver.sg/tools/soak.mjs`.
- [x] **URL state hooks & one-liner screenshot eval**
  - Support query parameters (e.g. `?at=...&hour=...&weather=...&view=cockpit`) and a lightweight eval-and-screenshot helper script for rapid visual checks (`src/main.ts`, `test/tools/`).
  - Ref: `busdriver.sg/tools/ev.mjs`.
- [x] **Browser test concurrency / RAM gate**
  - Add a small lock/RAM guard for `test/browser/` scripts so parallel runs don't contend or OOM the machine.
  - Ref: `busdriver.sg/tools/slot.mjs`.
