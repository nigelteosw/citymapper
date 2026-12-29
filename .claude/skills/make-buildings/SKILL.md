---
name: make-buildings
description: Add or improve a hand-modelled building in the Singapore 3D repo — landmarks, malls, towers, places of worship, and bridges in buildings/. Use this whenever the user asks to model, add, render, fix, or generally improve a building (e.g. "model X", "X looks plain/wrong", "make a better rendering of X"), even if they only name the building and not the files.
---

# Make a building

Hand-modelled buildings live in `buildings/`, one Python file per building. The goal is a recognisable model in the map, not a survey-grade replica. Start with the massing, roof, facade rhythm and main colours; stop once it reads correctly from the street and from above. Performance matters: every triangle is vertex work each frame and every 64-triangle chunk becomes a cluster to cull, so keep models lean.

Hard triangle caps, enforced by `npm test`: tower 6,000; place of worship 10,000; landmark and mall 18,000; bridge 20,000; supertree 2,500. Aim well under them: an ordinary tower is 500–2,500 triangles, a typical mall 2,000–6,000, a landmark 1,000–6,000. If one part or feature takes a large share of the triangles, simplify that feature rather than adding more or raising the cap.

## 1. Find the building and its outline

If the baked map data is present, look it up in `data/work/buildings.parquet`:

```bash
.venv/bin/python - <<'PY'
import pandas as pd, shapely, json
B = pd.read_parquet('data/work/buildings.parquet')
m = B[B.t.str.contains('My Building', case=False, na=False)]
for r in m.itertuples():
    g = shapely.from_wkb(r.geometry); t = json.loads(r.t)
    print(r.osm, round(g.centroid.x, 1), round(g.centroid.y, 1), r.h, round(g.area), t.get('name'), t.get('building'))
    print(shapely.to_wkt(g, rounding_precision=1))
PY
```

The first column is the OpenStreetMap id (`w…` for a way, `r…` for a relation); that is what the decorator takes. If there is no local parquet, use `buildings/outlines.json`, OpenStreetMap, or another geocoder. Coordinates are SVY21 metres: x east, y north, z metres up.

Look at the real building (a quick web image search is worth it) and note the 3–5 things that make it recognisable: plan shape, main height, roof form/colour, tower/spire, facade pattern, signage.

## 2. Choose the right kind of model

- **Landmarks** — `buildings/landmarks/<slug>.py`, decorator `@landmark(id, high=…, year=…, solid=…, judged=True?)`. The function is `(geom, z)` and returns triangles. Best for one-off distinctive buildings.
- **Malls and towers** — `buildings/malls/`, `buildings/towers/`; decorator `@mall` / `@tower`, using the helpers in `buildings/kit/mall.py` and `buildings/kit/tower.py`. Best when the mapped footprint is right and it mainly needs floors, windows and a skin.
- **Places of worship** — `buildings/worship/`, decorator `@place_of_worship(id, front_bearing, height)` with the `Site` kit.
- **Bridges** — `buildings/bridges/`, decorator `@bridge(name, …)` built along a centre line.

For most "make a building" requests, a landmark is the simplest route. Start from the closest existing file:

- `buildings/landmarks/artscience_museum.py` — very small custom mesh
- `buildings/landmarks/indoor_stadium.py` — compact custom form with local helpers
- `buildings/landmarks/esplanade.py` — repeated shell/fin surfaces
- `buildings/landmarks/lau_pa_sat.py` — roofs and repeated facade pieces
- `buildings/landmarks/our_tampines_hub.py` — larger landmark with parts and LOD
- `buildings/malls/bugis_junction.py` — short kit-based mall

Never reuse an OSM id that is already modelled (`catalogue` will assert).

## 3. Write the model

A landmark works in local coordinates around the outline's centroid and/or `minimum_rotated_rectangle(geom)`. A simple local frame:

```python
c = np.array(geom.centroid.coords[0])
q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(geom))[:4]
e = max(zip(q, np.roll(q, -1, 0)), key=lambda p: np.hypot(*(p[1] - p[0])))
u = e[1] - e[0]; u = u / np.hypot(*u)
d = np.array([u[1], -u[0]])                 # perpendicular, or flip to face the front
P = lambda a, b, h: (c[0] + a * u[0] + b * d[0], c[1] + a * u[1] + b * d[1], z + h)
```

Use `shapely` for plan shapes and the kit helpers in `buildings/kit/shapes.py`: `_quad`, `_beam`, `_lathe`, `_solid`, `_wall`, `_cap`, `_post`, `_edges`. Return `_parts(part, rgb, fine)` where:

- `part` is a dict of named lists of triangles (or `_quad` results).
- `rgb` maps each name to a `0xRRGGBB` colour. Keep the palette to 4–8 flat colours taken from photos; the renderer adds lighting and shading.
- `fine` maps part names to their LOD `detail` size in metres (the approximate size of the feature): use ~20–30 for the main block and roof, 5–10 for columns/towers/roof steps, 1–3 for small trims. When in doubt, leave it out.

Keep the first pass deliberately simple:

1. Extrude the footprint / main blocks to the eaves.
2. Add the roof form and colour (the strongest cue from aerial views).
3. Add the tallest or most distinctive element (tower, dome, arch, canopy).
4. Add only the facade elements that read at map scale: window/arcade bands, big bays, cornice bands, primary colours. Skip interiors, tiny ornament and lettering unless specifically asked.

**Performance habits:**

