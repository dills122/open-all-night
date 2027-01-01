// Room on the pavement: nobody walks through the tree, the tables, the chalkboard or anybody else.
import { clamp, mix, ramp } from './kit.js';
import { props } from './props.js';
import { SEATS } from './seats.js';
import { segAt, along } from './plan.js';
// what stands there, from x0 to x1: pass at least this far out (lo), or at most (hi)
const BOARD = { x0: 3.9, x1: 4.8, lo: 1.74 }, LAMP = { x0: -5.4, x1: -4.7, hi: 2.18 }, TREE = { x0: 9.05, x1: 9.75, lo: 2.52, hi: 1.66, at: 2.1 }, TABLES = { x0: -3.35, x1: 3.15, lo: 2.16 }, KERB = 2.74, EASE = .42;
const off = (o, x) => Math.max(o.x0 - x, x - o.x1, 0);
/** how near to the shop and how near to the road somebody may walk at x. z: where they'd like to */
function between(x, z, tables) {
  let lo = -9, hi = KERB; for (const o of tables ? [BOARD, TABLES] : [BOARD]) lo = Math.max(lo, o.lo - EASE * off(o, x)); hi = Math.min(hi, LAMP.hi + EASE * off(LAMP, x));
  if (z < TREE.at) hi = Math.min(hi, TREE.hi + EASE * off(TREE, x)); else lo = Math.max(lo, TREE.lo - EASE * off(TREE, x)); return [lo, Math.max(lo, hi)];
}
export const tablesOut = (t) => !!props(t).tables;
/** The same way, round whatever is in it. Only for the stretch along the front; z > .8 is outside. beside: how much room to leave for a friend on the shop's side, and on the road's */
export function around(path, tables, beside = [0, 0]) {
  const out = [path[0]];
  for (let i = 1; i < path.length; i++) { const [x0, z0] = path[i - 1], [x1, z1] = path[i], L = Math.abs(x1 - x0);
    if (z0 > .8 && z1 > .8 && L > 1 && L > Math.abs(z1 - z0)) { const mid = mix(z0, z1, clamp((9.4 - x0) / (x1 - x0))) + (beside[1] - beside[0]) / 2, n = Math.ceil(L / .35), pts = [];
      for (let k = 1; k < n; k++) { const x = mix(x0, x1, k / n), z = mix(z0, z1, k / n), [lo, hi] = between(x, mid, tables), q = clamp(z, lo + beside[0], Math.max(lo + beside[0], hi - beside[1])); pts.push([x, q, Math.abs(q - z) > .004]); }
      pts.forEach(([x, z, moved], k) => { if (moved || pts[k - 1]?.[2] || pts[k + 1]?.[2]) out.push([x, z]); }); }
    out.push(path[i]); }
  return out;
}
/** the road lies lower than the pavement, and the side street is road too */
export const ground = (x, z) => (z > 2.98 ? 0 : .13 * Math.max(ramp(-5.95, -5.6, x), ramp(-11.95, -12.25, x)));

