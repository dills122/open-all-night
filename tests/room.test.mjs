// People keep clear of the tree, the lamp, the chalkboard, the tables and each other, and their feet stay where they put them.
import test from 'node:test'; import assert from 'node:assert/strict';
import { plan, forgetPlans, segAt } from '../src/plan.js'; import { SEATS } from '../src/seats.js'; import { theTown } from '../src/town.js'; import { DAY, H, num } from '../src/almanac.js';
import { body, footfall } from '../src/folk.js'; import { makeWay, tablesOut } from '../src/room.js';

const ENV = { rain: 0, cold: 15, night: 0, knit: 0 }, THINGS = { 'the tree': [9.4, 2.1, .28], 'the lamp': [-5.05, 2.55, .3], 'the chalkboard': [4.35, 1.15, .4] };
/** everybody out in front at one moment, as they're drawn */
const inside = (k, t) => { const s = k.segs[segAt(k, t)]; return t - s.a > 2e3 && s.b - t > 2e3 && (s.do === 'sit' ? !SEATS[s.seat].out : s.do === 'stand' && s.at[1] < 0); }; // no need to pose those
function out(tracks, t) { const L = []; for (const k of tracks) if (k.a <= t && t < k.b && !inside(k, t)) { const b = body(k, t, ENV); b.from = b.z; if (b.x > -15 && b.x < 15.5) L.push(b); } makeWay(L, t, tablesOut(t)); return L.filter((b) => b.z > .8 && b.z < 3); }

for (const day of ['2027-02-09', '2027-05-04', '2027-07-06', '2027-10-16']) test(`${day}: there's room for everybody on the pavement`, () => {
  forgetPlans(); theTown('Kittisea', ''); const n = num(day), T = plan(n).tracks, into = new Set(), through = new Set(), jumps = new Set(), last = new Map(); let seen = new Set(), meets = new Set();
  for (let t = n * DAY + 7 * H; t < n * DAY + 21 * H; t += 200) {
    const live = T.filter((k) => k.a <= t && t < k.b); if (!live.length) continue; const L = out(live, t), tables = tablesOut(t);
    for (const b of L) { if (Math.abs(b.x) > 12.5) continue; const id = b.track.id, walks = b.seg.do === 'walk'; if (walks) seen.add(id);
      if (walks && !b.track.staff) for (const o in THINGS) if (Math.hypot(b.x - THINGS[o][0], b.z - THINGS[o][1]) < THINGS[o][2]) into.add(`${id} ${o}`);
      if (tables && b.track.pass && b.x > -3.2 && b.x < 3 && b.z < 1.95) into.add(`${id} the tables`);
      const aside = b.z - b.from, p = last.get(id); if (p && p.t === t - 200 && (Math.hypot(b.x - p.x, b.z - p.z) > .36 || Math.abs(aside - p.aside) > .24)) jumps.add(`${id} ${Math.hypot(b.x - p.x, b.z - p.z).toFixed(2)} m, ${Math.abs(aside - p.aside).toFixed(2)} sideways`); last.set(id, { t, x: b.x, z: b.z, aside }); }
    for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) if ((L[i].seg.do === 'walk' || L[j].seg.do === 'walk') && !(Math.abs(L[i].x - 6.04) < .9 && L[i].z < 1.6)) { // in the doorway it's always a squeeze
        const d = Math.hypot(L[i].x - L[j].x, L[i].z - L[j].z), who = `${L[j].track.id} and ${L[i].track.id}`; if (Math.abs(L[i].x) < 12.5 && d < 1) meets.add(who); if (Math.abs(L[i].x) < 12.5 && d < .25) through.add(who); } }
  assert.ok(seen.size > 100, `${seen.size} out`); assert.deepEqual([...jumps].slice(0, 5), []); assert.deepEqual([...into].slice(0, 8), [], `${into.size} of ${seen.size} walk into something`); assert.ok(through.size <= Math.max(2, meets.size * .03), `${through.size} of ${meets.size} meetings go straight through: ${[...through].slice(0, 6)}`);
});

test('a foot that is down stays down, and lands softly', () => {
  for (const far of [.6, 1, 1.4]) { let was = footfall(0, far); for (let u = .01; u <= 1.5; u += .01) { const now = footfall(u, far), on = u % 1; assert.ok(Math.abs(now[0] - was[0]) < .09 * far + .02 && Math.abs(now[1] - was[1]) < .03, `jumps at ${u.toFixed(2)}`); if (on > .11 && on < .34) assert.ok(Math.abs(now[0] - was[0] + .01 * far) < 1e-3 && Math.abs(now[1]) < 2e-3, `slides at ${u.toFixed(2)}`); was = now; } }
});

test('they stroll', () => {
  forgetPlans(); theTown('Kittisea', ''); const v = []; for (const d of ['2027-02-09', '2027-07-06']) for (const k of plan(num(d)).tracks) if (!k.staff) for (const s of k.segs) if (s.do === 'walk' && s.b - s.a > 4e3) v.push(s.v); v.sort((a, b) => a - b);
  const mid = v[v.length >> 1]; assert.ok(mid > .7 && mid < .9, `${mid.toFixed(2)} m/s`); assert.ok(v[Math.floor(v.length * .97)] < 1.15, `the quickest ${v[Math.floor(v.length * .97)].toFixed(2)}`);
});
