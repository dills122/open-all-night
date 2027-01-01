// Turns a day into footsteps: where everybody is at every moment, who's carrying what, and what the till says.
import { createWorld } from 'ordinary-hours';
import { weather } from './heavens.js';
import { dice, pick, clamp, ramp } from './kit.js';
import { SEATS } from './seats.js';
import { DAY, H, MIN, START, dayOf, dateOf, num, special, ferry as sails, weekday } from './almanac.js';
import { seatDay } from './seating.js';
import { theTown } from './town.js';
import { props } from './props.js';
import { SCRIBBLE } from './words.js';
import { catDay } from './cat.js';
import { around, tablesOut } from './room.js';
const DOOR_OUT = [6.04, 1.25], DOOR_IN = [6.04, -1.0], AISLE = -2.45, EDGE = { L: [-13.5, 1.75], R: [14.5, 1.75], H: [-6.5, -28] }; // H is the quay. People stop where the café hides them
export const DOOR = 6.04, TILL = [3.45, -3.3];
// Nell's stairs are off the passage behind the kitchen door. Before 2027 the staff were always in a hurry; older receipts keep those times
const STAIRS = [[5.3, -7.7], [6.35, -7.55], [6.4, -6.3]], EASY = num('2027-01-02');
const from = (e, lane) => e === 'H' ? [[EDGE.H[0], EDGE.H[1]], [-5.0, -20], [-4.95, 1.25 + lane * .55], [5.4, 1.5 + lane * .2], DOOR_OUT] : e === 'K' ? [...STAIRS, [6.2, -4.5]] : [[EDGE[e][0], EDGE[e][1] + lane], [DOOR + (e === 'L' ? -.9 : .9), 1.6 + lane * .5], DOOR_OUT];
const spot = (s) => { const q = SEATS[s]; return q.out ? [q.at[0], 2.2] : q.stool ? [q.at[0], -3.12] : s[0] === 'b' ? [q.at[0], -3.62] : [q.at[0], -1.98]; };
const into = (s) => { const q = SEATS[s], e = spot(s); return q.out ? [DOOR_OUT, [q.at[0] + 1.2, 2.3], e] : s[0] === 'b' ? [DOOR_OUT, DOOR_IN, [5.1, AISLE], [-.9, AISLE - .1], [e[0] + .3, -3.0], e] : [DOOR_OUT, DOOR_IN, [5.1, AISLE], [e[0], q.stool ? AISLE - .15 : AISLE + .1], e]; };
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

