# Rail layer

**Rail** in Layers draws the MRT and LRT network: above-ground trains on the solved track, underground lines as a cutaway of translucent tunnels with their trains, station canopies and name boards at LTA exits, and platform-and-roof shells at stations whose line runs above ground. It is illustrative, not live.

## What comes from where

| Part | Source |
|---|---|
| Routes, stops, underground/surface split | OpenStreetMap route relations for subway, light rail and monorail (`pipeline/rail.py`) |
| Track geometry and above-ground heights | OpenStreetMap ways and the solved heights in `data/work/network.pkl`, so trains ride the viaducts the city already draws |
| Stations, codes, exits | LTA station exits (`mrt_exits.geojson`) and OSM station nodes/ways |
| Line colours | LTA's published line colours |
| Train stock sizes, car counts, doors and liveries | Public operator records, adapted from the stock table in [sg-mrt](https://github.com/satviksinha/sg-mrt) (MIT) |
| Train models | Generated in code (`src/rail/stock.ts`, `src/rail/model.ts`): one simplified exterior per stock type |

## What is guessed

- **Underground depth and alignment** are not surveyed: each tunnel sits `8 + 4.2 × |layer|` metres below the terrain, smoothed along its way, in the cutaway. It is a reading aid, not a survey.
- **Schedules**: trains slow, call at stations for 13 s (8 s on LRT) and run 17 m/s (9.5 m/s on LRT), spread evenly along each route. None of it is a timetable.
- **Which stock runs which trip** is illustrative, cycling through the types built for the line.
- **Train models** are low-poly exterior approximations. Car sides, noses, windows, doors, roof boxes, bogies and lights are code; there is no interior. Interchangeable stocks on the same line share simplified liveries.
- **Station structures** are generic, not surveyed: exits get a small canopy, posts, railings, a line-colour post and a name board; above-ground stations get two side platforms, a flat canopy roof, columns and side name boards placed around the stop point. Exact platform layout, canopy shape, entrances and stairs are not modelled from station plans, and there are no halls, gates or escalators.

## Rebuilding

`pipeline/rail.py` needs the OSM extract, `network.pkl`, the terrain and LTA exits (so run it after `ground.py` and `index.py`, last in the build). It writes `public/city/rail.bin` and its checksum into `manifest.json`:

```bash
cd pipeline && ../.venv/bin/python rail.py
```

It takes about a minute, mostly reading the OSM extract.

## Credits and licence

Train stock facts and the simplified livery reference are adapted from [sg-mrt](https://github.com/satviksinha/sg-mrt), © Satvik Sinha, under the MIT licence (full notice in `docs/licenses/sg-mrt-MIT.txt`). Map data is © OpenStreetMap contributors (ODbL) and LTA (Singapore Open Data Licence).
