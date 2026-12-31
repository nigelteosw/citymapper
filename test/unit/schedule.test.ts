import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LINES, planStation, useLines, type Facts, type Net } from '../../vendor/sg-mrt/index.js';
import type { Route } from '../../src/rail/rail.ts';
import { arrivalsAt, arrivalsFor, buildSchedule, matchBoardRoutes, runSpec, trainState } from '../../src/rail/schedule.ts';

function makeStraightRoute(id: string, line: string, stopNames: string[], spacing = 1200, loop = false): Route {
  const nStops = stopNames.length;
  const len = loop ? nStops * spacing : (nStops - 1) * spacing;
  const pts: [number, number, number, number][] = [];
  const step = 12, count = Math.ceil(len / step) + 1;
  for (let i = 0; i < count; i++) {
    const d = (i / (count - 1)) * len;
    if (loop) {
      const a = (d / len) * Math.PI * 2, R = len / (Math.PI * 2);
      pts.push([Math.cos(a) * R, Math.sin(a) * R, 0, 0]);
    } else {
      pts.push([d, 0, 0, 0]);
    }
  }
  const stops: [number, number, string][] = stopNames.map((name, i) => [i * spacing, i, name]);
  return { id, line, name: `${line}: ${stopNames[0]} → ${stopNames.at(-1)}`, from_: stopNames[0]!, to: stopNames.at(-1)!, loop, len, pts, stops };
}

test('trains arrive at the exact second the arrival board predicts (non-loop)', () => {
  const route = makeStraightRoute('ns-south', 'NS', ['Jurong East', 'Bukit Batok', 'Bukit Gombak', 'Choa Chu Kang', 'Yew Tee', 'Kranji', 'Marsiling', 'Woodlands', 'Admiralty', 'Sembawang', 'Canberra', 'Yishun', 'Khatib', 'Yio Chu Kang', 'Ang Mo Kio', 'Bishan', 'Braddell', 'Toa Payoh', 'Novena', 'Newton', 'Orchard', 'Somerset', 'Dhoby Ghaut', 'City Hall', 'Raffles Place', 'Marina Bay', 'Marina South Pier']);
  const sched = buildSchedule(route);
  const spec = runSpec(route);
  assert.equal(spec.headway, 150);
  assert.ok(sched.phases.length >= 10, `expected realistic fleet size, got ${sched.phases.length}`);

  const stopIdx = 17; // Toa Payoh
  const stopD = route.stops[stopIdx]![0];
  for (const t of [0, 37, 95, 241, 613]) {
    const arr = arrivalsAt(sched, stopIdx, t, 3);
    assert.equal(arr.length, 3);
    assert.ok(arr[0]! <= arr[1]! && arr[1]! <= arr[2]!, `not sorted: ${arr}`);
    if (arr[0] === 0) {
      // A train must currently be dwelling right at the stop
      const here = sched.phases.some((ph) => {
        const st = trainState(sched, ph, t);
        return !st.hide && st.stopIdx === stopIdx && Math.abs(st.s - stopD) < 1e-4 && st.v === 0;
      });
      assert.ok(here, `board says Arrived at t=${t} but no train is at stop`);
    } else {
      const tArrive = t + arr[0]! + .01;
      const arrived = sched.phases.some((ph) => {
        const st = trainState(sched, ph, tArrive);
        return !st.hide && st.stopIdx === stopIdx && Math.abs(st.s - stopD) < 1e-3 && st.v === 0;
      });
      assert.ok(arrived, `no train arrived at predicted time t=${tArrive} (from t=${t}, eta=${arr[0]})`);
      assert.equal(arrivalsAt(sched, stopIdx, tArrive, 3)[0], 0, 'board should show Arrived (0s) right after arrival');
      // Mid-dwell: doors fully open and still Arrived
      const tMid = t + arr[0]! + 6;
      const open = sched.phases.some((ph) => {
        const st = trainState(sched, ph, tMid);
        return !st.hide && st.stopIdx === stopIdx && st.doors > .99;
      });
      assert.ok(open, 'doors should be open mid-dwell');
      assert.equal(arrivalsAt(sched, stopIdx, tMid, 3)[0], 0, 'still Arrived mid-dwell');
      // Just after departure: next arrival jumps to the second train
      const tAfter = t + arr[0]! + spec.dwell + 1;
      const after = arrivalsAt(sched, stopIdx, tAfter, 3);
      assert.ok(after[0]! > 0, 'board should advance to next train after departure');
      assert.ok(Math.abs(after[0]! - (arr[1]! - (arr[0]! + spec.dwell + 1))) < .2, `next ETA mismatch: ${after[0]} vs ${arr[1]! - (arr[0]! + spec.dwell + 1)}`);
    }
  }
});

