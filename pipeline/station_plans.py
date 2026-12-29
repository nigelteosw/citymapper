"""Generated station layouts for the rail cutaway: platforms, a ticket hall, fare gates, columns, stairs, escalators, lifts and exit passages.

Built from this project's own rail data (pipeline/rail.py: OpenStreetMap routes/stops, LTA exits and solved above-ground heights).
Underground depths remain the same layer-based approximation as the rail tunnels. Writes station_plans.bin and its checksum in the manifest."""
import gzip
import json
import math
import os
import zlib
from common import *

PASSAGE_W = 3.4
SLOPE = math.tan(math.radians(30))
LRT = {'BP', 'SK', 'PG', 'SE'}
LINES_DEFAULT = '#708270'


def wrap(a):
    return a - 2 * math.pi * round(a / (2 * math.pi))


def sample(route, d):
    P = route['pts']; L = route['len']; n = len(P); step = L / (n - 1)
    f = max(0.0, min(L, d)) / step; i = max(0, min(n - 2, int(f))); u = f - i
    a, b = P[i], P[i + 1]
    x = a[0] + (b[0] - a[0]) * u; y = a[1] + (b[1] - a[1]) * u; z = a[2] + (b[2] - a[2]) * u
    heading = math.atan2(b[1] - a[1], b[0] - a[0])
    return x, y, z, heading


def rect_ring(cs, ct, yaw, length, width):
    c, s = math.cos(yaw), math.sin(yaw); a, b = length / 2, width / 2
    pts = [(-a, -b), (a, -b), (a, b), (-a, b)]
    return [[round(cs + c * x - s * y, 2), round(ct + s * x + c * y, 2)] for x, y in pts]


def corridor_ring(s0, t0, s1, t1, w):
    ds, dt = s1 - s0, t1 - t0; l = math.hypot(ds, dt) or 1; nx, ny = -dt / l * w / 2, ds / l * w / 2
    return [[round(s0 + nx, 2), round(t0 + ny, 2)], [round(s0 - nx, 2), round(t0 - ny, 2)], [round(s1 - nx, 2), round(t1 - ny, 2)], [round(s1 + nx, 2), round(t1 + ny, 2)]]


