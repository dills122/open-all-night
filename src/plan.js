// Turns a day into footsteps: where everybody is at every moment, who's carrying what, and what the till says.
import { createWorld } from 'living-timeline';
import { weather } from './heavens.js';
import { dice, pick, clamp, ramp } from './kit.js';
import { SEATS } from './seats.js';
import { DAY, H, MIN, START, dayOf, dateOf, special, ferry as sails, weekday } from './almanac.js';
import { theTown } from './town.js';
import { props } from './props.js';
import { SCRIBBLE } from './words.js';
const DOOR_OUT = [6.04, 1.25], DOOR_IN = [6.04, -1.0], AISLE = -2.45, EDGE = { L: [-13.5, 1.75], R: [14.5, 1.75], H: [-8.6, -28] };
export const DOOR = 6.04, TILL = [3.45, -3.3];
const from = (e, lane) => e === 'H' ? [[EDGE.H[0], EDGE.H[1]], [-5.0, -20], [-4.95, .9 + lane], [5.4, 1.35 + lane * .3], DOOR_OUT] : e === 'K' ? [[6.4, -6.5], [6.2, -4.5]] : [[EDGE[e][0], EDGE[e][1] + lane], [DOOR + (e === 'L' ? -.9 : .9), 1.6 + lane * .5], DOOR_OUT];
const spot = (s) => { const q = SEATS[s]; return q.out ? [q.at[0], 2.35] : q.stool ? [q.at[0], -3.12] : s[0] === 'b' ? [q.at[0], -3.62] : [q.at[0], -1.98]; };
const into = (s) => { const q = SEATS[s], e = spot(s); return q.out ? [DOOR_OUT, [q.at[0] + 1.2, 2.4], e] : s[0] === 'b' ? [DOOR_OUT, DOOR_IN, [5.1, AISLE], [-.9, AISLE - .1], [e[0] + .3, -3.0], e] : [DOOR_OUT, DOOR_IN, [5.1, AISLE], [e[0], q.stool ? AISLE - .15 : AISLE + .1], e]; };
const leng = (p) => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };
const walk = (path, a, v) => ({ a, b: a + leng(path) / v * 1e3, do: 'walk', path, v });
const RATE = [1.2, .9, 1.2, .8, .4, 1, 2.4, 4, 5, 4, 4, 5, 7, 6, 4.5, 4, 4.5, 5, 4.5, 4, 3.2, 3, 2.6, 2]; // strangers an hour
const PASS = [1.5, 1, .8, .6, .8, 2, 5, 12, 15, 11, 11, 13, 16, 14, 13, 14, 16, 17, 13, 9, 7, 6, 4, 3];
const FOOD = { night: ['1 tea', '1 coffee', '1 coffee, 1 pie', '1 toast', '1 tea, 1 toast', '1 soup', '1 cocoa'], morn: ['1 tea, 2 toast', '1 coffee, 1 bacon roll', '1 full breakfast', '1 tea, 1 bacon roll', '2 eggs, 1 tea', '1 coffee', '1 porridge'], noon: ['1 soup, 1 roll', '1 pie, 1 tea', '1 cheese toastie', '1 soup', '2 eggs on toast', '1 ham roll, 1 coffee'], after: ['1 tea, 1 scone', '1 coffee, 1 cake', '1 tea', '1 scone with jam', '1 lemonade'], eve: ['1 pie, 1 tea', '1 soup', '1 cheese toastie', '1 coffee', '1 fish finger sandwich'] };
const meal = (h) => FOOD[h < 5.5 || h > 22 ? 'night' : h < 11 ? 'morn' : h < 14.5 ? 'noon' : h < 17.5 ? 'after' : 'eve'];
/** who's behind the counter: [who, from hour, to hour, comes in from, goes out to]. K is the stairs, for Nell, who lives upstairs */
export function shifts(today, md) {
  const { day, eve, cover, prev } = today.by, way = (id) => pick(['L', 'R'], 'home', id), night = cover ?? 'nell', out = [], put = (who, a, b) => { if (out.length && out.at(-1)[0] === who) out.at(-1)[2] = b; else out.push([who, a, b, null, null]); };
  if (md === '12-25') return [['nell', 5, 29, null, null]]; put(prev ?? 'nell', 5, day ? 8 : 11); if (day) put(day, 8, eve ? 16 : 18); if (eve) put(eve, day ? 16 : 11, 22); put(night, out.at(-1)[2], 29);
  out.forEach((s, i) => { const W = s[0] === 'nell' ? 'K' : way(s[0]); s[3] = i ? W : null; s[4] = i < out.length - 1 ? W : null; }); return out;
}
const many = (k, x) => (k < 2 || /^(toast|eggs|porridge|extra)/.test(x) || /s$/.test(x) ? x : /toastie$|roll$|pie$|breakfast$|sandwich$/.test(x) ? x.replace(/sandwich$/, 'sandwiches').replace(/(ie|roll|breakfast)$/, '$1s') : x + 's');
/** two people's orders on one receipt */
const both = (a, b) => { const sum = new Map(); for (const x of `${a}, ${b}`.split(', ')) { const [, k, name] = x.match(/^(\d+) (.*)$/) ?? [0, 1, x]; sum.set(name, (sum.get(name) ?? 0) + +k); } return [...sum].map(([x, k]) => `${k} ${many(k, x)}`).join(', '); };
const cache = new Map();
let owner, windowPlan;
export const forgetPlans = () => { cache.clear(); windowPlan = null; };

