/** Undo `cols` in pipeline/traffic.py: several integer columns, each delta coded, stored as low, middle and high bytes. */
export function columns(raw: Uint8Array, at: number, sizes: number[]): Int32Array[] {
  const n = sizes.reduce((a, b) => a + b, 0), out: Int32Array[] = []; let i = at;
  if (raw.length !== at + n * 3) throw new Error('The street data is incomplete.');
  for (const size of sizes) {
    const c = new Int32Array(size); let v = 0;
    for (let k = 0; k < size; k++, i++) { const z = raw[i]! | raw[i + n]! << 8 | raw[i + 2 * n]! << 16; v += z >>> 1 ^ -(z & 1); c[k] = v; }
    out.push(c);
  }
  return out;
}