def main():
    rail = json.loads(gzip.decompress(open(f'{OUT}/rail.bin', 'rb').read()))
    stations = rail['stations']; lines = rail['lines']; routes = rail['routes']
    by_station = {}
    for route in routes:
        for st in route['stops']:
            si = st[1]
            x, y, z, h = sample(route, st[0])
            by_station.setdefault(si, {}).setdefault(route['line'], []).append((x, y, z, h, route['id']))
    plans = {}
    skipped = 0
    faults = []
    for si, st in enumerate(stations):
        line_stops = by_station.get(si, {})
        if not line_stops: skipped += 1; continue
        # Main line: a heavy line first, then whichever comes first.
        order = sorted(line_stops, key=lambda l: (l in LRT, l))
        primary = order[0]
        # Station centre and primary heading.
        allpts = [p for v in line_stops.values() for p in v]
        ox = sum(p[0] for p in allpts) / len(allpts); oy = sum(p[1] for p in allpts) / len(allpts)
        theta = line_stops[primary][0][3]; sx, sy = math.cos(theta), math.sin(theta); tx, ty = -sy, sx
        def local(x, y):
            dx, dy = x - ox, y - oy; return dx * sx + dy * sy, dx * tx + dy * ty
        exits = st.get('exits') or []
        base = sum(e[3] for e in exits) / len(exits) if exits else min(p[2] for p in allpts) - 2.0
        lrt = primary in LRT
        # Platforms, one per line stopping here.
        platforms, levels, moves, columns, gates, rooms = [], [], [], [], [], []
        plat_y = []
        for line in order:
            pts = line_stops[line]
            px = sum(p[0] for p in pts) / len(pts); py = sum(p[1] for p in pts) / len(pts); pz = sum(p[2] for p in pts) / len(pts)
            ls, lt = local(px, py); pyaw = wrap(pts[0][3] - theta)
            length = 26 if line == 'SE' else 52 if line in LRT else 138
            width = 5.0 if line in LRT else 11.0
            yl = pz + 1.1 - base
            pid = f'P:{line}'
            levels.append({'id': pid, 'kind': 'platform', 'y': round(yl, 2), 'h': 4.8, 'floors': [rect_ring(ls, lt, pyaw, length, width)], 'pieces': [rect_ring(ls, lt, pyaw, length, width)]})
            edge = 1.68 if line not in LRT else 1.45
            off = width / 2 + edge
            platforms.append({'id': pid, 'line': line, 'level': pid, 'y': round(yl, 2), 'rail': round(yl - 1.1, 2), 's': round(ls, 2), 't': round(lt, 2), 'yaw': round(pyaw, 5),
                              'length': length, 'width': width, 'layout': 'island', 'edge': edge, 'up': yl > 2.5,
                              'tracks': [{'side': -1, 'off': -off, 'index': 0, 'line': line}, {'side': 1, 'off': off, 'index': 1, 'line': line}]})
            plat_y.append(yl)
        lo, hi = min(plat_y), max(plat_y)
        if hi <= 0.5:
            yc = hi + 5.0
        elif lo >= 0.5:
            yc = max(0.5, lo - 4.8)
        else:
            yc = min(hi + 4.8, max(0.5, lo - 4.8))
        hs = 26.0 if all(l in LRT for l in order) else 44.0
        ht = 14.0 if all(l in LRT for l in order) else 22.0
        if len(order) > 1: hs, ht = max(hs, 44.0), max(ht, 24.0)
        levels.append({'id': 'H0', 'kind': 'concourse', 'y': round(yc, 2), 'h': 4.1, 'floors': [rect_ring(0, 0, 0, hs, ht)], 'pieces': [rect_ring(0, 0, 0, hs, ht)]})
        # Columns in the hall.
        ns = max(2, int(hs // 9)); nt = max(2, int(ht // 8))
        for i in range(ns):
            for j in range(nt):
                columns.append({'level': 'H0', 's': round(-hs / 2 + 4.5 + i * (hs - 9) / max(1, ns - 1), 2), 't': round(-ht / 2 + 4.0 + j * (ht - 8) / max(1, nt - 1), 2), 'r': 0.28})
        # Fare gates across the hall and one service centre.
        gates.append({'level': 'H0', 's': round(-hs * 0.3, 2), 't': 0.0, 'yaw': 0.0, 'count': 4 if lrt else 6, 'wide': 0, 'w': 4.0})
        rooms.append({'level': 'H0', 's': round(-hs * 0.42, 2), 't': round(-ht * 0.34, 2), 'yaw': 0.0, 'w': 3.0, 'd': 2.2, 'kind': 'psc'})
        # Stairs and escalators from each platform to the hall, and a lift per platform.
        for line, (pl, yl) in zip(order, zip(platforms, plat_y)):
            rise = yc - yl
            for end in (-1, 1):
                x = end * (pl['length'] / 2 - 16)
                c, s = math.cos(pl['yaw']), math.sin(pl['yaw'])
                ps = pl['s'] + c * x; pt = pl['t'] + s * x
                myaw = pl['yaw'] + math.pi / 2; dx, dy = math.cos(myaw), math.sin(myaw); nx, ny = -dy, dx
                run = min(12.0, max(4.5, abs(rise) / SLOPE))
                for offx, kind, w in ((1.35, 'escalator', 1.65), (-1.25, 'stair', 2.3)):
                    moves.append({'kind': kind, 'from': [round(ps + nx * offx, 2), round(yl, 2), round(pt + ny * offx, 2)], 'yaw': round(myaw, 5), 'rise': round(rise, 2),
                                  'run': round(run, 2), 'width': w, 'box': 1.7, 'dir': 'up' if rise > 0 else 'down', 'lvl0': pl['level'], 'lvl1': 'H0'})
            xl = pl['length'] / 2 - 8; c, s = math.cos(pl['yaw']), math.sin(pl['yaw']); ls = pl['s'] + c * xl; lt = pl['t'] + s * xl
            moves.append({'kind': 'lift', 'from': [round(ls, 2), round(min(yl, yc), 2), round(lt, 2)], 'yaw': round(pl['yaw'], 5), 'rise': round(abs(rise), 2), 'run': 0.0, 'width': 2.3, 'box': 2.3, 'dir': 'up' if rise > 0 else 'down', 'lvl0': pl['level'], 'lvl1': 'H0'})
        # Exit passages, stairs/escalators to the street, and a lift at one exit.
        lifted = False
        for e in exits:
            code, ex, ey, ez = e[0], e[1], e[2], e[3]
            es, et = local(ex, ey); dist = math.hypot(es, et)
            if dist < 0.5: continue
            # start passage at the hall edge nearest the exit
            k = min(1.0, 1.0 / max(dist * abs(math.cos(math.atan2(et, es)) or 1e-9), 1e-6))
            # clip the centre->exit ray against the hall rectangle
            ux, uy = es / dist, et / dist; tmin = 1e9
            for val, u in ((hs / 2, ux), (ht / 2, uy)):
                if abs(u) > 1e-6: tmin = min(tmin, val / abs(u))
            p0s, p0t = ux * min(tmin, dist), uy * min(tmin, dist)
            rem = math.hypot(es - p0s, et - p0t)
            street_y = 0.0
            if abs(yc) > 0.6 and rem > 2:
                run = min(rem * 0.75, max(3.5, abs(yc) / SLOPE)); run = min(run, rem - 0.5)
                ss, stt = es - ux * run, et - uy * run
                lv = f'exit-{code}'
                ring = corridor_ring(p0s, p0t, ss, stt, PASSAGE_W)
                levels.append({'id': lv, 'kind': 'passage', 'y': round(yc, 2), 'h': 3.0, 'floors': [ring], 'pieces': [ring]})
                myaw = math.atan2(uy, ux); dx, dy = ux, uy; nx, ny = -uy, ux
                for offx, kind, w in ((.95, 'escalator', 1.65), (-.8, 'stair', 2.3)):
                    moves.append({'kind': kind, 'from': [round(ss + nx * offx, 2), round(yc, 2), round(stt + ny * offx, 2)], 'yaw': round(myaw, 5), 'rise': round(-yc, 2),
                                  'run': round(run, 2), 'width': w, 'box': 1.7, 'dir': 'up' if -yc > 0 else 'down', 'lvl0': lv, 'lvl1': 'street'})
                if not lifted:
                    moves.append({'kind': 'lift', 'from': [round(ss, 2), round(min(yc, 0.0), 2), round(stt, 2)], 'yaw': round(myaw, 5), 'rise': round(abs(yc), 2), 'run': 0.0, 'width': 2.3, 'box': 2.3, 'dir': 'up' if -yc > 0 else 'down', 'lvl0': lv, 'lvl1': 'street'})
                    lifted = True
            else:
                ring = corridor_ring(p0s, p0t, es, et, PASSAGE_W)
                levels.append({'id': f'exit-{code}', 'kind': 'passage', 'y': round(yc, 2), 'h': 3.0, 'floors': [ring], 'pieces': [ring]})
        # Colours for the floor, walls, columns and fascia.
        look = {}
        for line in [*order, *lines]:
            col = lines.get(line, {}).get('colour', LINES_DEFAULT)
            look[line] = {'wallHex': '#d9d7cf', 'floorHex': '#b5b1a9', 'accentHex': col, 'columnHex': '#e7e4dc',
                          'hall': {'floorHex': '#aeaaa2', 'ceilingHex': '#e5e2da'}, 'plat': {'floorHex': '#a69b88', 'ceilingHex': '#dedad2'}}
        plans[st['name'].lower().replace(' ', '-')] = {
            'slug': st['name'].lower().replace(' ', '-'), 'name': st['name'], 'structure': 'elevated' if lo > 0.5 else 'underground' if hi < -0.5 else 'mixed',
            'lines': order, 'world': [round(ox, 3), round(oy, 3), round(base, 3), round(sx, 5), round(sy, 5), round(tx, 5), round(ty, 5)], 'look': look,
            'levels': levels, 'moves': moves, 'gates': gates, 'rooms': rooms, 'columns': columns,
            'exits': [{'code': e[0]} for e in exits], 'platforms': platforms,
        }
        # Checks: each exit has a passage or stair move, each platform has a lift and stairs, numbers finite.
        if not levels or any(not all(map(math.isfinite, [l['y'], l['h']])) for l in levels): faults.append(st['name'] + ': bad level')
        if any(not any(m['lvl0'] == p['level'] or m['lvl1'] == p['level'] for m in moves) for p in platforms): faults.append(st['name'] + ': platform not joined')
        if any(not any(l['id'] == 'exit-' + e[0] for l in levels) for e in exits): faults.append(st['name'] + ': exit not joined')
    raw = gzip.compress(json.dumps(plans, separators=(',', ':'), ensure_ascii=False).encode(), 9, mtime=0)
    out = f'{OUT}/station_plans.bin'; open(out + '.next', 'wb').write(raw); os.replace(out + '.next', out)
    v = f'{zlib.crc32(raw):08x}'
    mf = f'{OUT}/manifest.json'
    if os.path.exists(mf):
        m = json.load(open(mf)); m['station_plans'] = v
        m['sources'] = [s for s in m.get('sources', []) if s[0] != 'Station layouts (generated from OSM/LTA)' and 'sg-mrt' not in s[0].lower()]
        m['sources'].append(['Station layouts (generated from OSM/LTA)', '30 Dec 2026'])
        json.dump(m, open(mf + '.next', 'w'), separators=(',', ':')); os.replace(mf + '.next', mf)
    print(f'{len(plans)} station layouts, {skipped} skipped, {len(faults)} faults, {len(raw) / 1000:.0f} kB, checksum {v}')
    for f in faults[:10]: print('  ', f)
    if faults: raise SystemExit(1)


if __name__ == '__main__':
    main()
