import test from 'node:test'; import assert from 'node:assert/strict'; import { song, old, playing, SLOT } from '../src/radio.js'; import { setLuck } from '../src/kit.js';
const OK = { pn: [36, 94], cb: [26, 50], vcP: [32, 56], fl: [66, 98], clS: [58, 90], vln: [58, 92], vla: [46, 76], vc: [36, 68], gl: [76, 110], tap: [0, 0], swish: [0, 0] };
test('two thousand songs all fit, and stay in tune with their instruments', () => { setLuck('Kittisea'); const seen = new Set(); for (let i = 0; i < 2000; i++) { const k = 8320000 + i * 37, s = song(k); assert.ok(s.len < SLOT / 1000 - 6, `song ${k} is ${s.len}s`); assert.ok(s.len > 80, `song ${k} is ${s.len}s`); for (const [t, inst, p, d, v] of s.notes) { assert.ok(t >= -.02 && d > 0 && v > 0 && v < 1, `${k} ${t} ${d} ${v}`); assert.ok(p >= OK[inst][0] && p <= OK[inst][1], `${k} ${inst} ${p}`); } seen.add(s.notes.filter((n) => n[1] === s.lead).slice(0, 14).map((n) => n[2] - s.key).join()); } assert.ok(seen.size > 1950, `${seen.size} different tunes`); });
test('the tune mostly agrees with the chords', () => { for (let i = 0; i < 60; i++) { const s = song(8320000 + i), L = s.notes.filter((n) => n[1] === s.lead && n[3] > 60 / s.bpm * 1.4), bad = L.filter(([t, , p]) => s.notes.some(([u, inst, q]) => inst === 'pn' && s.lead !== 'pn' && Math.abs(u - t) < .1 && (p - q) % 12 === 1)); assert.ok(bad.length <= L.length * .12, `${bad.length} of ${L.length}`); } });
test('the old songs fill their bars', () => { for (const n of ['syne', 'silent', 'first']) { const s = old(n, 0); assert.ok(s.len < SLOT / 1000 - 6 && s.len > 60, `${n} ${s.len}`); } assert.equal(playing(Date.parse('2027-01-01T00:00:30Z')).kind, 'syne'); assert.equal(playing(Date.parse('2026-12-31T23:59:50Z')).kind, 'hush'); });
test('the radio stays gentle and repeatable through a full day', () => {
  setLuck('Kittisea');
  const day = Date.parse('2027-06-01T00:00:00Z') / SLOT;
  for (let i = 0; i < 86400000 / SLOT; i++) {
    const s = song(day + i), hour = i * SLOT / 3600000;
    assert.ok(s.bpm >= 56 && s.bpm <= 84);
    if (hour < 6 || hour >= 22) assert.ok(s.bpm <= 64);
    assert.ok(!s.notes.some(([, inst]) => inst === 'tap' || inst === 'gl'));
    assert.ok(s.notes.some(([, inst]) => inst === 'pn'));
    if (i % 25 === 0) assert.deepEqual(s, song(day + i));
  }
});
