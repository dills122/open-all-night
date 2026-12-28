// Walks through real days, checking that people behave like people.
import test from 'node:test'; import assert from 'node:assert/strict';
import { plan, forgetPlans, segAt, along } from '../src/plan.js'; import { theTown } from '../src/town.js'; import { OPENING, DAY, H, MIN, dateOf } from '../src/almanac.js';
export const days = (part, of, total = 400, name = 'Kittisea', seed = '') => test(`${name} ${seed} days ${part + 1} of ${of}: everybody behaves`, () => {
  forgetPlans(); theTown(name, seed); const bad = [], say = (n, x) => bad.push(dateOf(n) + ' ' + x); let visits = 0;
  for (let n = OPENING + part; n < OPENING + total; n += of) {
    const p = plan(n), t0 = n * DAY; visits += p.visits.length; if (p.missed) say(n, 'no seat for ' + p.missed);
    const seats = {}, who = {}; for (const k of p.tracks) { (who[k.id] ??= []).push(k); for (let i = 1; i < k.segs.length; i++) if (Math.abs(k.segs[i].a - k.segs[i - 1].b) > 1) say(n, `${k.id} jumps in time at ${i}`); for (const s of k.segs) { if (!(s.b >= s.a)) say(n, `${k.id} goes backwards`); if (s.do === 'walk' && s.path.some((q) => q.some((v) => !Number.isFinite(v)))) say(n, `${k.id} walks nowhere`); if (s.do === 'sit') (seats[s.seat] ??= []).push([s.a, s.b, k.id]); } }
    for (const s in seats) { seats[s].sort((a, b) => a[0] - b[0]); for (let i = 1; i < seats[s].length; i++) if (seats[s][i][0] < seats[s][i - 1][1]) say(n, `${s} has two people: ${seats[s][i - 1][2]} and ${seats[s][i][2]}`); }
    for (const id in who) { const L = who[id].sort((a, b) => a.a - b.a); for (let i = 1; i < L.length; i++) if (L[i].a < L[i - 1].b) say(n, `${id} is in two places at ${((L[i].a - t0) / H).toFixed(2)}`); }
    for (let m = 5 * 60; m < 29 * 60; m += 7) { const t = t0 + m * MIN; if (!p.tracks.some((k) => k.staff && k.a <= t && k.b > t && k.on <= t && k.off > t)) say(n, `nobody's behind the counter at ${(m / 60).toFixed(1)}`); }
    for (const v of p.visits) if (v.items && !v.pest) { if (!v.served) say(n, `${v.label || v.who} never got served`); else if (v.served > v.up) say(n, `${v.label || v.who} left before their ${v.items} came`); }
    for (const r of p.roll) if (/undefined|\{|NaN/.test([r.label, r.items, r.note, r.by].join(' '))) say(n, 'odd receipt: ' + JSON.stringify(r));
  }
  assert.ok(visits > 20); assert.deepEqual(bad.slice(0, 12), [], `${bad.length} odd things`);
});
export { segAt, along };
