"""Cut baked tiles into levels of detail, so that a view downloads only what is big enough on screen to see.

Level 0 of a tile holds its buildings table, its land and anything 60 m or larger; each further level holds things smaller than the cut before it.
A cluster goes whole into one level, so the levels together are exactly the baked tile. Every level is a tile file as described in src/engine/format.ts,
with its checksum in the last header word. python split.py [tile ids]"""
import glob
import gzip
import json
import os
import sys
import zlib
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from common import *

BAKED = f'{WORK}/city'
CUTS = [60, 30, 10, 4]           # metres; compared with a cluster's lod size times SHOWS. src/engine/stream.ts decides from where each level is worth having
SHOWS = (1, 1, 2.5, .5)          # the renderer draws ground (verges, roads) when much smaller on screen than walls and roofs, and trees only when larger: see `limits` in src/engine/shaders.ts
WORDS = (4, 6, 6, 2)


def pack(d, w):
    """u32 records -> u16 columns, delta coded, low bytes then high bytes. Undone in src/engine/format.ts."""
    c = np.ascontiguousarray(d.reshape(-1, w)).view('<u2').reshape(-1, w * 2).T
    c = np.diff(c, axis=1, prepend=np.zeros((w * 2, 1), 'u2')).astype('<u2').ravel()
    return (c & 255).astype('u1').tobytes() + (c >> 8).astype('u1').tobytes()


def unpack(b, w):
    n = len(b) // 2; a = np.frombuffer(b, 'u1')
    c = (a[:n].astype('u2') | a[n:].astype('u2') << 8).reshape(w * 2, -1)
    return np.ascontiguousarray(np.cumsum(c, axis=1, dtype='u2').T).view('<u4').reshape(-1, w)


def read(raw):
    """Buildings, the four kinds of primitive, and clusters of a tile file."""
    head = np.frombuffer(raw[:32], '<u4'); at = 32; out = []
    for n, w in zip(head[1:7], (4, *WORDS, 12)):
        out.append(unpack(raw[at:at + int(n) * w * 4], w)); at += int(n) * w * 4
    assert head[0] == 0x31474753 and at == len(raw), 'not a tile'
    return out[0], out[1:5], out[5]


def split(t):
    raw = gzip.decompress(open(f'{BAKED}/{t["id"]}.bin', 'rb').read()); bl, prims, cl = read(raw)
    lod = np.ascontiguousarray(cl[:, 2]).view('<f4'); level = ((lod * np.array(SHOWS)[cl[:, 1] >> 16])[:, None] < np.array(CUTS)).sum(1); gz, vs = [], []
    for k in range(len(CUTS) + 1):
        c = cl[level == k].copy(); parts = []; path = f'{OUT}/{t["id"]}.{k}.bin'; b = bl if k == 0 else bl[:0]
        if not len(c) and not len(b):
            gz.append(0); vs.append('')
            if os.path.exists(path): os.remove(path)
            continue
        for kind, p in enumerate(prims):
            of = c[:, 1] >> 16 == kind; first, n = c[of, 0].astype(int), (c[of, 1] & 0xffff).astype(int); start = np.cumsum(n) - n
            parts.append(p[np.repeat(first - start, n) + np.arange(n.sum())]); c[of, 0] = start
        body = b''.join([pack(b, 4), *[pack(p, w) for p, w in zip(parts, WORDS)], pack(c, 12)])
        sizes = np.array([0x31474753, len(b), *map(len, parts), len(c)], '<u4').tobytes(); crc = zlib.crc32(body, zlib.crc32(sizes))
        data = gzip.compress(sizes + np.array([crc], '<u4').tobytes() + body, 9, mtime=0); write(path, data); gz.append(len(data)); vs.append(f'{crc:08x}')
    meta = f'{BAKED}/{t["id"]}.meta'; mv = ''
    if os.path.exists(meta): d = open(meta, 'rb').read(); write(f'{OUT}/{t["id"]}.meta', d); mv = f'{zlib.crc32(d):08x}'
    return dict(id=t['id'], n=[len(bl), *map(len, prims), len(cl)], sg=t['sg'], top=t['top'], gz=gz, v=vs, meta=mv)


def write(path, data):
    open(path + '.next', 'wb').write(data); os.replace(path + '.next', path)   # a running app never sees half a file


if __name__ == '__main__':
    m = json.load(open(f'{WORK}/tiles.json')); some = set(sys.argv[1:]); tiles = m['tiles']; done = {}
    if some:
        base = json.load(open(f'{OUT}/manifest.json')) if os.path.exists(f'{OUT}/manifest.json') else json.load(open(f'{WORK}/levels.json'))
        done = {t['id']: t for t in base['tiles']}; tiles = [t for t in tiles if t['id'] in some]
    with ProcessPoolExecutor() as ex: done |= {t['id']: t for t in ex.map(split, tiles, chunksize=8)}
    m |= dict(cuts=CUTS, tiles=[done[t['id']] for t in m['tiles']])
    json.dump(m, open(f'{WORK}/levels.json', 'w'))
    if not some:
        keep = {f'{t["id"]}.{k}.bin' for t in m['tiles'] for k, g in enumerate(t['gz']) if g} | {f'{t["id"]}.meta' for t in m['tiles'] if t['meta']}
        for f in glob.glob(f'{OUT}/[0-9]*_*'):
            if os.path.basename(f) not in keep: os.remove(f)
    if os.path.exists(f'{OUT}/manifest.json'):      # index.py writes the rest of it
        old = json.load(open(f'{OUT}/manifest.json')) | m; old['totals'] = np.array([t['n'] for t in m['tiles']]).sum(0).tolist()
        write(f'{OUT}/manifest.json', json.dumps(old, separators=(',', ':')).encode())
    print(len(m['tiles']), 'tiles; MB by level', (np.array([t['gz'] for t in m['tiles']]).sum(0) / 1e6).round(1).tolist())
