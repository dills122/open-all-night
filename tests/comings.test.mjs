// Nobody appears or vanishes where the window can see them.
import test from 'node:test'; import assert from 'node:assert/strict';
import { plan, forgetPlans } from '../src/plan.js'; import { theTown } from '../src/town.js'; import { OPENING, DAY, H, dateOf } from '../src/almanac.js';
// Seen from above: the eye across the road (EYE in view.js), and the corner of the café nearest the side street (X0 in place.js).
// Nell's stairs are behind a door at the back of the room, so they count as out of sight
const EYE = [-1.6, 19.5], CORNER = -4.2, SIDES = 12;
const hidden = ([x, z]) => Math.abs(x) > SIDES || (z < 0 && EYE[0] + (x - .4 - EYE[0]) * EYE[1] / (EYE[1] - z) > CORNER);
const first = (k) => k.segs[0].path?.[0], last = (k) => k.segs.at(-1).path?.at(-1);

test('the spot where people used to vanish on the quay counts as seen', () => { assert.ok(!hidden([-8.6, -28])); assert.ok(hidden([-13.5, 1.75])); });
for (const [name, seed] of [['Kittisea', ''], ['Codmouth', '1b-123ab']]) test(`${name}: everybody comes from out of sight and goes there`, () => {
  forgetPlans(); theTown(name, seed); const bad = []; let n = 0, quay = 0;
  for (let d = OPENING; d < OPENING + 400; d += 4) for (const k of plan(d).tracks) for (const at of [first(k), last(k)]) { if (!at) continue; n++; if (at[1] < -20) quay++; if (!hidden(at)) bad.push(`${dateOf(d)} ${k.id} at ${at}`); }
  assert.ok(n > 20000 && quay > 3000, `${n} looked at, ${quay} on the quay`); assert.deepEqual(bad.slice(0, 5), [], `${bad.length} in the open`);
});
test('the night shift ends where the morning starts, at five sharp, facing the same way', () => {
  forgetPlans(); theTown('Kittisea', ''); const bad = [];
  for (let d = OPENING; d < OPENING + 400; d++) { const five = (d + 1) * DAY + 5 * H, night = plan(d).tracks.filter((k) => k.staff).sort((a, b) => a.b - b.b).at(-1), day = plan(d + 1).tracks.filter((k) => k.staff).sort((a, b) => a.a - b.a)[0], e = night.segs.at(-1), s = day.segs[0], from = e.path?.at(-1) ?? e.at, to = s.path?.[0] ?? s.at;
    if (e.face !== s.face || e.act !== s.act || Math.abs(night.b - five) > 1 || Math.abs(day.a - five) > 1 || Math.hypot(from[0] - to[0], from[1] - to[1]) > .05) bad.push(`${dateOf(d)} ${night.id} at ${from} until ${((night.b - five) / 1e3).toFixed(1)} s, then ${day.id} at ${to}`); }
  assert.deepEqual(bad.slice(0, 5), [], `${bad.length} mornings`);
});