- Use low segment counts: 6–10 for small cylinders/discs/oculi, 8–12 for main columns or domes. A lathe column only needs 3–4 profile rings (base, shaft, capital), not a smooth curve; belfry posts can be 6-sided prisms.
- Build windows from one backing frame quad plus an inset glass quad (and at most 1–2 mullion strips), not four separate border strips plus many bars. On side/rear facades, use plain glass/window rectangles instead of full arch-oculus-window assemblies.
- Merge or drop small repeated bits (balusters, grilles, individual clock numerals, signs/text) unless they are a defining feature. If a detail is smaller than ~0.5 m or only visible up close, it is usually not worth the triangles.
- Don't model the same detail on hidden or rear elevations; give them a simple colour/window rhythm.
- Use `detail` (LOD) values so small parts drop out early; do not give tiny trim the same large detail as the main walls. Set small parts to 1–4 m, medium features 5–10 m, main mass/roof 20–30 m.

After building, check the triangle count per part (see snippet below). If the total is over budget or a single part dominates, trim segment counts and simplify repeated details, then re-check the screenshot — silhouette and colours should still hold.

Give the landmark a sensible `high` (total height in metres to the top of the spire/dome/roof), optional `year`, and `solid` (usually a small negative inset such as `-0.5` so walkers stay out; use `solid=lambda g: shapely.buffer(g, -6)` for an open/colonnaded plan). Add `judged=True` only when the height is estimated from photos.

Test the function directly before wiring the pipeline:

```bash
.venv/bin/python - <<'PY'
import buildings, shapely, sys
from buildings.landmarks.my_building import my_building
o = buildings.catalogue.outlines().get('w123')
g = shapely.from_wkt(o['outline']) if o else shapely.box(30000, 30000, 30040, 30020)
parts = my_building(g, 0.)
print(len(parts), 'parts,', sum(len(p[1]) for p in parts), 'triangles')
for rgb, t, *lod in parts: print(f'#{rgb:06x}', len(t), 'triangles, ~', -(-len(t) // 64), 'clusters, detail', lod)
PY
```

The cluster count is what the renderer culls; keep it small. When rebuilding a tile, `bake.py` prints its roof-triangle and cluster totals so you can compare before/after.

Check there are no NaNs, heights match `high`, and the model sits inside/around the mapped outline.

## 4. Register the outline

`buildings.build(id)` reads the outline and height from `buildings/outlines.json`.

- **In this repo with map data built:** run the outline pipeline rather than hand-editing if possible:

  ```bash
  cd pipeline && ../.venv/bin/python heights.py && ../.venv/bin/python outlines.py
  ```

  `outlines.py` rewrites the whole file; inspect `git diff buildings/outlines.json` and keep only your building's change. If the local data is absent or the pipeline would drag in unrelated changes, add the entry by hand (key, `name`, `height`, WKT `outline`) for preview/testing.
- **In another project:** add one entry to `outlines.json` with `name`, `height`, and `outline` (WKT).

## 5. Night lighting (Marina Bay landmarks only)

Ordinary buildings near Marina Bay are floodlit automatically by `washed()` in `src/engine/bay.ts`. Hand-modelled landmarks are lit by the colour switch in `landmark()` in the same file, matched against the part's hex colour.

If the building is inside the `byBay` box (roughly world x 29100–32100, y 28500–31000), every new part colour needs a `case 0xRRGGBBu:` or it will be dark at night. Add a few simple warm/white/green cases — one colour per principal material is enough. Buildings elsewhere need nothing.

## 6. Preview and check

1. **Add a camera view** to `test/tools/landmarks.ts`:

   ```ts
   My_Building: [lon, lat, distance, heading_deg, pitch_deg],
   ```

   The camera looks in `heading_deg` (compass, clockwise from north), so to see a front facade that faces bearing *b*, look from the front: use roughly *b + 180°*. Use distance ~150–300 m and pitch 6–20°.
2. **Screenshot** with the dev server running:

   ```bash
   URL=http://localhost:5173/ node test/tools/landmarks.ts <outdir> My_Building
   ```

   Compare the result with a reference photo; check at least a front view and a higher/three-quarter view. For night, set the hour slider to ~21 in a small puppeteer script or the main app.
3. **Rebuild the local tile** if the app still shows the old building. Tile ids are `floor(cx/1000)_floor((cy-14000)/1000)` (for example `30_16`); after ensuring the derived data files (`data/work/ground.pkl`, `passages.pkl`, `network.pkl`, etc.) exist:

   ```bash
   cd pipeline && ../.venv/bin/python bake.py 30_16 && ../.venv/bin/python split.py 30_16
   ```

   A partial `split.py` run rewrites `public/city/manifest.json` from `data/work/levels.json`; if your local baked city came from a different data snapshot, the dev server may then report "the map data has changed since this page was opened". In that case restore `public/city` from a matching backup or run the full `npm run data:build` — do not commit these ignored data folders.

## 7. Finish

- `npx tsc --noEmit` if you touched TypeScript (`bay.ts`, `landmarks.ts`).
- Run `npm test` when practical; note that some checks depend on the local ignored baked city data and can fail for reasons unrelated to the model.
- Keep committed changes to source files only: the new model file, `buildings/outlines.json`, optional `src/engine/bay.ts`, optional `test/tools/landmarks.ts`. `data/`, `public/city/`, and `dist/` are ignored.
- Commit with a short message like `Model <Building Name>`, and push if the user asks.
