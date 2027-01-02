"""Which mapped buildings belong to an MRT or LRT station. The outsides of all stations (above-ground roofs/concourses and underground entrance
pavilions/lift houses) come from station_exteriors.py and replace the mapped outlines so custom models never clip with auto-generated map buildings.
For any station without a custom shell, small buildings over its entrances stay and are listed next to it so the renderer can hide them when the
full station is drawn."""
import json
import os
import re

import numpy as np
import shapely
import shapely.ops
from common import NX, NY, TILE, WORK, X0, Y0, to_wgs

STATION = {'train_station', 'station'}
ENTRANCE_RAIL = {'subway_entrance', 'train_station_entrance'}
REPLACED_KINDS = {'transport', 'other', 'roof', 'construction'}


def rail(t):
    return (t.get('building') in STATION or t.get('railway') in STATION or t.get('railway') in ENTRANCE_RAIL
            or t.get('public_transport') == 'station')


def bus_only(t):
    return t.get('amenity') == 'bus_station' and not rail(t)


def entrance(kind, area, h, tags):
    """Is a building that stands over a way in the station's own entrance, and not a mall or an office that the way in is inside of?"""
    t = json.loads(tags); name = t.get('name', '')
    if bus_only(t): return False
    if kind == 'transport': return area < 1500 or rail(t)
    return kind in ('other', 'roof', 'construction') and (rail(t) or area < 500 or area < 1000 and h < 16 and (not name or bool(re.search(r'\b(MRT|LRT|Station|Exit)\b', name))))


def footprint(parts):
    """2D union of all non-vertical shell triangles (buffered slightly) so both station roofs and smaller entrance pavilions clear the map."""
    tris = [t[:, :, :2] for _, t, _ in parts if len(t)]
    if not tris: return shapely.Polygon()
    all_t = np.concatenate(tris)
    area2 = np.abs((all_t[:, 1, 0] - all_t[:, 0, 0]) * (all_t[:, 2, 1] - all_t[:, 0, 1])
                   - (all_t[:, 1, 1] - all_t[:, 0, 1]) * (all_t[:, 2, 0] - all_t[:, 0, 0]))
    flat = all_t[area2 > .05]
    if not len(flat): flat = all_t
    return shapely.union_all(shapely.buffer(shapely.make_valid(shapely.polygons(flat)), .3))


def mouths():
    """The ground that each way in to a station takes up: its opening, steps and shelter. Nothing else may stand there."""
    f = f'{WORK}/shells.json'; P = [shapely.Polygon(e[5]) for s in json.load(open(f)) for e in s['exits'] if e[5]] if os.path.exists(f) else []
    return np.array(P, object)


def approaches(far=7.):
    """The ground before each way in, where people come and go: no tree or lamp is planted there."""
    return np.array([shapely.Polygon([r[0], r[1], r[1] + (r[1] - r[2]) * k, r[0] + (r[0] - r[3]) * k])
                     for m in mouths() for r in [np.array(m.exterior.coords)[:4]] for k in [far / max(1., np.hypot(*(r[1] - r[2])))]], object)


