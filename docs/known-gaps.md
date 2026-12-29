# What is missing or guessed

The map is built from public data and hand models, but some details are not published anywhere. This page lists what is estimated or invented, so nobody has to guess whether the model is guessing. The design notes in [design.md](design.md) explain how each part is made.

If you know one of these places, an [issue](../../../issues/new/choose) with what you saw and where you stood is all it takes.

## Heights, footprints and shapes

| Topic | What is known | What is guessed or estimated |
|---|---|---|
| Building height | OpenStreetMap `height`, HDB storey counts, OpenStreetMap `building:levels` | Measured from Google Open Buildings 2.5D satellites, or estimated from the kind of building. The source used is stored with every building and shown when you click it ([design.md](design.md#accuracy-best-source-wins-per-building)) |
| Building outline | HDB's own survey polygons for public housing; OpenStreetMap elsewhere | Overture machine-detected outlines only where the satellite raster also shows a building |
| Hand-modelled buildings | Mapped outlines, mapped heights where photos agree, and shapes and colours read from photos | Some heights judged by eye, and a building's file says so |
| Places of worship | 161 modelled one by one from photos and mapped outlines | About 350 more have no usable photo and get typical features for their religion (`buildings/kit/religions.py`): what it is, not exactly how it looks |
| Towers round Marina Bay and Raffles Place | Shapes and colours follow photos | A few skins are guesses: MYP Centre, IOI Central Boulevard, Marina One |
| Facades and glass | Known buildings are named in `CLADDING` in `buildings/catalogue.py` | The rest get one of ten facades and ten glass tints chosen from use, age and mapped material (`pipeline/skins.py`). Plausible, not surveyed |
| Small detail | Building type, age and mapped tags | Window layout, HDB accent colours, balconies, shopfronts, rooftop plant rooms and untagged house roofs are typical, not surveyed |

## Roads, bridges and tunnels

| Topic | What is known | What is guessed or estimated |
|---|---|---|
| Road edges | LTA's surveyed kerbs (`pipeline/roads/kerbs.py`) | Where a kerb is missing, width falls back to a guess from the road class |
| Bridge, viaduct and ramp heights | OpenStreetMap ways and crossings (`pipeline/roads/network.py`); `layer` only orders crossings, it is never a height | Heights are solved by the pipeline so roads clear what they cross and run out at a drivable grade. Inferred, not surveyed |
| Tunnels | Mapped public road tunnels and LTA's sunk roads | Depths follow 6.9 m per `layer`, climb out at 8% at most, side-by-side walls and 180 m exit lanes are worked out. Inferred ([design.md](design.md#tunnels-and-underpasses)) |
| Tunnel exit signs | OpenStreetMap exit numbers and destinations | Position (400 m and 150 m before, and at the exit) and appearance are typical, not surveyed |
| Lane paint | LTA's survey of lane lines, stop lines, hatching and yellow boxes | Simpler lines take over from farther away |
| Junction shapes | LTA's kerbs | Lane connections through junctions are smoothed by the traffic pipeline |
| Level ground under roads | Satellite terrain and SLA contours | Hills the contours rule out are eased, and ground is sloped along roads; true heights differ by a little |

## Night and lighting

| Topic | What is guessed |
|---|---|
| Window colour | Chosen per development in `pipeline/lights.py` from typical use (homes and hotels warm, offices and industry mostly cool), not surveyed |
| Landmark night colours | Follow night photos, but which tower has which colour is made up |
| Lamps on smaller roads | LTA's 126,000 posts are where they say; height, arm and style are typical for the road. For roads LTA does not run (Sentosa, the ports, Jurong Island, airfields, camps, campuses, private estates) lamps are placed from OpenStreetMap roads at about one every 35 m |
| Far built-up glow | Made up, uneven from block to block |
| Traffic light timing | Made up; signals change with the simulated traffic |

## Traffic, ships and fish farms (not live)

| Topic | What is real | What is made up |
|---|---|---|
| Vehicles | Road network, lanes, speed limits, mapped signals and turning lanes | Which vehicles are where, how many, and every movement. Traffic is simulated (intelligent driver model), not live |
| Ships | Anchorages, ferry lines, piers, marinas, naval and police bases and fish farms where OpenStreetMap maps them | Which vessel is where and its course. About 180 in port, 180 at anchor, 660 in marinas and 155 under way; nothing follows a real ship |
| Fish farms | Mapped net-cage rafts | The few traditional kelongs left are not mapped and not shown |

## Data and overlays

| Topic | What to know |
|---|---|
| Master Plan | URA's land use and plot ratios are indicative only and not for survey or legal use; zone colours are URA's |
| Schools | OpenStreetMap grounds are paired with MOE's yearly list; a school MOE no longer lists is marked "Former" |
| Terrain | Satellite DEM constrained by SLA contours; some hills and basins are adjusted (see [design.md](design.md#accuracy-best-source-wins-per-building)) |
| Coordinates | EPSG:3414 (SVY21) metres, Singapore's own survey grid |

## How to help

- **Spot a mistake?** [Open an issue](../../../issues/new/choose) with the place, where you were looking from, and what is different. Photos must be your own and must not show faces.
- **Have a source?** A link or official figure is fine; keep anything copied out of the project.
- **Fix it yourself?** [CONTRIBUTING.md](../CONTRIBUTING.md) shows where to look and how to check a change.
