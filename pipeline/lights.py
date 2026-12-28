"""Night window colour: one per development, picked by what the buildings are used for. True = cool white, False = warm."""
import re
import numpy as np
import shapely
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

HOME = {'residential', 'hdb', 'landed', 'religious'}
SLEEP = {'hotel', 'apartments', 'residential', 'house', 'terrace', 'detached', 'semidetached_house', 'dormitory', 'bungalow'}
COOL = dict(commercial=.8, industrial=.9, civic=.75, transport=.9, carpark=.9, construction=.9)    # share of cool groups; the rest .4
UNIT = r'\b(tower|block|blk|building|wing|phase)\b\.?\s*([0-9]{1,3}[a-z]?|[a-z]|north|south|east|west)?\b|\b([0-9]{1,2}|north|south|east|west)$'


def stem(t):
    """'Marina Bay Sands Tower 1' -> 'marina bay sands'; None when the name does not number its parts."""
    n = (t.get('name:en') or t.get('name') or '').lower().strip()
    s = re.sub(r'[\W_]+', ' ', re.sub(UNIT, ' ', n)).strip()
    return s if s != re.sub(r'[\W_]+', ' ', n).strip() and len(s) > 4 else None


def cool(B, T, house):
    n = len(B); g = B.geometry.values; kind = B.kind.values; par = B.parent.values
    home = np.array([k in HOME or t.get('building') in SLEEP or t.get('tourism') in ('hotel', 'hostel', 'apartment') for k, t in zip(kind, T)]) | house
    e = [np.c_[np.flatnonzero(par >= 0), par[par >= 0]]]
    # a roof or bridge resting on tall buildings (the SkyPark) belongs to them; a shared party wall alone does not count
    tree = shapely.STRtree(g); a, b = tree.query(g, predicate='intersects'); k = a < b; a, b = a[k], b[k]
    low = np.minimum(shapely.area(g[a]), shapely.area(g[b])); k = shapely.area(shapely.intersection(g[a], g[b])) > .25 * low
    e.append(np.c_[a[k], b[k]])
    # numbered parts of one name, close together
    names = {}
    for i, t in enumerate(T):
        s = stem(t)
        if s: names.setdefault(s, []).append(i)
    c = shapely.get_coordinates(shapely.centroid(g))
    for ix in names.values():
        ix = np.array(ix); d = np.hypot(*(c[ix, None] - c[None, ix]).transpose(2, 0, 1)); p, q = np.nonzero(np.triu(d < 300, 1)); e.append(np.c_[ix[p], ix[q]])
    e = np.concatenate(e); m, lab = connected_components(coo_matrix((np.ones(len(e)), e.T), (n, n)), directed=False)
    # the use with the most volume speaks for the group
    vol = shapely.area(g) * np.maximum(B.h.values - B.base.values, 1)
    p = np.array([COOL.get(k, .4) for k in kind]); p[home] = 0
    warm = np.bincount(lab, vol * home, m) > .5 * np.bincount(lab, vol, m)
    share = np.bincount(lab, vol * p, m) / np.bincount(lab, vol, m)
    first = np.full(m, n); np.minimum.at(first, lab, np.arange(n))
    r = np.modf(np.abs(np.sin(c[first, 0].round() * 12.9898 + c[first, 1].round() * 78.233)) * 43758.5453)[0]
    return ((r < share) & ~warm)[lab]
