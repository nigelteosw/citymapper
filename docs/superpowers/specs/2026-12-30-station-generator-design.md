# Station generator: design

Stage 1 of 3. Stage 2 is train interiors, opening doors, boarding and riding. Stage 3 is researching the remaining stations line by line.
Each later stage gets its own spec.

## Goal

Every MRT and LRT station that has a line and a usable way in can be walked into on foot, from the street to each platform. Stations we have
researched look like themselves. The rest have a plain style for their line until they are researched.

Done means:

- the generator plans every station that has a line, and each one either passes the walking checks or is closed and listed by name;
- the five trial stations are researched, modelled and compared side by side with photos;
- Bayfront still passes all its present tests, with no visible loss;
- moving about the city is no slower when no station is near.

## Agreed with Nigel, 30 Dec 2026

- All facts and code are our own. Nothing comes from sg-mrt, nor from the uncommitted sg-mrt-based files in the main folder
  (`pipeline/station_facts/`, `pipeline/rail_stations.py`, and `src/rail/` `plan`, `build`, `extras`, `kit`, `parts`, `interiors`,
  `facts.generated`). Those files are left where they are, unopened and unmerged.
- Every station opens early in a plain style, not only the researched ones.
- Plans are generated in the browser when a station is near, not baked by the pipeline.
- Trial stations: Bayfront, Eunos, Marine Parade, Dhoby Ghaut and one LRT stop. The LRT stop is chosen during research: the one with the
  best photo coverage.

## Starting point

Branch `feat/station-generator`, from `origin/claude/project-thread-njbjl8` at b42c1531. `src/rail/station/` there holds a walkable Bayfront:
`site.ts` (data), `plan.ts` (where one can stand), `build.ts` (triangles), `interior.ts` (drawing). It assumes a straight platform, three-car
trains, ways out parallel to the platform, one block per station, at most eight exits, and Bayfront's own colours and sign positions.

## Parts

| File in `src/rail/station/` | Job | Needs |
|---|---|---|
| `facts/*.ts`, one per line, plus `facts/index.ts` | What we know of each station, with sources | nothing |
| `styles.ts` | Named finishes, ceilings, columns and sign styles; one plain style per line | nothing |
| `frame.ts` | Turns distance along a curved platform into map position and back | nothing |
| `layout.ts` | Facts, mapped tracks and exits in; a `Site` out. Pure, no browser | the four above, `fleet.ts` |
| `site.ts` | The `Site` types, and Bayfront's hand-made layout | `frame.ts` |
| `plan.ts` | Where one can stand, for any `Site` | `site.ts` |
| `build.ts` | Triangles for any `Site` in its style | `plan.ts`, `styles.ts` |
| `interior.ts` | Drawing, one station at a time | `build.ts` |

`rail.ts` asks `layout.ts` for the nearest station in place of looking in the fixed `SITES` list.

## Facts

One entry per station: platform arrangement (island, side, stacked), levels and their order, finishes, column and ceiling type, artwork, and
which lines are linked inside the fare gates. Each figure carries `source` (a link) or `judged: true`. Every field is optional.

A missing field falls back to the mapped tracks for layout and to the line's plain style for looks. An entry is `researched: true` only when
its layout has a source and its looks have been compared with photos. `docs/rail.md` lists the researched stations; a test keeps that list and
the facts in step.

Photos are looked at, never stored or copied. Artworks are our own stand-ins, named and credited in the docs.

## Layout rules

1. **Blocks.** Each line at a station gets one block: its platforms, and a concourse. Lines that share platforms, as at Bayfront, share a block.
2. **Frame.** `u` runs along the block's track centreline and `v` lies to its left, so platforms follow curves. Bayfront's frame is the straight case.
3. **Platforms.** An island lies between two tracks where there is room, side platforms outside them where there is not. This is the rule
   `stations.ts` already uses; it moves to one shared function. Length and door positions come from the line's longest train in `fleet.ts`.
4. **Levels.** Underground, facts give the order of levels, and depth is judged unless sourced. Two blocks that cross in plan must be at least
   6 m apart in height. Where a fact changes a track's height, `settle` eases it back to the mapped height, adding no more than 4% to the slope.
5. **Concourse.** Above the platforms underground; below or beside them above ground. It holds a gate line, a service booth, ticket machines and
   stairs or escalators to each platform: at least two flights for metro, one for LRT.
6. **Passages.** One piece, at any angle, made of straight level runs and flights. It is used for ways out to the street and for links between blocks.
7. **Hand changes.** A fact entry may replace any part of the generated `Site`. Bayfront replaces all of it.

## Above-ground stations

`pipeline/viaducts.py` already draws these as open structures. It will also write each station's concourse outline, floor heights and
column positions into `rail.bin`, and the layout uses those as its floors and obstacles. The interior adds only what the baked shape lacks:
stairs, gates, signs, platform furniture and screen doors. The baked shape stays the only source of the slabs, roof and columns.

This needs one rebuild of the map data, done once near the end of the stage, as the only heavy job on the Mac.

## Drawing

- Vertices are placed on the map while building, relative to the station's origin, so curves need no shader work.
- The table of ways out grows to fit the station instead of stopping at eight.
- Signs, colours and materials come from the style. Sign positions follow the plan: gates, flight heads, passages and platforms.
- One station is loaded at a time, as now. The limit is 150,000 triangles a station. If building takes over 8 ms on the Mac, it moves to a worker.

## When something is wrong

- **A layout fails its checks:** the station is closed. Its street markers stay as they are now, and the test prints its name and the reason.
  The list of closed stations is committed, so a newly closed station fails the test.
- **No mapped exit (such as Sentosa Express):** the station is closed, unless a fact gives a way in with a source.
- **An exit inside a building:** that exit is left out. The station stays open if another way in remains.
- **Facts disagree with the map:** a sourced fact wins. If it cannot be laid out, the station is closed; it does not fall back quietly.

## Testing

`test/unit/station.test.ts` runs in Node over every station in `rail.bin`:

- from each way in, a walker reaches every platform and can walk back;
- there is no step off a floor except at a street landing;
- platforms, columns and walls clear the widest train on each track, and blocks do not run into each other;
- the same input gives the same output, all numbers are finite, and the triangle limit holds;
- researched entries have a source or `judged` on every figure.

`test/browser/station.ts` walks the five trial stations from street to platform and saves screenshots. Those are compared by eye with
photos before a station is marked researched. Frame times are compared with the starting commit by alternating rounds, near a station and away from all.

## Order of work

1. Facts, styles and frame, with Bayfront moved onto them and unchanged.
2. Layout for a simple underground island station: Marine Parade.
3. Passages at any angle and links between blocks: Dhoby Ghaut.
4. Above ground: Eunos, then the LRT stop, with the data rebuild.
5. Plain styles, then every other station, and the committed list of closed ones.
6. Docs, browser checks and frame times.

## Not in this stage

Boarding trains, train interiors, doors that open, moving escalators, lifts, toilets, shops, people, changing how trains look outside, and
the exterior roofs of green line stations. Releasing to the live site is a separate decision.
