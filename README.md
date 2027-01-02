# Singapore 3D

All of Singapore in 3D in the browser: 142,000 building shapes, terrain, roads, water and trees, drawn with raw WebGPU and TypeScript.

    npm install
    npm run dev        # then open the printed address in a WebGPU browser

Drag to move, right-drag to turn, scroll to zoom, click a building for details. WASD, QE and RF also work. Buttons on the right zoom, turn, find you, show the whole island, or drop you at street level to walk. **Master Plan** colours the map by URA land use; click a building or any ground to see its zone and plot ratio. Click the overview map or a label to go there; the browser's Back button returns.

**People** walk the pavements, wait at the kerb for the cars' red light, wait at bus stops, and take the MRT: in through the gates, aboard when the doors open, and out at another station. They come by themselves near the streets: more of them at rush hour and in town, fewer at night and in the rain. **Vehicles** puts moving traffic on the roads: cars, SUVs, taxis, vans, lorries, trucks and buses, which stop at the city's bus stops to let people on and off. All of it is simulated, not live. Street lamps and traffic lights are always there; the lamps are lit after dark, and the lights change with the traffic. **Ships** fills the ports, anchorages, marinas and ferry lines with vessels, also made up rather than live. **Rail** draws the MRT and LRT routes with a simplified model of each train stock, moving between stations, and a marker at every station exit; underground lines and their trains show as a translucent cutaway. See `docs/rail.md`.

**Drive** puts you on the nearest road in one of eight vehicles, seen from the driver's seat or from behind, on the open road or down the expressway tunnels.

## What is where

    src/main.ts        starts the app and ties the parts together
    src/engine/        WebGPU renderer, shaders, tile format, loading, frame pacing
    src/view/          camera, mouse, keyboard and touch controls, walking
    src/ui/            map labels, search, overview map
    src/land/          terrain, surfaces to stand on, roads as a driver meets them, Master Plan, coordinates
    src/street/        traffic, vehicles, people, bus stops, street lamps, traffic lights, tunnel exit signs
    src/sea/           ships, boats and fish farms
    src/rail/          MRT/LRT trains, tunnels and stations, always on (docs/rail.md)
    vendor/sg-mrt/     the code stations are built with, by others (see its README)
    src/drive/         car mode and how the vehicles handle
    pipeline/          scripts that turn public data into the map, run in the order given by data:build
    pipeline/roads/    heights, tunnels, kerbs, decks, markings and signs
    pipeline/sites.py  decides which mapped building each hand-made model replaces
    buildings/         buildings modelled by hand, usable without the map (see buildings/README.md)
    test/unit/         run by npm test, without a browser
    test/browser/      the real app in Chrome, with real input
    test/safari/       the same in Safari's engine, which iPhones use
    test/tools/        measurements and pictures, nothing that passes or fails
    docs/design.md     how it all works, and why

Not in git: `public/city` (the baked map), `data` (downloads and work files) and `dist` (the built site).

## Refreshing the data

The baked city lives in `public/city` (about 170 MB, of which a visitor downloads only what they look at) and is not in git. To rebuild it from current sources (about 9 GB of downloads):

    uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python -r pipeline/requirements.txt
    npm run data:download -- --force
    npm run data:build
    (cd pipeline && ../.venv/bin/python validate.py)

The build ends with `npm run data:finish`, which needs no Python. `pipeline/unclip.ts` goes over the baked tiles and takes out buildings drawn twice or hidden in others, sets apart walls and roofs that share a plane, and lays the roofs of terraces afresh. `pipeline/streetlife.ts` then writes `life.bin`: pavements to walk on, how they join, and where buses stop. Both work on any copy of `public/city`, and neither does harm if run again.

To refresh only the Master Plan layer, delete `data/raw/masterplan.geojson`, then run `node pipeline/download.ts` and `(cd pipeline && ../.venv/bin/python masterplan.py)`.

To refresh only the traffic lanes, street lamps, traffic lights and exit signs, run `(cd pipeline && ../.venv/bin/python traffic.py)` after `ground.py`. It also has to be run after `index.py`, which writes the manifest afresh. The same goes for ships and fish farms, and for lamps where LTA records none: run `nightlights.py` and `ships.py` last, in that order.

To refresh `buildings/outlines.json`, the outlines the models use without the map, run `(cd pipeline && ../.venv/bin/python outlines.py)` after `walkways.py`.

Scripts in `pipeline/roads` that can run alone are started from `pipeline` as modules, such as `../.venv/bin/python -m roads.network`.

## Using the data elsewhere

    npm run data:export -- v1.0.0

writes the buildings, land use, schools, coastline and terrain to `data/release` as GeoPackage, GeoParquet, CSV and GeoTIFF, with a page describing every column. `sources.json` there lists each original source with its download address, licence and credit. Government data and OpenStreetMap data stay in separate files because their licences differ.

## Checks

    npm test                                                   # tile integrity, maths, search, car handling, tunnels, ships, posts beside roads

These open the app in Chrome. Start `npm run dev` first, and put its address in front: `URL=http://localhost:5173/ node test/browser/e2e.ts out.png`. `dir` is a folder for pictures.

    test/browser/e2e.ts out.png                                # search, click, pan, turn, zoom
    test/browser/nav.ts dir                                    # every navigation control
    test/browser/touch.ts                                      # finger gestures on a phone-sized screen
    test/browser/steady.ts                                     # names do not blink, vehicles do not change shape at a stroke, and none is drawn around the camera
    test/browser/toggle.ts                                     # vehicles stop, start and leave nothing behind
    test/browser/afloat.ts                                     # the same for ships, and what they cost
    test/browser/bridges.ts dir                                # walking over bridges
    test/browser/drive.ts dir                                  # car mode with keys
    test/browser/drivetouch.ts dir                             # car mode with fingers
    test/browser/drivetraffic.ts dir                           # car mode among traffic and on a flyover

These two serve `dist` themselves. Build it first with `npx vite build --base=/citymapper/`.

    node test/browser/streaming.ts dir                         # what loads first on a slow line
    node test/browser/stability.ts                             # missing and broken tiles, and losing the connection

Safari's engine, on a Mac:

    swift test/safari/safari.swift http://localhost:5173/      # vehicles and ships show, at rest and moving
    swift test/safari/safaridrive.swift http://localhost:5173/ # car mode

To measure, or to take pictures (`traffic.ts` and `roadtest.ts` need no browser):

    test/tools/bench.ts                                        # frame rates
    test/tools/smooth.ts live                                  # late frames while moving
    test/tools/cost.ts                                         # what lamps and vehicles add to a frame
    test/tools/trafficstep.ts                                  # processor time for a step of the traffic
    test/tools/traffic.ts                                      # traffic alone: speeds by road, clashes, time per step
    test/tools/roadtest.ts                                     # drives roads all over the island and lists what gets in the way
    test/tools/shot.ts dir                                     # pictures of any view
    test/tools/landmarks.ts dir                                # landmarks, to compare with photos
    test/tools/streets.ts dir                                  # traffic and lamps
    test/tools/sea.ts dir                                      # ships and fish farms

## Publishing

`npm run build` writes a static site to `dist`. `npm run deploy` builds it with the city data in `public/city` and publishes it to GitHub Pages (the `gh-pages` branch, replaced each time), so check first that the data there is the latest.

Design notes are in `docs/design.md`; sources and licences are listed under **Sources** in the app. Spotted a mistake? `CONTRIBUTING.md` shows where to look, and `docs/known-gaps.md` lists what is guessed.