/** where somebody is at a moment before they've made way for anybody, as body() has it, and where they're heading, in metres a second */
function spot(k, t) {
  const shown = ramp(0, 2e3, t - k.a) * ramp(0, 2e3, k.b - t); t = clamp(t, k.a, k.b); const i = segAt(k, t), s = k.segs[i], was = k.segs[i - 1], there = (s, t) => { if (s.do === 'sit') { const [x, z] = SEATS[s.seat].at; return [x, z, 0, 0]; } if (s.do !== 'walk') return [s.at[0], s.at[1], 0, 0]; const u = along(s, clamp(t, s.a, s.b)), a = along(s, Math.max(s.a, t - 300)), b = along(s, Math.min(s.b, t + 300)), d = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(a.x + b.x) * .3 + u.x * .4, (a.z + b.z) * .3 + u.z * .4, (b.x - a.x) / d * s.v, (b.z - a.z) / d * s.v]; };
  let [x, z, vx, vz] = there(s, t), here = s.do === 'sit' ? 0 : 1, go = s.do === 'walk' ? 1 : 0; const since = t - s.a;
  if (was) { const sat = s.do === 'sit' || was.do === 'sit', u = ramp(0, 1, since / Math.min(sat ? 1500 : 850, (s.b - s.a) * .7)), o = there(was, s.a); x = mix(o[0], x, u); z = mix(o[1], z, u); if (sat) here = ramp(0, 1500, since) * (s.do === 'sit' ? -1 : 1) + (s.do === 'sit' ? 1 : 0); go *= ramp(0, 900, since); }
  if (s.do === 'walk' && i < k.segs.length - 1) go *= ramp(0, 900, s.b - t); return { x, z, here: here * shown * ramp(.8, 1.35, z), go, vx: vx * go, vz: vz * go };
}
const R = .6, STEP = 250, W = [.04, .12, .21, .26, .21, .12, .04]; // R: from shoulder to shoulder
/** People who meet make way for each other, each by half; whoever stands gets walked round. It follows from where everybody is, so it's the same for all who look. Nobody hops aside: it's spread over the second around the moment */
export function makeWay(bodies, t, tables) {
  const some = bodies.filter((b) => b.z > .8 && b.z < 4); if (some.length < 2) return; const push = some.map(() => new Array(W.length + 2).fill(0));
  for (let n = 0; n < W.length + 2; n++) { const all = some.map((b) => spot(b.track, t + (n - 4) * STEP));
    all.forEach((i, me) => { const dx = Math.sign(i.vx), on = i.go * ramp(.1, .55, (i.vx / (Math.hypot(i.vx, i.vz) || 1)) ** 2); if (on < .01) return; let sum = 0;
      for (const [you, j] of all.entries()) { const along = Math.abs(j.x - i.x); if (i === j || j.here < .01 || along > 2.4) continue;
        // which side they'll be on when they're level decides it, so nobody changes their mind halfway. Whoever stands or sits down gets passed on the road's side
        const dv = j.vx - i.vx, facing = j.vx * dx > 0 ? 1 : -1, soon = facing > 0 ? 0 : clamp(-(j.x - i.x) * dv / (dv * dv + .04), -3, 3), gap = j.z - i.z + (j.vz - i.vz) * soon, need = (facing > 0 && j.go > .5 ? .5 : R) - Math.abs(gap); if (need <= 0) continue;
        // Two who happen to share a lane settle it between them once and for all
        const side = gap + mix(-.22, facing < 0 ? .09 * dx : some[me].track.id < some[you].track.id ? .06 : -.06, j.go), way = -Math.tanh(side / .045), [lo, hi] = between(j.x, j.z, tables), half = need * j.go / (i.go + j.go), yours = facing > 0 ? Math.min(half, Math.max(0, way < 0 ? hi - j.z : j.z - lo)) : half; // what you can't give, with the tables beside you, I do
        sum += way * (need - yours) * ramp(2.4, .7, along) * j.here * (facing > 0 ? mix(1, Math.max(ramp(1, .6, along), ramp(.04, .18, Math.abs(dv))), j.go) : 1); } // whoever walks on ahead at the same pace isn't in the way
      if (!sum) return; const [lo, hi] = between(i.x, i.z, tables); push[me][n] = clamp(i.z + clamp(sum, -.6, .6) * on * i.here, Math.min(i.z, lo), Math.max(i.z, hi)) - i.z; }); }
  some.forEach((b, me) => { const at = (o) => W.reduce((a, w, n) => a + w * push[me][n + o], 0), p = at(1); if (!p && !at(0) && !at(2)) return; b.z += p; const i = spot(b.track, t); if (Math.abs(i.vx) > .1) b.face += (Math.atan2(i.vz, Math.abs(i.vx)) - Math.atan2(i.vz + (at(2) - at(0)) / (2 * STEP / 1e3), Math.abs(i.vx))) * Math.sign(i.vx) * 180 / Math.PI * i.go; });
}
