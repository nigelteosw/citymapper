"""MRT and LRT routes, stations and tunnels, from OpenStreetMap and LTA's station exits. Writes rail.bin and its checksum in the manifest.

Routes come from the OSM route relations for the lines in service (subway, light_rail, monorail; under-construction JRL and the airport
skytrain are left out). Above-ground track heights and alignment come from network.pkl, so trains sit on the viaducts and tracks the map
already draws. Underground stretches carry an approximate depth from the mapped layer; these are drawn as a cutaway tunnel layer and are
not surveyed. Stations, exits and codes come from LTA's exit points and OSM station nodes. Can run by itself after ground.py and index.py."""
import gzip
import json
import math
import os
import re
import zlib
from collections import defaultdict

import geopandas as gpd
import numpy as np
import osmium
import pickle
import shapely
from common import *
import viaducts
import exits as doors
import pandas

MAGIC = 'SGRL1'
STEP = 12.                              # metres between samples along a route
RAIL = f'{OUT}/rail.bin'

LINES = {
    'NS': ('North-South Line', '#D42E12'),
    'EW': ('East-West Line', '#009645'),
    'NE': ('North-East Line', '#9900AB'),
    'CC': ('Circle Line', '#FA9E0D'),
    'DT': ('Downtown Line', '#005EC4'),
    'TE': ('Thomson–East Coast Line', '#9D5B25'),
    'BP': ('Bukit Panjang LRT', '#708270'),
    'SK': ('Sengkang LRT', '#708270'),
    'PG': ('Punggol LRT', '#708270'),
    'SE': ('Sentosa Express', '#5A2D82'),
}
REF_LINE = {'EWL': 'EW', 'NSL': 'NS', 'NEL': 'NE', 'CCL': 'CC', 'DTL': 'DT', 'TEL': 'TE', 'BPLRT': 'BP', 'SKLRT': 'SK', 'PGLRT': 'PG'}
CODE_LINE = {'NS': 'NS', 'EW': 'EW', 'NE': 'NE', 'CC': 'CC', 'CE': 'CC', 'DT': 'DT', 'TE': 'TE', 'BP': 'BP',
             'SW': 'SK', 'SE': 'SK', 'ST': 'SK', 'PW': 'PG', 'PE': 'PG', 'PT': 'PG'}
SKIP_CODES = ('JE', 'JS', 'JW', 'DE')        # Jurong Region Line, under construction
SKIP_REFS = {'JRL'}
EXIT_NAMES = {'CC9': 'Paya Lebar', 'CC30': 'Keppel', 'CC31': 'Cantonment', 'CC32': 'Prince Edward Road', 'DT4': 'Hume', 'DT18': 'Telok Ayer',
              'DT36': 'Xilin', 'DT37 / TE31': 'Sungei Bedok', 'TE30': 'Bedok South', 'NE18': 'Punggol Coast'}
# how deep below the ground each mapped layer is put in the cutaway. A guess, not surveyed: the map is drawn, not driven through.
def depth_of(layer):
    try: n = abs(int(float(layer)))
    except (TypeError, ValueError): n = 2
    return 8.0 + 4.2 * min(max(n, 1), 6)


def norm(name):
    return re.sub(r'[^a-z0-9]', '', (name or '').lower())


def to_xy(lon, lat):
    x, y = to_svy.transform(lon, lat); return float(x), float(y)


