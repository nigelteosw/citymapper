# Rail layer

The rail layer is always on, and is fetched once the first view is complete. It draws the MRT and LRT network: trains on the solved track, platforms and roofs at above-ground stations, and a canopy and name board at each LTA exit. Trains below the ground are drawn only for someone down in a station, and cost nothing otherwise. It is illustrative, not live.

| Part | Source |
|---|---|
| Routes, stops | OpenStreetMap route relations (`pipeline/rail.py`) |
| Track heights | the solved road and rail network, `data/work/network.pkl` |
| Stations and exits | LTA station exits and OpenStreetMap |
| Trains | our own data and models, see [trains.md](trains.md) |

**Clear of everything else.** Buildings the tracks run through are opened by `pipeline/roads/passages.py`. Platforms are laid out from the tracks themselves (`src/rail/stations.ts`) and never come within a car's width of one. Where the map's own building covers a station, no second roof is drawn, and an exit inside a building gets no canopy.

**Guessed:** underground depth (`8 + 4.2 × |layer|` m below ground, until `bores.ts` replaces it, see Tunnels), platform and roof sizes, train speeds and which train runs which trip.

`rail.py` writes `public/city/rail.bin`; run it after `bake.py`, `index.py` and `ships.py`. A change to `passages.py` needs a rebake: `bake`, `split`, `index`, `traffic`, `nightlights`, `ships`, `rail`.

## Trains

`src/rail/fleet.ts` holds each type's figures and looks (see [trains.md](trains.md)), `model.ts` builds its cars outside and in, 16 bytes a corner. The full cars are built in a worker (`shapes.worker.ts`) and drawn only near the viewer and for the train one rides; all others, and every train until the worker is done, are drawn without their insides. One mesh serves both ends of a train.

## Tunnels

`pipeline/bores.ts`, the last step of the data build, re-lays the buried tracks in `rail.bin`: at the platforms' own depths, on even slopes between them, one geometry for services that share a track, and at least 6 m between the middles of two tunnels, beside or above each other. It also notes on which side of the train each buried platform lies. It names the new file by its checksum in the manifest, so that browsers that kept the old one fetch it again. `node pipeline/bores.ts --laid` tells whether all that has been done.

`src/rail/tunnels.ts` builds the tunnels round the viewer: a round lining with walkway, cables, third rail (an overhead wire on the North East Line) and a lamp every 12 m; a box where two tracks lie too near for a lining each. At the station that is open, each tunnel turns into the shape of the station's own trough (`troughs` in `refit.ts`) and ends at its rim. `node test/tools/leaks.ts [station]` looks out all round from the tracks near each platform and reports where nothing is met.

## Stations

[stations.md](stations.md) holds every station against the real one. Station layouts, interiors, outsides and signs are built by code from [sg-mrt](https://github.com/satviksinha/sg-mrt) (MIT), kept in `vendor/sg-mrt`; its README lists our changes, and `public/licences.txt` carries the notices. Sentosa Express stations are not in it and stay simple.

- **`src/rail/station/refit.ts`** gives its planner our street and track heights, so stairs end at our pavement and platforms lie beside our tracks. `settle` bends our tracks the last metres onto the platforms. It plans twice or more: a way in opens some way from the point it is mapped at, so the street's height is measured where it opened and the station planned again.
- **What the planner is told about the city** is in `public/sg-mrt/data/network.json`. `pipeline/surroundings.py` writes `blocked`, the roads and buildings no stairs may open on, and `subways`, the mapped underpasses that reach both sides of a road (Tanah Merah, Bedok). `pipeline/waysin.ts` then walks every station and writes `keep` and `fixed`, for the few where the usual heights or a moved stairwell would cut something off.
- **`space.ts`** is what can be walked on: the kit's own floors and obstacles.
- **`room.ts`** draws it: meshes, light maps and sign pages. From the street, stairwells show through the ground at the plan's openings; from below, the station is drawn alone. Escalators, lifts and platform doors move; the doors open where a train stands.
- **`open.ts`** fetches the data once, then plans and builds one station when the view comes near.
- **The outsides seen from afar** are part of the city's tiles: `python pipeline/station_exteriors.py` builds clean-room exteriors for all MRT and LRT stations (above-ground roofs, decks, piers and concourses as well as underground street entrance pavilions) from our own `rail.bin` and terrain data and writes them to `data/work`, and `pipeline/stations.py` removes the overlapping mapped outlines and `building:part`s while `bake.py` runs so custom models never clip with auto-generated map buildings. Each station's baked shell shapes are marked `mrt:<name>`, and `Renderer.away` hides them while the full station is drawn. Generic exit canopies in `src/rail/rail.ts` are drawn only for Sentosa Express.

`shells.ts` needs `rail.bin` and `terrain.bin`, and comes before `bake.py`: after a change to the tracks' heights run `rail`, `surroundings`, `waysin`, `shells`, `bake`, `split`. On a first build there is no `rail.bin` yet, so build twice. `python pipeline/stations.py` lists the tiles that stations change.

**Kept clear of the ways in:** trees, street lamps, traffic lights and walkway posts (`mouths()` in `pipeline/stations.py`).

`test/unit/station[1-4].test.ts` walks every station from every way in to every platform; `node test/tools/stationwalk.ts` does the same quickly and lists what fails. `node test/browser/stations.ts "Toa Payoh"` opens stations and saves pictures.
