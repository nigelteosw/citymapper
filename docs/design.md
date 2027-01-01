# Singapore 3D: design

**Goal.** A very fast, accurate 3D map of all of Singapore in the browser, on WebGPU, with current building models, using government data where it is the better source.

The README lists the folders and what is in them.

## Decisions
- **TypeScript + raw WebGPU, no 3D engine.** The scene is two primitive types drawn from storage buffers, so an engine would only add overhead.
- **Offline bake, static hosting.** `pipeline/` turns raw data into compact 1 km tiles. The app needs no server or API keys.
- **EPSG:3414 (SVY21)** metres throughout: Singapore's own survey grid, so no web-mercator scale error.

## Accuracy: best source wins, per building
Footprint: HDB's own survey polygons for public housing; OpenStreetMap elsewhere, including `building:part` massing for landmarks. Overture's machine-detected outlines fill gaps only where the satellite raster also shows a building.

Shapes were checked against photos (Wikimedia Commons). The Flyer, Supertrees, ArtScience Museum, Singapore Indoor Stadium and Our Tampines Hub are modelled by hand, one file each, in `buildings/landmarks/` (with Marina Bay Sands, Esplanade, Jewel, the National Stadium, the two conservatories and Lau Pa Sat), as are The Helix, Henderson Waves, Alexandra Arch and the Tanjong Rhu, Cavenagh and Anderson bridges in `buildings/bridges/`.

Places of worship: 161 churches, mosques, temples and synagogues are modelled one by one in `buildings/worship/`, from the parts in `buildings/kit/` (spires, domes, minarets, swallowtail roofs, gopurams). Photos were looked at for shape and colour only; none are in the data. Sizes come from the mapped outline. Heights are the mapped ones where the photos agree, otherwise judged by eye, and the card then says so. About 350 more had no usable photo: `buildings/kit/religions.py` gives them the usual features of their religion on their own outline and height, so they show what a place is, not exactly how it looks. `data/work/worship.json` lists which is which.

Malls are modelled the same way in `buildings/malls/`, on the outlines of the pieces OpenStreetMap maps (`pipeline/sites.py` hands them over), with heights, colours and skins from photos. A tall shop or office building gets a glass front unless its mapped material is stone, concrete or the like, or its mapped colour is warm; then it keeps that colour, with small windows.

Towers round Marina Bay and Raffles Place are modelled in `buildings/towers/`, one file each, with `Tower` from `buildings/kit/tower.py` for tapers, sloped tops, screens and masts. Shapes and colours follow photos; a few skins (MYP Centre, IOI Central Boulevard, Marina One) are guesses.

Every tall building has one of ten facades (plain, bands, fins, curtain glass and so on) and one of ten glass tints. `CLADDING` in `buildings/catalogue.py` names them for known buildings; `pipeline/skins.py` picks one for the rest from use, age and mapped material, so those are plausible, not surveyed. A wall carries its height, storeys (8 bits, so 255 at most), facade and tint in one word. The proportions of each facade are in `src/engine/facades.ts`, which hands them to the shader in the scene uniforms: a lookup array or a switch in the shader slowed every frame. The tints there must match `TINT` in `buildings/kit/tower.py`.

Height, first available:
1. OSM `height`
2. HDB official storey count
3. OSM `building:levels`
4. measured from Google Open Buildings 2.5D (2023 raster), calibrated
5. estimate from building type

The source used is stored with every building and shown in the UI. Terrain is a satellite DEM constrained to the 20 m bands of SLA's contours. Lakes and quarries are held level, and Puaka Hill, which the DEM blurs away, is raised to its published 74 m.

## Rendering
- **Wall** = 16 bytes; the vertex shader expands it to a quad.
- **Triangle** = 24 bytes; roofs, ground, bridges.
- Each kind sends only the numbers its pixels use, shadow maps get positions alone, and wall corners are shared through an index buffer. Most frame time is anti-aliasing the edges of small triangles, so vertex and per-pixel cost both matter; a depth pre-pass was tried and is slower.
- Primitives are grouped in clusters of 64. A compute pass culls clusters (frustum, projected size) for the camera and each shadow cascade, and writes indirect draws. The CPU issues a constant handful of draw calls whatever the view.
- Reversed-Z float depth, MSAA, cascaded sun shadows, procedural facades driven by real storey counts.
- The app renders only when something changes.

