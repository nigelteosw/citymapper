# Rail layer

**Rail** in Layers draws the MRT and LRT network: trains on the solved track, underground lines as a cutaway of translucent tunnels, platforms and roofs at above-ground stations, and a canopy and name board at each LTA exit. It is illustrative, not live.

| Part | Source |
|---|---|
| Routes, stops, tunnels | OpenStreetMap route relations (`pipeline/rail.py`) |
| Track heights | the solved road and rail network, `data/work/network.pkl` |
| Stations and exits | LTA station exits and OpenStreetMap |
| Trains | our own data and models, see [trains.md](trains.md) |

**Clear of everything else.** Buildings the tracks run through are opened by `pipeline/roads/passages.py`. Platforms are laid out from the tracks themselves (`src/rail/stations.ts`) and never come within a car's width of one. Where the map's own building covers a station, no second roof is drawn, and an exit inside a building gets no canopy.

**Guessed:** underground depth (`8 + 4.2 × |layer|` m below ground), platform and roof sizes, train speeds and which train runs which trip. There are no station interiors yet.

`rail.py` writes `public/city/rail.bin`; run it after `bake.py`, `index.py` and `ships.py`. A change to `passages.py` needs a rebake: `bake`, `split`, `index`, `traffic`, `nightlights`, `ships`, `rail`.

## Above-ground stations

`pipeline/viaducts.py` draws a mapped station footprint that a viaduct runs through as an open station, not a solid block: columns at street level,
a concourse, open platforms and a roof following the tracks. The segmented vault over the eastern EW stations follows published descriptions;
colours, heights and every other roof are judged.
