// The café's cat: where she is, how she gets from one place to the next, and how she holds herself.
// Like everything else here it follows from the time alone. She never turns up somewhere. She gets up, stretches, walks over and takes her time lying down.
import { clamp, mix, ramp, dice, drift } from './kit.js';
import { DAY, H, MIN } from './almanac.js';
import { weather } from './heavens.js';
import { FLOOR, COUNTER_Y } from './place.js';
const { sin, cos, hypot, atan2, PI, floor } = Math, turn = (a, b, k) => a + (((b - a) % (2 * PI) + 3 * PI) % (2 * PI) - PI) * k;

/** at: where she sits. by: the floor below it. f: which way she faces (sit: when she's awake). nap: how much of the time she sleeps there. side: in front of the tables, behind them, or outside */
export const SPOTS = {
  sill: { at: [-1.75, .64, -.17], by: [-1.75, -.6], f: 1.35, sit: .1, nap: .7, side: 'front' },
  box: { at: [4.8, .74, -.2], by: [4.85, -.62], f: 1.5, nap: 1, side: 'front' },
  mat: { at: [5.35, FLOOR, -.62], f: .3, nap: 0, side: 'front' },
  ledge: { at: [-.12, .64, -.17], by: [-.12, -.6], f: -1.3, sit: -.3, nap: 0, side: 'front' }, // where she gets her good morning
  till: { at: [4.36, COUNTER_Y, -4.2], by: [4.36, -3.45], f: .9, nap: .7, side: 'back' },
  s2: { at: [.95, .94, -3.62], by: [.95, -3.1], f: .5, nap: 1, side: 'back' },
  step: { at: [5.35, .13, .5], f: .25, nap: 0, side: 'out' },
  away: { at: [-13.5, .13, 2], f: 1.57, nap: 0, side: 'out' },
};
const GAPS = [-1.08, 1.9, 5.0]; // where the chairs leave room between the tables
const foot = (k) => SPOTS[k].by ?? [SPOTS[k].at[0], SPOTS[k].at[2]];
/** the way over the floor */
export function route(from, to) {
  const a = foot(from), b = foot(to), A = SPOTS[from].side, B = SPOTS[to].side, p = [a];
  if (from === 'away') p.push([4.5, 2], [5.35, .9]);
  if (A === 'out' && B !== 'out') p.push([5.42, .3], [5.42, -.25], ...(to === 'mat' ? [] : [[5.1, -.6]]));
  const x0 = A === 'out' ? 5.1 : a[0], x1 = B === 'out' ? 5.1 : b[0], gap = (x) => GAPS.reduce((m, g) => (Math.abs(g - x) < Math.abs(m - x) ? g : m)), way = (g) => [[g, -.6], [g, -2.1]];
  // along the window nobody would see her, so for anything longer she takes the aisle behind the tables
  if (A !== 'back' && B !== 'back' && Math.abs(x0 - x1) > 2.5) p.push(...way(gap(x0)), ...way(gap(x1)).reverse()); else if (A === 'back' && B !== 'back') p.push(...way(gap(x1)).reverse()); else if (B === 'back' && A !== 'back') p.push(...way(gap(x0)));
  if (B === 'out' && A !== 'out') p.push(...(from === 'mat' ? [] : [[5.1, -.6]]), [5.42, -.25], [5.42, .3]);
  p.push(b); return p.filter((q, i) => !i || hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > .05);
}
const V = .5, leng = (p) => p.reduce((l, q, i) => (i ? l + hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
function spotOn(p, d) { for (let i = 1; i < p.length; i++) { const l = hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (d <= l || i === p.length - 1) { const k = l ? clamp(d / l) : 1; return [mix(p[i - 1][0], p[i][0], k), mix(p[i - 1][1], p[i][1], k)]; } d -= l; } return p[0]; }
/** a cat doesn't turn on the spot at a corner */
const bent = (p, L, d) => { const r = Math.min(.24, d, L - d), a = spotOn(p, d - r), b = spotOn(p, d), c = spotOn(p, d + r); return [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3]; };

// what she does on the way, one after the other, in milliseconds
function trip(from, to, slept) {
  const path = route(from, to), L = leng(path), up = SPOTS[from].by, down = SPOTS[to].by, T = { rise: 1700, stretch: slept ? 2400 : 0, aim: up ? 650 : 0, hop: up ? 430 : 0, walk: Math.max(2e3, L / V * 1e3 + 1e3), aim2: down ? 750 : 0, hop2: down ? 470 : 0, sit: 2200 };
  let t = 0; const at = {}; for (const k in T) { at[k] = t; t += T[k]; } return { path, L, T, at, ms: t };
}
const wet = (t) => { const w = weather(t); return w.rain + w.snow > .1; };
/** one day of hers. props: what's there on a day. free: whether a seat is, from when to when. fed: when somebody crouches down to say good morning */
export function catDay(n, { props, free, fed }) {
  const T = (h) => n * DAY + h * H, p = props(T(12)); if (!p.cat) return [];
  const night = (m, q) => (q.kittens > 0 ? 'box' : wet(m * DAY + 28.6 * H) ? 'mat' : 'step'); // where she is at five in the morning
  const kits = p.kittens > 0, first = p.catNew, out = [{ k: first ? 'away' : night(n - 1, props(T(-12))), a: T(5), b: T(-20) }], here = () => out.at(-1);
  const go = (k, a, o) => { const was = here(); if (was.k === k) return; a = Math.max(a, was.b + 3e4); const m = trip(was.k, k, asleep(was, a) > .5); out.push({ k, a, b: a + m.ms, from: was.k, trip: m, ...o }); };
  let t = T(6.25), i = 0; if (first) { go('mat', T(22.4)); t = T(22.4) + 30 * MIN; } else if (fed) { go('ledge', T(5.93), { fed }); t = Math.max(t, fed[1] + 5e3); }
  while (t < T(28.4)) { const r = dice('cat', n, i++), len = (18 + 60 * dice('cl', n, i)) * MIN; let k = kits ? (r < .7 ? 'box' : r < .85 ? 'sill' : 'step') : r < .42 ? 'sill' : r < .6 ? 'till' : r < .74 ? 's2' : r < .86 ? 'mat' : 'step';
    if ((k === 'step' && wet(t)) || (k === 's2' && !free('s2', t, t + len + 3 * MIN))) k = 'sill'; go(k, t); t += len; }
  go(night(n, p), T(28.6)); return out;
}
/** 0 awake, 1 asleep. She drops off a while after she's got there, and wakes up slowly */
function asleep(s, t) {
  const q = SPOTS[s.k].nap; if (!q) return 0; const b = floor(t / 9e5), on = (b) => (q === 1 || dice('cs', b) < q ? 1 : 0), since = ramp(25e3, 31e3, t - s.b); return since * mix(on(b - 1), on(b), ramp(0, 6e3, t - b * 9e5));
}
const calm = (s, t) => { const q = SPOTS[s.k], L = asleep(s, t), up = s.fed ? ramp(-2500, -500, t - s.fed[0]) * (1 - ramp(500, 2500, t - s.fed[1])) : 0; return { x: q.at[0], y: q.at[1], z: q.at[2], f: turn(q.sit ?? q.f, q.f, L), L, S: (1 - L) * (1 - up), rub: up }; };
/** where she is at a moment and how: L lying, S sitting, the rest standing; bow, crouch and air while stretching and hopping; gone: how far she's walked */
export function catAt(day, t) {
  let i = 0; while (i < day.length - 1 && day[i + 1].a <= t) i++; const s = day[i]; if (t >= s.b) return calm(s, t);
  const { path, L, T, at } = s.trip, was = calm(day[i - 1], s.a), A = SPOTS[s.from], B = SPOTS[s.k], u = t - s.a, k = (x) => (T[x] ? ramp(0, 1, (u - at[x]) / T[x]) : u >= at[x] ? 1 : 0), in_ = (x) => T[x] > 0 && u >= at[x] && u < at[x] + T[x], dir = (d) => { const a = bent(path, L, Math.max(0, d - .07)), b = bent(path, L, Math.min(L, d + .07)); return atan2(b[0] - a[0], b[1] - a[1]); };
  const q = { ...was, L: was.L * (1 - k('rise')), S: was.S * (1 - k('rise')), rub: 0, moving: 1 }, leap = (x, a, b) => { const v = (u - at[x]) / T[x], e = mix(v, v * v * (3 - 2 * v), .4); q.x = mix(a[0], b[0], e); q.z = mix(a[2], b[2], e); q.y = mix(a[1], b[1], b[1] > a[1] ? 1 - (1 - v) ** 2.2 : v ** 2.2) + .12 * sin(PI * v); q.air = sin(PI * v) ** .6; q.crouch = 1 - q.air; q.pitch = (b[1] > a[1] ? -1 : 1) * .8 * cos(PI * v * .9) * q.air; };
  const fl = [path[0][0], A.by ? FLOOR : A.at[1], path[0][1]], ce = [path.at(-1)[0], B.by ? FLOOR : B.at[1], path.at(-1)[1]], out = atan2(fl[0] - A.at[0], fl[2] - A.at[2]), in2 = atan2(B.at[0] - ce[0], B.at[2] - ce[2]);
  if (in_('stretch')) q.bow = sin(PI * (u - at.stretch) / T.stretch) ** .7;
  if (A.by && u >= at.aim) { q.f = turn(was.f, out, k('aim')); q.crouch = k('aim'); } if (in_('hop')) leap('hop', A.at, fl);
  if (u >= at.walk) { // she sets off and slows down over a second each
    const v = u - at.walk, W = T.walk, gone = v < 1e3 ? v * v / 2e3 : v > W - 1e3 ? W - 1e3 - Math.max(0, W - v) ** 2 / 2e3 : v - 500, d = L * clamp(gone / (W - 1e3)), p = bent(path, L, d);
    Object.assign(q, { x: p[0], z: p[1], y: mix(FLOOR, .13, ramp(-.1, .1, p[1])), gone: d, go: ramp(0, 900, v) * (1 - ramp(W - 900, W, v)), crouch: 0, air: 0, pitch: 0, f: turn(A.by ? out : was.f, dir(d), ramp(0, 900, v)) });
  }
  if (B.by && u >= at.aim2) { q.f = turn(dir(L), in2, k('aim2')); q.crouch = k('aim2'); q.x = ce[0]; q.z = ce[2]; q.y = ce[1]; } if (in_('hop2')) leap('hop2', ce, B.at);
  if (u >= at.sit) { const e = k('sit'), w = calm(s, s.b); Object.assign(q, { x: w.x, y: w.y, z: w.z, S: w.S * e, L: w.L * e, crouch: 0, air: 0, pitch: 0, go: 0, f: turn(B.by ? in2 : dir(L), w.f, e) }); } return q;
}

// ---- what she looks like ----
export const CATS = { Soup: '#c9813f', Pickle: '#6f6a62', Crumpet: '#d9b27a', Gravy: '#5a3d2a', Chowder: '#e6dcc6', Toast: '#a8703c', Marmalade: '#d9782f' };
// hips, chest, head, front paws, hind paws, three bits of tail; then how wide and how deep the body is. Left is plus, up, forward, in metres
const P = {
  stand: [[0, .19, -.115], [0, .2, .085], [0, .285, .185], [.036, 0, .095], [.042, 0, -.125], [0, .25, -.25], [.01, .36, -.3], [.03, .45, -.27], .07, .078],
  sit: [[0, .09, -.055], [0, .185, .03], [0, .3, .055], [.03, 0, .085], [.064, 0, .035], [.06, .03, -.15], [.14, .025, -.08], [.15, .02, .03], .085, .088],
  lie: [[0, .073, -.1], [0, .07, .04], [.03, .077, .135], [.045, 0, .085], [.06, 0, -.06], [.08, .03, -.18], [.15, .03, -.08], [.12, .025, .05], .1, .08],
  bow: [[0, .21, -.13], [0, .1, .1], [0, .16, .2], [.04, 0, .25], [.045, 0, -.14], [0, .3, -.24], [.01, .41, -.25], [.03, .48, -.2], .07, .075],
  crouch: [[0, .12, -.1], [0, .125, .08], [0, .215, .17], [.038, 0, .1], [.05, 0, -.08], [.05, .09, -.21], [.13, .05, -.25], [.21, .04, -.22], .078, .078],
  air: [[0, .18, -.14], [0, .21, .1], [0, .27, .205], [.03, .07, .25], [.036, .05, -.3], [0, .2, -.27], [0, .22, -.39], [0, .26, -.49], .068, .07],
};
/** a paw on its way: on the ground it stays where it is while she passes over it. u: how far through a step, 0 to 1 */
export const paw = (u, far) => { const D = .64; u -= floor(u); if (u < D) return [far * (D / 2 - u), 0]; const v = (u - D) / (1 - D), e = v * v * (3 - 2 * v), m = -far * (1 - D), h = v * (1 - v) * (1 - v) * m - v * v * (1 - v) * m; return [far * D * (e - .5) + h, sin(PI * v)]; };
export function drawCat(B, q, c, t, s = 1) {
  const w = '#efe6d2', HV = { h: .001 }, VV = { h: .25 }, { L = 0, S = 0, bow = 0, crouch = 0, air = 0, go = 0, gone = 0, rub = 0 } = q, rest = clamp(1 - L - S), pose = [[P.lie, L], [P.sit, S], [P.air, rest * air], [P.crouch, rest * (1 - air) * crouch], [P.bow, rest * (1 - air) * (1 - crouch) * bow], [P.stand, rest * (1 - air) * (1 - crouch) * (1 - bow)]];
  const K = P.stand.map((v, j) => (Array.isArray(v) ? [0, 1, 2].map((x) => pose.reduce((a, [p, k]) => a + p[j][x] * k, 0)) : pose.reduce((a, [p, k]) => a + p[j] * k, 0))), [hip, chest, head, fore, hind, t1, t2, t3, wide, deep] = K;
  const sf = sin(q.f), cf = cos(q.f), cp = cos(q.pitch ?? 0), sp = sin(q.pitch ?? 0), A = ([a, b, d]) => { const y = .17 + (b - .17) * cp - d * sp, z = (b - .17) * sp + d * cp; return [q.x + (a * cf + z * sf) * s, q.y + y * s, q.z + (-a * sf + z * cf) * s]; }, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], limb = (a, b, r, o = null) => B.limb(A(a), A(b), r * s, c, o);
  const far = .36, ph = gone / (far * s), br = 1 + .03 * sin(t * 1.6) * (1 - go), bob = .006 * sin(ph * 4 * PI) * go; hip[1] += bob; chest[1] -= bob; if (rub) { hip[1] += .02 * rub * (1 + sin(t * 2.2)) / 2; head[1] += .02 * rub; }
  // the body is one long egg from her hips to her chest
  { const d = add(chest, hip, -1), l = hypot(...d) || 1, half = l / 2 + .082, m = add(hip, d, .5), e = d.map((v) => v / l * half / 2); B.limb(A(add(m, e, -1)), A(add(m, e)), wide * s * br, c, { h: L > .5 ? .001 : S > .5 ? .25 : .001, w2: deep * s * br }, 'ball'); }
  B.at('ball', ...A(add(chest, [0, -.045 - .02 * S, .035 + .01 * S])), .045 * s, (.045 + .035 * S) * s, .04 * s, w, VV, q.f); // her white bib
  // legs, in the order cats move them: hind left, fore left, hind right, fore right
  for (const [x, back, off] of [[1, 1, 0], [1, 0, .25], [-1, 1, .5], [-1, 0, .75]]) { const r = back ? hind : fore, [z, up] = paw(ph + off, far), to = [r[0] * x, r[1] + .012 + .04 * up * go, r[2] + z * go], top = back ? add(hip, [x * .04, -.005, .0]) : add(chest, [x * .036, -.03, .01]), mid = add(add(top, to).map((v) => v / 2), back ? [x * .006, .012, .03 * (1 - L)] : [0, .0, -.014 * (1 - L)]); limb(top, mid, back ? .034 : .024); limb(mid, to, .017); B.at('ball', ...A(add(to, [0, .003, .012])), .019 * s, .015 * s, .027 * s, w, HV, q.f); }
  if (S > .05) for (const x of [1, -1]) B.at('ball', ...A([x * .058, .06, -.015]), .034 * s * S, .055 * s * S, .065 * s * S, c, HV, q.f);
  // head: two ears, two eyes, a white chin
  const look = (S * .5 + rest * .18 * (1 - air)) * drift(t / 9, 'cat'), hf = q.f + look, hs = sin(hf), hc = cos(hf), h0 = A(add(head, [0, .006 * sin(ph * 4 * PI + 1) * go, 0])), Hd = (a, b, d) => [h0[0] + (a * hc + d * hs) * s, h0[1] + b * s, h0[2] + (-a * hs + d * hc) * s];
  limb(chest, add(head, [0, -.02, -.02]), .046); B.at('ball', ...h0, .06 * s, .053 * s, .056 * s, c, null, hf); B.at('ball', ...Hd(0, -.018, .043), .027 * s, .019 * s, .021 * s, w, HV, hf); B.at('ball', ...Hd(0, -.008, .064), .007 * s, .005 * s, .005 * s, '#b56a5e', null, hf);
  for (const e of [1, -1]) { B.at('ball', ...Hd(e * .035, .05, -.004), .017 * s, .032 * s, .011 * s, c, VV, hf, -.1, -e * .25); const open = (1 - ramp(.3, .8, L)) * ((t + 1.7) % 4.3 < .14 ? .15 : 1); B.at('ball', ...Hd(e * .025, .009, .047), .0095 * s, (.0018 + .0085 * open) * s, .006 * s, '#2b2a1c'); }
  // and a tail with a mind of its own
  const tw = .05 * sin(t * .9) + .04 * drift(t / 3, 'tail'), b0 = add(hip, [0, .01, -.07]), T2 = add(t2, [tw * (.3 + .7 * L + .3 * S) * .5, 0, 0]), T3 = add(t3, [tw, .2 * Math.abs(tw) * rest, 0]); limb(b0, t1, .018, HV); limb(t1, T2, .016, HV); limb(T2, T3, .014, HV);
}
