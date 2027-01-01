// The cat gets about on her own four feet: no blinking from place to place, and not through the furniture.
import test from 'node:test'; import assert from 'node:assert/strict';
import { plan, forgetPlans } from '../src/plan.js'; import { theTown } from '../src/town.js'; import { OPENING, DAY, H, dateOf } from '../src/almanac.js';
import { catAt, route, SPOTS } from '../src/cat.js'; import { SEATS } from '../src/seats.js'; import { X0, FLOOR } from '../src/place.js';

const legs = [-2.6, .4, 3.4].map((x) => [x, -1.35]), chairs = ['w1a', 'w1b', 'w2a', 'w2b', 'w3a', 'w3b', 's1', 's2', 's3', 's4'].map((s) => SEATS[s].at);
/** what she'd bump into down there */
const bump = (x, z) => legs.some(([a, b]) => Math.hypot(x - a, z - b) < .12) ? 'a table leg' : chairs.some(([a, b]) => Math.abs(x - a) < .24 && Math.abs(z - b) < .24) ? 'a chair' : x > -.8 && x < 4.55 && z < -3.95 && z > -4.7 ? 'the counter' : z > -.2 && z < .1 && !(x > 5.3 && x < 6.7) ? 'the front of the shop' : x < X0 + .2 && z < 0 ? 'the wall' : null;

test('every way from one of her places to another goes round the furniture', () => {
  const bad = []; for (const a in SPOTS) for (const b in SPOTS) if (a !== b && b !== 'away') { const p = route(a, b); for (let i = 1; i < p.length; i++) for (let k = 0; k <= 20; k++) { const x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k / 20, z = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k / 20, what = bump(x, z); if (what) bad.push(`${a} to ${b}: ${what} at ${x.toFixed(2)}, ${z.toFixed(2)}`); } }
  assert.deepEqual([...new Set(bad)].slice(0, 8), []);
});
for (const [name, seed] of [['Kittisea', ''], ['Codmouth', '1b-123ab']]) test(`${name}: she never turns up out of nowhere`, () => {
  forgetPlans(); theTown(name, seed); const bad = []; let moves = 0, days = 0, strokes = 0, last = null;
  for (let n = OPENING; n < OPENING + 500; n++) {
    const p = plan(n), c = p.cat; if (!c.length) { last = null; continue; } days++; if (c.some((s) => s.fed)) strokes++; const at = (t) => catAt(c, t), T = n * DAY, far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), first = at(T + 5 * H);
    if (last && far(last, first) > .02) bad.push(`${dateOf(n)} five in the morning: ${far(last, first).toFixed(2)} m`);
    for (const s of c.slice(1)) { moves++; if (s.b > T + 29 * H) bad.push(`${dateOf(n)} still on her way at five`); let was = at(s.a - 50);
      for (let t = s.a; t < s.b + 300; t += 50) { const q = at(t), d = far(was, q), turn = Math.abs(((q.f - was.f) % 6.2832 + 9.4248) % 6.2832 - 3.1416); if (![q.x, q.y, q.z, q.f, q.L, q.S].every(Number.isFinite)) bad.push(`${dateOf(n)} ${s.from} to ${s.k}: nowhere`); if (d > (q.air || was.air ? .3 : .05) || turn > .5 || Math.abs(q.L - was.L) > .2 || Math.abs(q.S - was.S) > .2) bad.push(`${dateOf(n)} ${s.from} to ${s.k}: ${d.toFixed(2)} m, ${turn.toFixed(2)} round in a blink, ${((t - s.a) / 1e3).toFixed(1)} s in`); if (q.go > .1 && q.y < FLOOR + .05) { const w = bump(q.x, q.z); if (w) bad.push(`${dateOf(n)} ${s.from} to ${s.k}: into ${w}`); } was = q; } }
    for (const s of c) if (s.k === 's2' && p.tracks.some((k) => k.segs.some((g) => g.do === 'sit' && g.seat === 's2' && g.a < (c[c.indexOf(s) + 1]?.a ?? T + 29 * H) && g.b > s.b))) bad.push(`${dateOf(n)} somebody sits on her`);
    last = at(T + 29 * H - 1);
  }
  assert.ok(days > 100 && moves > days * 8, `${days} days, ${moves} moves`); assert.ok(strokes > days * .9, `${strokes} good mornings on ${days} days`); assert.deepEqual(bad.slice(0, 8), [], `${bad.length} odd things`);
});