// Use the date on the receipt, never the clock at the time of a replay.
const SECOND_SITTING = '2027-01-01';

// A table can only become available just after a booking ends (or, for
// an earlier visit, just before one starts). Keep the usual 3/4 minute buffers.
function breakfastOffsets(busy, arrival, departure) {
  const later = new Set([28]), earlier = new Set([-13]);
  for (const bookings of Object.values(busy)) for (const [start, end] of bookings) {
    const delay = Math.ceil((end + 3 * MIN - arrival) / MIN);
    const early = Math.floor((start - 4 * MIN - departure) / MIN);
    if (delay > 27 && delay <= 120) later.add(delay);
    if (early < -12 && early >= -90) earlier.add(early);
  }
  // Prefer the next sitting. Only try an earlier breakfast if that fails.
  return [...later].sort((a, b) => a - b).concat([...earlier].sort((a, b) => b - a)).map(m => m / 60);
}

export function plan(n) {
  if (owner !== theTown()) { forgetPlans(); owner = theTown(); }
  if (cache.has(n)) return cache.get(n); if (cache.size > 6) cache.delete(cache.keys().next().value);
  const day0 = n * DAY, d = dateOf(n), w = weekday(n), town = theTown(), today = town.day(n), sp = special(n), md = d.slice(5), T = (h) => day0 + h * H, visits = [], busy = {}, P = { n, date: d, tracks: [], cups: [], roll: [], cars: [], ferry: [], cat: [] };
  const free = (s, a, b) => !(busy[s] ?? []).some(([x, y]) => a < y && b > x), hold = (s, a, b) => (busy[s] ??= []).push([a, b]), PAIRS = [['w1a', 'w1b'], ['w2a', 'w2b'], ['w3a', 'w3b'], ['b1', 'b2'], ['s1', 's2'], ['s3', 's4']], ONES = ['s1', 's4', 'w3b', 'w1b', 's2', 's3', 'b2', 'w2a', 'w3a', 'w2b', 'w1a', 'b1'];
  // ---- regulars first, most settled in their ways first of all; if a seat's taken they sit somewhere else, or wait a bit ----
  for (const g of today.ghosts) { hold('w1a', T(5), T(11)); hold('w1b', T(5), T(11)); P.roll.push({ t: T(g.at), label: g.label, items: '', note: g.note }); }
  function seat(v, offsets, retry = false) {
    const fallback = v.who.length === 2 ? PAIRS : v.who.length === 1 ? ONES.map(s => [s]) : [];
    const tries = [v.seats, ...(v.alt ?? []), ...fallback];
    const assigned = Math.max(v.who.length, v.two ? 2 : 1);
    for (const offset of offsets) {
      const sit = T(v.at + offset), up = T(Math.min(v.at + offset + v.len, 28.6));
      if (sit < T(5.2)) continue;
      if (retry && visits.some(other => other.sit < up + 24 * MIN && other.up > sit - 24 * MIN &&
        other.who.some(id => v.who.includes(id)))) continue;
      const seats = tries.find(q => q.length >= (retry ? assigned : v.who.length) &&
        q.every(s => free(s, sit - 3 * MIN, up + 4 * MIN)));
      if (!seats) continue;
      seats.forEach(s => hold(s, sit - 3 * MIN, up + 4 * MIN));
      const e = v.ferry ? 'H' : pick(['L', 'R'], 'home', v.who[0]);
      visits.push({ ...v, seats: seats.slice(0, assigned), sit, up, from: e, to: e, bag: v.ferry });
      return true;
    }
    return false;
  }
  // Finish the original pass first so a retry never moves another regular.
  const waiting = [];
  for (const v of today.visits) {
    if (!seat(v, v.exact ? [0, .06] : [0, .2, -.2, .45])) waiting.push(v);
  }
  for (const v of waiting) {
    if (d >= SECOND_SITTING && v.at >= 7 && v.at < 8 && !v.exact && !v.ferry && !v.party && v.who.length <= 2) {
      if (seat(v, breakfastOffsets(busy, T(v.at), T(v.at + v.len)), true)) continue;
    }
    (P.missed ??= []).push(v.label);
  }
  const out = props(T(12)).tables, xmas = md === '12-25', dark = sp.cut; let id = 0;
  const seatFor = (k, a, b, hr) => { const open = (l) => l.filter((s) => free(s, a - 3 * MIN, b + 4 * MIN)), W = weather(a), pairs = [['w2a', 'w2b'], ['w3a', 'w3b'], ['w1a', 'w1b'], ['b1', 'b2'], ...(out && W.rain < .1 && hr > 9 && hr < 20.5 ? [['o1a', 'o1b'], ['o2a', 'o2b'], ['o1a', 'o1b']] : [])]; if (k === 2) { const c = pairs.filter((p) => open(p).length === 2); return c.length ? pick(c, 'sp', n, id) : null; } const one = open(['s1', 's2', 's3', 's4', 's1', 's4', 'w2a', 'w3b', 'w1b', 'b2', ...(out && W.rain < .1 && hr > 9 && hr < 20.5 ? ['o1b', 'o2a', 'o2b'] : [])]); return one.length ? [pick(one, 'so', n, id)] : null; };
  const stranger = (at, len, k, o = {}) => { const hr = (at - day0) / H, s = seatFor(k, at, at + len, hr); id++; if (!s) return; s.forEach((q) => hold(q, at - 3 * MIN, at + len + 4 * MIN)); const items = k === 2 ? both(pick(meal(hr), 'm1', n, id), pick(meal(hr), 'm2', n, id)) : pick(meal(hr), 'm1', n, id), e = pick(['L', 'R', 'L', 'R', 'H'], 'fr', n, id); visits.push({ who: s.map((_, i) => `x${n}.${id}.${i}`), seats: s, sit: at, up: at + len, items, act: k === 2 ? 'talk' : /soup|pie|egg|toast|roll|break|porr|sand/.test(items) ? 'eat' : pick(['look', 'paper', 'phone', 'drink'], 'ac', n, id), from: e, to: pick(['L', 'R', e], 'to', n, id), note: dice('nn', n, id) < .16 ? '*' : '', ...o }); };
  if (!xmas) for (let q = 5 * 4; q < 28.2 * 4; q++) { const hr = q / 4, r = RATE[Math.floor(hr) % 24] / 4 * (w === 6 ? 1.25 : w === 0 ? .9 : 1) * (sp.regatta ? 2.2 : 1) * (dark && T(hr) > dark.a ? 4 : 1); for (let i = 0; i < 4; i++) if (dice('st', n, q, i) < r / 4) { const at = T(hr + dice('sa', n, q, i) * .25), len = (hr > 22 || hr < 5.5 ? 14 + 30 * dice('sl', n, q, i) : 12 + 26 * dice('sl', n, q, i)) * MIN; const end = Math.min(at + len, dark && at > dark.a - 6e5 ? T(28.6) : at + len, T(28.45)); if (end - at > 8 * MIN && !(at > T(28))) stranger(at, end - at, dice('sk', n, q, i) < .34 ? 2 : 1); } }
  if (sails(n) && !xmas) for (const [h, k] of [[14.8, 3], [26.82, 4]]) for (let i = 0; i < k + Math.floor(dice('fx', n, h) * 3); i++) stranger(T(h + i * .035 + dice('fy', n, h, i) * .05), (16 + dice('fz', n, h, i) * 26) * MIN, dice('fq', n, h, i) < .35 ? 2 : 1, { from: 'H', bag: 1 });
  visits.sort((a, b) => a.sit - b.sit);
  // ---- the staff ----
  const jobs = []; for (const v of visits) { if (v.pest || v.items == null) { if (v.note) P.roll.push({ t: v.sit + 2 * MIN, label: v.label, items: '', note: v.note }); if (v.items == null) { v.served = v.sit + 9 * MIN; v.seats.forEach((s) => P.cups.push({ seat: s, a: v.served, b: v.up + 20 * MIN, food: 1 })); } continue; } jobs.push({ due: v.sit + (v.party ? 3 : 35) * 1e3, v, k: 'serve' }); }
  const S = shifts(today, md), lane = -5.32, flap = [[4.95, lane], [4.95, -2.65]], bar = (x) => [x, -5.02], tableSpot = (s) => { const q = SEATS[s]; return q.out ? [q.table[0], 2.35] : s[0] === 'b' ? [-2.7, -3.5] : [q.table[0] + (s.endsWith('a') ? .24 : -.24), -2.02]; }, behind = (p) => p[1] < -4.7 && p[0] < 5;
  const route = (a, b) => { if (Math.hypot(a[0] - b[0], a[1] - b[1]) < .05) return null; const p = [a], A = behind(a), B = behind(b), outA = a[1] > .3, outB = b[1] > .3; if (A && B) { if (Math.abs(a[0] - b[0]) > .6) p.push([a[0] + Math.sign(b[0] - a[0]) * .25, lane], [b[0] - Math.sign(b[0] - a[0]) * .25, lane]); } else { if (A) p.push([a[0] < 4.7 ? a[0] + .25 : a[0], lane], ...flap); else if (outA) p.push([5.3, 1.5], DOOR_OUT, DOOR_IN, [5.1, AISLE]); else if (a[1] < -5.5) p.push([5.5, -4.6]); else p.push([a[0], AISLE]); if (B) p.push(...[...flap].reverse(), [Math.min(b[0] + .25, 4.7), lane]); else if (outB) p.push([5.1, AISLE], DOOR_IN, DOOR_OUT, [5.3, 1.6]); else if (b[1] < -5.5) p.push([5.5, -4.6]); else p.push([b[0], AISLE]); } p.push(b); return p.filter((q, i) => !i || Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > .04); };
  const extra = []; const E = (h, at, face, act, len, o = {}) => extra.push({ due: T(h), k: 'chore', at, face, act, len: len * 1e3, ...o }); E(5.09, [4.3, 1.9], 188, 'chalk', 150, { say: 'board' }); E(5.6, bar(-.5), 0, 'chess', 75); E(12.55, bar(-.5), 0, 'chess', 75); if (props(T(12)).cat) E(6.02, [-.2, -1.0], 0, 'cat', 25); E(23.4, [5.0, -1.25], 20, 'gaze', 100); E(27.9, [5.0, -1.25], -10, 'gaze', 140); E(20.8, [5.0, -1.25], 0, 'gaze', 60); E(15.2, bar(1.2), 0, 'radio', 20); if (props(T(12)).leak) E(10.4, [.9, -2.7], 180, 'mop', 80);
  jobs.push(...extra); jobs.sort((a, b) => a.due - b.due);
  S.forEach(([who, h0, h1, ein, eout], si) => {
    const a0 = T(h0), b0 = T(h1), segs = []; let t, pos; const go = (to, o = {}) => { const p = route(pos, to); if (p) { const s = { ...walk(p, t, 1.25), ...o }; segs.push(s); t = s.b; pos = to; } }, stand = (len, face, act, o = {}) => { segs.push({ a: t, b: t + len, do: 'stand', at: pos, face, act, ...o }); t += len; };
    if (ein) { const p = [...from(ein, .2), ...(ein === 'K' ? [[5.5, -4.6]] : [DOOR_IN, [5.1, AISLE]]), ...[...flap].reverse(), [-.1, lane], bar(-.35)]; const l = leng(p) / 1.25 * 1e3; t = a0 - 6 * MIN - l; const s = walk(p, t, 1.25); segs.push({ ...s, coat: ein !== 'K' }); t = s.b; pos = bar(-.35); stand(a0 - t, 60, 'chat'); } else { t = a0; pos = bar(1.35); }
    const mine = jobs.filter((j) => j.due >= a0 && j.due < b0); let idle = 0;
    const loaf = (until) => { while (until - t > 9e3) { const r = dice('lo', n, si, idle++), hr = (t - day0) / H % 24, late = hr > 22 || hr < 5; const [at, face, act, len] = r < .2 ? [bar(-.1 + dice('lx', n, si, idle) * 3.4), 0, 'wipe', 26] : r < .4 ? [[1.9, -5.45], 0, 'dry', 45] : r < .56 ? [bar(1.35), 0, 'lean', 60] : r < .66 ? [[3.1, -5.8], 180, 'wash', 35] : r < .8 ? [bar(3.3), 0, late ? 'read' : 'lean', 75] : r < .9 ? [[.15, -5.8], 180, 'pour', 20] : [bar(.5), 0, 'lean', 50]; const p = route(pos, at), l = p ? leng(p) / 1.25 * 1e3 : 0; if (t + l + 6e3 > until) { stand(until - t, segs.at(-1)?.face ?? 0, 'lean'); return; } go(at); stand(Math.min(len * 1e3 * (.7 + .6 * dice('ll', n, si, idle)), until - t), face, act); } if (until > t) stand(until - t, segs.at(-1)?.face ?? 0, 'lean'); };
    for (const j of mine) { loaf(j.due); if (j.k === 'chore') { go(j.at); if (j.say === 'board') P.boardAt = t + j.len * .8; stand(j.len, j.face, j.act); continue; }
      if (j.k === 'clear') { const v = j.v, q = SEATS[v.seats[0]], at = q.stool ? bar(q.at[0] + .1) : tableSpot(v.seats[0]); go(at); stand(6e3, q.out ? 180 : 0, 'place'); for (const c of P.cups) if (c.v === v) c.b = Math.min(c.b, t - 2e3); go([3.1, -5.8], { act: 'carry' }); stand(14e3, 180, 'wash'); continue; }
      const v = j.v, s0 = v.seats[0], q = SEATS[s0], bt = q.stool, at = bt ? bar(q.at[0] + .1) : tableSpot(s0), by = (who === 'nell' ? 'N' : town.people[who].name[0]), hand = who === 'nell' ? 'nell' : today.by.cover === who || today.by.prev === who ? 'cover' : town.people[who].hand ?? 'neat'; go(at); stand(bt ? 7e3 : 11e3, q.out ? 180 : 0, 'note'); P.roll.push({ t, by, label: v.label ?? '', items: v.items, note: v.note === '*' ? pick(SCRIBBLE[hand], 'od', n, v.sit) : v.note ?? '' });
      go([.15 + .25 * dice('ur', v.sit), -5.8]); stand((/pie|soup|break|egg|toast|roll|sand|cake/.test(v.items) ? 42 : 24) * 1e3, 180, 'pour'); go(at, { act: 'carry' }); v.served = t + 1200; stand(3500, q.out ? 180 : 0, 'place'); v.seats.forEach((s) => P.cups.push({ v, seat: s, a: v.served, b: v.up + 9 * MIN, food: /pie|soup|break|egg|toast|roll|sand|cake|scone|porr/.test(v.items), kid: town.people[v.who[0]]?.kind === 'kid' && s === v.seats[0] })); if (v.two && v.who.length < 2) { const o = v.seats[0].slice(0, -1) + (v.seats[0].endsWith('a') ? 'b' : 'a'); if (SEATS[o]) P.cups.push({ v, seat: o, a: v.served, b: v.up + 9 * MIN }); }
      const c = { due: Math.max(t + 1e3, v.up + 60e3), k: 'clear', v }; if (c.due < b0 - 6e4) { let i = mine.findIndex((x) => x.due > c.due); if (i < 0) i = mine.length; mine.splice(i, 0, c); } }
    if (!eout) { loaf(b0); } else { loaf(b0); const p = [pos, [Math.min(pos[0] + .25, 4.7), lane], ...flap, ...(eout === 'K' ? [[5.5, -4.6], [6.4, -6.5]] : [[5.1, AISLE], DOOR_IN, ...from(eout, -.2).reverse()])]; stand(75e3, -60, 'chat'); segs.push({ ...walk(p, t, 1.25), coat: eout !== 'K' }); t = segs.at(-1).b; }
    P.tracks.push({ id: who, staff: 1, segs, a: segs[0].a, b: segs.at(-1).b, on: a0, off: b0 });
  });
  P.boardAt ??= T(5.15);
  // ---- and everybody else ----
  const speed = (id, v) => {
    if (v.slow) return .5;
    if (town.wasChild(today, id)) return 1.2;
    const age = town.people[id]?.age ?? 24 + 50 * dice('age', id);
    return age > 70 ? .76 : age > 58 ? .9 : 1.05 + .3 * dice('v', id);
  };
  for (const v of visits) v.who.forEach((id, i) => { if (P.tracks.some((k) => k.id === id && !k.staff && k.a < v.sit && k.b > v.sit)) return; const s = v.seats[i], ln = (dice('ln', id, n) - .5) * .9 + i * .1, sp = Math.min(...v.who.map((x) => speed(x, v))), p1 = v.from === 'K' ? [...from('K')] : [...from(v.from ?? 'L', ln), ...into(s).slice(1)], late = i * 1500, w1 = walk(p1, 0, sp), a = v.sit + late - w1.b, p2q = into(s).reverse(), pays = !SEATS[s].out && i === 0 && !v.party && v.act !== 'nap' && !v.crown && !v.pest, segs = [{ ...w1, a, b: v.sit + late, coat: 1, bag: v.bag }]; let t = v.up + late;
    segs.push({ a: v.sit + late, b: t, do: 'sit', seat: s, act: v.act, served: v.served ?? v.sit + 3 * MIN, with: v.who.length > 1 || v.withs, i, crown: v.crown, slow: v.slow, sleep: v.act === 'nap' ? [v.sit + 9 * MIN + dice('zz', n) * 4 * MIN, v.up - 3 * MIN] : null, bag: v.bag });
    const home = v.to === 'K' ? [[5.1, AISLE], [5.5, -4.6], [6.4, -6.5]] : [DOOR_IN, ...from(v.to ?? 'L', -ln).reverse()]; if (pays) { const w2 = walk([p2q[0], p2q[1], [TILL[0] - .35, AISLE], TILL], t, sp); segs.push({ ...w2, coat: 1, bag: v.bag }); t = w2.b; segs.push({ a: t, b: t + 14e3, do: 'stand', at: TILL, face: 180, act: 'pay', coat: 1, bag: v.bag }); t += 14e3; segs.push({ ...walk([TILL, [4.6, AISLE], ...home], t, sp), coat: 1, bag: v.bag }); } else segs.push({ ...walk(SEATS[s].out ? [p2q[0], ...from(v.to ?? 'L', -ln).reverse().slice(1)] : [...p2q.slice(0, -2), ...home], t, sp), coat: 1, bag: v.bag }); P.tracks.push({ id, segs, a, b: segs.at(-1).b }); });
  // somebody's mum or dad comes to fetch them
  for (const v of visits) if (v.parent) { const p = [...from('H', .3), DOOR_IN, [5.1, AISLE], [SEATS[v.seats[0]].at[0] + 1.2, AISLE]], w1 = walk(p, 0, 1.3), t = v.up - 40e3; P.tracks.push({ id: v.parent, a: t - w1.b, b: v.up + 1 * MIN + w1.b, segs: [{ ...w1, a: t - w1.b, b: t, coat: 1 }, { a: t, b: v.up + 6e3, do: 'stand', at: p.at(-1), face: -50, act: 'chat', coat: 1 }, { ...walk([p.at(-1), [5.1, AISLE], DOOR_IN, ...from('L', .5).reverse()], v.up + 6e3, 1.15), coat: 1 }] }); P.tracks.at(-1).b = P.tracks.at(-1).segs.at(-1).b; }
  // ---- people going past ----
  for (let q = 10; q < 58; q++) { const hr = q / 2, W = weather(T(hr)), r = PASS[Math.floor(hr) % 24] / 2 * (1 - W.rain * .5 - W.snow * .4) * (sp.regatta ? 2.5 : 1) * (xmas ? .2 : 1); for (let i = 0; i < Math.floor(r + dice('pn', n, q)); i++) { const id = `p${n}.${q}.${i}`, a = T(hr + dice('pa', id) * .5), ln = (dice('pl', id) - .5) * 1.7, L = dice('pd', id) < .5, ends = dice('pe', id) < .25 ? [EDGE.H, [-5.0, -20], [-4.95, 1.4 + ln * .4]] : null, A = [EDGE.L[0], 1.75 + ln * .55], B = [EDGE.R[0], 1.75 + ln * .55]; let p = ends ? [...ends, [2, 1.75 + ln * .55], B] : [A, B]; if (!L) p = [...p].reverse(); const s = walk(p, a, .95 + .5 * dice('pv', id)); P.tracks.push({ id, a, b: s.b, pass: 1, segs: [{ ...s, coat: 1, dog: dice('dog', id) < .13, bag: dice('bg', id) < .3 }] }); } }
  // ---- crowds ----
  const crowd = (h0, h1, k, tag, looks) => { for (let i = 0; i < k; i++) { const id = looks?.[i] ?? `c${n}.${tag}.${i}`, x = -4.2 + 11.5 * ((i * .618) % 1), z = 1.1 + 1.6 * ((i * .371) % 1), a = T(h0) + dice('ca', id) * 9 * MIN, L = i % 2 ? 'L' : 'R', p = [EDGE[L], [x, z]], w1 = walk(p, a, 1.1), e = T(h1) + dice('cb', id) * 8 * MIN; P.tracks.push({ id, a, b: e + w1.b - w1.a, segs: [{ ...w1, coat: 1 }, { a: w1.b, b: e, do: 'stand', at: [x, z], face: tag === 'fire' ? 200 + 30 * dice('cf', id) : 360 * dice('cf', id), act: tag === 'fire' ? 'fire' : 'chat', coat: 1 }, { ...walk([...p].reverse(), e, 1.1), coat: 1 }] }); } };
  const all = [today.by.day, today.by.eve, ...today.crowd].filter((x, i, a) => x && a.indexOf(x) === i); if (md === '12-31') crowd(23.72, 24.16, 15, 'fire', all); if (special(n - 1).snow) crowd(10.0, 11.5, 3, 'snow'); if (sp.regatta) crowd(11, 16.5, 7, 'reg');
  // ---- buses, cars, the ferry ----
  for (let q = 5; q < 29; q++) { const h = q % 24, k = h > 6 && h < 20 ? 7 : h > 19 && h < 24 ? 3 : 1.3; for (let i = 0; i < 9; i++) if (dice('car', n, q, i) < k / 9) P.cars.push({ a: T(q + dice('ct', n, q, i)), dir: dice('cd', n, q, i) < .5 ? 1 : -1, v: 7 + 4 * dice('cv', n, q, i), c: Math.floor(dice('cc', n, q, i) * 6), kind: dice('ck', n, q, i) < .16 ? 'van' : 'car' }); if (h > 5 && h < 24) P.cars.push({ a: T(q + .41), dir: 1, v: 7, kind: 'bus' }); }
  if (w !== 0) P.cars.push({ a: T(25.13), dir: 1, v: 6, kind: 'bus' }); P.cars.sort((a, b) => a.a - b.a);
  if (sails(n)) P.ferry = [[T(14.67), T(16)], [T(26.67), T(28)]];
  // ---- the cat ----
  if (props(T(12)).cat) { const K = props(T(12)).kittens > 0, first = props(T(12)).catNew; let t = T(5), last = null, i = 0; while (t < T(29)) { const h = (t - day0) / H, r = dice('cat', n, i++), W = weather(t); let k = first && h < 22.4 ? 'away' : K ? (r < .7 ? 'box' : r < .85 ? 'sill' : 'step') : h > 28.4 || h < 6 ? 'step' : r < .42 ? 'sill' : r < .6 ? 'till' : r < .74 ? 's2' : r < .86 ? 'mat' : W.rain > .1 ? 'sill' : 'step'; if (k === 's2' && !free('s2', t, t + 40 * MIN)) k = 'sill'; if (first && h >= 22.4) k = 'mat'; const len = (18 + 60 * dice('cl', n, i)) * MIN; if (k !== last) P.cat.push({ a: t, k }); last = k; t += len; } }
  P.roll.sort((a, b) => a.t - b.t); P.tracks.sort((a, b) => a.a - b.a); P.visits = visits; P.board = today.board; P.by = today.by; P.flag = today.flag; cache.set(n, P); return P;
}
// Limit playback to one business day. The three source plans contain walk-ins
// before their shift and people going home after the 05:00 boundary.
function makeWindow(n) {
  const epoch = n * DAY + START;
  const plans = [plan(n - 1), plan(n), plan(n + 1)];
  const rows = {
    tracks: plans.flatMap(p => p.tracks),
    cups: plans.slice(0, 2).flatMap(p => p.cups)
  };
  const world = createWorld({
    seed: owner.identity, epoch,
    rules: { tracks: {}, cups: {} },
    plan({ after }) {
      for (const [type, items] of Object.entries(rows)) {
        items.forEach(({ a, b }, i) => {
          // Round outwards. The renderer sometimes requests a fractional ms.
          const from = Math.max(epoch, Math.floor(a));
          const to = Math.min(epoch + DAY, Math.ceil(b));
          if (to > from) after(type, from - epoch, i, to - from);
        });
      }
    }
  });
  return { world, rows, plan: plans[1], n };
}

