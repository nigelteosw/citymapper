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
- **The outsides seen from afar** are part of the city's tiles: `python pipeline/station_exteriors.py` builds clean-room exteriors for all MRT and LRT stations (above-ground roofs, decks, piers and concourses as well as underground street entrance pavilions) from our own `rail.bin` and terrain data and writes them to `data/work`, and `pipeline/stations.py` removes the overlapping mapped outlines and `building:part`s while `bake.py` runs so custom models never clip with auto-generated map buildings. Each station's baked shell shapes are marked `mrt:<name>`, and `Renderer.away` hides them while the full station is drawn. Each entrance stands where the planner opens it (`pipeline/mouths.ts` lists them: the planner moves them clear of roads and buildings, 9 m from LTA's point in the middle case), so nothing jumps on coming near, and no tree or lamp is planted in the 7 m before it. Stadium is the exception: its long hall is built in `station_exteriors.py` to the architect's photos and stays (`stadium-shell`), and `vendor/sg-mrt/js/lines/stadium.js` draws only what is inside it. Generic exit canopies in `src/rail/rail.ts` are drawn only for Sentosa Express.

`mouths.ts` needs `rail.bin` and `terrain.bin`: after a change to the tracks' heights run `rail`, `surroundings`, `waysin`, `mouths`, `station_exteriors`, `bake`, `split`. On a first build there is no `rail.bin` yet, so build twice. `python pipeline/stations.py` lists the tiles that stations change.

### People in the stations and trains

- **Where they walk** is worked out beforehand, by `node pipeline/footways.ts`, and is 2 MB for all 187 stations, a few kB for the one that is open (`public/city/ways`, read as `book.ts` says). It searches sg-mrt's own floor grid for ways from each entrance through a row of gates to both files at every train door, back out, and from line to line. Each line is then walked by the rule the walker on foot obeys (`space.ts`), on both sides of its middle where there is room, and eased round what it grazes; one that still does not pass is left out. From an entrance a path goes on over open ground to the nearest pavement. Run it again after any change to the pavements, the tracks or the planner (`--check` tells).
- **`passengers.ts`** moves them, five steps a second on the trains' clock, with no drawing: in from the pavement (taken out of the crowd there when you could see it; where nobody walks past within four seconds, they come along the last 45 m of pavement instead), one at a time through a gate that opens for them, standing on escalators, to the door with the shorter file. When the doors are open those who get off come first, then those who wait, while there is time to get in before the doors shut. Aboard they have a seat or a place to stand and belong to their car; at the next station some get off, and at a terminus all do. `berths.ts` says where the trains will be one step on. How many there are goes by the hour and the number of lines, never below about half of the daytime's (`stir` in `crowd.ts`), so that there is something to see late at night too: a typical picture, not real counts.
- **`folk.ts`** picks those in view and draws them with the street's figures (`src/street/figures.ts`), in the station's light or the day's; through a stairwell they get the depth of the opening, as the station does.
- **Checks:** `node test/tools/commute.ts 4 every=1` runs every station without a browser and counts who boards, who gets off, and whoever jumps, leaves the floor, or passes through a wall or a shut door.

**Kept clear of the ways in:** trees, street lamps, traffic lights and walkway posts (`mouths()` in `pipeline/stations.py`).

`test/unit/station[1-4].test.ts` walks every station from every way in to every platform; `node test/tools/stationwalk.ts` does the same quickly and lists what fails. `node test/browser/stations.ts "Toa Payoh"` opens stations and saves pictures.
