# Buildings of Singapore

Landmarks, bridges, places of worship, malls and towers, modelled by hand in Python, one file each. The package gives triangles and walls. It does not need the map that it was made for.

## Using it in another project

You need Python 3.12 with numpy, shapely, mapbox_earcut and scipy. With [uv](https://docs.astral.sh/uv/), in your project:

    uv venv --python 3.12 .venv
    uv pip install --python .venv/bin/python numpy shapely mapbox_earcut scipy

Copy this folder into your project, keeping the name `buildings`:

    cp -R /path/to/this/repo/buildings .

Then build one building by its OpenStreetMap id. Ngee Ann City is `w46515799`:

```python
import buildings

parts = buildings.build('w46515799')            # ground at height 0
raised = buildings.build('w46515799', z=12.5)   # ground at 12.5 m
```

Ids start with `w` for a way and `r` for a relation. Bridges go by name, such as `'The Helix'`. `outlines.json` lists every id with its name.

## What you get

A list of parts. There are two kinds.

**Triangles** are a tuple `(colour, triangles, detail)`.

* `colour` is a whole number, `0xRRGGBB`.
* `triangles` is a numpy array of shape `(n, 3, 3)`: n triangles, three corners each, x, y and z.
* `detail` is the size in metres of what the part shows. You can skip small details when far away. A few parts leave it out.

**Walls** are upright walls that are meant to carry windows. `Walls` is a named tuple.

* `rgb` is the colour in the low 24 bits. The map's renderer uses the higher bits as flags, so mask with `0xffffff`.
* `seg` is an array of shape `(n, 4)`: each wall's x0, y0, x1, y1. The outside is on the right, going from the first end to the second.
* `z0` and `z1` are arrays of n heights: bottom and top.
* `floors` is the number of storeys counted from the ground, for drawing windows.
* `facade` and `glass` choose a window pattern and a glass tint. The lists are in `kit/tower.py`.

If you only want triangles, turn the walls into them:

```python
import numpy as np
import buildings
from buildings.kit.shapes import Walls

def triangles(parts):
    for p in parts:
        if not isinstance(p, Walls):
            yield p[0], p[1]
            continue
        a, b = p.seg[:, :2], p.seg[:, 2:]
        c = lambda xy, z: np.column_stack([xy, z])
        one = np.stack([c(a, p.z0), c(b, p.z0), c(b, p.z1)], 1)
        two = np.stack([c(a, p.z0), c(b, p.z1), c(a, p.z1)], 1)
        yield p.rgb & 0xffffff, np.concatenate([one, two])

for colour, t in triangles(buildings.build('w46515799')):
    print(f'#{colour:06x}', len(t))
```

## Your own outline and height

`buildings.build` uses the outline and height in `outlines.json`. To give your own, call the model:

```python
import shapely
import buildings

outline = shapely.from_wkt(buildings.catalogue.outlines()['w595932319']['outline'])
parts = buildings.MODELS['w595932319'].build(outline, z=0., high=30.)
```

The arguments are `build(outline, z, high, pieces)`.

* `outline` is a shapely polygon in the coordinates below.
* `high` is the height in metres. Only places of worship use it. Landmarks, malls and towers keep the height they were drawn at.
* `pieces` is a dict of the mapped parts of a mall or tower, by id. `outlines.json` has them under `pieces`.

Many models, malls most of all, also put details at fixed positions. Give them an outline where the real building stands, or check the file first.

Bridges are built along a centre line, an array of x, y and deck height. `ground(x, y)` gives the height of the land:

```python
import numpy as np
import buildings

line = np.array(buildings.catalogue.outlines()['The Helix']['line'])
parts = buildings.BRIDGES['The Helix'].build(line, lambda x, y: 0.)
```

`MODELS` leaves out the bridges and the Supertrees. `buildings.build` handles both.

One model, `auto:temenggong`, has no outline in `outlines.json` yet, so `buildings.build` cannot build it. Give `MODELS['auto:temenggong']` your own outline.

## Coordinates

x and y are SVY21 (EPSG:3414), in metres. z is height in metres. Bearings are degrees clockwise from north.

## Folders

    __init__.py      build() and MODELS
    catalogue.py     the list of models and the decorators that add to it
    outlines.json    where each model stands and the outline it is built on
    kit/             shapes and parts shared by the models
    landmarks/       landmarks
    bridges/         footbridges, old bridges and raised forest walks
    worship/         places of worship
    malls/           shopping malls
    towers/          towers

## Adding a building

1. Add a file in the right folder. It is imported by itself.
2. Start it with a one-line docstring: the building's name.
3. Write a function and put its decorator on it. The decorator takes the OpenStreetMap id and the facts.

A place of worship, for example, as `worship/my_temple.py`:

```python
"""My Temple."""
from ..catalogue import place_of_worship
from ..kit.site import TILE, WHITE


@place_of_worship('w123', 180, 12.)             # id, bearing the front faces, height
def my_temple(s):
    s.box(s.fit(1.), 0, 6., WHITE)
    s.hip(s.fit(.5), 6., 4., TILE)
```

`w123` is a placeholder. Use the real id. To try the model before it has an outline, give it one:

```python
import shapely
import buildings

parts = buildings.MODELS['w123'].build(shapely.box(30000, 30000, 30020, 30030))
```

`landmark`, `mall`, `tower` and `bridge` are the other decorators. Look at a file in that folder for what each takes.

4. Add the outline to `outlines.json`. In this repository, with the map data built, run `pipeline/outlines.py` after `walkways.py`:

       cd pipeline && ../.venv/bin/python outlines.py

It writes the whole file again, so do not edit the file by hand here. In a project without the map, add an entry by hand: `name`, `height` and `outline` (WKT).

## Licence and sources

`outlines.json` comes from OpenStreetMap, © OpenStreetMap contributors, under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Keep that credit when you use it.

One outline, `auto:Esri Community Maps@28276,37954`, was not traced in OpenStreetMap. It was found by machine and comes from Esri Community Maps contributors through Overture Maps, also under ODbL. Some heights are estimates from Google Open Buildings 2.5D Temporal (CC BY 4.0 or ODbL). Many others were judged by eye.

The models are drawn by hand from looking at photos. No photo and no downloaded model is included.
