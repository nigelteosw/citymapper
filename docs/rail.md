# Rail layer

**Rail** in Layers draws the MRT and LRT network: trains on the solved track, underground lines as a cutaway of translucent tunnels, platforms and roofs at above-ground stations, and a canopy and name board at each LTA exit. It is illustrative, not live.

| Part | Source |
|---|---|
| Routes, stops, tunnels | OpenStreetMap route relations (`pipeline/rail.py`) |
| Track heights | the solved road and rail network, `data/work/network.pkl` |
| Stations and exits | LTA station exits and OpenStreetMap |
| Trains | our own data and models, see [trains.md](trains.md) |

**Clear of everything else.** Buildings the tracks run through are opened by `pipeline/roads/passages.py`. Platforms are laid out from the tracks themselves (`src/rail/stations.ts`) and never come within a car's width of one. Where the map's own building covers a station, no second roof is drawn, and an exit inside a building gets no canopy.

**Guessed:** underground depth (`8 + 4.2 × |layer|` m below ground), platform and roof sizes, train speeds and which train runs which trip. Only Bayfront has an interior.

`rail.py` writes `public/city/rail.bin`; run it after `bake.py`, `index.py` and `ships.py`. A change to `passages.py` needs a rebake: `bake`, `split`, `index`, `traffic`, `nightlights`, `ships`, `rail`.

## Above-ground stations

`pipeline/viaducts.py` draws a mapped station footprint that a viaduct runs through as an open station, not a solid block: columns at street level,
a concourse, open platforms and a roof following the tracks. The segmented vault over the eastern EW stations follows published descriptions;
colours, heights and every other roof are judged.

## Station interiors

With Rail on, walk (the **Walk** button) near Bayfront's exits A to E and go down the stairs. Stations are data in `src/rail/station/site.ts` (platform frame, floors, flights, ways out, tracks); `plan.ts` works out where one can stand, `build.ts` the looks, `interior.ts` draws them. `settle` bends the mapped tracks to the station's arrangement and stops trains at its middle; while someone is below, a train is brought up to any platform left without one. Test with `URL=... node test/browser/station.ts`.

**From sources:** two stacked island platforms with cross-platform transfer, and A (Downtown to Sungei Bedok) and B (Circle to Marina Bay) on B2 over C (Downtown to Bukit Panjang) and D (Circle to Promenade) on B3; concourse with gates and service centre on B1; five exits; the ship artwork on the concourse (Lee Wen, *When the Ship Comes In*). [LTG](https://landtransportguru.net/bayfront-station/), [Wikipedia](https://en.wikipedia.org/wiki/Bayfront_MRT_station), exit points from LTA. Materials, colours, signs, the round ceiling light, floor rings, screen doors, ribbed columns, glass fins over the upper platforms: looked at in photos on Wikimedia Commons ([station](https://commons.wikimedia.org/wiki/Category:Bayfront_MRT_Station), [platforms](https://commons.wikimedia.org/wiki/Category:Platforms_of_Bayfront_MRT_Station)); none are copied.

**Judged:** every dimension and depth (floors at -2.5, -9.5 and -16.5 m in map heights, platforms 80 by 13 m), where stairs, gates, columns, booth and passages lie, and which side of the island each line takes (from the mapped tracks).

**Unlike the real station:** passages run straight to each exit; C and D come up to the street at LTA's points rather than into Marina Bay Sands; stairs stand in for moving escalators; no lifts, toilets, shops or the Gardens by the Bay underpass; doors do not open; the artwork is our own stand-in; no people.
