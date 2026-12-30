"""The list of hand-made models. Each building's file adds itself here through a decorator that carries the facts about it.

Ids are OpenStreetMap's (w for way, r for relation). Bearings are degrees clockwise from north, lengths are metres, x and y are SVY21 (EPSG:3414)."""
import json
import os
import zlib
from dataclasses import dataclass, field
from typing import Any, Callable
import numpy as np
import shapely
from .kit import religions
from .kit.mall import Mall
from .kit.shapes import Walls, _largest
from .kit.site import Site, muted, tone
from .kit.tower import Tower

LANDMARKS, WORSHIP, MALLS, TOWERS, BRIDGES, CLADDING = {}, {}, {}, {}, {}, {}


@dataclass(eq=False)
class Model:
    """One building. Its shape is made by build() from an outline on the ground, so it follows the outline it is given."""
    id: str
    make: Callable
    front: float | None = None                    # bearing its front faces. A whole number snaps to the nearest side of the outline, a float is used exactly
    high: float | None = None                     # None: as high as it was drawn
    floors: int = 0                               # 0: not known, or none
    year: int = 0
    name: str = ''
    facts: dict[str, Any] = field(default_factory=dict)

    def solid(self, outline, pieces=None):
        """What stops a walker at street level, or None for open structures."""


class Landmark(Model):
    """make(outline, ground height) gives the parts."""
    def build(self, outline, z=0., high=None, pieces=None): return self.make(outline, z)
    def solid(self, outline, pieces=None):
        k = self.facts.get('solid'); return None if k is None else k(outline) if callable(k) else _largest(outline, k)


class PlaceOfWorship(Model):
    """make(site) draws by eye; the result is then brought to the height asked for."""
    def site(self, outline, z=0.):
        s = Site(max(shapely.get_parts(outline), key=shapely.area), z, self.front, 1, isinstance(self.front, float)); self.make(s); return s
    def peak(self, outline): return peak(self.site(outline))
    def _drawn(self, outline, z, high):
        s = self.site(outline, z); m = (high or self.high or peak(s)) / peak(s); tone(s); s.part = {c: [tuple((p[0], p[1], z + (p[2] - z) * m) for p in t) for t in v] for c, v in s.part.items()}
        s.walls = [(rgb, seg, z + (np.asarray(a) - z) * m, z + (np.asarray(b) - z) * m, n) for rgb, seg, a, b, n in s.walls]; return s
    def build(self, outline, z=0., high=None, pieces=None): return self._drawn(outline, z, high).out(Walls)
    def solid(self, outline, pieces=None, high=None): return _solid(self._drawn(outline, 0., high), .25)


class ShoppingMall(Model):
    kit = Mall
    """make(site, pieces) also gets the outlines of the parts the building is mapped in, by their ids."""
    def _drawn(self, outline, z, pieces): s = self.kit(outline, z, self.front, 5, True); self.make(s, pieces); tone(s); s.walls = [(muted(w[0] & 0xffffff) | w[0] & ~0xffffff, *w[1:]) for w in s.walls]; return s
    def build(self, outline, z=0., high=None, pieces=None): return self._drawn(outline, z, pieces or {}).out(Walls)
    def solid(self, outline, pieces=None): return _solid(self._drawn(outline, 0., pieces or {}), .3)


class Skyscraper(ShoppingMall):
    kit = Tower


@dataclass(eq=False)
class Bridge:
    """make(line, width, ground) builds it along its centre line, an array of x, y and deck height. ground(x, y) is the height of the land.
    With ways, make is given a list of such lines, one for each of them."""
    name: str
    make: Callable
    year: int
    where: str
    wide: Any                                     # of the deck, or a function of its centre line giving the width at each point
    level: float | None = None                    # deck height over water. None: that of an ordinary footbridge
    straight: bool = False                        # runs level from hilltop to hilltop
    profile: Callable | None = None               # heights of the deck: profile(centre line, ground below it, roads below it as (distance, height), height at the start, at the end), the last two None where it meets the land
    ways: tuple = ()                              # OpenStreetMap ids of its parts where its name does not say: (main line, side branch, ...), each the ids that follow one another
    clear: float = 16.                            # how far trees keep from it

    def width(self, line): return self.wide(line) if callable(self.wide) else self.wide
    def build(self, line, ground=lambda x, y: 0.): return self.make(line, self.wide, ground)


def peak(s): return max(p[2] for v in s.part.values() for t in v for p in t) - s.z
def _solid(s, inset): return shapely.buffer(shapely.union_all(s.solid), -inset, join_style='mitre') if s.solid else None


# --- what the files of the buildings use
def _adder(kind, into, *order):
    def add(id, *args, **kw):
        def put(fn):
            given = {**dict(zip(order, args)), **kw}; own = {k: given.pop(k) for k in ('front', 'high', 'floors', 'year', 'name') if k in given}
            assert id not in into, f'{id} is modelled twice'
            into[id] = kind(id, fn, **own, facts=given); return fn
        return put
    return add


#: landmark(id, high=, solid=): solid is how far to widen the outline (negative) for what stops a walker, or a function of the outline.
#: base: stands on something this high. pieces: the mapped parts starting at this height or above are replaced. judged: the height is judged from photos.
landmark = _adder(Landmark, LANDMARKS)
#: place_of_worship(id, front, high)
place_of_worship = _adder(PlaceOfWorship, WORSHIP, 'front', 'high')
#: mall(id, front, high). mapped: the mapped height is kept. whole: its mapped pieces stay. sloping: it stands on ground of different heights
mall = _adder(ShoppingMall, MALLS, 'front', 'high')
#: tower(id, front, high): the same, drawn with kit/tower.py
tower = _adder(Skyscraper, TOWERS, 'front', 'high')


def cladding(*ids, wall, facade, glass=0):
    """For a building whose mapped shape is right and only its skin is not: the wall colour, facade and glass tint (kit/tower.py) of these ids and of every part mapped inside them."""
    for i in ids: assert i not in CLADDING, f'{i} is clad twice'; CLADDING[i] = (wall, facade, glass)


def bridge(name, *args, **kw):
    def put(fn): BRIDGES[name] = Bridge(name, fn, *args, **kw); return fn
    return put


# --- using them without the map
def outlines(): return json.load(open(os.path.join(os.path.dirname(__file__), 'outlines.json')))


def typical(kind, outline, z, front, high, id):
    """A place of worship no one has modelled, with the usual features of its religion: kind is a key of religions.KINDS."""
    s = Site(max(shapely.get_parts(outline), key=shapely.area), z, front, zlib.crc32(id.encode())); religions.KINDS[kind](s, high); tone(s); return s
