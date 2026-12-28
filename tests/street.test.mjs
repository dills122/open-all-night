import test from 'node:test';
import assert from 'node:assert/strict';
import { footfalls, laneAt, seatedInside, streetPan } from '../src/street.js';
import { now } from '../src/plan.js';
import { theTown } from '../src/town.js';

theTown('Kittisea');
test('the stereo image follows the crop without throwing a sound into one ear', () => {
  const full = { cx: 1, w: 2 };
  for (const p of [-.77, -.2, 0, .36, .77]) {
    assert.equal(streetPan(p), p);
    assert.equal(streetPan(p, full), p);
  }
  // The latch is right of centre in the whole painting, left of a viewer
  // looking past the door. A centred zoom widens nearby sounds a little.
  assert.ok(streetPan(.36, { cx: 1.72, w: .4 }) < 0);
  assert.ok(streetPan(.2, { cx: 1, w: .75 }) > .2);
  for (const w of [.1, .34, .7, 1, 1.6, 2]) {
    let prev = 1;
    for (let i = 0; i <= 100; i++) {
      const cx = w / 2 + (2 - w) * i / 100;
      const p = streetPan(.36, { cx, w });
      assert.ok(Math.abs(p) <= .8 && p <= prev);
      if (i) assert.ok(prev - p < .03);
      prev = p;
    }
  }
});

const t = Date.parse('2027-03-24T08:11:44Z');
const walk = (x, z) => ({
  id: 'visitor',
  segs: [{ a: t, b: t + 8000, do: 'walk', v: 1, path: [[x, z], [-x, z]] }]
});
function collect(tracks, ms) {
  const all = [];
  for (let a = t; a < t + 8000; a += ms)
    all.push(...footfalls(tracks, a, Math.min(a + ms, t + 8000)));
  return all;
}

test('the same feet land once at any refresh rate, including on a tick boundary', () => {
  const tracks = [walk(4, 1.5)], steps = collect(tracks, 17);
  assert.ok(steps.length > 6);
  for (const ms of [41, 90, 139, 400, 600]) assert.deepEqual(collect(tracks, ms), steps);
  const first = steps[0];
  assert.deepEqual(footfalls(tracks, first.time - 1, first.time), [first]);
  assert.deepEqual(footfalls(tracks, first.time, first.time + 1), []);
  assert.equal(new Set(steps.map(s => s.time)).size, steps.length);
  assert.ok(first.pan > 0 && steps.at(-1).pan < 0);
  assert.ok(steps.every(s => s.level > 0 && s.level <= 1 && s.shoe === first.shoe));
  assert.deepEqual(collect([walk(-4, 1.5)], 90).map(s => s.pan), steps.map(s => -s.pan));
});

test('an indoor walk, a distant walk and a time jump stay quiet', () => {
  assert.deepEqual(collect([walk(-4, -1), walk(-4, 8)], 100), []);
  assert.deepEqual(footfalls([walk(4, 1.5)], t, t + 8000), []);
  assert.deepEqual(footfalls([walk(4, 1.5)], t + 400, t), []);
});

test('only seated indoor customers contribute to the room', () => {
  const sit = seat => ({ segs: [{ do: 'sit', seat, a: t }, { do: 'stand', a: t + 1 }] });
  const guests = [sit('s1'), sit('s2'), sit('o1a'), sit('o2b'), { ...sit('s3'), staff: 1 }];
  assert.equal(seatedInside(guests, t), 2);
  assert.equal(seatedInside(guests, t + 1), 0);
});

test('opposite lanes pan independently, with weight for a bus and a ceiling on overlap', () => {
  const bus = { a: t, dir: 1, v: 10, kind: 'bus' };
  const cars = [bus, { ...bus, dir: -1, kind: 'car' }];
  for (const dir of [-1, 1]) {
    const centre = laneAt(cars, t + 3400, dir);
    assert.equal(centre.pan, 0);
    assert.equal(centre.level, 1);
    assert.equal(centre.body, dir === 1 ? 1.45 : 1);
    assert.ok(laneAt(cars, t + 2000, dir).pan * dir < 0);
    assert.ok(laneAt(cars, t + 4800, dir).pan * dir > 0);
    assert.deepEqual(laneAt(cars, t + 10000, dir), { level: 0, pan: 0, body: 0 });
  }
  const rush = laneAt(Array(30).fill(bus), t + 3400, 1);
  assert.ok(rush.body <= 1.5 && rush.level <= 1.25);
});

test('the breakfast walk and the morning bus use the painting’s own tracks', () => {
  const steps = [];
  for (let a = t; a < t + 10000; a += 100) steps.push(...footfalls(now(a).tracks, a, a + 100));
  assert.ok(steps.length > 6);
  const bus = Date.parse('2027-03-24T08:24:41Z');
  assert.ok(laneAt(now(bus).plan.cars, bus, 1).body > 1.3);
});
