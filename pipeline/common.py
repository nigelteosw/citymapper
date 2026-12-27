import os
import numpy as np
import rasterio
from pyproj import Transformer

os.environ['OGR_GEOJSON_MAX_OBJ_SIZE'] = '0'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW, WORK, OUT = f'{ROOT}/data/raw', f'{ROOT}/data/work', f'{ROOT}/public/city'
os.makedirs(WORK, exist_ok=True)
os.makedirs(OUT, exist_ok=True)

CRS = 3414                       # SVY21 / Singapore TM
X0, Y0, NX, NY = 0, 14000, 60, 42  # tile grid origin and size
TILE = 1000
CELL = 62.5                      # terrain cell; 16 per tile
GW, GH = NX * 16 + 1, NY * 16 + 1

to_svy = Transformer.from_crs(4326, CRS, always_xy=True)
to_wgs = Transformer.from_crs(CRS, 4326, always_xy=True)
to_utm = Transformer.from_crs(CRS, 32648, always_xy=True)


class Terrain:
    """Bilinear-free sampler: matches the renderer's two triangles per cell."""
    def __init__(self):
        self.h = np.load(f'{WORK}/terrain.npy')

    def __call__(self, x, y):
        u = np.clip((np.asarray(x, float) - X0) / CELL, 0, GW - 1.001)
        v = np.clip((np.asarray(y, float) - Y0) / CELL, 0, GH - 1.001)
        i, j = u.astype(int), v.astype(int)
        fu, fv = u - i, v - j
        h = self.h
        a, b, c, d = h[j, i], h[j, i + 1], h[j + 1, i], h[j + 1, i + 1]
        # diagonal from a (SW) to d (NE)
        return np.where(fu >= fv, a + fu * (b - a) + fv * (d - b), a + fv * (c - a) + fu * (d - c))
