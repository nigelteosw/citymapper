/** WGS84 degrees to SVY21 (EPSG:3414) metres. Transverse Mercator series, good to millimetres across Singapore. */
export function toSvy21(lat: number, lon: number): [number, number] {
  const a = 6378137, f = 1 / 298.257223563, e2 = f * (2 - f), D = Math.PI / 180, p = lat * D, p0 = (1 + 22 / 60) * D, l = (lon - (103 + 50 / 60)) * D;
  const arc = (q: number) => a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * q - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * q) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * q) - 35 * e2 ** 3 / 3072 * Math.sin(6 * q));
  const s = Math.sin(p), c = Math.cos(p), t = Math.tan(p) ** 2, n = a / Math.sqrt(1 - e2 * s * s), C = e2 / (1 - e2) * c * c, A = l * c;
  return [28001.642 + n * (A + (1 - t + C) * A ** 3 / 6 + (5 - 18 * t + t * t) * A ** 5 / 120), 38744.572 + arc(p) - arc(p0) + n * Math.tan(p) * (A * A / 2 + (5 - t + 9 * C + 4 * C * C) * A ** 4 / 24)];
}