## Trees, roads and water

**Trees** are 8 bytes: position, crown radius, species and height variation. The vertex shader grows six forms (forest, rain tree, broadleaf, palm, mangrove, forest emergent) at three levels of detail. Mapped trees come first; `pipeline/ground.py` then plants roadsides, parks, estates and forest where the map is silent, keeping clear of roads, buildings and water.

**Road edges** come from LTA's surveyed kerbs (`pipeline/roads/kerbs.py`). From every 2.5 m of a road's OpenStreetMap line, a ray goes out to either side to the first kerb on the same level, which gives rounded corners, islands and bays. Where a kerb is missing the width falls back to one guessed from the class of road. The measured middle and width are kept with each road, and lane paint, verges, street trees, traffic and lamps use them.

**Road paint** is drawn per pixel. Close up it is LTA's own survey of lane lines, stop lines, hatching and yellow boxes (`pipeline/roads/markings.py`), each a quad a little wider than its line. Farther off, simpler lines take over. Each stretch of carriageway is one quad whose last word holds dash phase, lane count, half width, style and stop lines, taken from OSM `lanes` and `oneway`. Lines break where roads meet. Zebra and signal crossings sit where they are mapped.

**Bridges, viaducts and ramps** get their heights in `pipeline/roads/network.py`, which solves the whole road and rail network as one graph, so ways that share a point share its height. OSM's `layer` only orders crossings; it is never used as a height. Anything crossing overhead is lifted at least 5 m clear, and the lift runs out along the ways joined to it at a drivable grade, so approaches that are not tagged as bridges become ramps. `pipeline/roads/decks.py` builds the shapes: box girders on hammerhead piers where high, solid abutments where low, mitred at bends, with parapets left out where one deck joins another. `pipeline/walkways.py` keeps pavements beside a road bridge level with it. The heights are inferred, not surveyed.

`data/work/network.pkl` holds the solved centre lines: class, half width, tags, node ids, distance, position and surface height for every way. It includes road tunnels. Rail tunnels are left out, so tracks end at the portal.

**Junctions.** OSM maps one junction as several points joined by short roads. For traffic, `pipeline/traffic.py` makes each one a single node, and a vehicle crosses it in one curve; where that would leave the road, the curve passes through points along the mapped lanes. Lanes that do not line up are brought together over the distance a driver would take, and traffic gives way only to paths that cross its own. On the ground, `pipeline/roads/junctions.py` shapes each junction by the kerbs LTA surveyed. `node test/tools/swerve.ts` counts how often vehicles swerve, and `python -m roads.audit` follows every road and every way through a junction to find what is in the way.

**Level ground under roads.** The satellite survey sees tree tops and roofs. `pipeline/level.py` takes out hills that SLA's contours rule out, and eases the ground along every road to the slopes roads are built with, and to nearly flat at junctions; real hills keep their shape. `python -m roads.slopes` lists junctions that lean, steep roads, kinks, and steps where roads meet.

**The Southern Ridges.** The survey is worst under forest, and the bridges there depend on the hills at both ends. `pipeline/ridges.py` runs after `level.py` and fits the ground between Mount Faber and Kent Ridge to known heights: SLA's contours, published bridge heights, and photographs. The hilltop at the east end of Henderson Waves is judged from photographs.

**Bridges you can walk.** A hand-made bridge can give the height of its own deck (`profile` in `@bridge`) and can follow several mapped paths (`ways`). `pipeline/walkways.py` then builds the floor people walk on at that height, and the paths at either end climb to meet it. `test/unit/ridges.test.ts` walks each of these decks from end to end.

