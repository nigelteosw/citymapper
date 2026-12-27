# Singapore 3D: design

**Goal.** A very fast, accurate 3D map of all of Singapore in the browser, on WebGPU, with current building models, using government data where it is the better source.

## Decisions
- **TypeScript + raw WebGPU, no 3D engine.** The scene is two primitive types drawn from storage buffers, so an engine would only add overhead.
- **Offline bake, static hosting.** `pipeline/` turns raw data into compact 1 km tiles. The app needs no server or API keys.
- **EPSG:3414 (SVY21)** metres throughout: Singapore's own survey grid, so no web-mercator scale error.

## Accuracy: best source wins, per building
Footprint: HDB's own survey polygons for public housing; OpenStreetMap elsewhere, including `building:part` massing for landmarks. Overture's machine-detected outlines fill gaps only where the satellite raster also shows a building.

Shapes were checked against photos (Wikimedia Commons). The Flyer, Supertrees and ArtScience Museum are modelled by hand in `pipeline/landmarks.py`.

Height, first available:
1. OSM `height`
2. HDB official storey count
3. OSM `building:levels`
4. measured from Google Open Buildings 2.5D (2023 raster), calibrated
5. estimate from building type

The source used is stored with every building and shown in the UI. Terrain is a satellite DEM constrained to the 20 m bands of SLA's contours.

## Rendering
- **Wall** = 16 bytes; the vertex shader expands it to a quad.
- **Triangle** = 24 bytes; roofs, ground, bridges.
- Primitives are grouped in clusters of 64. A compute pass culls clusters (frustum, projected size) for the camera and each shadow cascade, and writes indirect draws. The CPU issues a constant handful of draw calls whatever the view.
- Reversed-Z float depth, MSAA, cascaded sun shadows, procedural facades driven by real storey counts.
- The app renders only when something changes.

## Street structures and façades

`pipeline/street.py` builds footbridges, stairs and covered walkways from OSM lines, and bus stops from LTA points turned to face the nearest road. Positions are mapped; sizes are standard ones (5.7 m clearance, 10 m shelter). Bridges get a roof only where OSM tags one.

Façades are drawn in `src/shaders.ts` by building type and age: openings are ray-shifted to give real depth without geometry. Window layout, HDB accent colours, balconies, shopfronts, rooftop plant rooms and untagged house roofs are typical, not surveyed.
