import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { ADVERT_COUNT, ADVERT_DATA, advertDesign, advertKey, advertWGSL, hashSeed, paintAdvert } from '../../src/decor/adverts.ts';
import { DECOR, cityMaterialsWGSL, colourHex, merge, streetPick, streetSpec } from '../../src/decor/street.ts';

test('the unified catalogue covers city street objects and station street furniture', () => {
  for (const k of ['lamp', 'signal', 'sign', 'shelter']) assert.ok(k in DECOR.city, k);
  for (const k of ['lamp', 'bollards', 'guardRail', 'crossing', 'busStop', 'taxiStand', 'tree', 'palm', 'planter', 'bin', 'signs', 'adverts']) assert.ok(k in DECOR.station, k);
  assert.equal(DECOR.city.materials.length, 51);
  const wgsl = cityMaterialsWGSL();
  assert.match(wgsl, /^array<u32, 51>\(/);
  assert.ok(wgsl.endsWith('u)') || wgsl.endsWith('u, 0x9b9b97u)'), wgsl.slice(-30));
  assert.match(advertWGSL(), /fn advertSurface/);
  assert.match(advertWGSL(), /AD_N = \d+u/);
});

test('street options merge from the catalogue and seeded variants stay deterministic', () => {
  const base = streetSpec('busStop');
  assert.equal(base['length'], 10);
  const custom = streetSpec('busStop', { length: 8, advert: { h: 2 } });
  assert.equal(custom['length'], 8);
  assert.equal((custom['advert'] as Record<string, unknown>)['h'], 2);
  assert.equal((custom['advert'] as Record<string, unknown>)['w'], DECOR.station.busStop.advert.w);
  const a = streetSpec('busStop', { seed: 'station-A' }), b = streetSpec('busStop', { seed: 'station-A' }), c = streetSpec('busStop', { seed: 'station-B' });
  assert.deepEqual(a, b);
  assert.notDeepEqual([a['color'], a['roof'], a['seatColor']], [c['color'], c['roof'], c['seatColor']]);
  const m = merge({ a: { x: 1, y: 2 }, list: [1, 2] }, { a: { y: 3 }, list: [9] });
  assert.deepEqual(m, { a: { x: 1, y: 3 }, list: [9] });
  assert.equal(colourHex('#00693e'), 0x00693e);
  assert.equal(streetPick(1, ['a', 'b']), streetPick(1, ['a', 'b']));
});

test('every procedural advert is original, stable and drawable at any panel shape', () => {
  const old = ['Kaya & Co.', 'Hujan', 'Pasar Pagi', 'Lumen Optics', 'Tiong Teas', 'Merpati Travel', 'Studio Sembilan', 'Harbour Bank', 'MANGO WEEK'];
  const names = ADVERT_DATA.brands.map((b) => b[0]);
  for (const n of old) assert.ok(!names.includes(n), `old advert ${n} is still in the catalogue`);
  assert.ok(new Set(names).size >= 20);
  for (const p of ADVERT_DATA.palettes) { assert.equal(p.length, 4); for (const c of p) assert.match(c, /^#[0-9a-f]{6}$/i); }
  for (const m of ADVERT_DATA.motifs) assert.ok(ADVERT_DATA.motifs.includes(m));
  const seen = new Set<string>();
  for (let i = 0; i < ADVERT_COUNT * 6; i++) { const d = advertDesign(i); const again = advertDesign(i); assert.deepEqual(d, again); seen.add(d.motif); assert.ok(ADVERT_DATA.layouts.includes(d.layout)); }
  assert.ok(seen.size >= 8, `${seen.size} motifs reached`);
  assert.equal(advertKey(3, 1.8, 1.2), advertKey(3, 1.8, 1.2));
  assert.notEqual(hashSeed('a'), hashSeed('b'));
  const calls: string[] = [];
  const props: Record<string, unknown> = {};
  const ctx: Record<string, unknown> = new Proxy(props, {
    get(_, k: string) {
      if (k === 'measureText') return (text: string) => ({ width: text.length * 9 });
      if (k === 'roundRect') return (..._a: unknown[]) => { calls.push('roundRect'); };
      if (k === 'fillText') return (...args: unknown[]) => { calls.push(String(args[0])); };
      if (k === 'createLinearGradient') return () => ({ addColorStop() {} });
      if (k in props) return props[k];
      return (..._a: unknown[]) => { calls.push(k); };
    },
    set(_, k: string, v: unknown) { props[k] = v; return true; },
  });
  for (const [w, h] of [[180, 120], [120, 180], [82, 195], [50, 98], [240, 120], [100, 100]] as const) for (let i = 0; i < 12; i++) {
    const d = paintAdvert(ctx, w * 2, h * 2, `test:${i}`);
    assert.ok(d.name && d.line && d.palette.length === 4);
  }
  assert.ok(calls.some((c) => c === 'roundRect' || c === 'fill'));
});

test('the old hard-coded station and bus-stop advert blocks are gone', () => {
  for (const f of ['vendor/sg-mrt/js/parts/platform.js', 'vendor/sg-mrt/js/parts/sign-street.js', 'vendor/sg-mrt/js/parts/street.js']) {
    const text = fs.readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
    for (const old of ['MANGO WEEK', 'Kaya & Co.', 'Hawker', 'week starts Friday', 'Hawker', 'Night', 'walks by the river']) assert.ok(!text.includes(old), `${old} still in ${f}`);
  }
  const ps = fs.readFileSync(new URL('../../vendor/sg-mrt/js/parts/platform.js', import.meta.url), 'utf8');
  assert.match(ps, /paintAdvert/); assert.ok(!/const ADS =/.test(ps));
});
