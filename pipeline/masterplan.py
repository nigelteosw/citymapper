"""URA Master Plan land use as an overlay. Independent of the city tiles: run any time after the download.

Writes public/city/masterplan.json (grid, zones, plot ratios), masterplan.bin (one zone number per cell) and
masterplan-ratio.bin (one plot ratio number per cell), and, for use outside this app, data/work/masterplan.gpkg
with one row per parcel in SVY21.

Source: URA, "Amendment to Master Plan 2025 Land Use Layer", data.gov.sg, Singapore Open Data Licence. Indicative only.
"""
import gzip
import json
import zlib
import geopandas as gpd
import numpy as np
import pandas as pd
import rasterio
from rasterio.features import rasterize
from common import *

LEFT, TOP, PX, W, H = 2500, 50500, 5, 10800, 7000      # SVY21 metres of the north-west corner, cell size, columns, rows
# Names as URA writes them, with the colours of the legend on URA's own Master Plan map
ZONES = {
    'RESIDENTIAL': ('Residential', '#f4ba82'), 'RESIDENTIAL WITH COMMERCIAL AT 1ST STOREY': ('Residential with commercial at 1st storey', '#e88284'),
    'COMMERCIAL & RESIDENTIAL': ('Commercial & residential', '#35ade5'), 'COMMERCIAL': ('Commercial', '#215199'), 'HOTEL': ('Hotel', '#a59ec6'), 'WHITE': ('White', '#f5f2f2'),
    'BUSINESS PARK': ('Business park', '#007aa0'), 'BUSINESS PARK - WHITE': ('Business park - white', '#007aa0'), 'BUSINESS 1': ('Business 1', '#d5adc7'), 'BUSINESS 1 - WHITE': ('Business 1 - white', '#d5adc7'),
    'BUSINESS 2': ('Business 2', '#b10066'), 'BUSINESS 2 - WHITE': ('Business 2 - white', '#b10066'),
    'RESIDENTIAL / INSTITUTION': ('Residential / institution', '#f09c35'), 'COMMERCIAL / INSTITUTION': ('Commercial / institution', '#9effff'),
    'HEALTH & MEDICAL CARE': ('Health & medical care', '#cc0021'), 'EDUCATIONAL INSTITUTION': ('Educational institution', '#f2f2c1'), 'PLACE OF WORSHIP': ('Place of worship', '#cc0021'), 'CIVIC & COMMUNITY INSTITUTION': ('Civic & community institution', '#cc0021'),
    'OPEN SPACE': ('Open space', '#aab200'), 'PARK': ('Park', '#00a33a'), 'BEACH AREA': ('Beach area', '#faf8c8'), 'SPORTS & RECREATION': ('Sports & recreation', '#a3d39b'), 'WATERBODY': ('Waterbody', '#bfddf4'), 'ROAD': ('Road', '#ffffff'),
    'TRANSPORT FACILITIES': ('Transport facilities', '#93999b'), 'MASS RAPID TRANSIT': ('Mass rapid transit', '#ffffff'), 'LIGHT RAPID TRANSIT': ('Light rapid transit', '#ffffff'), 'UTILITY': ('Utility', '#93999b'),
    'CEMETERY': ('Cemetery', '#9e8900'), 'AGRICULTURE': ('Agriculture', '#8c875b'), 'PORT / AIRPORT': ('Port / airport', '#d1d1d1'), 'RESERVE SITE': ('Reserve site', '#fff370'), 'SPECIAL USE': ('Special use', '#4f6602'),
}

g = gpd.read_file(f'{RAW}/masterplan.geojson').to_crs(CRS)
new = set(g.LU_DESC) - set(ZONES)
assert not new, f'zones without a colour: {new}'
ratio = g.GPR.fillna('').astype(str).str.strip()
ratios = [''] + sorted(set(ratio) - {''})
assert len(ratios) < 256 and len(ZONES) < 63
zi = {k: i + 1 for i, k in enumerate(ZONES)}
at = rasterio.Affine(PX, 0, LEFT, 0, -PX, TOP)
grid = lambda v: rasterize(zip(g.geometry, v), (H, W), transform=at, dtype='u1')
raw = [grid(g.LU_DESC.map(zi)).tobytes(), grid(ratio.map({k: i for i, k in enumerate(ratios)})).tobytes()]
for name, b in zip(('masterplan', 'masterplan-ratio'), raw): open(f'{OUT}/{name}.bin', 'wb').write(gzip.compress(b, 9, mtime=0))
src = json.load(open(f'{RAW}/manifest.json'))['masterplan.geojson']
json.dump(dict(v=f'{zlib.crc32(raw[1], zlib.crc32(raw[0])):08x}', x=LEFT, y=TOP, cell=PX, w=W, h=H, zones=list(ZONES.values()), ratios=ratios,
               updated=pd.to_datetime(src['updated']).strftime('%-d %b %Y'), url=src['url']), open(f'{OUT}/masterplan.json', 'w'), separators=(',', ':'), ensure_ascii=False)
gpd.GeoDataFrame(dict(zone=g.LU_DESC.map(lambda k: ZONES[k][0]), colour=g.LU_DESC.map(lambda k: ZONES[k][1]), plot_ratio=ratio, area_m2=g.area.round(1)), geometry=g.geometry, crs=CRS).to_file(f'{WORK}/masterplan.gpkg')
z = np.frombuffer(raw[0], 'u1'); print(len(g), 'parcels;', f'{(z > 0).sum() * PX * PX / 1e6:.0f} km2 zoned;', f'{g.area.sum() / 1e6:.0f} km2 in the source;', ratios)