**Tunnels and underpasses.** Before the heights are solved, the ground itself is lowered along every public road tunnel (6.9 m for each `layer`) and along roads LTA surveyed as sunk, and roads climb out from there at 8% at most. A road on top of a tunnel stays where it is; a tunnel under a ramp that is still on its way down goes deeper. The depths are therefore inferred. `decks.py` builds floor, walls, roof, strip lights and the front over each entrance, and hands back the holes to cut in the ground. The sea is drawn twice, at its own level off the coast and far down under the land, so that it cannot flood a road below sea level.

**How tunnels are laid out.** OpenStreetMap draws a tunnel as straight pieces, starts an exit in the middle of the road it leaves, and often puts the two directions closer together than their lanes are wide. So before anything is built, `pipeline/roads/bores.py` turns every tunnel into one smooth curve that passes within a metre or so of the mapped points, moves tunnels side by side apart until their walls fit, and gives every exit and entry a lane of its own on its side of the road, 180 m long where the map shows none. A slip road stays level with the main road, in one open hall, until there is room for a wall between them. Lanes are 3.7 m wide, with 2.7 m to the wall by the slow lane and 1.6 m by the fast one, after LTA's Civil Design Criteria and photographs. Extra lanes come and go on the left over 70 m. The roof is 6 m over the road. `python -m roads.network`, run from `pipeline/`, solves it all without building the map.

Lanes come and go one at a time, at least 80 m apart, and an exit's lane starts 180 m before it wherever the tunnel is long enough. Where two tunnels of the same `layer` cross, the lower one goes lower still, as far as its slope allows, and its roof stays under the other's floor.

**Exit signs** (`pipeline/roads/signs.py`, `src/street/signs.ts`) hang 400 m and 150 m before each tunnel exit and at the exit itself, with OpenStreetMap's exit numbers and destinations. Where they stand and what they look like is typical, not surveyed. They come with the street lamps, and their data is part of the manifest.

**Water** has three kinds: open water, inland ponds and quarry lakes, and tidal creeks that dry out, which are drawn as mud and mangrove. Without the last, Pulau Ubin looks flooded.

## Interface

White panels turn dark after sunset. Labels follow the street: green street name signs for towns, brown for attractions, line-coloured codes for stations; schools are plain blue text, shown close up. Search results wear the same signs. The typeface is Hanken Grotesk, served from `src/fonts`.

**Town signs** copy the ones on Singapore's roads: green, a thin white edge, bowed ends, wide-set lettering, and a post down to the place named. The real lettering is Rotis, which is not free, so the signs use Alegreya Sans Bold (SIL Open Font License). Each is painted once and copied to the screen every frame. They show only at middle distances, from 3.5 to 38 km, and fade out nearer or further than that. Towns are placed first, so other names give way to them; a neighbourhood is left out where its town or station already says the same name, and no name is drawn under a panel or cut off by the edge. A name already shown keeps its place over a newcomer of the same kind, a newcomer needs a little more room than one that is there, and names fade in and out, so none blink as the view moves.

**Phones.** Below 700 px wide or 500 px high the map comes first. Colours, Master Plan and Sources sit behind one Layers button. The legend is a single line that, for the Master Plan, lists only the zones on screen, most common first, and opens to the whole list. Either panel closes when the map is touched. Fewer names are drawn.

## Schools

OpenStreetMap puts a school's name on its grounds, not its buildings, so `pipeline/schools.py` reads the grounds and pairs them with MOE's yearly list (data.gov.sg), which gives the official name, level and address. Where MOE's address is far from the mapped grounds, as when a school is in a temporary site, MOE's address wins. Buildings with no name of their own take the school's; named ones show the school in their address. Grounds of schools MOE no longer lists are marked "Former" or "previous site", and can be searched but are not labelled. The result, `data/work/schools.gpkg`, is one row per site in SVY21, for use elsewhere.

## Master Plan overlay

