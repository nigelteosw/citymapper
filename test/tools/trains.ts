/** Draws each train type from the side and at three-quarters with a small software rasteriser, to compare with photographs.
 * Usage: node test/tools/trains.ts [out.png] */
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { STOCK } from '../../src/rail/fleet.ts';
import { buildCar, buildShapes, carLayout, seatColours } from '../../src/rail/model.ts';

const out = process.argv[2] ?? 'trains.png';
const ids = Object.keys(STOCK).filter((id) => !id.startsWith('SENTOSA') || id.endsWith('green') || id.endsWith('blue'));
const ROW = 150, W = 1500, H = ids.length * ROW, SS = 2;
const px = new Uint8Array(W * SS * H * SS * 3).fill(150), depth = new Float32Array(W * SS * H * SS).fill(-Infinity);

/** An orthographic view: turned by yaw about the vertical, then tipped by pitch towards the eye. */
function draw(mesh: Float32Array, seats: readonly number[], dx: number, yaw: number, pitch: number, scale: number, ox: number, oy: number) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const sun = [.4, -.6, .7].map((v) => v / Math.hypot(.4, .6, .7));
  for (let i = 0; i < mesh.length; i += 36) {
    const P = [0, 12, 24].map((o) => {
      const x = mesh[i + o]! + dx, y = mesh[i + o + 1]!, z = mesh[i + o + 2]!, u = cy * x - sy * y, v = sy * x + cy * y;
      return [(ox + u * scale) * SS, (oy - (z * cp + v * sp) * scale) * SS, z * sp - v * cp] as const;
    });
    const [a, b, c] = P as [readonly [number, number, number], readonly [number, number, number], readonly [number, number, number]];
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(area) < 1e-6) continue;
    const nx = mesh[i + 4]!, ny = mesh[i + 5]!, nz = mesh[i + 6]!, glow = mesh[i + 11]!, seat = seats[-1 - glow];
    const light = glow > 0 ? 1.4 : .55 + .55 * Math.max(0, nx * sun[0]! + ny * sun[1]! + nz * sun[2]!);
    const rgb = [8, 9, 10].map((k) => Math.min(255, Math.sqrt(mesh[i + k]! * light * (seat === undefined ? 1 : ((seat >> (10 - k) * 8 & 255) / 255) ** 2)) * 255));
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(W * SS - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(H * SS - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const X = x + .5, Y = y + .5;
      const wa = ((b[0] - X) * (c[1] - Y) - (b[1] - Y) * (c[0] - X)) / area, wb = ((c[0] - X) * (a[1] - Y) - (c[1] - Y) * (a[0] - X)) / area, wc = 1 - wa - wb;
      if (wa < -1e-4 || wb < -1e-4 || wc < -1e-4) continue;
      const d = wa * a[2] + wb * b[2] + wc * c[2], at = y * W * SS + x;
      if (d <= depth[at]!) continue;
      depth[at] = d; px.set(rgb, at * 3);
    }
  }
}

ids.forEach((id, row) => {
  const s = STOCK[id]!, base = row * ROW;
  // Side view of the leading car and the one behind it; three-quarter and head-on views of the leading car.
  const layout = carLayout(s), shown = layout.slice(-2), head = shown.at(-1)!;
  const centre = head.offset + (head.kind === 'mid' ? s.length : s.endLength) / 2;
  for (const c of shown) draw(buildCar(s, c.kind), seatColours(s).at(-1)!, c.offset - centre, 0, .04, 18, 880, base + 115);
  const cab = buildCar(s, head.kind), half = s.endLength / 2;
  draw(cab, seatColours(s).at(-1)!, -half, -.95, .22, 30, 1260, base + 122);
  draw(cab, seatColours(s).at(-1)!, -half, -Math.PI / 2, .05, 34, 1420, base + 135);
});

// Average the samples down and write a PNG.
const raw = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let k = 0; k < 3; k++) {
  let sum = 0;
  for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) sum += px[((y * SS + j) * W * SS + x * SS + i) * 3 + k]!;
  raw[y * (W * 3 + 1) + 1 + x * 3 + k] = sum / (SS * SS);
}
const chunk = (type: string, data: Buffer) => {
  const body = Buffer.concat([Buffer.from(type), data]), head = Buffer.alloc(4), tail = Buffer.alloc(4);
  head.writeUInt32BE(data.length); tail.writeUInt32BE(crc32(body));
  return Buffer.concat([head, body, tail]);
};
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
console.log(out, ids.join(' '));
const table = buildShapes();
console.log([...table.offsets].map(([k, v]) => `${k} ${v.count / 3}/${v.far!.count / 3}`).join(', '));
