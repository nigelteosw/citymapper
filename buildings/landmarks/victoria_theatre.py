import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _beam, _lathe, _parts, _quad

# A small 5x7 block alphabet, enough for the frieze inscriptions.
_FONT = {
    'A': ("01110", "10001", "10001", "11111", "10001", "10001", "10001"),
    'C': ("01110", "10001", "10000", "10000", "10000", "10001", "01110"),
    'E': ("11111", "10000", "10000", "11110", "10000", "10000", "11111"),
    'H': ("10001", "10001", "10001", "11111", "10001", "10001", "10001"),
    'I': ("11111", "00100", "00100", "00100", "00100", "00100", "11111"),
    'L': ("10000", "10000", "10000", "10000", "10000", "10000", "11111"),
    'M': ("10001", "11011", "10101", "10101", "10001", "10001", "10001"),
    'N': ("10001", "11001", "10101", "10011", "10001", "10001", "10001"),
    'O': ("01110", "10001", "10001", "10001", "10001", "10001", "01110"),
    'R': ("11110", "10001", "10001", "11110", "10100", "10010", "10001"),
    'T': ("11111", "00100", "00100", "00100", "00100", "00100", "00100"),
    'V': ("10001", "10001", "10001", "10001", "10001", "01010", "00100"),
}