`pipeline/masterplan.py` turns URA's land use parcels (data.gov.sg, Singapore Open Data Licence, indicative only) into a 5 m grid of zone numbers and a second of plot ratios, about 1.2 MB each. It needs only the download, not the city tiles, and also writes `data/work/masterplan.gpkg`, one row per parcel in SVY21, for use elsewhere. Zone colours are those of URA's own legend.

`src/land/masterplan.ts` and its worker fetch and unpack the grid when the layer is switched on; `Renderer.setPlan` drapes it. The shaders have a compile-time `OVERLAY` switch, so while the layer is off nothing is fetched, held in memory or tested per pixel. Trees take the colour of the zone they stand in, one zone per tree, so that woods do not hide it. Picking land uses in the legend colours only those and greys the rest: the colour table and the distant levels are rewritten with the other zones left out, so it costs nothing per frame. Close up, the zone with most say among the four nearest cells wins, which rounds off the grid; far away, averaged colours are used. Surfaces are greyed before tinting so that every colour shown is one in the legend.

## Loading and frame rate

**What to load.** `pipeline/split.py` cuts each baked tile (`data/work/city`) into up to five files by size of detail. Level 0 has the land and anything 60 m or larger; level 4 has things under 4 m. Sizes are weighted as in the renderer's culling: ground still shows when 2.5 times smaller than a wall does, trees only when twice as large. `src/engine/stream.ts` lists the files a view needs: a level is wanted only from where its largest things pass the renderer's own size limit, so the same detail is drawn as with the whole city loaded. The place looked at comes first, then the rest of the view, then the land and large buildings round about in case you turn. That last part is skipped if the browser asks to save data. Everything within 300 m is loaded in full, since walking needs the walls; a walker who arrives before them is moved clear of any building once they are in.

During a flight the destination is loaded, not the ground passed over. A tile's building ids follow from the manifest, so its files can arrive in any order. Over HTTP/1 only six files are requested at once: browsers queue the rest in no fair order, and the most important could wait longest.

On a 390 by 844 screen over a 20 Mbit/s line, the opening view is complete after about 5 s and 10 MB; loading the whole city took 54 s and 113 MB (`test/browser/streaming.ts`). Nothing is dropped from memory again, and the GPU buffers are still sized for the whole city.

**Downloads.** Each file's URL carries a hash of its contents and is kept in the browser's cache storage, so only new or changed files are fetched. A notice shows the size when a view needs a sizeable download. Failed files are retried until they arrive; those whose checksum does not match the manifest are rejected before they reach the GPU. Each file is swapped into place whole. Unpacked files queue for the GPU, nearest first, and each frame takes in about 1.5 ms worth of them, so that several arriving together do not hold up a frame.

**Trains and rails** used to be handed to the GPU whole in every frame, wherever one looked: 2.2 million triangles, against 0.2 million for the city in a view of Chinatown. Rails are now stretches of 32 bytes each, laid out in the vertex shader and sorted into cells, of which only those in view and near enough to show are drawn. Cars are culled one by one, grouped by model, and drawn without their insides beyond 220 m. Nearing a station no longer rebuilds the island's track unless the track seen from the street has moved.

**Pacing.** At most two frames are queued on the GPU and one shadow map is redrawn per frame. Edges are smoothed (4x MSAA) at rest and, where the GPU keeps up, while moving too: without it, thin edges sparkle as the view moves. `src/engine/pace.ts` decides. A frame counts as late only if the GPU was also busy for most of the gap, so a phone that shows 30 pictures a second to save power, or a stall on the processor, does not blur the picture. Smoothing goes first: moving frames then use a second set of pipelines at one sample a pixel, which takes about 40% off the frame. It comes back only between two movements, where the change is not seen, and is tried less often each time it fails. Resolution goes next. Touch screens start without smoothing. `test/tools/smooth.ts` measures this, `test/browser/steady.ts` checks that nothing blinks, and `test/browser/stability.ts` serves the build with faults.

## Standing on things

