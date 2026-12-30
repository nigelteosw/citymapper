# Rail layer

**Rail** in Layers draws the MRT and LRT network: trains on the solved track, underground lines as a cutaway of translucent tunnels, platforms and roofs at above-ground stations, and a canopy and name board at each LTA exit. It is illustrative, not live.

| Part | Source |
|---|---|
| Routes, stops, tunnels | OpenStreetMap route relations (`pipeline/rail.py`) |
| Track heights | the solved road and rail network, `data/work/network.pkl` |
| Stations and exits | LTA station exits and OpenStreetMap |
| Trains | our own data and models, see [trains.md](trains.md) |

**Clear of everything else.** Buildings the tracks run through are opened by `pipeline/roads/passages.py`. Platforms are laid out from the tracks themselves (`src/rail/stations.ts`) and never come within a car's width of one. Where the map's own building covers a station, no second roof is drawn, and an exit inside a building gets no canopy.

**Guessed:** underground depth (`8 + 4.2 × |layer|` m below ground), platform and roof sizes, train speeds and which train runs which trip.

`rail.py` writes `public/city/rail.bin`; run it after `bake.py`, `index.py` and `ships.py`. A change to `passages.py` needs a rebake: `bake`, `split`, `index`, `traffic`, `nightlights`, `ships`, `rail`.

## Above-ground stations

`pipeline/viaducts.py` draws a mapped station footprint that a viaduct runs through as an open station, not a solid block: columns at street level,
a concourse, open platforms and a roof following the tracks. East-West line stations have their own roof silhouettes and colours (`STYLES` in `pipeline/viaducts.py`): white ribbed barrel vaults on the eastern elevated stretch, terracotta pitched roofs at Eunos, and flat colour-coded canopies on the west, judged from published descriptions and photographs.

## Station interiors

With Rail on, every station that has a line and a usable mapped way in can be walked: from a street exit, down or up
through the passage and flights to the concourse, through the fare gates to each platform and back. Stations open in
a plain style for their line; the researched ones look like themselves.

- **Facts** (`src/rail/station/facts/*.ts`, one file per line): what is known of each station, with a source link or
  marked `judged: true` on every figure. Missing fields fall back to the mapped tracks and the line's plain style.
  An entry is `researched: true` only when its layout has a source and its looks were compared with photos.
- **Styles** (`styles.ts`): named finishes, ceilings, columns and sign styles, and one plain style per line.
- **Frame** (`frame.ts`): distance `u` along a curved platform centreline and offset `v` to its left, and back.
- **Layout** (`layout.ts`): pure and deterministic, runs in the browser when a station comes near. Each line at a
  station is a block (platforms and concourse); a stacked platform gets one level per track; two blocks that cross in
  plan are at least 6 m apart in height; the concourse sits above underground platforms and below or beside
  above-ground ones; it has a gate line, a service booth, ticket machines, columns and at least two flights for metro
  (one for LRT); passages and flights may run at any angle. `settle` bends the mapped tracks into the arrangement
  and eases them back over 220 m, adding no more than 4% to the slope.
- **Plan** (`plan.ts`): the walkable floors on a half-metre grid and the flights, walls and furniture as data, for
  any Site. `build.ts` draws triangles in the station's style (floors, ceilings, screen doors, tracks, gates, signs
  from the plan, artwork stand-ins); `interior.ts` draws one station at a time when the walker is inside, and the
  ways down among the city.
- **Wrong layouts are closed:** a station whose layout fails its checks stays with its street markers and is listed
  in `src/rail/station/closed.ts` with the reason; `test/unit/station.test.ts` fails if a station is newly closed
  or a closed one starts working. No mapped exit (Sentosa Express) is closed unless a sourced fact gives a way in;
  an exit inside a building is left out and the station stays open if another way in remains.

### Researched stations

<!-- researched:start -->
Bayfront, Marine Parade, Eunos, Tampines, Dhoby Ghaut, Keat Hong
<!-- researched:end -->

Bayfront is hand-made in `site.ts` (stacked island platforms on B2 over B3, concourse B1, five exits, rings and
round light, ship artwork stand-in). The others are generated from their facts and styles: Marine Parade
(underground island, 22 m deep), Eunos (elevated island), Dhoby Ghaut (three crossing lines linked inside the gates)
and Keat Hong (the chosen LRT stop, elevated side platforms). Their artwork and any dimensions marked judged are
estimates; sources are the links in their fact entries.

### Closed stations

<!-- closed:start -->
VivoCity, Resorts World, Imbiah, Beach, Bedok Reservoir, Changi Airport, Geylang Bahru, Holland Village, Lorong Chuan, Novena, Prince Edward Road, Redhill, Sengkang, Tampines East, Tuas Link, Ubi: no mapped exit
<!-- closed:end -->

### Above-ground stations

`pipeline/viaducts.py` draws a mapped station footprint that a viaduct runs through as an open station: columns at
street level, a concourse, open platforms and a roof following the tracks. The layout uses the concourse floor and
columns from `rail.bin` when present; otherwise it lays a concourse under the platform. Only the parts the baked
shape lacks (stairs, gates, signs, platform furniture, screen doors) are added by the interior. Bayfront's sources
are the station and platform pages on Land Transport Guru and Wikimedia Commons, as before; all artwork is our own
stand-in, never a copy.