export function plan(n) {
  if (owner !== theTown()) { forgetPlans(); owner = theTown(); }
  if (cache.has(n)) return cache.get(n); if (cache.size > 6) cache.delete(cache.keys().next().value);
  const day0 = n * DAY, d = dateOf(n), w = weekday(n), town = theTown(), today = town.day(n), sp = special(n), md = d.slice(5), T = (h) => day0 + h * H, outside = tablesOut(T(12)), PACE = n >= EASY ? 1 : 1.25, P = { n, date: d, tracks: [], cups: [], roll: [], cars: [], ferry: [], cat: [] };
  for (const g of today.ghosts) P.roll.push({ t: T(g.at), label: g.label, items: '', note: g.note });
  // An arrival's number determines its seats, order and identity, even if it can't get in.
  const arrivals = [], xmas = md === '12-25', dark = sp.cut;
  const stranger = (at, len, k, o = {}) => arrivals.push({ at, len, k, o });
  if (!xmas) for (let q = 5 * 4; q < 28.2 * 4; q++) { const hr = q / 4, r = RATE[Math.floor(hr) % 24] / 4 * (w === 6 ? 1.25 : w === 0 ? .9 : 1) * (sp.regatta ? 2.2 : 1) * (dark && T(hr) > dark.a ? 4 : 1); for (let i = 0; i < 4; i++) if (dice('st', n, q, i) < r / 4) { const at = T(hr + dice('sa', n, q, i) * .25), len = (hr > 22 || hr < 5.5 ? 14 + 30 * dice('sl', n, q, i) : 12 + 26 * dice('sl', n, q, i)) * MIN; const end = Math.min(at + len, dark && at > dark.a - 6e5 ? T(28.6) : at + len, T(28.45)); if (end - at > 8 * MIN && !(at > T(28))) stranger(at, end - at, dice('sk', n, q, i) < .34 ? 2 : 1); } }
  if (sails(n) && !xmas) for (const [h, k] of [[14.8, 3], [26.82, 4]]) for (let i = 0; i < k + Math.floor(dice('fx', n, h) * 3); i++) stranger(T(h + i * .035 + dice('fy', n, h, i) * .05), (16 + dice('fz', n, h, i) * 26) * MIN, dice('fq', n, h, i) < .35 ? 2 : 1, { from: 'H', bag: 1 });
  const { visits, seats, missed, free } = seatDay(n, today, arrivals, props(T(12)).tables);
  if (missed.length) P.missed = missed;
  for (const [index, s] of seats.entries()) {
    if (!s) continue;
    const { at, len, k, o } = arrivals[index], hr = (at - day0) / H, id = index + 1;
    const items = k === 2 ? both(pick(meal(hr), 'm1', n, id), pick(meal(hr), 'm2', n, id)) : pick(meal(hr), 'm1', n, id), e = pick(['L', 'R', 'L', 'R', 'H'], 'fr', n, id); visits.push({ who: s.map((_, i) => `x${n}.${id}.${i}`), seats: s, sit: at, up: at + len, items, act: k === 2 ? 'talk' : /soup|pie|egg|toast|roll|break|porr|sand/.test(items) ? 'eat' : pick(['look', 'paper', 'phone', 'drink'], 'ac', n, id), from: e, to: pick(['L', 'R', e], 'to', n, id), note: dice('nn', n, id) < .16 ? '*' : '', ...o });
  }
  visits.sort((a, b) => a.sit - b.sit);
  // ---- the staff ----
  const jobs = []; for (const v of visits) { if (v.pest || v.items == null) { if (v.note) P.roll.push({ t: v.sit + 2 * MIN, label: v.label, items: '', note: v.note }); if (v.items == null) { v.served = v.sit + 9 * MIN; v.seats.forEach((s) => P.cups.push({ seat: s, a: v.served, b: v.up + 20 * MIN, food: 1 })); } continue; } jobs.push({ due: v.sit + (v.party ? 3 : 35) * 1e3, v, k: 'serve' }); }
  const S = shifts(today, md), lane = -5.32, flap = [[4.95, lane], [4.95, -2.65]], bar = (x) => [x, -5.02], tableSpot = (s) => { const q = SEATS[s]; return q.out ? [q.table[0], n >= EASY ? 2.16 : 2.35] : s[0] === 'b' ? [-2.7, -3.5] : [q.table[0] + (s.endsWith('a') ? .24 : -.24), -2.02]; }, behind = (p) => p[1] < -4.7 && p[0] < 5;
  const route = (a, b) => { if (Math.hypot(a[0] - b[0], a[1] - b[1]) < .05) return null; const p = [a], A = behind(a), B = behind(b), outA = a[1] > .3, outB = b[1] > .3; if (A && B) { if (Math.abs(a[0] - b[0]) > .6) p.push([a[0] + Math.sign(b[0] - a[0]) * .25, lane], [b[0] - Math.sign(b[0] - a[0]) * .25, lane]); } else { if (A) p.push([a[0] < 4.7 ? a[0] + .25 : a[0], lane], ...flap); else if (outA) p.push([5.3, 1.5], DOOR_OUT, DOOR_IN, [5.1, AISLE]); else if (a[1] < -5.5) p.push([5.5, -4.6]); else p.push([a[0], AISLE]); if (B) p.push(...[...flap].reverse(), [Math.min(b[0] + .25, 4.7), lane]); else if (outB) p.push([5.1, AISLE], DOOR_IN, DOOR_OUT, [5.3, 1.6]); else if (b[1] < -5.5) p.push([5.5, -4.6]); else p.push([b[0], AISLE]); } p.push(b); return p.filter((q, i) => !i || Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > .04); };
  const extra = []; const E = (h, at, face, act, len, o = {}) => extra.push({ due: T(h), k: 'chore', at, face, act, len: len * 1e3, ...o }); E(5.09, [4.3, 1.9], 188, 'chalk', 150, { say: 'board' }); E(5.6, bar(-.5), 0, 'chess', 75); E(12.55, bar(-.5), 0, 'chess', 75); if (props(T(12)).cat) E(6.02, [-.2, -1.0], 0, 'cat', 25); E(23.4, [5.0, -1.25], 20, 'gaze', 100); E(27.9, [5.0, -1.25], -10, 'gaze', 140); E(20.8, [5.0, -1.25], 0, 'gaze', 60); E(15.2, bar(1.2), 0, 'radio', 20); if (props(T(12)).leak) E(10.4, [.9, -2.7], 180, 'mop', 80);
  jobs.push(...extra); jobs.sort((a, b) => a.due - b.due);
  S.forEach(([who, h0, h1, ein, eout], si) => {
    const a0 = T(h0), b0 = T(h1), segs = []; let t, pos; const go = (to, o = {}) => { const p = route(pos, to); if (p) { const s = { ...walk(PACE === 1 ? around(p, outside) : p, t, PACE), ...o }; segs.push(s); t = s.b; pos = to; } }, stand = (len, face, act, o = {}) => { segs.push({ a: t, b: t + len, do: 'stand', at: pos, face, act, ...o }); t += len; };
    if (ein) { const p = [...from(ein, .2), ...(ein === 'K' ? [[5.5, -4.6]] : [DOOR_IN, [5.1, AISLE]]), ...[...flap].reverse(), [-.1, lane], bar(-.35)]; const way = around(p, outside), l = leng(way) / PACE * 1e3; t = a0 - 6 * MIN - l; const s = walk(way, t, PACE); segs.push({ ...s, coat: ein !== 'K' }); t = s.b; pos = bar(-.35); stand(a0 - t, 60, 'chat'); } else { t = a0; pos = bar(1.35); stand(2e3, 0, 'lean'); }
    const mine = jobs.filter((j) => j.due >= a0 && j.due < b0); let idle = 0;
    const loaf = (until) => { while (until - t > 9e3) { const r = dice('lo', n, si, idle++), hr = (t - day0) / H % 24, late = hr > 22 || hr < 5; const [at, face, act, len] = r < .2 ? [bar(-.1 + dice('lx', n, si, idle) * 3.4), 0, 'wipe', 26] : r < .4 ? [[1.9, -5.45], 0, 'dry', 45] : r < .56 ? [bar(1.35), 0, 'lean', 60] : r < .66 ? [[3.1, -5.8], 180, 'wash', 35] : r < .8 ? [bar(3.3), 0, late ? 'read' : 'lean', 75] : r < .9 ? [[.15, -5.8], 180, 'pour', 20] : [bar(.5), 0, 'lean', 50]; const p = route(pos, at), l = p ? leng(p) / PACE * 1e3 : 0; if (t + l + 6e3 > until) { stand(until - t, segs.at(-1)?.face ?? 0, 'lean'); return; } go(at); stand(Math.min(len * 1e3 * (.7 + .6 * dice('ll', n, si, idle)), until - t), face, act); } if (until > t) stand(until - t, segs.at(-1)?.face ?? 0, 'lean'); };
    for (const j of mine) { loaf(j.due); if (j.k === 'chore') { go(j.at); if (j.say === 'board') P.boardAt = t + j.len * .8; if (j.act === 'cat') P.fed = [t, t + j.len]; stand(j.len, j.face, j.act); continue; }
      if (j.k === 'clear') { const v = j.v, q = SEATS[v.seats[0]], at = q.stool ? bar(q.at[0] + .1) : tableSpot(v.seats[0]); go(at); stand(6e3, q.out ? 180 : 0, 'place'); for (const c of P.cups) if (c.v === v) c.b = Math.min(c.b, t - 2e3); go([3.1, -5.8], { act: 'carry' }); stand(14e3, 180, 'wash'); continue; }
      const v = j.v, s0 = v.seats[0], q = SEATS[s0], bt = q.stool, at = bt ? bar(q.at[0] + .1) : tableSpot(s0), by = (who === 'nell' ? 'N' : town.people[who].name[0]), hand = who === 'nell' ? 'nell' : today.by.cover === who || today.by.prev === who ? 'cover' : town.people[who].hand ?? 'neat'; go(at); stand(bt ? 7e3 : 11e3, q.out ? 180 : 0, 'note'); P.roll.push({ t, by, label: v.label ?? '', items: v.items, note: v.note === '*' ? pick(SCRIBBLE[hand], 'od', n, v.sit) : v.note ?? '' });
      go([.15 + .25 * dice('ur', v.sit), -5.8]); stand((/pie|soup|break|egg|toast|roll|sand|cake/.test(v.items) ? 42 : 24) * 1e3, 180, 'pour'); go(at, { act: 'carry' }); v.served = t + 1200; stand(3500, q.out ? 180 : 0, 'place'); v.seats.forEach((s) => P.cups.push({ v, seat: s, a: v.served, b: v.up + 9 * MIN, food: /pie|soup|break|egg|toast|roll|sand|cake|scone|porr/.test(v.items), kid: town.people[v.who[0]]?.kind === 'kid' && s === v.seats[0] })); if (v.two && v.who.length < 2) { const o = v.seats[0].slice(0, -1) + (v.seats[0].endsWith('a') ? 'b' : 'a'); if (SEATS[o]) P.cups.push({ v, seat: o, a: v.served, b: v.up + 9 * MIN }); }
      const c = { due: Math.max(t + 1e3, v.up + 60e3), k: 'clear', v }; if (c.due < b0 - 6e4) { let i = mine.findIndex((x) => x.due > c.due); if (i < 0) i = mine.length; mine.splice(i, 0, c); } }
    if (!eout) { /* be where the next morning starts, or somebody jumps at five */ loaf(b0 - 25e3); go(bar(1.35)); if (b0 > t) stand(b0 - t, 0, 'lean'); } else { loaf(b0); const p = [pos, [Math.min(pos[0] + .25, 4.7), lane], ...flap, ...(eout === 'K' ? [[5.5, -4.6], ...[...STAIRS].reverse()] : [[5.1, AISLE], DOOR_IN, ...from(eout, -.2).reverse()])]; stand(75e3, -60, 'chat'); segs.push({ ...walk(around(p, outside), t, PACE), coat: eout !== 'K' }); t = segs.at(-1).b; }
    P.tracks.push({ id: who, staff: 1, segs, a: segs[0].a, b: segs.at(-1).b, on: a0, off: b0 });
  });
  P.boardAt ??= T(5.15);
  // ---- and everybody else ----
  // Nobody's late for anything: most of them stroll
  const speed = (id, v) => {
    if (v.slow) return .45;
    if (town.wasChild(today, id)) return .95;
    const age = town.people[id]?.age ?? 24 + 50 * dice('age', id);
    return age > 70 ? .6 : age > 58 ? .68 : .72 + .24 * dice('v', id);
  };
  for (const v of visits) { let lead = null; v.who.forEach((id, i) => {
    if (P.tracks.some((k) => k.id === id && !k.staff && k.a < v.sit && k.b > v.sit)) return;
    // two who come together walk side by side, and one falls in behind at the door. Round the tables, along the quay and on the stairs they go one behind the other
    const s = v.seats[i], sp = Math.min(...v.who.map((x) => speed(x, v))), out = SEATS[s].out, things = { coat: 1, bag: v.bag }, p2q = into(s).reverse();
    // going right they keep to the shops, going left to the road
    const go = (e, k) => { const two = v.who.length > 1 && !outside && e !== 'H' && e !== 'K', second = two && i % 2, right = (e !== 'R') === (k > 0), own = right ? -.33 + .25 * dice('ln', v.who[0], n) : .35 + .3 * dice('ln', v.who[0], n), ln = second ? own + (right ? .55 : -.55) : own, inner = !!second !== right, lane = from(e, ln), door = leng(lane) / sp;
      return { lane, row: (two ? Math.floor(i / 2) * 2 : i) * 1600, sp: second ? sp * door / (door + 1.5 * k) : sp, room: two ? (inner ? [0, .5] : [.5, 0]) : [0, 0] }; };
    const A = go(v.from ?? 'L', 1), C = go(v.to ?? 'L', -1), side = (e) => [SEATS[s].at[0] + (e === 'R' ? .8 : -.8), 2.25], p1 = around(out && v.from !== 'K' ? [...A.lane.slice(0, -2), side(v.from), p2q[0]] : [...A.lane, ...into(s).slice(v.from === 'K' ? 2 : 1)], outside, A.room), l1 = leng(p1) / A.sp * 1e3, sit = lead ? lead.a + A.row + l1 : v.sit;
    const pays = !out && i === 0 && !v.party && v.act !== 'nap' && !v.crown && !v.pest, way = (p) => around(p, outside, C.room), home = v.to === 'K' ? [[5.1, AISLE], [5.5, -4.6], ...[...STAIRS].reverse()] : [DOOR_IN, ...[...C.lane].reverse()], direct = way(out && v.to !== 'K' ? [p2q[0], side(v.to), ...C.lane.slice(0, -2).reverse()] : [...p2q.slice(0, -2), ...home]);
    // whoever's with them gets up in time to be right behind them at the door
    let t = lead ? Math.max(sit + MIN, lead.b + C.row - leng(direct) / C.sp * 1e3) : v.up; const segs = [{ ...walk(p1, sit - l1, A.sp), a: sit - l1, b: sit, ...things }, { a: sit, b: t, do: 'sit', seat: s, act: v.act, served: v.served ?? v.sit + 3 * MIN, with: v.who.length > 1 || v.withs, i, crown: v.crown, slow: v.slow, sleep: v.act === 'nap' ? [v.sit + 9 * MIN + dice('zz', n) * 4 * MIN, v.up - 3 * MIN] : null, bag: v.bag }];
    if (pays) { const w2 = walk([p2q[0], p2q[1], [TILL[0] - .35, AISLE], TILL], t, sp); t = w2.b + 14e3; segs.push({ ...w2, ...things }, { a: w2.b, b: t, do: 'stand', at: TILL, face: 180, act: 'pay', ...things }, { ...walk(way([TILL, [4.6, AISLE], ...home]), t, sp), ...things }); } else segs.push({ ...walk(direct, t, C.sp), ...things });
    P.tracks.push({ id, segs, a: segs[0].a, b: segs.at(-1).b }); lead ??= { a: segs[0].a, b: segs.at(-1).b }; }); }
  // somebody's mum or dad comes to fetch them
  for (const v of visits) if (v.parent) { const p = [...from('H', .3), DOOR_IN, [5.1, AISLE], [SEATS[v.seats[0]].at[0] + 1.2, AISLE]], w1 = walk(around(p, outside), 0, .95), t = v.up - 40e3; P.tracks.push({ id: v.parent, a: t - w1.b, b: v.up + 1 * MIN + w1.b, segs: [{ ...w1, a: t - w1.b, b: t, coat: 1 }, { a: t, b: v.up + 6e3, do: 'stand', at: p.at(-1), face: -50, act: 'chat', coat: 1 }, { ...walk(around([p.at(-1), [5.1, AISLE], DOOR_IN, ...from('L', .5).reverse()], outside), v.up + 6e3, .85), coat: 1 }] }); P.tracks.at(-1).b = P.tracks.at(-1).segs.at(-1).b; }
  // ---- people going past ----
  for (let q = 10; q < 58; q++) { const hr = q / 2, W = weather(T(hr)), r = PASS[Math.floor(hr) % 24] / 2 * (1 - W.rain * .5 - W.snow * .4) * (sp.regatta ? 2.5 : 1) * (xmas ? .2 : 1);
    for (let i = 0; i < Math.floor(r + dice('pn', n, q)); i++) {
      const id = `p${n}.${q}.${i}`, a = T(hr + dice('pa', id) * .5), L = dice('pd', id) < .5, k = dice('pl', id), v = (.68 + .32 * dice('pv', id)) * (1 + .2 * W.rain), rain = W.rain + W.snow > .1, quay = dice('pe', id) < .25, two = !quay && !outside && dice('pal', id) < .24;
      // going right they keep to the shops, going left to the road, so that they seldom meet head on
      const z = L ? (outside ? 2.2 + .1 * k : 1.42 + .3 * k) : (outside ? 2.6 + .12 * k : two ? 2.25 + .1 * k : 2.1 + .5 * k), A = [EDGE.L[0], z], B = [EDGE.R[0], z], past = (zz = 0, room) => { const o = [[A[0], z + zz], [B[0], z + zz]], p = quay ? [EDGE.H, [-5.0, -20], [-4.95, Math.min(z - .2, 1.9)], [-3.4, z], B] : o; return around(L ? p : [...p].reverse(), outside, room); };
      const way = two ? past(0, L ? [0, .5] : [.5, 0]) : past(), look = !quay && !two && !rain && dice('stop', id) < .2 ? pick(outside ? ['board', 'boats'] : ['board', 'window', 'boats', 'window'], 'what', id) : null, things = { coat: 1, dog: !two && dice('dog', id) < .13, bag: dice('bg', id) < .3 };
      if (look) { const at = look === 'board' ? [4.15 + .5 * dice('sx', id), 2.0] : look === 'boats' ? [-5.1 - .3 * dice('sx', id), 1.5] : [pick([-2.6, .5, 3.1], 'sx', id), 1.05], m = [Math.sign(B[0] - A[0]) * (L ? 1 : -1) * 1.1, 0], [S0, S1] = L ? [A, B] : [B, A], w1 = walk(around([S0, [at[0] - m[0], z], at], outside), a, v), len = (7 + 19 * dice('sl', id)) * 1e3, w2 = walk(around([at, [at[0] + m[0], z], S1], outside), w1.b + len, v); P.tracks.push({ id, a, b: w2.b, pass: 1, segs: [{ ...w1, ...things }, { a: w1.b, b: w2.a, do: 'stand', at, face: 180 + (look === 'boats' ? -6 : 14 * (dice('sf', id) - .5)), act: 'glance', ...things }, { ...w2, ...things }] }); continue; }
      const s = walk(way, a, v); P.tracks.push({ id, a, b: s.b, pass: 1, segs: [{ ...s, ...things }] });
      if (two) { const w = past(L ? .56 : -.56, L ? [.5, 0] : [0, .5]), pal = walk(w, a + 250, leng(w) / (s.b - a) * 1e3); P.tracks.push({ id: id + '.f', a: a + 250, b: pal.b, pass: 1, segs: [{ ...pal, coat: 1, bag: dice('bg', id, 'f') < .3 }] }); }
    } }
  // ---- crowds ----
  const crowd = (h0, h1, k, tag, looks) => { for (let i = 0; i < k; i++) { const id = looks?.[i] ?? `c${n}.${tag}.${i}`, x = -4.2 + 11.5 * ((i * .618) % 1), z = 1.1 + 1.6 * ((i * .371) % 1), a = T(h0) + dice('ca', id) * 9 * MIN, L = i % 2 ? 'L' : 'R', p = around([EDGE[L], [x, z]], outside), w1 = walk(p, a, .85), e = T(h1) + dice('cb', id) * 8 * MIN; P.tracks.push({ id, a, b: e + w1.b - w1.a, segs: [{ ...w1, coat: 1 }, { a: w1.b, b: e, do: 'stand', at: [x, z], face: tag === 'fire' ? 200 + 30 * dice('cf', id) : 360 * dice('cf', id), act: tag === 'fire' ? 'fire' : 'chat', coat: 1 }, { ...walk([...p].reverse(), e, .85), coat: 1 }] }); } };
  const all = [today.by.day, today.by.eve, ...today.crowd].filter((x, i, a) => x && a.indexOf(x) === i); if (md === '12-31') crowd(23.72, 24.16, 15, 'fire', all); if (special(n - 1).snow) crowd(10.0, 11.5, 3, 'snow'); if (sp.regatta) crowd(11, 16.5, 7, 'reg');
  // ---- buses, cars, the ferry ----
  for (let q = 5; q < 29; q++) { const h = q % 24, k = h > 6 && h < 20 ? 7 : h > 19 && h < 24 ? 3 : 1.3; for (let i = 0; i < 9; i++) if (dice('car', n, q, i) < k / 9) P.cars.push({ a: T(q + dice('ct', n, q, i)), dir: dice('cd', n, q, i) < .5 ? 1 : -1, v: 7 + 4 * dice('cv', n, q, i), c: Math.floor(dice('cc', n, q, i) * 6), kind: dice('ck', n, q, i) < .16 ? 'van' : 'car' }); if (h > 5 && h < 24) P.cars.push({ a: T(q + .41), dir: 1, v: 7, kind: 'bus' }); }
  if (w !== 0) P.cars.push({ a: T(25.13), dir: 1, v: 6, kind: 'bus' }); P.cars.sort((a, b) => a.a - b.a);
  if (sails(n)) P.ferry = [[T(14.67), T(16)], [T(26.67), T(28)]];
  // ---- the cat ----
  P.cat = catDay(n, { props, free, fed: P.fed });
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
/** Metres between footfalls, shared by the pose and the sound. */
export const stepLength = (height, speed) => .72 * height * clamp(speed / 1.1, .6, 1.1);
/** where along a walk: x, z, which way, how far gone */
export function along(s, t) { let d = clamp((t - s.a) / 1e3 * s.v, 0, 1e9); const gone = d; for (let i = 1; i < s.path.length; i++) { const [x0, z0] = s.path[i - 1], [x1, z1] = s.path[i], l = Math.hypot(x1 - x0, z1 - z0); if (d <= l || i === s.path.length - 1) { const k = l ? Math.min(1, d / l) : 1; return { x: x0 + (x1 - x0) * k, z: z0 + (z1 - z0) * k, face: Math.atan2(x1 - x0, z1 - z0) * 180 / Math.PI, gone, i, k }; } d -= l; } }
