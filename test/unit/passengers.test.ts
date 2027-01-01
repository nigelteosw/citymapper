import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import { commute } from '../tools/commute.ts';
import { bookFile, type Book } from '../../src/rail/station/book.ts';
import { MODES, Passengers, STEP } from '../../src/rail/station/passengers.ts';
import { Crowd } from '../../src/street/crowd.ts';
import { decodeLife } from '../../src/street/life.ts';

const at = (f: string) => new URL(`../../public/city/${f}`, import.meta.url), read = (f: string) => { const raw = fs.readFileSync(at(f)); return new Uint8Array(raw[0] === 0x1f ? gunzipSync(raw) : raw); };
const skip = !fs.existsSync(at('ways')) && 'no lines to follow: make them with node pipeline/footways.ts', book = (slug: string) => JSON.parse(new TextDecoder().decode(read(bookFile(slug)))) as Book;

test('every station has ways in to its trains and out again', { skip }, () => {
  const all = fs.readdirSync(at('ways')); assert.ok(all.length >= 187, `${all.length}`); let tracks = 0; const lost: string[] = [];
  for (const f of all) { const b = book(f.slice(0, -4)); b.tracks.forEach((t, i) => { tracks++; if (!b.into.some((q) => q[1] === i) || !b.out.some((q) => q[0] === i)) lost.push(`${f} ${t.p} ${t.side}`); }); }
  assert.ok(lost.length <= 6, `${lost.length} of ${tracks}: ${lost.join(', ')}`);
});

// under the street, above it, an interchange, a light rail loop, a terminus, and one whose way in is through a building
test('people walk in, board, ride and walk out; through no wall, no shut door and no moving train', { skip }, async () => {
  for (const r of await commute(7, ['novena', 'eunos', 'bishan', 'bakau', 'bayshore', 'expo', 'changi-airport'])) {
    assert.ok(r.boarded > 5 && r.off > 5, `${r.slug}: ${r.boarded} on, ${r.off} off`); const { 'in a wall': wall = 0, 'no floor': floor = 0, ...bad } = r.bad as Record<string, number>; assert.deepEqual(bad, {}, r.slug);
    assert.ok(wall + floor < 25, `${r.slug}: ${wall} brushed a wall, ${floor} off the floor`); assert.ok(r.overlap < 4, `${r.slug}: ${r.overlap}% stand in one another`);
  }
});

test('whoever turns off a pavement into a station leaves the crowd there, and who comes out joins it', { skip }, () => {
  const life = decodeLife(read('life.bin')), b = book('novena').exits.every((e) => e.run === undefined) ? book('toapayoh') : book('novena'), e = b.exits.find((q) => q.run !== undefined)!, x = b.origin[0] + e.walk![0]! / 10, y = b.origin[1] + e.walk![1]! / 10;
  const crowd = new Crowd(life, () => 0, 900, 3), eye = { x, y: y - 40, z: 20, dx: 0, dy: 1, wide: 1 }; crowd.hour = 18; for (let k = 0; k < 200; k++) crowd.step(eye); crowd.shown = .4;
  let who = null; for (let k = 0; k < 900 && !who; k++) { crowd.step(eye); who = crowd.take(e.run!, e.s!); } assert.ok(who, 'someone passes by within three minutes'); const n = crowd.count; assert.ok(crowd.changed);
  crowd.give(e.run!, e.s!, who); assert.equal(crowd.count, n + 1); const back = crowd.list().at(-1)!; void back; assert.ok(crowd.list().some((p) => Math.hypot(p.x - who.x, p.y - who.y) < .4), 'and goes on from where they were');
  const data = new Float32Array(900 * 12), [m] = crowd.write(data, eye, 30, 100); let seen = false; for (let i = 0; i < m; i++) { const p = [0, 1].map((k) => data[i * 12 + k]! + (data[i * 12 + 5 + k]! - data[i * 12 + k]!) * .4); if (Math.hypot(p[0]! - who.x, p[1]! - who.y) < .02) seen = true; } assert.ok(seen, 'without a jump on screen');
});

test('with no station open nobody is left standing about', () => { const p = new Passengers(50, 1); p.step(0, [], [0, 0, 0], null); p.enter(null); p.step(STEP, [], [0, 0, 0], null); assert.equal(p.people.size, 0); assert.equal(MODES.RIDE, 3); });
