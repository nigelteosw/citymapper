# Rail layer

**Rail** in Layers draws the MRT and LRT network: trains on the solved track, underground lines as a cutaway of translucent tunnels, platforms and roofs at above-ground stations, and a canopy and name board at each LTA exit. It is illustrative, not live.

| Part | Source |
|---|---|
| Routes, stops, tunnels | OpenStreetMap route relations (`pipeline/rail.py`) |
| Track heights | the solved road and rail network, `data/work/network.pkl` |
| Stations and exits | LTA station exits and OpenStreetMap |
| Trains | our own data and models, see [trains.md](trains.md) |

**Clear of everything else.** Buildings the tracks run through are opened by `pipeline/roads/passages.py`. Platforms are laid out from the tracks themselves (`src/rail/stations.ts`) and never come within a car's width of one. Where the map's own building covers a station, no second roof is drawn, and an exit inside a building gets no canopy.

**Guessed:** underground depth (`8 + 4.2 × |layer|` m below ground), platform and roof sizes, train speeds and which train runs which trip. Only Bayfront has an interior so far.

`rail.py` writes `public/city/rail.bin`; run it after `bake.py`, `index.py` and `ships.py`. A change to `passages.py` needs a rebake: `bake`, `split`, `index`, `traffic`, `nightlights`, `ships`, `rail`.

## Above-ground stations

`pipeline/viaducts.py` draws a mapped station footprint that a viaduct runs through as an open station, not a solid block: columns at street level,
a concourse, open platforms and a roof following the tracks. The East-West line stations have their own roof designs (`STYLES`), from published descriptions and photographs;
colours, heights and every other roof are judged.

## Station interiors

With Rail on, walk (the **Walk** button) near an exit of a station marked ready (only Bayfront so far) and go down the stairs. All of it is in `src/rail/station/`:

| File | What |
|---|---|
| `facts/<line>.json` | line colour, default platform and materials; per station: arrangement, depths, materials in words, artwork, sources, confidence, and `ready` |
| `site.ts` | a station's platforms and ways out in real metres, from `rail.bin` or laid down by its facts; `settle` bends the mapped tracks to fit and stops trains at the middle |
| `plan.ts` | the planner: halls, stairs and escalators, gate lines, passages, lifts and seats, by rules |
| `space.ts` | where one can walk, and finding a way |
| `parts.ts`, `build.ts` | the kit of parts, and placing them along the plan; words such as "slats" or "tile" pick the surface pattern |
| `worker.ts`, `interior.ts` | plan and build in a worker; draw |

`test/unit/station.test.ts` plans every underground station and checks that each exit reaches each platform, that one cannot leave the floor, and that nothing stands in a train's way. 104 of 110 pass; the rest are listed in `KNOWN` there. `URL=... node test/browser/station.ts` walks Bayfront.

**Writing a station:** add it under `stations` in its line's facts with `ready: true`. `arrangement: "side"` gives side platforms; without `platforms`, depths and layout come from the mapped tracks. Where a `frame` and exit `climb` are given, `pipeline/exits.py` keeps the stairwells off roads (rerun `rail.py`).

**Bayfront, from sources:** two stacked island platforms with cross-platform transfer, A (Downtown to Sungei Bedok) and B (Circle to Marina Bay) on B2 over C (Downtown to Bukit Panjang) and D (Circle to Promenade) on B3; concourse with gates and service centre on B1; five exits; a link to The Shoppes; the ship artwork on the concourse (Lee Wen, *When the Ship Comes In*). [LTG](https://landtransportguru.net/bayfront-station/), [Wikipedia](https://en.wikipedia.org/wiki/Bayfront_MRT_station), exit points from LTA. Materials, colours, signs, the round ceiling light, floor rings, screen doors, ribbed columns and glass fins: looked at in photos on Wikimedia Commons; none are copied.

**Judged:** every dimension and depth (floors at -2.5, -9.5 and -16.5 m in map heights), where stairs, gates, columns, lifts, seats and passages lie, the shape of the link to The Shoppes (a gallery and lobby of made-up shop fronts, with its own stair from the street beside the mall), and for every other station all of the plan.

**Unlike the real station:** passages run straight; C and D come up at LTA's points rather than into Marina Bay Sands; escalators do not move and lifts do not work; no toilets or the Gardens by the Bay underpass; doors do not open; the artwork is our own stand-in; no people.