class Stations:
    def __init__(self, B, shells=None, tris=None, protected=()):
        have = shells is not None or os.path.exists(f'{WORK}/shells.json')    # not on the very first build: the shapes need the rail layer's track heights
        self.list = shells if shells is not None else (json.load(open(f'{WORK}/shells.json')) if have else [])
        T = np.asarray(tris, float).reshape(-1, 3, 3) if tris is not None else np.fromfile(f'{WORK}/shells.bin' if have else os.devnull, '<f4').reshape(-1, 3, 3).astype(float)
        self.parts, self.tile, self.of, self.gone, self.over = [], [], {}, set(), []
        kind, tags, tall = B.kind.values, B.t.values, B.h.values
        parent = B.parent.values if 'parent' in B.columns else np.full(len(B), -1, int)
        osm = B.osm.values if 'osm' in B.columns else np.full(len(B), '', object)
        # Include elevated building:part footprints (base > 0) so upper station roofs/canopies are removed with the station, not left clipping.
        ok = (B.keep & B.kind.isin(list(REPLACED_KINDS))).to_numpy(copy=True)
        if protected:
            prot = set(protected)
            ok &= ~np.isin(osm, list(prot))
        at = np.nonzero(ok)[0]; geo = B.geometry.values; tree = shapely.STRtree(geo[at])
        part = np.array(['building:part' in t for t in tags])
        children = {}
        for idx, p in enumerate(parent):
            if p >= 0: children.setdefault(int(p), []).append(idx)

        def foreign_parent(r):
            p = int(parent[r])
            return p >= 0 and kind[p] not in REPLACED_KINDS

        for k, s in enumerate(self.list):
            self.tile.append((int((s['at'][0] - X0) // TILE), int((s['at'][1] - Y0) // TILE)))
            parts = [(p['rgb'], T[p['first']:p['first'] + p['count']] + [*s['at'], 0], p['lod']) for p in s['parts']]; self.parts.append(parts)
            over = footprint(parts)
            self.over.append(over.buffer(2.5) if not over.is_empty else shapely.Polygon())
            was = set(self.gone)
            for r in at[tree.query(over, predicate='intersects')] if not over.is_empty else ():
                g = geo[r]; share = shapely.intersection(g, over).area / max(g.area, 1e-6); t = json.loads(tags[r])
                if foreign_parent(r) and not rail(t): continue
                if bus_only(t) and share <= .7: continue
                if (kind[r] == 'transport' and (share > .2 or rail(t))) or (
                    kind[r] in ('roof', 'other', 'construction') and (
                        share > .5 or (rail(t) and share > .15) or (entrance(kind[r], g.area, tall[r], tags[r]) and share > .25)
                    )
                ):
                    self.gone.add(int(r))
            # If a parent station building is removed, remove all of its building:part children too (including upper parts with base > 0).
            for r in list(self.gone - was):
                for ch in children.get(r, ()):
                    if ok[ch]: self.gone.add(int(ch))
            # A station mapped in parts goes as a whole: parts joined to one that is replaced go with it if they touch the shell or stand at track height.
            new = [r for r in self.gone - was if part[r]]
            near_shell = over.buffer(3.) if not over.is_empty else shapely.Polygon()
            while new:
                near = {
                    int(q) for r in new for q in at[tree.query(geo[r], predicate='dwithin', distance=3)]
                    if part[q] and not foreign_parent(q) and not bus_only(json.loads(tags[q]))
                    and ((tall[q] > 7 and geo[q].distance(over) < 60) or (not near_shell.is_empty and geo[q].intersects(near_shell)))
                } - self.gone
                self.gone |= near; new = list(near)
            for _, style, x, y, _, area in s['exits']:
                if style == 'door': continue
                hits = np.union1d(
                    tree.query(shapely.Point(x, y), predicate='dwithin', distance=3),
                    tree.query(shapely.Polygon(area).buffer(-.4), predicate='intersects') if area else np.array([], int),
                ).astype(int)
                for r in at[hits]:
                    if r in self.gone or (foreign_parent(r) and not rail(json.loads(tags[r]))): continue
                    if entrance(kind[r], geo[r].area, tall[r], tags[r]):
                        if parts: self.gone.add(int(r))        # custom shell replaces the entrance building so they never clip
                        else: self.of.setdefault(int(r), k)    # fallback when a station has no custom shell
                        for ch in children.get(int(r), ()):
                            if ok[ch]:
                                if parts: self.gone.add(int(ch))
                                else: self.of.setdefault(int(ch), k)
        self.of = {r: k for r, k in self.of.items() if r not in self.gone}
        self.where = [(f"{s['name']} station", '', '', f"mrt:{s['slug']}", *[round(float(v), 6) for v in to_wgs.transform(*s['at'])][::-1]) for s in self.list]

    def rows(self, tile, rows):
        """The buildings of a tile in the order to write them, with the station each belongs to: first each station's own, one station after another."""
        mine = [(k, sorted(r for r, q in self.of.items() if q == k)) for k, t in enumerate(self.tile) if t == tile]
        return [(k, rs) for k, rs in mine if rs or self.parts[k]], [r for r in rows if r not in self.of and r not in self.gone]

    def top(self, k): return max(t[:, :, 2].max() for _, t, _ in self.parts[k])

    def clear(self, xy):
        """Which of these places are clear of every station's roof/pavilions and of its ways in."""
        P = shapely.points(xy); ok = np.ones(len(xy), bool)
        for things, far in ((self.over, 0), ([shapely.Point(e[2], e[3]) for s in self.list for e in s['exits'] if e[1] != 'door'], 5), (mouths(), 1.5), (approaches(), 1.)):
            non_empty = [g for g in things if not g.is_empty]
            if non_empty: ok[shapely.STRtree(non_empty).query(P, predicate='dwithin', distance=far)[0]] = False
        return ok

    def clear_walkways(self, xy):
        """Which walkway/footbridge/stair points are clear of every station shell, its exits, and elevated station access bridges."""
        if not len(xy): return np.ones(0, bool)
        P = shapely.points(xy); ok = np.ones(len(xy), bool)
        links = []
        for s, ov in zip(self.list, self.over):
            if ov.is_empty or not s.get('pads'): continue
            for e in s['exits']:
                if e[1] == 'door': continue
                ep = shapely.Point(e[2], e[3])
                d = ov.distance(ep)
                if 0 < d < 45:
                    a, b = shapely.ops.nearest_points(ov, ep)
                    links.append(shapely.LineString([a, b]).buffer(4.5))
        for things, far in (
            (self.over, 1.5),
            ([shapely.Point(e[2], e[3]) for s in self.list for e in s['exits'] if e[1] != 'door'], 6.0),
            (mouths(), 2.5),
            (links, 0.0),
        ):
            non_empty = [g for g in things if not g.is_empty]
            if non_empty: ok[shapely.STRtree(non_empty).query(P, predicate='dwithin', distance=far)[0]] = False
        return ok

    def tiles(self, B):
        """Every tile that the stations change."""
        idx = [*self.of, *self.gone]
        c = shapely.get_coordinates(shapely.centroid(B.geometry.values[idx])) if idx else np.zeros((0, 2))
        e = np.array([e[2:4] for s in self.list for e in s['exits']]).reshape(-1, 2)
        o = np.array([q for g in self.over if not g.is_empty for q in np.array(g.bounds).reshape(2, 2)]).reshape(-1, 2)
        return sorted(set(self.tile) | {(int(a), int(b)) for a, b in np.floor((np.r_[c, e, o] - [X0, Y0]) / TILE)})


if __name__ == '__main__':
    import geopandas as gpd
    B = gpd.read_parquet(f'{WORK}/buildings.parquet').reset_index(drop=True); S = Stations(B)
    print(' '.join(f'{i}_{j}' for i, j in S.tiles(B) if 0 <= i < NX and 0 <= j < NY))