test('loop route trains wrap smoothly and match arrival board', () => {
  const names = Array.from({ length: 16 }, (_, i) => `CC${i + 1}`);
  const route = makeStraightRoute('cc-acw', 'CC', names, 1100, true);
  const sched = buildSchedule(route);
  for (const stopIdx of [0, 7, 15]) {
    const stopD = route.stops[stopIdx]![0];
    const arr = arrivalsAt(sched, stopIdx, 123.4, 3);
    assert.equal(arr.length, 3);
    const tHit = 123.4 + arr[0]! + .05;
    const hit = sched.phases.some((ph) => {
      const st = trainState(sched, ph, tHit);
      return !st.hide && st.stopIdx === stopIdx && Math.abs(st.s - stopD) < 1e-3;
    });
    assert.ok(hit, `loop train did not arrive at stop ${stopIdx} when predicted`);
  }
});

test('single-train short route still provides 3 valid ascending arrival times', () => {
  const route = makeStraightRoute('cg-short', 'EW', ['Tanah Merah', 'Expo', 'Changi Airport'], 1400, false);
  const sched = buildSchedule(route);
  assert.equal(runSpec(route).headway, 480);
  assert.equal(sched.phases.length, 1);
  // Check both when running and while dwelling at stop 1
  const tDwell = sched.stops[1]!.t0 + 5 - sched.phases[0]!;
  const during = arrivalsAt(sched, 1, tDwell, 3);
  assert.equal(during.length, 3);
  assert.equal(during[0], 0);
  assert.ok(during[1]! > 0 && during[2]! > during[1]!, `expected 3 ascending times while dwelling, got ${during}`);
  const running = arrivalsAt(sched, 1, tDwell - 40, 3);
  assert.equal(running.length, 3);
  assert.ok(running[0]! > 30 && running[0]! < 50 && running[1]! > running[0]! && running[2]! > running[1]!);
});