`src/land/surfaces.ts` answers "what is under me at this height?" for walkers and vehicles. It reads the same triangles that are drawn, so on a flyover it finds the flyover and beneath it the road beneath. The worker that unpacks a tile also picks out its road, track, footbridge and stair tops and its upright concrete, and sorts them into 16 m squares; a lookup then takes well under a microsecond, so any number of wheels can ask every step. Where no tile has arrived it gives the ground. `Walker` uses it to climb ramps and stairs up to 0.6 m a step, to stop at parapets, abutments and piers, and to turn along the edge of a bridge instead of stepping off. `test/browser/bridges.ts` walks over bridges with real input.

**Walking about.** A walk is 2.2 m/s and a run 7 m/s, eased into and out of by `Walker.stroll` on the frame clock. Keys and the stick only say which way (`walker.wish`) and whether to run: Shift, or the Run button on touch screens. The stick (`src/view/stick.ts`) is always on screen and takes the whole corner around it. It starts from where the thumb lands, so a touch never moves you; a small slide is a slow step; nearly straight counts as straight; and past the end of its travel it follows the thumb, so that turning back answers at once. Any other finger looks around. On a phone, Exit and Drive move to the top so that only the stick, Run and the clock are near the thumbs, and everything stays clear of the notch and the home bar (`--left`, `--right`, `--top`, `--foot`).

## Driving

The Drive button puts you in a vehicle in the nearest left lane, with a view from the driver's seat or from behind. `src/drive/drive.ts` is the mode itself (camera, keys, touch pads, speed), and its code is fetched the first time it is used. Traffic comes on with it, and goes off again on leaving if it was off before.

- **Handling** (`src/drive/car.ts`) is easy rather than exact, and has no physics library. The front wheels never turn further than the tyres could hold at that speed, and full lock takes the same time at any speed. Turning hard takes away pull and slows the car, so holding the accelerator through a junction does not run wide. The camera (`Follower` in `src/engine/math.ts`) turns no faster than the vehicle, never swings past it, and smooths out quick left-right steering; from the driver's seat it trails by only a tenth of a second, and smooths out the start and end of ramps. Steps are fixed at 120 a second and the picture is drawn between two of them, so a slow frame changes nothing. It has no browser code, so tests drive it too.
- **On touch screens** two buttons steer and two drive. Each pair is one surface, so a thumb can slide from one to the other and may land a little beside it. Steering eases in while held, is a small correction when tapped, stops short of full lock at speed and returns to the middle when let go (`steerBy` in `src/view/stick.ts`). Tilting the phone can steer instead.
- **What stops you:** building walls, parapets, bridge piers, the sea, faces too steep to climb, and other vehicles. Wheels stand on what `surfaces.ts` finds, so ramps and flyovers work. Trees and lamp posts do not stop you.
- **The road wins.** The map has walls and stairs that stand on a carriageway. `src/land/roads.ts` cuts away the parts of walls that are within the middle 72% of one, and keeps wheels on the road under a stair or slab.
- **Traffic** treats your vehicle as one of its own: it queues behind you. Only those right where you are put down are removed.
- **Near and far.** Your vehicle, and any within about 45 m, get a rounded body with turning wheels, windows and lamps (`src/street/bodywork.ts`). Farther ones keep the simple shapes in `vehicles.ts`. A vehicle never changes from one to the other at a stroke: from 54 to 45 m the close-up body fades in over the simple one, which fades out from 46 to 38 m, once it is covered. Trees change shape in the same spirit: each goes by its own size on screen, and the next shape grows out of the one before (`stage` in `src/engine/shaders.ts`). On a sharp screen, buildings and ground too small to matter are dropped sooner while driving, since nearer things hide nearly all of them: about a fifth fewer triangles, and a few dozen pixels different at most. A vehicle that the camera is inside, such as a van queueing behind you, is not drawn. The interior is only drawn from the driver's seat.