def main():
    T = Terrain()
    L = gpd.read_parquet(f'{WORK}/lines.parquet')
    tags = [json.loads(t) for t in L.tags]
    by_osm = {int(o): i for i, o in enumerate(L.osm)}
    geoms = L.geometry.values
    pkl = pickle.load(open(f'{WORK}/network.pkl', 'rb'))

    # Above-ground rail ways, with their solved heights. pkl keys are lines.parquet row numbers.
    above = {}
    for i, w in pkl.items():
        if w.get('cls') == 'rail' and isinstance(i, int) and 0 <= i < len(L):
            osm = int(L.osm.iloc[i]); xy = np.asarray(w['xy'], float); z = np.asarray(w['z'], float)
            if len(xy) != len(z) or len(xy) < 2: continue
            above[osm] = (xy, z)

    # Read route relations and the stop nodes they use.
    routes_raw, stop_refs, station_elems = [], set(), []
    for o in osmium.FileProcessor(f'{RAW}/osm.pbf', osmium.osm.RELATION | osmium.osm.NODE | osmium.osm.WAY).with_locations():
        if o.is_relation():
            t = dict(o.tags)
            if t.get('route') not in ('subway', 'light_rail', 'monorail'): continue
            name = t.get('name') or ''
            if 'Skytrain' in name or t.get('ref') in SKIP_REFS: continue
            ways = [m.ref for m in o.members if m.type == 'w']
            stops = [m.ref for m in o.members if m.type == 'n' and (m.role or '').startswith('stop')]
            if not ways or any(w in by_osm and tags[by_osm[w]].get('railway') == 'construction' for w in ways): continue
            routes_raw.append((o.id, t, ways, stops)); stop_refs.update(stops)
        elif o.is_node():
            t = dict(o.tags)
            if t.get('railway') in ('station', 'stop', 'halt'):
                station_elems.append((t.get('name:en') or t.get('name') or '', t.get('ref', ''), t.get('railway'), o.location.lon, o.location.lat))
            if o.id in stop_refs: pass
        else:
            t = dict(o.tags)
            if t.get('railway') in ('station', 'stop', 'halt'):
                ns = [n for n in o.nodes if n.location.valid()]
                if ns:
                    station_elems.append((t.get('name:en') or t.get('name') or '', t.get('ref', ''), t.get('railway'),
                                          sum(n.location.lon for n in ns) / len(ns), sum(n.location.lat for n in ns) / len(ns)))

    # Station nodes used by route relations, with coordinates.
    stop_xy = {}
    for o in osmium.FileProcessor(f'{RAW}/osm.pbf', osmium.osm.NODE):
        if o.id in stop_refs: stop_xy[o.id] = to_xy(o.location.lon, o.location.lat) + (o.tags.get('name:en') or o.tags.get('name') or '',)

    # Stations: one per LTA exit group, with OSM station coordinates and line codes where they match.
    ex = doors.placed()      # the LTA points, moved out of the traffic where they fall in it
    ex['n'] = ex.STATION_NA.str.replace(r' (MRT|LRT) STATION$', '', regex=True).str.title()
    ex['n'] = [EXIT_NAMES.get(n.upper(), n) for n in ex.n]
    lta_names = {norm(n): n for n in ex.n.unique()}
    stations, station_by_name, osm_match = [], {}, {}
    for (n,), g in ex.groupby(['n']):
        exits = []
        for r in g.itertuples():
            code = re.sub(r'^Exit\s+', '', str(r.EXIT_CODE)).strip()
            ex_x, ex_y = float(r.geometry.x), float(r.geometry.y)
            exits.append([code, round(ex_x, 1), round(ex_y, 1), round(float(T(ex_x, ex_y)), 1)])
        stations.append(dict(name=n, codes=[], lines=[], x=round(float(g.geometry.x.mean()), 1), y=round(float(g.geometry.y.mean()), 1), exits=exits))
        station_by_name[norm(n)] = len(stations) - 1
    # OSM names: station elements give codes and a better platform-centre position than the average of exits.
    osm_xy = {}
    for name, ref, kind, lon, lat in station_elems:
        k = norm(name)
        if k not in osm_xy:
            osm_xy[k] = to_xy(lon, lat)
        codes = [c.strip().upper() for c in re.split(r'[;,/]', ref or '') if re.fullmatch(r'(?:[A-Z]{1,3}\d+[A-Z]?|[A-Z]{2,3}C)', c.strip().upper() or '')]
        codes = [c for c in codes if not c.startswith(SKIP_CODES)]
        if k in station_by_name:
            s = stations[station_by_name[k]]
            for c in codes:
                if c not in s['codes']: s['codes'].append(c)
            if kind == 'station' and k in osm_xy:
                x, y = osm_xy[k]
                if math.hypot(x - s['x'], y - s['y']) < 800: s['x'], s['y'] = round(x, 1), round(y, 1)
        elif kind == 'station' and name and not any(w in name for w in ('Loop', ' - ')):
            # A station on a line that LTA has no exits for (Sentosa Express), or a name that differs slightly.
            continue

    # Rename any remaining OSM stop names that match an LTA station by loose key (e.g. HarbourFront / Harbourfront).
    def station_index(name, xy=None):
        k = norm(name)
        if k in station_by_name: return station_by_name[k]
        if name.startswith('Sengkang - '): return station_by_name.get(norm('Sengkang'))
        if name.startswith('Punggol - '): return station_by_name.get(norm('Punggol'))
        if xy is not None and name and not any(w in name for w in ('Loop', ' - ')):
            idx = len(stations); stations.append(dict(name=name, codes=[], lines=[], x=round(xy[0], 1), y=round(xy[1], 1), exits=[])); station_by_name[k] = idx; return idx
        return None

    # Assemble routes.
    routes, line_of_way, tunnels_by_way = [], {}, {}
    for rid, t, ways, stops in routes_raw:
        ref = (t.get('ref') or '').upper(); name = t.get('name') or ''
        line = REF_LINE.get(ref)
        if line is None and 'Sentosa Express' in name: line = 'SE'
        if line is None: continue
        parts, gaps, above_n, under_n = [], 0, 0, 0
        for w in ways:
            i = by_osm.get(w)
            if i is None: continue
            tg = tags[i]
            if tg.get('railway') not in ('subway', 'light_rail', 'monorail', 'rail'): continue
            if w in above:
                xy, z = above[w]; vis = np.ones(len(xy), bool); z = z.copy(); dpt = np.zeros(len(xy))
            else:
                xy = shapely.get_coordinates(geoms[i]); vis = np.zeros(len(xy), bool); z = np.full(len(xy), np.nan)
                dpt = np.full(len(xy), depth_of(tg.get('layer', -2)))
                if len(xy) > 1: tunnels_by_way[w] = (line, xy, dpt, tg)
            parts.append([xy, z, vis, dpt]); above_n += int(vis.sum()); under_n += int((~vis).sum())
        if not parts: continue
        # Stitch the member ways in order, turning a way round when its far end is nearer.
        X, Y, Z, V, D = [], [], [], [], []
        prev = None
        for xy, z, vis, dpt in parts:
            arr = xy; zz = z; vv = vis; dd = dpt
            if prev is not None:
                d0 = math.hypot(arr[0, 0] - prev[0], arr[0, 1] - prev[1]); d1 = math.hypot(arr[-1, 0] - prev[0], arr[-1, 1] - prev[1])
                if d1 < d0: arr, zz, vv, dd = arr[::-1], zz[::-1], vv[::-1], dd[::-1]
                elif d0 > 40: gaps += 1
            if len(X) and math.hypot(arr[0, 0] - X[-1], arr[0, 1] - Y[-1]) < .05: arr, zz, vv, dd = arr[1:], zz[1:], vv[1:], dd[1:]
            X.extend(arr[:, 0].tolist()); Y.extend(arr[:, 1].tolist()); Z.extend(zz.tolist()); V.extend(vv.tolist()); D.extend(dd.tolist())
            prev = (X[-1], Y[-1])
        if len(X) < 2: continue
        px, py, pz, pv, pd = map(np.asarray, (X, Y, Z, V, D))
        sd = np.r_[0, np.cumsum(np.hypot(np.diff(px), np.diff(py)))]
        length = float(sd[-1]);
        if length < 50: continue
        loop = (t.get('from') and t.get('from') == t.get('to')) or ('Loop' in name) or ('↻' in name) or ('↺' in name) or math.hypot(px[0] - px[-1], py[0] - py[-1]) < 45
        if loop and math.hypot(px[0] - px[-1], py[0] - py[-1]) > 1:
            # close the ring
            px, py = np.r_[px, px[0]], np.r_[py, py[0]]; pz = np.r_[pz, pz[0]]; pv = np.r_[pv, pv[0]]; pd = np.r_[pd, pd[0]]
            sd = np.r_[sd, sd[-1] + math.hypot(px[-2] - px[-1], py[-2] - py[-1])]; length = float(sd[-1])
        # Resample evenly.
        n = max(2, int(math.ceil(length / STEP)) + 1); u = np.linspace(0, length, n)
        qx = np.interp(u, sd, px); qy = np.interp(u, sd, py)
        # Height: above-ground from the solved network, underground approximate below the terrain.
        vis_raw = pv.astype(float); qv = np.interp(u, sd, vis_raw) > .5
        good = np.isfinite(pz); qz = np.interp(u, sd, np.where(good, pz, 0))
        if not good.all():
            # fill NaNs either side; where the whole way is underground the terrain height is used below
            if good.any(): qz = np.interp(u, sd[good], pz[good])
            else: qz = np.zeros(n)
        qd = np.interp(u, sd, pd)
        gz = T(qx, qy)
        qz = np.where(qv, qz, gz - qd)
        # Smooth and ramp the underground runs from the portal height.
        i = 0
        while i < n:
            if qv[i]: i += 1; continue
            j = i
            while j + 1 < n and not qv[j + 1]: j += 1
            seg = qz[i:j + 1].copy(); k = 5
            if len(seg) > k:
                pad = np.pad(seg, k // 2, mode='edge'); seg = np.convolve(pad, np.ones(k) / k, 'valid')
            left = i - 1 if i > 0 else (n - 1 if loop else None); right = j + 1 if j + 1 < n else (0 if loop else None)
            ramp = max(1, min(8, len(seg) // 3))
            for a in range(min(ramp, len(seg))):
                z0 = qz[left] if left is not None else gz[i] - qd[i]
                t_ = (a + 1) / (ramp + 1); t_ = t_ * t_ * (3 - 2 * t_); seg[a] = z0 + (seg[a] - z0) * t_
            for a in range(min(ramp, len(seg))):
                b = len(seg) - 1 - a; z0 = qz[right] if right is not None else gz[j] - qd[j]
                t_ = (a + 1) / (ramp + 1); t_ = t_ * t_ * (3 - 2 * t_); seg[b] = z0 + (seg[b] - z0) * t_
            qz[i:j + 1] = seg; i = j + 1
        pts = [[round(float(qx[k]), 1), round(float(qy[k]), 1), round(float(qz[k]), 1), 1 if qv[k] else 0] for k in range(n)]
        # Stops: project the relation's stop nodes onto the route.
        stop_list, seen = [], set()
        for r in stops:
            info = stop_xy.get(r)
            if not info: continue
            sx, sy, sname = info; si = station_index(sname, (sx, sy))
            if si is None: continue
            d2 = (qx - sx) ** 2 + (qy - sy) ** 2; k = int(np.argmin(d2))
            if math.sqrt(float(d2[k])) > 350: continue
            dist = float(u[k]); nm = stations[si]['name']
            if (si, nm) in seen and stop_list and nm == stop_list[-1][2]: continue
            seen.add((si, nm)); stop_list.append([round(dist, 1), si, nm])
        stop_list.sort(key=lambda q: q[0])
        # collapse same station in a loop listed twice at start/end
        uniq = []
        for q in stop_list:
            if uniq and q[1] == uniq[-1][1] and q[0] - uniq[-1][0] < 30: continue
            uniq.append(q)
        for q in uniq:
            s = stations[q[1]]
            if line not in s['lines']: s['lines'].append(line)
        for w in ways:
            line_of_way.setdefault(w, line)
        routes.append(dict(id=str(rid), line=line, name=name, from_=t.get('from', ''), to=t.get('to', ''), loop=bool(loop), len=round(length, 1),
                           pts=pts, stops=uniq, ways=len(ways), gaps=gaps))

    # Tunnels: one tube per unique underground way, with the same terrain-following height as its route.
    tunnels = []
    for w, (line, xy, dep, tg) in tunnels_by_way.items():
        if len(xy) < 2: continue
        sd = np.r_[0, np.cumsum(np.hypot(*np.diff(xy, axis=0).T))]; length = float(sd[-1])
        if length < 10: continue
        n = max(2, int(math.ceil(length / STEP)) + 1); u = np.linspace(0, length, n)
        qx = np.interp(u, sd, xy[:, 0]); qy = np.interp(u, sd, xy[:, 1]); gz = T(qx, qy)
        qd = np.full(n, float(dep[0])) if np.ptp(dep) < .01 else np.interp(u, sd, dep)
        z = gz - qd
        k = 7
        if len(z) > k:
            z = np.convolve(np.pad(z, k // 2, mode='edge'), np.ones(k) / k, 'valid')
        tunnels.append(dict(line=line, pts=[[round(float(qx[k]), 1), round(float(qy[k]), 1), round(float(z[k]), 1)] for k in range(n)]))

    # What the map's own buildings already cover: an exit inside one gets no canopy, and a station under one gets no roof.
    B = gpd.read_parquet(f'{WORK}/buildings.parquet', columns=['geometry', 'h', 'base', 'kind', 'keep'])
    B = B[B.keep]; tree = shapely.STRtree(B.geometry.values); heights = B.h.values; halls = (B.kind == 'transport').values      # an above-ground station's own footprint is drawn with its roof
    # an exit is indoors when a building other than the station's own transport footprint covers it
    cover = shapely.STRtree(B[~halls].geometry.values)
    for s in stations:
        for e in s['exits']:
            if len(cover.query(shapely.Point(e[1], e[2]), predicate='within')): e.append(1)
    roofed = defaultdict(set)
    for route in routes:
        for d, si, _ in route['stops']:
            at = np.r_[[p[:3] for p in route['pts']]]; u = np.linspace(0, route['len'], len(at)); q = np.linspace(d - 50, d + 50, 11)
            x, y, z = (np.interp(q, u, at[:, k]) for k in range(3))
            hit, b = tree.query(shapely.points(x, y), predicate='within')
            covered = {int(i) for i, k in zip(hit, b) if T(x[i], y[i]) + heights[k] > z[i] + 4.5 or halls[k] and T(x[i], y[i]) + 5 < z[i]}
            if len(covered) > 5: roofed[si].add(route['line'])
    stations_out = []
    for i, s in enumerate(stations):
        row = dict(name=s['name'], codes=s['codes'], lines=s['lines'], x=s['x'], y=s['y'], exits=s['exits'], **({'roofed': sorted(roofed[i])} if i in roofed else {}))
        try:
            v = viaducts.concourse(s['x'], s['y'], T)
            if v: row['viaduct'] = v
        except Exception as e:
            print('viaduct concourse skipped for', s['name'], e)
        stations_out.append(row)
    doc = dict(v=MAGIC, lines={k: {'name': v[0], 'colour': v[1]} for k, v in LINES.items()}, routes=routes, tunnels=tunnels, stations=stations_out)
    raw = gzip.compress(json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode(), 9, mtime=0)
    open(RAIL + '.next', 'wb').write(raw); os.replace(RAIL + '.next', RAIL)
    v = f'{zlib.crc32(raw):08x}'
    mf = f'{OUT}/manifest.json'
    if os.path.exists(mf):
        m = json.load(open(mf)); m['rail'] = v
        m['sources'] = [s for s in m.get('sources', []) if s[0] != 'MRT/LRT routes and stations']
        raw_src = json.load(open(f'{RAW}/manifest.json'))
        m['sources'].append(['MRT/LRT routes and stations', pandas.to_datetime(raw_src.get('osm.pbf', {}).get('updated') or os.path.getmtime(f'{RAW}/osm.pbf') * 1e9).strftime('%-d %b %Y')])
        json.dump(m, open(mf + '.next', 'w'), separators=(',', ':')); os.replace(mf + '.next', mf)
    print(f'{len(routes)} routes, {len(tunnels)} tunnels, {len(stations_out)} stations; {len(raw) / 1000:.0f} kB; checksum {v}')
    for s in routes[:40]:
        print(f"  {s['line']:2} {s['name'][:58]:58} {s['len']/1000:5.1f} km  {s['ways']:2} ways  stops {len(s['stops']):2}  gaps {s['gaps']}  loop {s['loop']}")


if __name__ == '__main__':
    main()
