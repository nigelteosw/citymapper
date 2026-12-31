# Rail layer

The rail layer is always on, and is fetched once the first view is complete. It draws the MRT and LRT network: trains with walkable interiors and sliding doors on refined 3D tracks, bored tunnel interiors across all underground lines, tunnel portals, station interiors and roofs, and entrance canopies at each LTA exit. Trains below the ground are drawn when inside a station or riding underground, and cost nothing otherwise. It is illustrative, not live.

| Part | Source |
|---|---|
| Routes, stops | OpenStreetMap route relations (`pipeline/rail.py`) |
| Track heights | the solved road and rail network, `data/work/network.pkl` |
| Stations and exits | LTA station exits and OpenStreetMap |
| Station layouts & interiors | our own procedural station generator (`src/rail/station/`) |
| Trains | our own data and models, see [trains.md](trains.md) |

**Clear of everything else.** Buildings the tracks run through are opened by `pipeline/roads/passages.py`. Platforms are laid out from the tracks themselves (`src/rail/stations.ts` and `src/rail/station/layout.ts`) and never come within a car's width of one.

**Guessed:** underground depth (`8 + 4.2 × |layer|` m below ground), platform and roof sizes, train speeds and which train runs which trip.

`rail.py` writes `public/city/rail.bin`; run it after `bake.py`, `index.py` and `ships.py`.

## Stations

Station layouts, interiors, and signs are generated in the browser from `rail.bin` and our own station facts (`src/rail/station/`):

- **`src/rail/station/facts/`**: per-line station facts with sources.
- **`src/rail/station/layout.ts`**: turns mapped tracks, exits and facts into a `Site` (curved frames, island/side/stacked platforms, concourses, passages and links).
- **`src/rail/station/plan.ts`**: walkable surfaces, stairs, walls and platform door alignment (`Space`).
- **`src/rail/station/build.ts`** and **`src/rail/station/interior.ts`**: builds and renders station interiors, signs, underground trains and bored tunnels directly in WebGPU.

`test/unit/station.test.ts` walks every station in `rail.bin` from every way in to every platform.

## Researched stations

These stations have a sourced layout and looks compared with photos. The rest use a plain style for their line.

<!-- researched:start -->
Bayfront, Dhoby Ghaut, Eunos, Keat Hong, Marine Parade, Tampines
<!-- researched:end -->

## Closed stations

Stations whose generated layout failed a check, or that have no mapped way in.

<!-- closed:start -->
VivoCity: no mapped exit, Resorts World: no mapped exit, Imbiah: no mapped exit, Beach: no mapped exit, Bedok Reservoir: no mapped exit, Changi Airport: no mapped exit, Geylang Bahru: no mapped exit, Holland Village: no mapped exit, Lorong Chuan: no mapped exit, Novena: no mapped exit, Prince Edward Road: no mapped exit, Redhill: no mapped exit, Sengkang: no mapped exit, Tampines East: no mapped exit, Tuas Link: no mapped exit, Ubi: no mapped exit
<!-- closed:end -->