`node test/tools/roadtest.ts [drives] [seed]` drives real roads all over the island without a browser and lists what got in the way; `node test/tools/roadtest.ts tunnels` drives the KPE, the MCE and the CTE from end to end with their exits, then every other road below ground, and also reports low roofs and jolts. With `KEYS=1` it steers as a keyboard does, and it prints how far the car strays from its path: use it after changing the handling. Most of what it lists is its simple driver cutting a corner; lines on the road, near the path, are faults. `test/unit/tunnels.test.ts` follows the CTE, the MCE and the KPE lane by lane and fails where their width jumps, where they turn a corner, or where a vehicle vanishes or jumps ahead of a driver. `test/browser/drive.ts`, `test/browser/drivetraffic.ts`, `test/browser/drivetouch.ts` and `test/safari/safaridrive.swift` drive the app itself.

## Vehicles and street lamps

**Off costs nothing.** The code, the lane data (0.9 MB) and the worker are fetched when Vehicles is switched on, and all of it is dropped when switched off. When no vehicle is in sight the app goes back to sleep.

**Simulation.** `src/street/traffic.ts` knows nothing about drawing. It runs in a worker, five steps a second, on the lanes `pipeline/traffic.py` takes from the same solved road network as is drawn. Vehicles follow the one ahead (the intelligent driver model), keep left, slow for bends, stop at mapped traffic lights and give way to larger roads. Light timings are made up. Drivers look for lights beyond the road they are on (`src/street/ahead.ts`), since the last piece before a junction is often too short to stop in. Speed limits are OpenStreetMap's; vans are held to 70 km/h and heavy vehicles to 60. Only roads near the eye and in view have traffic, up to 5,000 vehicles, or 2,200 on touch screens and small processors. It carries on through the tunnels. An exit from an expressway is taken from the lane that leads to it, and a change of lanes at the join of two roads is spread over the next few seconds. Roads are cut every 250 m, because traffic comes and goes a whole road at a time. `test/tools/traffic.ts` reports speeds.

**Drawing.** Each step hands the GPU both axles of every vehicle now and one step on, and the vertex shader moves them in between, so frames cost the processor next to nothing. All kinds share two draw calls: 124 triangles close by, 88 farther off. While the view is still, the city is drawn once and kept, with its depth; each frame then copies the picture and paints the vehicles over it, farthest first, without writing depth. `test/tools/cost.ts` measures this.

**Models.** `src/street/vehicle-spec.ts` is the one catalogue of vehicles: dimensions, palette, traffic share, handling, seat, lights, cab/cargo and window layout. `bodywork.ts` turns a spec into the close-up body (a car/van profile, a truck cab and cargo box, or a bus shell) and `vehicles.ts` turns the same spec into the simpler distant shape; both shaders read per-kind arrays generated from the catalogue instead of checking kind numbers. Adding a vehicle means adding one entry there, with a builder family and its measurements.

**Bus stops.** Buses keep to the lane by the pavement away from expressways, and draw up at each stop on their road with a place in `life.bin`, front axle 1.4 m past its middle, so that the doors come on either side of those who wait. They stand for 9 to 16 s and go on. A stop too near a junction for a bus to stand clear of it is passed by. `Traffic.calls()` lists the buses that stand with their doors open; the worker hands that to the people. In six simulated minutes in each of four parts of the city the mean speed of all traffic fell by less than 0.3 km/h.

**Lamps** stand at LTA's 126,000 recorded posts. Height, arm and style are typical for the size of the nearest road, not surveyed. They belong to the still city, so they add nothing at rest. After dark they are drawn from any height.

**Beside the road, not in it** (`pipeline/roads/posts.py`). About 11,000 posts would stand in the road as drawn, which covers some narrow dividers, islands and verges. Each moves to the nearest edge of the road surface or deck at its height, up to 12 m, and is left out if it then stands beside another. Where the obstacle is only a car park or lane, the post stays between it and the main road. Under a bridge, only a lamp that fits is drawn.