export function now(t) {
  const n = dayOf(t);
  if (owner !== theTown() || windowPlan?.n !== n || cache.get(n) !== windowPlan.plan) {
    windowPlan = makeWindow(n);
  }
  const { world, rows, plan } = windowPlan;
  const out = { plan, tracks: [], cups: [] };
  // Use the original objects and drawing order, including links to receipts.
  const { active } = world.at(Math.floor(t));
  for (const { type, data } of active.sort((a, b) => a.data - b.data)) {
    const row = rows[type][data];
    if (row.a <= t && t < row.b) out[type].push(row);
  }
  return out;
}
export function segAt(track, t) { const s = track.segs; let lo = 0, hi = s.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (s[m].a <= t) lo = m; else hi = m - 1; } return lo; }
/** where along a walk: x, z, which way, how far gone */
export function along(s, t) { let d = clamp((t - s.a) / 1e3 * s.v, 0, 1e9); const gone = d; for (let i = 1; i < s.path.length; i++) { const [x0, z0] = s.path[i - 1], [x1, z1] = s.path[i], l = Math.hypot(x1 - x0, z1 - z0); if (d <= l || i === s.path.length - 1) { const k = l ? Math.min(1, d / l) : 1; return { x: x0 + (x1 - x0) * k, z: z0 + (z1 - z0) * k, face: Math.atan2(x1 - x0, z1 - z0) * 180 / Math.PI, gone, i, k }; } d -= l; } }