@landmark('r3899820', high=54., floors=2, year=1905, solid=-.8, judged=True)
def victoria(geom, z):
    """Two domed-hall neighbours either side of a 54 m clock tower: neoclassical pedimented Corinthian porticoes, a grey rusticated base, terracotta hipped roofs and a green copper cupola."""
    q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(geom))[:4]
    e = max(zip(q, np.roll(q, -1, 0)), key=lambda p: np.hypot(*(p[1] - p[0])))
    u = e[1] - e[0]; u = u / np.hypot(*u)
    if u[1] < 0: u = -u
    d = np.array([u[1], -u[0]])                      # towards the front lawn
    c = np.array(geom.centroid.coords[0]); o = c + .43 * u - .08 * d
    def P(a, v, h): return np.array([o[0] + a * u[0] + v * d[0], o[1] + a * u[1] + v * d[1], z + h])
    def NW(nl): return np.array([nl[0] * u[0] + nl[1] * d[0], nl[0] * u[1] + nl[1] * d[1], nl[2]])
    part = {k: [] for k in ('wall', 'trim', 'base', 'joint', 'tile', 'glass', 'dark', 'copper', 'rib', 'clock', 'gold')}

    def face(k, plane, pts):
        """Flat face from 2D points (a, h) on a plane, wound to face its normal."""
        F, nl = plane; p = [P(*F(*q)) for q in pts]
        if np.dot(np.cross(p[1] - p[0], p[2] - p[0]), NW(nl)) < 0: p = p[::-1]
        for i in range(1, len(p) - 1): part[k].append((p[0], p[i], p[i + 1]))
    def q4(k, pts, upward=False):
        p = [P(*q) for q in pts]
        if upward:
            if np.cross(p[1] - p[0], p[2] - p[0])[2] < 0: p = p[::-1]
        if len(p) == 3: part[k].append((p[0], p[1], p[2]))
        else: part[k].extend(_quad(*p))
    def plane_front(v, n=1): return ((lambda a, h: (a, v, h)), (0, n, 0))
    def plane_side(x, n=1): return ((lambda a, h: (x, a, h)), (n, 0, 0))
    def off(pl, eps):
        F, nl = pl; return ((lambda a, h: tuple(np.array(F(a, h)) + eps * np.array(nl))), nl)
    def rect(k, pl, a0, a1, h0, h1): face(k, pl, [(a0, h0), (a1, h0), (a1, h1), (a0, h1)])
    def disc(k, pl, cx, hc, r, n=16):
        F, nl = pl
        for i in range(n):
            t0, t1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
            face(k, pl, [(cx, hc), (cx + r * math.cos(t0), hc + r * math.sin(t0)), (cx + r * math.cos(t1), hc + r * math.sin(t1))])
    def ring(k, pl, cx, hc, r0, r1, n=20):
        for i in range(n):
            t0, t1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
            face(k, pl, [(cx + r0 * math.cos(t0), hc + r0 * math.sin(t0)), (cx + r1 * math.cos(t0), hc + r1 * math.sin(t0)),
                         (cx + r1 * math.cos(t1), hc + r1 * math.sin(t1)), (cx + r0 * math.cos(t1), hc + r0 * math.sin(t1))])
    def box(k, x0, x1, v0, v1, h0, h1, skip=()):
        if 'f' not in skip: q4(k, [(x0, v1, h0), (x1, v1, h0), (x1, v1, h1), (x0, v1, h1)])
        if 'b' not in skip: q4(k, [(x1, v0, h0), (x0, v0, h0), (x0, v0, h1), (x1, v0, h1)])
        if 'r' not in skip: q4(k, [(x1, v0, h0), (x1, v0, h1), (x1, v1, h1), (x1, v1, h0)])
        if 'l' not in skip: q4(k, [(x0, v1, h0), (x0, v1, h1), (x0, v0, h1), (x0, v0, h0)])
        if 't' not in skip: q4(k, [(x0, v1, h1), (x1, v1, h1), (x1, v0, h1), (x0, v0, h1)], True)
        if 'u' not in skip: q4(k, [(x0, v0, h0), (x1, v0, h0), (x1, v1, h0), (x0, v1, h0)])
    def beam(k, a, b, w): part[k].extend(_beam(P(*a), P(*b), w))

    def arch(pl, cx, w, h0, hs, t=.28, fill='dark', frame='trim', grille=False, n=10):
        r = w / 2
        rect(fill, pl, cx - r, cx + r, h0, hs)
        for i in range(n):
            a0, a1 = math.pi * i / n, math.pi * (i + 1) / n
            face(fill, pl, [(cx, hs), (cx + r * math.cos(a0), hs + r * math.sin(a0)), (cx + r * math.cos(a1), hs + r * math.sin(a1))])
        gap = .10
        rect(frame, off(pl, gap), cx - r - t, cx - r, h0, hs)
        rect(frame, off(pl, gap), cx + r, cx + r + t, h0, hs)
        for i in range(n):
            a0, a1 = math.pi * i / n, math.pi * (i + 1) / n
            pin0, pout0 = (cx + r * math.cos(a0), hs + r * math.sin(a0)), (cx + (r + t) * math.cos(a0), hs + (r + t) * math.sin(a0))
            pin1, pout1 = (cx + r * math.cos(a1), hs + r * math.sin(a1)), (cx + (r + t) * math.cos(a1), hs + (r + t) * math.sin(a1))
            face(frame, off(pl, gap), [pin0, pout0, pout1, pin1])
        if h0 > .15: rect(frame, off(pl, gap), cx - r - t, cx + r + t, h0 - .18, h0)
        rect(frame, off(pl, gap + .04), cx - .22, cx + .22, hs + r - .06, hs + r + t + .26)   # keystone
        if grille:
            g = off(pl, .035)
            r2 = r
            for x in (cx - r * .45, cx + r * .45): rect('joint', g, x - .035, x + .035, h0, hs + r * .82)
            rect('joint', g, cx - r * .9, cx + r * .9, hs - .07, hs + .07)
            rect('joint', g, cx - r * .9, cx + r * .9, h0 + 1.35, h0 + 1.45)

    def window(pl, cx, w, h0, h1, frame=.20, cols=2, rows=3, k='glass'):
        rect('trim', off(pl, .10), cx - w / 2 - frame, cx - w / 2, h0 - frame, h1 + frame)
        rect('trim', off(pl, .10), cx + w / 2, cx + w / 2 + frame, h0 - frame, h1 + frame)
        rect('trim', off(pl, .10), cx - w / 2, cx + w / 2, h1, h1 + frame)
        rect('trim', off(pl, .10), cx - w / 2, cx + w / 2, h0 - frame, h0)
        rect(k, off(pl, .06), cx - w / 2, cx + w / 2, h0, h1)
        m = off(pl, .115)
        for i in range(1, cols): rect('trim', m, cx - w / 2 + i * w / cols - .04, cx - w / 2 + i * w / cols + .04, h0, h1)
        for j in range(1, rows): rect('trim', m, cx - w / 2, cx + w / 2, h0 + j * (h1 - h0) / rows - .04, h0 + j * (h1 - h0) / rows + .04)

    def oculus(pl, cx, hc, r=.95, inner=.68):
        p = off(pl, .08)
        disc('glass', p, cx, hc, inner, 18)
        ring('trim', off(pl, .11), cx, hc, inner, r, 18)
        ring('trim', off(pl, .11), cx, hc, r + .12, r + .20, 18)
        for a in (0, math.pi / 2, math.pi, 3 * math.pi / 2): rect('trim', off(pl, .16), cx + (inner - .05) * math.cos(a) - .035, cx + (inner - .05) * math.cos(a) + .035, hc + (inner - .05) * math.sin(a) - .035, hc + (inner - .05) * math.sin(a) + .035)
        rect('trim', off(pl, .16), cx - inner, cx + inner, hc - .035, hc + .035); rect('trim', off(pl, .16), cx - .035, cx + .035, hc - inner, hc + inner)

    def crest(pl, cx, hc, s=1.):
        p = off(pl, .05)
        disc('trim', p, cx, hc, .52 * s, 12)
        ring('wall', off(pl, .08), cx, hc, .26 * s, .36 * s, 10)
        for side in (-1, 1):
            pts = [(side * .62 * s, hc + .25 * s), (side * 1.75 * s, hc + .42 * s), (side * 1.95 * s, hc + .05 * s), (side * 1.62 * s, hc - .25 * s), (side * .72 * s, hc - .32 * s)]
            face('trim', p, pts)
            rect('trim', p, cx + side * 1.05 * s - .25 * s, cx + side * 1.05 * s + .25 * s, hc + .40 * s, hc + .62 * s)
        rect('trim', p, cx - .85 * s, cx + .85 * s, hc - .62 * s, hc - .34 * s)
        disc('trim', p, cx, hc + .66 * s, .20 * s, 8)

    def text(pl, cx, hc, s, height=.52, k='joint'):
        pw = height / 7 * .92; ph = height / 7; adv = 5 * pw + 1.1 * pw
        total = len(s) * adv - 1.1 * pw; left = cx - total / 2; p = off(pl, .13)
        for i, ch in enumerate(s):
            if ch == ' ': continue
            rows = _FONT[ch]; x0 = left + i * adv
            for r, row in enumerate(rows):
                j = 0
                while j < 5:
                    if row[j] == '1':
                        k0 = j
                        while j < 5 and row[j] == '1': j += 1
                        rect(k, p, x0 + k0 * pw, x0 + j * pw - pw * .12, hc + height / 2 - (r + 1) * ph + ph * .08, hc + height / 2 - r * ph - ph * .08)
                    else: j += 1

    def balusters(pl, a0, a1, h0, h1, depth=.16, step=.42):
        rect('trim', off(pl, .0), a0, a1, h0, h0 + .18)
        rect('trim', off(pl, .0), a0, a1, h1 - .18, h1)
        n = max(1, int((a1 - a0) / step))
        for i in range(1, n):
            x = a0 + (a1 - a0) * i / n
            rect('trim', off(pl, .02), x - .055, x + .055, h0 + .18, h1 - .18)
        rect('trim', off(pl, .02), a0, a0 + .28, h0, h1 + .06); rect('trim', off(pl, .02), a1 - .28, a1, h0, h1 + .06)

    def hip_roof(x0, x1, v0, v1, he, hr, over=.5, along=None):
        xa, xb, va, vb = x0 - over, x1 + over, v0 - over, v1 + over
        lx, lv = xb - xa, vb - va; xm, vm = (xa + xb) / 2, (va + vb) / 2
        box('trim', xa, xb, va, vb, he - .36, he, skip=('t',))
        if along is None: along = 'v' if lv > lx else 'x'
        if along == 'x':
            inset = lv / 2; r0, r1 = (xa + inset, vm, hr), (xb - inset, vm, hr)
            q4('tile', [(xa, va, he), (xb, va, he), r1, r0], True); q4('tile', [(xb, vb, he), (xa, vb, he), r0, r1], True)
            q4('tile', [(xa, vb, he), (xa, va, he), r0], True); q4('tile', [(xb, va, he), (xb, vb, he), r1], True)
        else:
            inset = lx / 2; r0, r1 = (xm, va + inset, hr), (xm, vb - inset, hr)
            q4('tile', [(xa, va, he), (xa, vb, he), r1, r0], True); q4('tile', [(xb, vb, he), (xb, va, he), r0, r1], True)
            q4('tile', [(xb, va, he), (xa, va, he), r0], True); q4('tile', [(xa, vb, he), (xb, vb, he), r1], True)
        if inset < min(lx, lv) * .45:
            beam('tile', r0, r1, .38)
            for cx_, cv_ in ((xa, va), (xb, va), (xb, vb), (xa, vb)):
                end = r0 if ((cx_ == xa) if along == 'x' else (cv_ == va)) else r1
                beam('tile', (cx_, cv_, he), end, .26)

    # --- the two halls, the front block and its service wings --------------------------------
    G, HB = 7.4, 21.6
    # front block
    box('base', -37.35, 37.35, 15.4, 24.45, 0, G, skip=('t',))
    box('wall', -37.35, 37.35, 15.4, 24.45, G, HB)
    # left and right auditoria
    for x0, x1, v0, v1 in ((-34.8, -5.0, -24.5, 15.4), (4.2, 30.5, -24.5, 15.4)):
        box('base', x0, x1, v0, v1, 0, G, skip=('t',))
        box('wall', x0, x1, v0, v1, G, HB)
    # rear right wing and the two river-side blocks
    box('base', 30.5, 37.2, -24.5, -12.5, 0, G); box('wall', 30.5, 37.2, -24.5, -12.5, G, 21.2)
    for x0, x1 in ((-28.7, -10.1), (11.2, 31.0)):
        box('base', x0, x1, -30.0, -24.5, 0, G); box('wall', x0, x1, -30.0, -24.5, G, 20.6)
        box('trim', x0 - .18, x1 + .18, -30.2, -24.35, 20.6, 21.05)
    # rear and front links between the halls
    for v0, v1 in ((-24.5, -2.6), (11.0, 15.4)):
        box('base', -5.0, 4.2, v0, v1, 0, G, skip=('t',)); box('wall', -5.0, 4.2, v0, v1, G, 21.6)
        box('trim', -5.2, 4.4, v0, v1, 21.6, 22.15)

    # --- roofs --------------------------------------------------------------------------------
    hip_roof(-37.35, 37.35, 15.4, 24.45, 21.8, 24.85, over=.38, along='x')
    hip_roof(-34.8, -5.0, -24.5, 15.4, 21.6, 27.0, over=.55, along='v')
    hip_roof(4.2, 30.5, -24.5, 15.4, 21.6, 27.0, over=.55, along='v')
    hip_roof(30.5, 37.2, -24.5, -12.5, 21.2, 23.8, over=.4, along='v')
    # portico gable roofs behind the pediments
    for cx in (-21.3, 21.3):
        for s in (-1, 1):
            q4('tile', [(cx + s * 8.05, 24.45, 22.3), (cx + s * 8.05, 31.55, 22.3), (cx, 31.55, 26.35), (cx, 24.45, 26.35)], True)
        beam('tile', (cx, 24.45, 26.35), (cx, 31.55, 26.35), .34)
    # glazed atrium roof between the halls
    for s in (-1, 1):
        q4('glass', [(-.4 + s * 4.6, -2.6, 21.25), (-.4 + s * 4.6, 11.0, 21.25), (-.4, 11.0, 22.45), (-.4, -2.6, 22.45)], True)
    for vv in np.arange(-2.2, 11.1, 1.7):
        beam('trim', (-5.0, vv, 21.28), (-.4, vv, 22.48), .12); beam('trim', (-.4, vv, 22.48), (4.2, vv, 21.28), .12)
    beam('trim', (-.4, -2.6, 22.48), (-.4, 11.0, 22.48), .12)

    # --- front facade: grey rusticated ground storey and white upper storey ------------------
    PF = plane_front(24.45); VF = 24.45
    # rustication courses on the recessed front bays
    for i in range(12):
        hh = .65 + i * .56
        if hh > 7.05: break
        for x0, x1 in ((-37.35, -29.05), (-13.55, 13.55), (29.05, 37.35)):
            rect('joint', off(PF, .05), x0, x1, hh - .03, hh + .03)
    # outer bays, ground and upper storeys
    for cx in (-33.2, 33.2):
        arch(off(PF, .08), cx, 1.8, 1.15, 3.65, t=.26, fill='glass', grille=False)
        window(off(PF, .02), cx, 1.7, 9.35, 14.7, cols=2, rows=3)
        box('trim', cx - 1.15, cx + 1.15, VF - .05, VF + .28, 15.05, 15.38)
        box('trim', cx - 1.05, cx + 1.05, VF - .05, VF + .25, 9.02, 9.28)
        oculus(PF, cx, 17.35, .95, .68)
        for sx in (-37.05, -29.35) if cx < 0 else (29.35, 37.05):
            box('trim', sx - .28, sx + .28, VF - .08, VF + .22, 8.0, 19.75)
            box('trim', sx - .40, sx + .40, VF - .10, VF + .28, 19.35, 20.1)
    # central recessed block: narrow bays each side of the tower base
    for cx in (-11.5, -7.45, 7.45, 11.5):
        arch(off(PF, .08), cx, 1.48, 1.05, 3.55, t=.24, fill='glass', grille=False)
        window(off(PF, .02), cx, 1.5, 9.35, 14.55, cols=2, rows=3)
        box('trim', cx - 1.03, cx + 1.03, VF - .05, VF + .26, 14.9, 15.18)
        box('trim', cx - .94, cx + .94, VF - .05, VF + .24, 9.0, 9.26)
        oculus(PF, cx, 17.35, .98, .70)
    # pilasters on the central block
    for sx in (-13.25, -9.48, -5.45, 5.45, 9.48, 13.25):
        box('trim', sx - .26, sx + .26, VF - .08, VF + .24, 7.8, 19.8)
        box('trim', sx - .36, sx + .36, VF - .10, VF + .30, 19.25, 20.12)
    # central portal and first-floor aedicule
    arch(off(PF, .08), 0, 4.55, 0, 4.1, t=.44, fill='dark', grille=True, n=12)
    for sx in (-3.05, 3.05):
        box('trim', sx - .24, sx + .24, VF + .04, VF + .22, 0, 4.2)
        box('trim', sx - .33, sx + .33, VF + .04, VF + .27, 3.9, 4.25)
    window(off(PF, .02), 0, 2.15, 9.45, 14.95, frame=.22, cols=2, rows=3)
    box('trim', -1.5, 1.5, VF - .05, VF + .28, 15.25, 15.55)
    for s in (-1, 1):   # little pediment over the central window
        beam('trim', (s * 1.55, VF + .16, 15.55), (0, VF + .16, 16.25), .22)
    beam('trim', (-1.55, VF + .16, 15.55), (1.55, VF + .16, 15.55), .18)
    for sx in (-4.75, -4.1, 4.1, 4.75):
        box('trim', sx - .17, sx + .17, VF - .06, VF + .19, 8.0, 19.8)
        box('trim', sx - .25, sx + .25, VF - .08, VF + .25, 19.3, 20.12)
    crest(PF, 0, 17.75, .68)

    # friezes and cornices of the recessed bays
    for x0, x1 in ((-37.35, -29.05), (-13.55, 13.55), (29.05, 37.35)):
        box('trim', x0, x1, VF - .05, VF + .22, 20.2, 22.15)
        box('trim', x0 - .04, x1 + .04, VF - .05, VF + .66, 21.68, 22.28)
        rect('wall', off(PF, .26), x0 + .18, x1 - .18, 20.82, 21.56)
    # balustrade along the roof edge of the recessed bays
    for x0, x1 in ((-37.15, -29.25), (-13.35, -5.85), (5.85, 13.35), (29.25, 37.15)):
        balusters(plane_front(24.78), x0, x1, 22.28, 23.55)
    # central curved gable above the tower base
    gv = 24.9; GP = plane_front(gv)
    arcpts = [(-5.7 * math.cos(math.pi * i / 20), 22.28 + 4.05 * math.sin(math.pi * i / 20)) for i in range(21)]
    face('wall', GP, [(5.7, 22.28)] + arcpts + [(-5.7, 22.28)])
    for i in range(20):
        t0, t1 = math.pi * i / 20, math.pi * (i + 1) / 20
        a, b = -5.7 * math.cos(t0), 22.28 + 4.05 * math.sin(t0); cc, dd = -5.7 * math.cos(t1), 22.28 + 4.05 * math.sin(t1)
        face('trim', off(GP, .04), [(a, b), (-6.05 * math.cos(t0), 22.28 + 4.34 * math.sin(t0) - .05), (-6.05 * math.cos(t1), 22.28 + 4.34 * math.sin(t1) - .05), (cc, dd)])
    crest(GP, 0, 23.9, .86)

    # --- the two projecting Corinthian porticoes ---------------------------------------------
    for cx in (-21.3, 21.3):
        xL, xR = cx - 7.75, cx + 7.75; PV = 31.4; PP = plane_front(PV)
        box('base', xL, xR, 24.45, PV, 0, G)
        box('trim', xL - .14, xR + .14, 24.45, PV + .14, 7.12, 7.55)
        # upper side walls of the porch
        box('wall', xL, xL + .42, 24.45, PV, G, 20.2); box('wall', xR - .42, xR, 24.45, PV, G, 20.2)
        # rustication and the three big arched openings
        for i in range(12):
            hh = .65 + i * .56
            if hh > 7.05: break
            rect('joint', off(PP, .05), xL + .1, xR - .1, hh - .03, hh + .03)
        for ax in (cx - 3.94, cx, cx + 3.94):
            arch(off(PP, .08), ax, 2.78, .18, 4.02, t=.34, fill='dark', grille=True, n=12)
        # inscriptions on the frieze
        # four giant columns on pedestals
        for colx in (cx + s * k for s in (-1, 1) for k in (1.97, 5.9)):
            cv = 30.52
            box('trim', colx - .64, colx + .64, cv - .64, cv + .64, 7.45, 8.25)
            box('trim', colx - .72, colx + .72, cv - .72, cv + .72, 8.25, 8.48)
            prof = [(.68, 0), (.68, .22), (.56, .45), (.51, .78), (.48, 9.95), (.56, 10.22), (.70, 10.52), (.83, 10.78), (.83, 10.96), (.56, 11.02)]
            part['trim'].extend(_lathe(P(colx, cv, 0)[0], P(colx, cv, 0)[1], prof, z + 8.48, 12))
            box('trim', colx - .67, colx + .67, cv - .64, cv + .64, 19.42, 20.2)
        # balustrade between the column pedestals at the edge of the porch floor
        for c0, c1 in ((cx - 6.55, cx - 2.62), (cx - 1.32, cx + 1.32), (cx + 2.62, cx + 6.55)):
            balusters(plane_front(31.08), c0, c1, 7.56, 8.78, step=.36)
        # dark glazing behind the colonnade
        gv = 27.95; GPl = plane_front(gv)
        rect('wall', GPl, xL + .42, xR - .42, 7.45, 20.2)
        rect('glass', off(GPl, .04), xL + .55, xR - .55, 9.0, 19.9)
        for colx in (cx + s * k for s in (-1, 1) for k in (0, 1.97, 5.9)):
            rect('trim', off(GPl, .10), colx - .30, colx + .30, 8.95, 19.95)
        for s in (-1, 1):
            for d_ in (-.55, .55): rect('trim', off(GPl, .08), cx + s * 3.94 - .055, cx + s * 3.94 + .055, 9.0, 19.9)
        rect('trim', off(GPl, .10), xL + .55, xR - .55, 16.55, 16.82)
        rect('trim', off(GPl, .10), xL + .55, xR - .55, 19.15, 19.45)
        # entablature, projecting cornice and frieze
        box('trim', xL - .22, xR + .22, 24.45, PV + .28, 20.2, 22.15)
        box('trim', xL - .50, xR + .50, 24.45, PV + .58, 21.65, 22.28)
        frieze = plane_front(PV + .28)
        rect('wall', off(frieze, .06), xL + .25, xR - .25, 20.82, 21.56)
        text(off(frieze, .02), cx, 21.19, 'VICTORIA THEATRE' if cx < 0 else 'VICTORIA MEMORIAL HALL', .52)
        # pediment
        pedv = PV + .40; PD = plane_front(pedv)
        face('wall', PD, [(cx - 7.95, 22.28), (cx + 7.95, 22.28), (cx, 26.35)])
        for s in (-1, 1):
            beam('trim', (cx + s * 8.18, pedv + .06, 22.32), (cx, pedv + .06, 26.58), .42)
        box('trim', cx - 8.25, cx + 8.25, pedv - .05, pedv + .22, 22.20, 22.34)
        crest(PD, cx, 24.15, .82)
        # outer side window of the portico return
        side_plane = plane_side(xR, 1) if cx > 0 else plane_side(xL, -1)
        window(off(side_plane, .0), 28.6, 2.05, 9.7, 17.175, frame=.20, cols=2, rows=4)

    # --- side and rear elevations of the halls and wings -------------------------------------
    def side_bays(pl, a0, a1, xside, nrm, step=4.35, margin=2.1):
        n = max(1, int((a1 - a0 - 2 * margin) / step) + 1)
        centers = [a0 + margin + (a1 - a0 - 2 * margin) * (i / (n - 1)) for i in range(n)] if n > 1 else [(a0 + a1) / 2]
        for a in centers:
            arch(off(pl, .08), a, 1.55, 1.2, 3.7, t=.24, fill='glass', grille=False)
            window(off(pl, .02), a, 1.65, 9.45, 14.6, cols=2, rows=3)
            oculus(pl, a, 17.1, .80, .58)
        mids = [(centers[i] + centers[i + 1]) / 2 for i in range(len(centers) - 1)]
        if centers: mids += [centers[0] - (centers[1] - centers[0] if n > 1 else step), centers[-1] + (centers[-1] - centers[-2] if n > 1 else step)]
        for a in mids:
            if a0 + .35 < a < a1 - .35:
                if nrm > 0: box('trim', xside - .04, xside + .24, a - .27, a + .27, 7.85, 19.8)
                else: box('trim', xside - .24, xside + .04, a - .27, a + .27, 7.85, 19.8)
                if nrm > 0: box('trim', xside - .04, xside + .31, a - .37, a + .37, 19.25, 20.12)
                else: box('trim', xside - .31, xside + .04, a - .37, a + .37, 19.25, 20.12)
    # outer sides (left hall west side and right side facing Connaught Drive)
    for xside, nrm, va, vb in ((-34.8, -1, -24.5, 15.4), (30.5, 1, -12.5, 15.4), (37.2, 1, -24.5, -12.5)):
        pl = plane_side(xside, nrm)
        side_bays(pl, va, vb, xside, nrm, step=4.3, margin=2.2)
    # exposed rear faces at the back of the halls
    for x0, x1 in ((-34.8, -28.7), (-10.1, -5.0), (4.2, 11.2)):
        pl = plane_front(-24.5, -1)
        for i in range(2 if x1 - x0 < 10 else 3):
            cx = x0 + (x1 - x0) * (i + .5) / (2 if x1 - x0 < 10 else 3)
            arch(off(pl, .02), cx, 1.5, 1.2, 3.7, t=.22, fill='glass')
            window(off(pl, .02), cx, 1.55, 9.45, 14.6, cols=2, rows=3)
    # river-side blocks: small high windows and openings
    for x0, x1 in ((-28.7, -10.1), (11.2, 31.0)):
        pl = plane_front(-30.0, -1)
        n = max(2, int((x1 - x0) / 4.2))
        for i in range(n):
            cx = x0 + (x1 - x0) * (i + .5) / n
            arch(off(pl, .02), cx, 1.45, 1.25, 3.7, t=.22, fill='glass')
            window(off(pl, .02), cx, 1.5, 9.6, 14.5, cols=2, rows=3)
            window(off(pl, .02), cx, 1.25, 16.2, 18.7, cols=1, rows=2, frame=.16)
    # segmental gables at the two ends of the front block
    for xend, nrm in ((-37.35, -1), (37.35, 1)):
        pl = plane_side(xend, nrm)
        face('wall', off(pl, .10), [(15.65, 22.28), (24.25, 22.28)] + [(24.25 - 8.6 * i / 16, 22.28 + 2.95 * math.sin(math.pi * i / 16)) for i in range(1, 16)])
        for i in range(16):
            t0, t1 = math.pi * i / 16, math.pi * (i + 1) / 16
            p0 = (24.25 - 8.6 * t0 / math.pi, 22.28 + 2.95 * math.sin(t0)); p1 = (24.25 - 8.6 * t1 / math.pi, 22.28 + 2.95 * math.sin(t1))
            face('trim', off(pl, .14), [(p0[0], p0[1] - .10), (p0[0], p0[1] + .22), (p1[0], p1[1] + .22), (p1[0], p1[1] - .10)])
        oculus(off(pl, .02), 19.95, 23.72, .92, .66)
        for cx in (18.05, 21.85):
            window(off(pl, .02), cx, 1.45, 9.5, 14.6, cols=2, rows=3)
            arch(off(pl, .02), cx, 1.45, 1.2, 3.7, t=.22, fill='glass')
        box('trim', xend - .02, xend + .02, 15.4, 24.5, 20.2, 22.15, skip=('u', 't', 'b'))

    # --- the clock tower ---------------------------------------------------------------------
    cv = 20.8; half = 3.35; Hc = 38.35
    # shaft and its stepped base
    box('wall', -half, half, cv - half, cv + half, 21.8, 35.45)
    for hx, hv, h0, h1 in ((4.85, 3.65, 21.8, 23.15), (4.15, 3.55, 23.15, 24.55), (3.62, 3.45, 24.55, 26.0)):
        box('wall', -hx, hx, cv - hv, cv + hv, h0, h1)
        box('trim', -hx - .08, hx + .08, cv - hv - .08, cv + hv + .08, h1 - .14, h1 + .06)
    # horizontal bands up the shaft
    for hh in np.arange(26.8, 35.1, 1.08):
        box('wall', -half - .05, half + .05, cv - half - .05, cv + half + .05, hh, hh + .09)
    # narrow shaft windows
    for pl, mid, sa in ((plane_front(cv + half), 0, 0), (plane_front(cv - half, -1), 0, 0), (plane_side(half, 1), cv, 1), (plane_side(-half, -1), cv, 1)):
        window(off(pl, .0), mid, .62, 28.0, 30.4, frame=.13, cols=1, rows=2)
        rect('dark', off(pl, .08), mid - .18, mid + .18, 31.25, 32.55)
    # clock stage
    box('trim', -3.78, 3.78, cv - 3.78, cv + 3.78, 35.42, 35.95)
    box('trim', -4.08, 4.08, cv - 4.08, cv + 4.08, 35.95, 36.32)
    box('wall', -3.52, 3.52, cv - 3.52, cv + 3.52, 36.25, 40.55)
    for sx in (-3.38, 3.38):
        for sv in (-3.38, 3.38): box('trim', sx - .20, sx + .20, cv + sv - .20, cv + sv + .20, 36.35, 40.40)
    def clock_face(pl, cx, hc, r=1.68):
        F, nl = pl
        disc('clock', off(pl, .07), cx, hc, r, 24)
        ring('trim', off(pl, .10), cx, hc, r, r + .16, 24)
        ring('gold', off(pl, .10), cx, hc, r - .14, r - .06, 24)
        for i in range(12):
            ang = math.radians(30 * i); rad = 1.0 if i % 3 == 0 else .85
            rr0, rr1 = r * .60, r * .84; hw = .085 if i % 3 == 0 else .055
            da, dh = math.sin(ang), math.cos(ang); pa, ph = math.cos(ang), -math.sin(ang)
            a = off(pl, .14)
            face('trim', a, [(cx + rr0 * da - hw * pa, hc + rr0 * dh - hw * ph), (cx + rr0 * da + hw * pa, hc + rr0 * dh + hw * ph),
                             (cx + rr1 * da + hw * pa, hc + rr1 * dh + hw * ph), (cx + rr1 * da - hw * pa, hc + rr1 * dh - hw * ph)])
        def hand(ang, length, hw):
            da, dh = math.sin(ang), math.cos(ang); pa, ph = math.cos(ang), -math.sin(ang); a = off(pl, .17)
            face('gold', a, [(cx - hw * pa - .10 * da, hc - hw * ph - .10 * dh), (cx + hw * pa - .10 * da, hc + hw * ph - .10 * dh),
                             (cx + hw * pa + length * da, hc + hw * ph + length * dh), (cx - hw * pa + length * da, hc - hw * ph + length * dh)])
        hand(math.radians(305), r * .52, .095); hand(math.radians(60), r * .80, .06)
        disc('gold', off(pl, .20), cx, hc, .19, 10)
    clock_face(plane_front(cv + 3.52), 0, Hc); clock_face(plane_front(cv - 3.52, -1), 0, Hc)
    clock_face(plane_side(3.52, 1), cv, Hc); clock_face(plane_side(-3.52, -1), cv, Hc)
    # cornice over the clock stage
    box('trim', -3.78, 3.78, cv - 3.78, cv + 3.78, 40.45, 40.88)
    box('trim', -4.18, 4.18, cv - 4.18, cv + 4.18, 40.88, 41.38)
    # open belfry with slender columns around a dark core
    box('dark', -2.92, 2.92, cv - 2.92, cv + 2.92, 41.38, 45.35)
    for sx in (-2.85, 2.85):
        for sv in (-2.85, 2.85): box('trim', sx - .50, sx + .50, cv + sv - .50, cv + sv + .50, 41.38, 45.40)
    for pos in (-2.1, -.72, .72, 2.1):
        for s in (-1, 1):
            for coord in ((pos, cv + s * 3.10), (s * 3.10, cv + pos)):
                x, v = coord; prof = [(.20, 0), (.20, .14), (.16, .24), (.15, 3.0), (.22, 3.18), (.24, 3.30), (.0, 3.32)]
                part['trim'].extend(_lathe(P(x, v, 0)[0], P(x, v, 0)[1], prof, z + 41.95, 8))
    for pl, a0, a1 in ((plane_front(cv + 3.22), -2.35, 2.35), (plane_front(cv - 3.22, -1), -2.35, 2.35), (plane_side(3.22, 1), cv - 2.35, cv + 2.35), (plane_side(-3.22, -1), cv - 2.35, cv + 2.35)):
        balusters(pl, a0, a1, 41.55, 42.55, step=.32)
    box('trim', -3.70, 3.70, cv - 3.70, cv + 3.70, 45.30, 45.72)
    box('trim', -4.02, 4.02, cv - 4.02, cv + 4.02, 45.72, 46.16)
    box('trim', -3.55, 3.55, cv - 3.55, cv + 3.55, 46.16, 46.62)
    # octagonal drum and the ribbed copper dome
    wx, wy = P(0, cv, 0)[:2]
    part['wall'].extend(_lathe(wx, wy, [(2.72, 0), (2.72, 1.15)], z + 46.58, 8))
    part['trim'].extend(_lathe(wx, wy, [(2.95, 0), (3.08, .18), (3.02, .42), (2.95, .45)], z + 47.72, 20))
    dome = [(2.95, 0), (3.03, .36), (2.98, .92), (2.82, 1.55), (2.50, 2.18), (2.07, 2.78), (1.55, 3.32), (1.02, 3.76), (0.55, 4.06), (0.27, 4.24), (0.20, 4.52), (0.0, 4.72)]
    part['copper'].extend(_lathe(wx, wy, dome, z + 47.95, 24))
    def at(r, hh, az): return np.array([wx + r * math.cos(az), wy + r * math.sin(az), z + 47.95 + hh])
    for i in range(12):
        az = 2 * math.pi * i / 12
        pts = [at(r + .035, hh, az) for r, hh in dome[1:-2]]
        for a, b in zip(pts[:-1], pts[1:]): part['rib'].extend(_beam(a, b, .11))
    part['trim'].extend(_lathe(wx, wy, [(.56, 0), (.56, .52)], z + 52.52, 8))
    part['copper'].extend(_lathe(wx, wy, [(.64, 0), (.56, .26), (.33, .50), (.15, .62), (.0, .75)], z + 53.02, 8))
    part['gold'].extend(_lathe(wx, wy, [(.07, 0), (.16, .16), (.12, .34), (.0, .50)], z + 53.70, 6))

    # the Raffles statue standing in the central forecourt
    box('trim', -.62, .62, 29.3, 30.6, 0, .28); box('trim', -.48, .48, 29.42, 30.48, .28, 1.35)
    box('trim', -.58, .58, 29.34, 30.56, 1.35, 1.62)
    sx0, sy0 = P(0, 29.95, 0)[:2]
    part['dark'].extend(_lathe(sx0, sy0, [(.28, 0), (.34, .65), (.30, 1.25), (.42, 2.05), (.33, 2.55), (.20, 2.75), (.16, 2.92), (.24, 3.08), (.22, 3.28), (.0, 3.40)], z + 1.62, 10))

    rgb = dict(wall=0xf1ece2, trim=0xfbf9f3, base=0xaeb4b8, joint=0x8d9498, tile=0xc25a38, glass=0x30454b, dark=0x2c3033, copper=0x83bca5, rib=0x5e9984, clock=0x23313b, gold=0xd9b56c)
    return _parts(part, rgb, dict(wall=24., trim=7., base=20., joint=5., tile=20., glass=8., dark=6., copper=10., rib=8., clock=3., gold=3.))