test('sg-mrt station arrival boards match the exact route direction across interchanges and loops', () => {
  useLines(LINES);
  const net = JSON.parse(readFileSync(new URL('../../public/sg-mrt/data/network.json', import.meta.url), 'utf8')) as Net;
  const facts = Object.fromEntries(['NS', 'EW', 'NE', 'CC', 'DT', 'TE', 'LRT'].map((l) =>
    [l, JSON.parse(readFileSync(new URL(`../../public/sg-mrt/data/facts/${l}.json`, import.meta.url), 'utf8'))])) as Facts;

  // Toa Payoh: NS northbound vs southbound
  const tp = planStation('toa-payoh', net, facts);
  const nsSouth = makeStraightRoute('ns-s', 'NS', ['Braddell', 'Toa Payoh', 'Novena', 'Marina South Pier']);
  const nsNorth = makeStraightRoute('ns-n', 'NS', ['Novena', 'Toa Payoh', 'Braddell', 'Jurong East']);
  // Give Toa Payoh station index 1 on both routes
  nsSouth.stops[1]![1] = 1; nsNorth.stops[1]![1] = 1;
  const scheds = new Map([[nsSouth, buildSchedule(nsSouth)], [nsNorth, buildSchedule(nsNorth)]]);

  const toJE = matchBoardRoutes({ slug: 'toa-payoh', line: 'NS', path: 'NS', toward: 'jurong-east', letter: 'A' }, tp, 1, scheds, []);
  const toMSP = matchBoardRoutes({ slug: 'toa-payoh', line: 'NS', path: 'NS', toward: 'marina-south-pier', letter: 'B' }, tp, 1, scheds, []);
  assert.deepEqual(toJE.map((x) => x.sched.route.id), ['ns-n']);
  assert.deepEqual(toMSP.map((x) => x.sched.route.id), ['ns-s']);

  const arrJE = arrivalsFor({ slug: 'toa-payoh', line: 'NS', path: 'NS', toward: 'jurong-east', letter: 'A' }, tp, 1, scheds, [], 50);
  const arrMSP = arrivalsFor({ slug: 'toa-payoh', line: 'NS', path: 'NS', toward: 'marina-south-pier', letter: 'B' }, tp, 1, scheds, [], 50);
  assert.equal(arrJE?.length, 3);
  assert.equal(arrMSP?.length, 3);

  // Promenade: CC anticlockwise vs clockwise
  const prom = planStation('promenade', net, facts);
  const ccAcw = makeStraightRoute('cc-acw', 'CC', ['Bayfront', 'Promenade', 'Nicoll Highway'], 1000, true);
  const ccCw = makeStraightRoute('cc-cw', 'CC', ['Nicoll Highway', 'Promenade', 'Bayfront'], 1000, true);
  ccAcw.stops[1]![1] = 1; ccCw.stops[1]![1] = 1;
  const ccScheds = new Map([[ccAcw, buildSchedule(ccAcw)], [ccCw, buildSchedule(ccCw)]]);
  const promA = matchBoardRoutes({ slug: 'promenade', line: 'CC', path: 'CC', toward: 'anticlockwise', letter: 'A' }, prom, 1, ccScheds, []);
  const promB = matchBoardRoutes({ slug: 'promenade', line: 'CC', path: 'CC', toward: 'clockwise', letter: 'B' }, prom, 1, ccScheds, []);
  assert.deepEqual(promA.map((x) => x.sched.route.id), ['cc-acw']);
  assert.deepEqual(promB.map((x) => x.sched.route.id), ['cc-cw']);

  // Sengkang LRT: East Loop vs West Loop, both directions
  const sk = planStation('sengkang', net, facts);
  const se1 = makeStraightRoute('se-1', 'SK', ['Sengkang', 'Compassvale', 'Ranggung'], 800, true);
  const se2 = makeStraightRoute('se-2', 'SK', ['Sengkang', 'Ranggung', 'Compassvale'], 800, true);
  const sw1 = makeStraightRoute('sw-1', 'SK', ['Sengkang', 'Cheng Lim', 'Renjong'], 800, true);
  const sw2 = makeStraightRoute('sw-2', 'SK', ['Sengkang', 'Renjong', 'Cheng Lim'], 800, true);
  for (const r of [se1, se2, sw1, sw2]) r.stops[0]![1] = 0;
  const skScheds = new Map([se1, se2, sw1, sw2].map((r) => [r, buildSchedule(r)]));
  assert.deepEqual(matchBoardRoutes({ slug: 'sengkang', line: 'SK', path: 'SE', toward: 'compassvale', letter: '2' }, sk, 0, skScheds, []).map((x) => x.sched.route.id), ['se-1']);
  assert.deepEqual(matchBoardRoutes({ slug: 'sengkang', line: 'SK', path: 'SE', toward: 'ranggung', letter: '1' }, sk, 0, skScheds, []).map((x) => x.sched.route.id), ['se-2']);
  assert.deepEqual(matchBoardRoutes({ slug: 'sengkang', line: 'SK', path: 'SW', toward: 'cheng-lim', letter: '2' }, sk, 0, skScheds, []).map((x) => x.sched.route.id), ['sw-1']);
  assert.deepEqual(matchBoardRoutes({ slug: 'sengkang', line: 'SK', path: 'SW', toward: 'renjong', letter: '1' }, sk, 0, skScheds, []).map((x) => x.sched.route.id), ['sw-2']);
});
