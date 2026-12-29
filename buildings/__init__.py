"""Buildings of Singapore modelled by hand from reference photos, one file each. See README.md."""
import importlib
import pkgutil
from . import catalogue
from .catalogue import BRIDGES, CLADDING, LANDMARKS, MALLS, TOWERS, WORSHIP

for _part in ('landmarks', 'bridges', 'worship', 'malls', 'towers'):
    _p = importlib.import_module(f'.{_part}', __name__)
    for _m in sorted(m.name for m in pkgutil.iter_modules(_p.__path__)): importlib.import_module(f'.{_part}.{_m}', __name__)

#: every building with an outline, by OpenStreetMap id
MODELS = {**LANDMARKS, **WORSHIP, **MALLS, **TOWERS}


def build(id, z=0.):
    """One building where it stands, with the ground at height z: a list of parts. A part is (colour, triangles, detail) with triangles of
    shape (n, 3, 3) and detail the size in metres of what it shows, or Walls: upright walls meant to carry windows."""
    import numpy as np
    import shapely
    o = catalogue.outlines()[id]
    if id in BRIDGES: return BRIDGES[id].build([np.array(v) for v in o['line']] if BRIDGES[id].ways else np.array(o['line']), lambda x, y: z)
    if 'canopy' in o:
        from .landmarks.supertrees import supertree
        return supertree(*o['canopy'], z)
    return MODELS[id].build(shapely.from_wkt(o['outline']), z, o['height'], {k: shapely.from_wkt(w) for k, w in o.get('pieces', {}).items()})