**Traffic lights** (`src/street/signals.ts`) stand where LTA's Traffic Signal Aspect file has them. LTA does not say what its bearings mean: beside the stop lines, those of posts and walkers' signals are the way they face, overhead ones the way the arm reaches, and arrows the way traffic goes. `serve` in `pipeline/traffic.py` gives each the turn of the road it faces, so it shows what the simulated traffic is doing. Junctions with lights in LTA's file but not in OpenStreetMap are lit too. At LTA's signals for a pedestrian crossing away from any junction, `crossings` in `pipeline/traffic.py` cuts the road so that traffic has somewhere to stop. Cars there have green for 42 s of every 56 and walkers for 8, and crossings within 70 m of one another change together, as the halves of a staggered one do. Posts and heads are part of the still city. The lit lamps are painted with the vehicles while there is traffic; without it they change only when the view is drawn, so they never wake the app.

## People

**Where they walk.** `pipeline/streetlife.ts` lays a line along both sides of local and main roads wherever the map has open ground just past the kerb, 2,435 km in all. What covers the ground is read from the finished tiles, every half metre (`pipeline/footing.ts`), and a line counts only if people to either side of it have room too. Strips less than 11 m wide between two streets, and the middle of divided roads, are not pavements. Each painted crossing gets a short run from the pavement to its kerb at either end, or from kerb to kerb over an island, so that people wait there and cross on the paint, at the lights' turn where it has them. Otherwise the ends are tied together where the ground between is open, past the entrance of a car park, or over the mouth of a small side road with no crossing. The step fails if anyone would walk along a road, so a rebuilt road network is checked too. Pavements are not surveyed. How many people one draws goes by the buildings within 90 m, nearer ones counting for more, and pavements that would have hardly anyone are left out. It also finds the 4,671 bus stops again from the signs and shelters already in the tiles, and ties each to a directed road.

**Simulation.** `src/street/crowd.ts` is like the traffic: no drawing, five steps a second, only near the eye (420 m) and in view, at most 900 people, or 400 on touch screens. It takes 0.1 to 0.3 ms a step. People go on at each corner by chance, busier pavements being likelier; wait for the cars' red, by the same clock as the lamps; and come out of doors and go in again, so that no street empties. At a stop with a roof six can sit. When a bus calls, those who can reach the front door in time get on, and a few get off in the middle. The hour sets how many are about, and rain thins them and puts umbrellas up.

**Drawing.** `src/street/people.ts` builds three figures, of 988, 472 and 92 triangles, for people within 32 m, within 110 m and beyond. One figure serves everyone: each corner says which limb it belongs to and what it is made of, and the vertex shader bends the limbs, picks colours from the person's own bits and folds away the hair, bags and clothes that this person does not have. People write depth, so they stand behind trees and one another; vehicles are painted after them and may pass behind, so the city's depth is put back only at the end (`Layer.after`).

They pause after two minutes in which the map has not been touched, and traffic that came with them does too.

## Ships and fish farms

**Placement** is made once, by `pipeline/ships.py`, and is 24 kB. Anchorages, ferry lines, piers, marinas, naval and police bases and fish farms are where OpenStreetMap maps them. Which vessels are there is made up to look typical: about 180 in port, 180 at anchor, 660 in marinas and 155 under way. Nothing follows a real ship. Berths are found by trying the quay sides near a chosen spot until a hull fits; patrols, tours and tugs follow the cheapest path over a 40 m grid that keeps off the shore. The script reports any course that touches land. Basins mapped as water are drawn on the terrain, a little above the open sea, so each vessel is told how high the water is. Pulau Tekong is a restricted island, so it has the military ferry rather than public bumboats. The fish farms are the mapped net-cage rafts; the few traditional kelongs left are not mapped.

**Movement** needs no simulation. `place` in `src/sea/ships.ts` gives where a vessel is at any moment, from the clock alone. A vessel is worked out again only once it would have shifted by 0.3 pixels, so near ones move every frame and far ones a few times a second, and a frame is drawn only if one of them moved.

