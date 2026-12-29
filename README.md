# Singapore 3D

All of Singapore in 3D in the browser: 142,000 building shapes, terrain, roads, water and trees, drawn with raw WebGPU and TypeScript.

    npm install
    npm run dev        # then open the printed address in a WebGPU browser

Drag to move, right-drag to turn, scroll to zoom, click a building for details. WASD, QE and RF also work. Buttons on the right zoom, turn, find you, show the whole island, or drop you at street level to walk. **Master Plan** colours the map by URA land use; click a building or any ground to see its zone and plot ratio. Click the overview map or a label to go there; the browser's Back button returns.

**Vehicles** puts moving traffic on the roads: cars, SUVs, taxis, vans, lorries, trucks and buses. It is simulated, not live. Street lamps are always there, and lit after dark. **Ships** fills the ports, anchorages, marinas and ferry lines with vessels, also made up rather than live.

## Refreshing the data

The baked city lives in `public/city` (about 112 MB, of which a visitor downloads only what they look at) and is not in git. To rebuild it from current sources (about 9 GB of downloads):

    uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python -r pipeline/requirements.txt
    npm run data:download -- --force
    npm run data:build
    (cd pipeline && ../.venv/bin/python validate.py)

To refresh only the Master Plan layer, delete `data/raw/masterplan.geojson`, then run `node pipeline/download.ts` and `(cd pipeline && ../.venv/bin/python masterplan.py)`.

To refresh only the traffic lanes and street lamps, run `(cd pipeline && ../.venv/bin/python streets.py)` after `ground.py`. It also has to be run after `index.py`, which writes the manifest afresh. The same goes for ships and fish farms: run `ships.py` last.

## Using the data elsewhere

    npm run data:export -- v1.0.0

writes the buildings, land use, schools, coastline and terrain to `data/release` as GeoPackage, GeoParquet, CSV and GeoTIFF, with a page describing every column. `sources.json` there lists each original source with its download address, licence and credit. Government data and OpenStreetMap data stay in separate files because their licences differ.

## Checks

    npm test                                              # tile integrity, maths, search
    URL=http://localhost:5173/ node test/e2e.ts out.png   # real input in Chrome
    URL=http://localhost:5173/ node test/nav.ts dir       # every navigation control
    node test/streaming.ts dir                            # what loads first on a slow line, in dist/ built with --base=/citymapper/
    URL=http://localhost:5173/ node test/steady.ts        # names do not blink, and no vehicle is drawn around the camera
    URL=http://localhost:5173/ node test/bench.ts         # frame rates
    node test/traffic.ts                                  # traffic alone: speeds by road, clashes, time per step
    URL=http://localhost:5173/ node test/toggle.ts        # vehicles stop, start and leave nothing behind
    URL=http://localhost:5173/ node test/afloat.ts        # the same for ships, and what they cost
    URL=http://localhost:5173/ node test/sea.ts dir       # pictures of ships and fish farms
    swift test/safari.swift http://localhost:5173/        # vehicles and ships show in Safari's engine, which iPhones use, at rest and moving
    URL=http://localhost:5173/ node test/cost.ts          # what lamps and vehicles add to a frame
    URL=http://localhost:5173/ node test/landmarks.ts dir # renders to compare with photos

`npm run build` writes a static site to `dist`. `npm run deploy` builds it with the city data and publishes it to GitHub Pages (the `gh-pages` branch, replaced each time). Design notes are in `docs/design.md`; sources and licences are listed under **Sources** in the app.
