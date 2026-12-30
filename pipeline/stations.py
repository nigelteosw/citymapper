"""Which mapped buildings belong to an MRT or LRT station. The outsides of above-ground stations come from shells.ts and replace the mapped outline.
The small buildings over a station's entrances stay, but are listed next to it, so that the renderer can put them all away together while the
station itself is drawn."""
import json
import os
import re

import numpy as np
import shapely
from common import NX, NY, TILE, WORK, X0, Y0, to_wgs

STATION = {'train_station', 'station'}


def rail(t): return t.get('building') in STATION or t.get('railway') in STATION or t.get('public_transport') == 'station'


def entrance(kind, area, h, tags):
    """Is a building that stands over a way in the station's own entrance, and not a mall or an office that the way in is inside of?"""
    t = json.loads(tags); name = t.get('name', '')
    if kind == 'transport': return area < 1500 or rail(t)
    return kind in ('other', 'roof', 'construction') and (area < 500 or area < 1000 and h < 16 and (not name or bool(re.search(r'\b(MRT|LRT|Station|Exit)\b', name))))


def mouths():
    """The ground that each way in to a station takes up: its opening, steps and shelter. Nothing else may stand there."""
    f = f'{WORK}/shells.json'; P = [shapely.Polygon(e[5]) for s in json.load(open(f)) for e in s['exits'] if e[5]] if os.path.exists(f) else []
    return np.array(P, object)


class Stations:
    def __init__(self, B):
        have = os.path.exists(f'{WORK}/shells.json')              # not on the very first build: the shapes need the rail layer's track heights
        self.list = json.load(open(f'{WORK}/shells.json')) if have else []; T = np.fromfile(f'{WORK}/shells.bin' if have else os.devnull, '<f4').reshape(-1, 3, 3).astype(float)
        self.parts, self.tile, self.of, self.gone, self.over = [], [], {}, set(), []
        ok = (B.keep & (B.base <= 0) & B.kind.isin(['transport', 'other', 'roof', 'construction'])).values; at = np.nonzero(ok)[0]; geo = B.geometry.values; tree = shapely.STRtree(geo[at]); kind, tags, tall = B.kind.values, B.t.values, B.h.values; part = np.array(['building:part' in t for t in tags])
        for k, s in enumerate(self.list):
            self.tile.append((int((s['at'][0] - X0) // TILE), int((s['at'][1] - Y0) // TILE)))
            parts = [(p['rgb'], T[p['first']:p['first'] + p['count']] + [*s['at'], 0], p['lod']) for p in s['parts']]; self.parts.append(parts)
            big = [t[:, :, :2] for _, t, lod in parts if lod >= 4]
            over = shapely.union_all(shapely.buffer(shapely.make_valid(shapely.polygons(np.concatenate(big))), .3)) if big else shapely.Polygon()
            self.over.append(over.buffer(2.5))
            was = set(self.gone)
            for r in at[tree.query(over, predicate='intersects')] if big else ():
                g = geo[r]; share = shapely.intersection(g, over).area / g.area; t = json.loads(tags[r])
                if (kind[r] == 'transport' and (share > .3 or rail(t))) or (kind[r] in ('roof', 'other') and share > .7): self.gone.add(int(r))
            # a station mapped in parts goes as a whole: the parts joined to one that is replaced, if they stand as high as the tracks, go with it
            new = [r for r in self.gone - was if part[r]]
            while new:
                near = {int(q) for r in new for q in at[tree.query(geo[r], predicate='dwithin', distance=3)] if part[q] and tall[q] > 7 and kind[q] in ('other', 'roof', 'transport') and geo[q].distance(over) < 60} - self.gone; self.gone |= near; new = list(near)
            for _, style, x, y, _, area in s['exits']:
                if style in ('door', 'lift'): continue
                for r in at[np.union1d(tree.query(shapely.Point(x, y), predicate='dwithin', distance=3), tree.query(shapely.Polygon(area).buffer(-.4), predicate='intersects') if area else []).astype(int)]:
                    if r not in self.gone and entrance(kind[r], geo[r].area, tall[r], tags[r]): self.of.setdefault(int(r), k)
        self.of = {r: k for r, k in self.of.items() if r not in self.gone}
        self.where = [(f"{s['name']} station", '', '', f"mrt:{s['slug']}", *[round(float(v), 6) for v in to_wgs.transform(*s['at'])][::-1]) for s in self.list]

    def rows(self, tile, rows):
        """The buildings of a tile in the order to write them, with the station each belongs to: first each station's own, one station after another."""
        mine = [(k, sorted(r for r, q in self.of.items() if q == k)) for k, t in enumerate(self.tile) if t == tile]
        return [(k, rs) for k, rs in mine if rs or self.parts[k]], [r for r in rows if r not in self.of and r not in self.gone]

    def top(self, k): return max(t[:, :, 2].max() for _, t, _ in self.parts[k])

    def clear(self, xy):
        """Which of these places are clear of every station's roof and of its ways in."""
        P = shapely.points(xy); ok = np.ones(len(xy), bool)
        for things, far in ((self.over, 0), ([shapely.Point(e[2], e[3]) for s in self.list for e in s['exits'] if e[1] not in ('door', 'lift')], 5), (mouths(), 1.5)): ok[shapely.STRtree(things).query(P, predicate='dwithin', distance=far)[0]] = False
        return ok

    def tiles(self, B):
        """Every tile that the stations change."""
        g = B.geometry.values[[*self.of, *self.gone]]; c = shapely.get_coordinates(shapely.centroid(g)); e = np.array([e[2:4] for s in self.list for e in s['exits']])
        o = np.array([q for g in self.over if not g.is_empty for q in np.array(g.bounds).reshape(2, 2)])
        return sorted(set(self.tile) | {(int(a), int(b)) for a, b in np.floor((np.r_[c, e, o] - [X0, Y0]) / TILE)})


if __name__ == '__main__':
    import geopandas as gpd
    B = gpd.read_parquet(f'{WORK}/buildings.parquet').reset_index(drop=True); S = Stations(B)
    print(' '.join(f'{i}_{j}' for i, j in S.tiles(B) if 0 <= i < NX and 0 <= j < NY))