**Drawing.** There are 24 kinds, each at three levels of detail, chosen by length on the screen. Ships lying still belong to the still city and cost nothing at rest. Those under way are drawn over the kept picture. Unlike vehicles they write depth, since no fixed order of painting is right for a ship from every side; each is then drawn once more to put the city's depth back (`mend` in `src/engine/renderer.ts`), which costs only the pixels it covers. Simpler shapes use the colours that the detail blends into (`WALL`, `DECKS` and `BOXES` in `src/sea/fleet.ts`), so that a ship does not change colour as it gets farther away. Ships are fetched when switched on. Fish farms always show, and load after the first view. `test/browser/afloat.ts` checks and measures this, and `test/tools/sea.ts` takes pictures.

## Night lights

After dark the city lights itself: `ambient()` in `src/engine/shaders.ts` adds a glow off the haze, so that nothing is black. Close up, light comes from windows, lanterns and the pools below them. From higher up the pools fade out and the roads themselves take over (`streetlight()`), and the lanterns stay as points of light at any height, each giving less once several share a pixel. Built-up land seen from above 1.5 km keeps a faint glow, uneven from block to block; that pattern is made up.

LTA's lamps leave out roads it does not run: Sentosa, the ports, Jurong Island, the airfields, camps, campuses and private estates. `pipeline/nightlights.py` lights those from OpenStreetMap's roads, one lamp about every 35 m beside the road that is drawn, and puts masts in open yards and aprons, and a line of low lamps along the promenades round Marina Bay. These places are guessed. Woods, reservoirs and roads mapped as unlit stay dark.

The Supertrees at Gardens by the Bay glow purple, magenta and blue over a pale bowl and a green trunk, as in photos from Wikimedia Commons. The shader knows them by the colours `buildings/landmarks/supertrees.py` gives their parts, so change both together. Their light show is not animated.

By Marina Bay, landmarks are lit in their own colours, tall towers have lit tops, and the skyline shows in the water (`src/engine/bay.ts`, `src/engine/reflections.ts`). The landmarks' colours follow night photos; which tower has which colour is made up. The water marks its own pixels with alpha 0, and the reflections only add light there, on the bay and on the Singapore River alike. From afar, tall glass towers show lit storeys and runs of windows instead of one even glow.

Night effects must not slow the day, nor the rest of the city. Code in a shader for all ground, roofs or walls costs time even where it never runs, and small lookup arrays and `noise()` cost the most. So the reflections are a layer of their own, landmark light is worked out a corner at a time (`vsRoofLit`), and by day a second set of pipelines leaves the night out (`NIGHT`, `Renderer.byDay()`). Far lamps are not thinned out: it broke the road lines into speckle.

Window colour is chosen per development in `pipeline/lights.py`: homes and hotels are warm, offices and industry mostly cool. Parts of one building, structures resting on others, and numbered towers sharing a name get the same colour. The colours are typical, not surveyed.

## Street structures and façades

`pipeline/walkways.py` builds footbridges, stairs and covered walkways from OSM lines, and bus stops from LTA points turned to face the nearest road. Positions are mapped; sizes are standard ones (5.7 m clearance, 10 m shelter). Bridges get a roof only where OSM tags one.

All street objects share one catalogue in `src/decor/objects.json`: city lamps, traffic signals, tunnel exit signs, bus shelters and surface colours, and station street furniture and street-level signs. `src/decor/street.ts` resolves catalogue entries and seeded procedural variants for station objects (`streetObject` in `vendor/sg-mrt/js/parts/street.js`, `streetSign` in `sign-street.js`) and the pipeline reads the same file for the baked street primitives, so a dimension or palette changes in one place.

Every advert in the map — station wall panels, platform-door panels, the station bus stop and the baked bus-shelter panels — is drawn by `src/decor/adverts.ts`. A seed picks one of the invented local brands, palettes, layouts and vector motifs in the catalogue; `paintAdvert` paints it onto a canvas for any panel shape, and the city shader uses a matching WGSL procedural poster for the baked shelter panels. The old hard-coded advert lists are gone.

Façades are drawn in `src/engine/shaders.ts` by building type and age: openings are ray-shifted to give real depth without geometry. Window layout, HDB accent colours, balconies, shopfronts, rooftop plant rooms and untagged house roofs are typical, not surveyed.
