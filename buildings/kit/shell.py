import math
import numpy as np
import shapely


class Shell:
    """A curved roof over an outline. rho runs from 0 at the crown to 1 at the outline, theta round it; lift is height as a function of rho."""
    def __init__(self, outline, crown, lift, n=720, spine=0.):
        self.c = np.array(crown, float); self.lift = lift; q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(outline)); u, v = q[1] - q[0], q[2] - q[1]; u = u if np.hypot(*u) > np.hypot(*v) else v; self.axis = u / np.hypot(*u); self.spine = spine      # share of the long axis taken by a level ridge
        a = np.arange(n + 1) * 2 * math.pi / n; ring = outline.exterior; R = max(np.hypot(*(shapely.get_coordinates(ring) - self.c).T)) + 5
        rays = shapely.linestrings([[self.c, self.c + R * np.array([math.cos(t), math.sin(t)])] for t in a]); self.r = np.array([shapely.distance(shapely.Point(self.c), shapely.intersection(r, ring)) for r in rays]); self.a = a
    def reach(self, t): return float(np.interp(t % (2 * math.pi), self.a, self.r))
    def at(self, rho, t, d=0.):
        q = self.reach(t) * np.array([math.cos(t), math.sin(t)]); k = self.axis * (q @ self.axis) * self.spine; return np.r_[self.c + k + (q - k) * rho, self.lift(min(rho, 1.)) + d]
    def over(self, x, y, d=0.):
        """The point of the shell above plan position x, y."""
        v = np.array([x, y]) - self.c; t = math.atan2(v[1], v[0]); return np.array([x, y, self.lift(min(np.hypot(*v) / self.reach(t), 1.)) + d])
    def out(self, rho, t):
        """Outward direction, square to the surface."""
        e = 1e-2; lo, hi = max(rho - e, 0), min(rho + e, .999); a = self.at(hi, t) - self.at(lo, t); b = self.at(max(rho, .02), t + e) - self.at(max(rho, .02), t - e); n = np.cross(a, b); n /= max(np.linalg.norm(n), 1e-9); return n if n[2] > 0 else -n
