// The radio on the shelf. It writes its own songs, and it's playing the same one for everybody.
import { dice, pick, clamp } from './kit.js';
import { DAY, H } from './almanac.js';
export const SLOT = 216e3; // a song, a little street sound, then the next one
const Q = { M: [0, 4, 7, 9], j: [0, 4, 7, 11], 7: [0, 4, 7, 10], m: [0, 3, 7, 10], n: [0, 3, 7, 9], h: [0, 3, 6, 10], o: [0, 3, 6, 9] }, SCALE = { M: [0, 2, 4, 5, 7, 9, 11], j: [0, 2, 4, 5, 7, 9, 11], 7: [0, 2, 4, 5, 7, 9, 10], m: [0, 2, 3, 5, 7, 9, 10], n: [0, 2, 3, 5, 7, 9, 11], h: [0, 1, 3, 5, 6, 8, 10], o: [0, 2, 3, 5, 6, 8, 9] };
// eight bars at a time. root (semitones above home), kind; a comma splits a bar
const As = ['0j 9m 2m 77 0j 9m 2m,77 0M', '0M 07 5M 5n 0j,4m 97 2m,77 0M', '0M 47 97 97 27 2m 77 0M', '2m 77 0j 97 2m 77 0M 0M', '0j 0j 5j 5n 4m 97 2m,77 0M', '0M 0o 2m 77 4m 97 2m,77 0M'], Am = ['0n 0n 2h 77 0n 87 2h,77 0n', '0n 0m 5m 5m 2h 77 0n 0n', '0n 107 87 77 0n 5m 2h,77 0n'];
const Bs = ['47 47 97 97 27 27 77 77', '5j 5n 0j 97 2m 77 0j 77', '5M 5M 0M 0M 27 27 2m 77', '4m 97 4m 97 2m 77 4m,97 2m,77'], Bm = ['5m 107 3j 8j 2h 77 0n 77', '3j 3j 107 107 8j 5m 27 77', '5m 5m 0n 0n 27 27 77 77'];
const read = (s) => s.split(' ').map((b) => b.split(',').map((c) => { const [, r, k] = c.match(/^(\d+?)([Mj7mnho])$/); return { r: +r, k }; }));
// two-bar ideas: [beat, length]
const IDEAS = { 4: [[[0, 1.5], [1.5, .5], [2, 2], [4, 1.5], [5.5, .5], [6, 1.5]], [[.5, .5], [1, 1], [2, 1.5], [3.5, 2.5], [6.5, .5], [7, 1]], [[0, 2], [2, 1], [3, 1], [4, 3]], [[0, 1], [1, .5], [1.5, 1], [2.5, 1.5], [4, 1], [5, 2]], [[1, .5], [1.5, .5], [2, 1], [3, 1], [4, 2.5], [6.5, .5], [7, .5], [7.5, .5]], [[0, .5], [.5, 1], [1.5, 2], [4, .5], [4.5, 1], [5.5, 2]], [[0, 3], [3, 1], [4, 3]]], 3: [[[0, 2], [2, 1], [3, 2]], [[0, 1], [1, 1], [2, 1], [3, 3]], [[0, 1.5], [1.5, .5], [2, 1], [3, 1], [4, 2]], [[0, 3], [3, 1], [4, 1], [5, 1]], [[1, 1], [2, 1], [3, 2.5]]] };
const RANGE = { fl: [69, 80], clS: [62, 76], pn: [65, 81], vln: [65, 78] };
const near = (p, set, root) => { let b = p, d = 99; for (let x = p - 7; x <= p + 7; x++) if (set.includes(((x - root) % 12 + 12) % 12) && Math.abs(x - p) < d) { d = Math.abs(x - p); b = x; } return b; };
const nudge = (p, set, root, by) => { let s = Math.sign(by); for (let i = 0; i < Math.abs(by); i++) do p += s; while (!set.includes(((p - root) % 12 + 12) % 12)); return p; };
/** what kind of thing they play at this hour */
function mood(k) {
  const h = (k * SLOT % DAY) / H, m = dice('meter', k) < .22 ? 3 : 4;
  const pace = dice('bpm', k);
  if (h < 6 || h >= 22) return { bpm: 56 + pace * 8, m, lead: ['pn', 'pn', 'pn', 'clS'], minor: .46 };
  if (h < 11) return { bpm: 68 + pace * 10, m, lead: ['pn', 'fl', 'pn', 'clS'], minor: .16 };
  if (h < 18) return { bpm: 72 + pace * 12, m, lead: ['clS', 'pn', 'fl', 'pn'], minor: .23 };
  return { bpm: 61 + pace * 11, m, lead: ['pn', 'clS', 'pn', 'vln'], minor: .35 };
}
/** the kth song since 1970. notes: [seconds in, instrument, pitch, seconds, how hard] */
export function song(k) {
  const M = mood(k), m = M.m, minor = dice('min', k) < M.minor, key = 48 + Math.floor(dice('key', k) * 12) - 5, spb = 60 / M.bpm, swing = m === 3 ? .525 : .555, N = [], add = (b, i, p, d, v) => { const w = Math.floor(b + 1e-6), f = b - w, off = Math.abs(f - .5) < .01 ? swing : f; N.push([(w + off) * spb + .012 * (dice('h', k, b, p) - .5), i, p, d * spb, v * (.9 + .2 * dice('v', k, b, p))]); };
  const A = read(pick(minor ? Am : As, 'A', k)), B = read(pick(minor ? Bm : Bs, 'B', k)), sections = Math.floor((SLOT / 1000 - 17) / (8 * m * spb)), lead = pick(M.lead, 'L', k), other = M.lead.filter((x) => x !== lead)[0] ?? 'pn';
  const at = (bars, i, b) => { const L = bars[i % 8]; return L[L.length > 1 && b >= m / 2 ? 1 : 0]; };
  // one melody for the A, one for the B. bars 1–2 say it, 3–4 say it again somewhere else, 5–6 turn it round, 7–8 come home
  const compose = (bars, id, inst, last) => { const [lo, hi] = RANGE[inst], I = IDEAS[m], one = pick(I, 'i1', k, id), two = dice('i2', k, id) < .55 ? one : pick(I, 'i2b', k, id), up = one.map((_, j) => Math.round((dice('c', k, id, j) - .5) * 4.6)), out = []; let p = lo + (hi - lo) * (.35 + .3 * dice('p0', k, id));
    for (let q = 0; q < 4; q++) { const idea = q === 3 ? [[0, m === 3 ? 2 : 1.5], [m === 3 ? 2 : 1.5, m === 3 ? 1 : .5], ...(m === 3 ? [] : [[2, 2]]), [m, m * .85]] : q === 2 ? two : one; idea.forEach(([b, d], j) => { const bar = q * 2 + Math.floor(b / m), c = at(bars, bar, b % m), root = key + c.r, strong = d >= 1.4 || (b % 1 === 0 && (b % m === 0 || b % m === 2)), end = q === 3 && j === idea.length - 1; let step = up[j % up.length] * (q === 2 ? -1 : 1); if (p > hi - 3) step = -Math.abs(step || 1); if (p < lo + 3) step = Math.abs(step || 1); if (step === 0 && j && dice('rep', k, id, q, j) < .6) step = dice('rs', k, id, j) < .5 ? 1 : -1; p = nudge(near(Math.round(p), SCALE[c.k], root), SCALE[c.k], root, step); if (strong) p = near(p, end ? (last ? [0, 0] : [Q[c.k][1], 7]) : Q[c.k].slice(1), root); p = clamp(p, lo - 2, hi + 2); if (strong && !(end && last)) p = near(p, c.k === 'j' ? Q.j.slice(1) : Q[c.k], root); while (p < lo - 2) p += 12; out.push([q * 2 * m + b, d, p]); }); } return out; };
  // Leave space between phrases. The piano rolls up into each chord
  // while the bass mostly holds still. A second instrument answers on B.
  const level = { pn: .32, fl: .065, clS: .14, vln: .07 };
  let prev = null;
  for (let section = 0; section < sections; section++) {
    const last = section === sections - 1;
    const bridge = !last && section % 4 === 2;
    const bars = bridge ? B : A, inst = bridge ? other : lead;
    const start = section * 8 * m;
    const phrase = compose(bars, bridge ? 'b' : 'a', inst, last);
    for (const [b, d, p] of phrase) {
      const answer = Math.floor(b / (2 * m)) % 2;
      if (answer && d < 1 && dice('breath', k, section, b) < .55) continue;
      const weight = (b % m === 0 ? 1 : .84) * (answer ? .87 : 1);
      // Piano carries the attack. The other players only shade the line.
      if (inst !== 'pn') add(start + b, 'pn', p, d * .94, .25 * weight);
      add(start + b, inst, p, d * .94, level[inst] * weight);
    }
    for (let i = 0; i < 8; i++) {
      const bar = start + i * m;
      const len = m / bars[i].length;
      bars[i].forEach((chord, j) => {
        const root = key + chord.r, beat = bar + j * len;
        const intervals = Q[chord.k];
        const voicing = [intervals[1], intervals[3], chord.k === '7' ? 14 : 7].map(x => {
          let p = root + x;
          while (p > 66) p -= 12;
          while (p < 53) p += 12;
          return p;
        }).sort((a,b) => a - b);
        if (prev !== null && Math.abs(voicing[0] - prev) > 6 && voicing[2] > 62)
          voicing.unshift(voicing.pop() - 12);
        prev = voicing[0];
        const roll = .035 + dice('roll', k, bar, j) * .08;
        voicing.forEach((p, n) => add(beat + n * roll, 'pn', p, len * .82, inst === 'pn' ? .115 : .14));
        let bass = root;
        while (bass > 47) bass -= 12;
        add(beat, 'cb', bass, len * .82, .29);
        if (len === 4 && dice('lift', k, bar) < .35)
          add(beat + 3, 'vcP', bass > 41 ? bass - 5 : bass + 7, .72, .16);
      });
      if (M.bpm > 66 && i % 2 === 1) add(bar + m - 1, 'swish', 0, .8, .34);
    }
  }
  const bar = sections * 8;
  // slow down, and land
  const end = bar * m * spb, last = Q[minor ? 'n' : 'M']; for (const x of N) if (x[0] > end - m * 2 * spb) { const u = (x[0] - end + m * 2 * spb) / (m * 2 * spb); x[0] += u * u * spb * .9; x[4] *= 1 - .2 * u; } const e = end + spb * .9; [key, key + last[1], key + last[2], key + last[3], key + 14].forEach((p, i) => N.push([e + i * .07, 'pn', p + (i ? 12 : 0), 4, .14])); N.push([e, 'cb', key - 12 < 28 ? key : key - 12, 3.5, .29]); N.sort((a, b) => a[0] - b[0]);
  return { k, kind: 'song', notes: N, len: e + 4.5, bpm: M.bpm, key, minor, m, lead };
}
// a few old ones, for the nights that need them. [note, beats]
const OLD = {
  syne: { m: 4, bpm: 92, key: 53, pick: 1, tune: [[60, 1], [65, 1.5], [65, .5], [65, 1], [69, 1], [67, 1.5], [65, .5], [67, 1], [69, .5], [67, .5], [65, 1.5], [65, .5], [69, 1], [72, 1], [74, 3], [74, 1], [72, 1.5], [69, .5], [69, 1], [65, 1], [67, 1.5], [65, .5], [67, 1], [69, .5], [67, .5], [65, 1.5], [62, .5], [62, 1], [60, 1], [65, 3], [74, 1], [72, 1.5], [69, .5], [69, 1], [65, 1], [67, 1.5], [65, .5], [67, 1], [74, 1], [72, 1.5], [69, .5], [69, 1], [72, 1], [74, 3], [77, 1], [72, 1.5], [69, .5], [69, 1], [65, 1], [67, 1.5], [65, .5], [67, 1], [69, .5], [67, .5], [65, 1.5], [62, .5], [62, 1], [60, 1], [65, 3]], bass: '0M 7M 0M 5M 0M 7M 5M,7M 0M 0M 7M 0M 5M 0M 7M 5M,7M 0M' },
  silent: { m: 3, bpm: 84, key: 48, pick: 0, tune: [[67, 1.5], [69, .5], [67, 1], [64, 3], [67, 1.5], [69, .5], [67, 1], [64, 3], [74, 2], [74, 1], [71, 3], [72, 2], [72, 1], [67, 3], [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], [67, 1.5], [69, .5], [67, 1], [64, 3], [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], [67, 1.5], [69, .5], [67, 1], [64, 3], [74, 2], [74, 1], [77, 1.5], [74, .5], [71, 1], [72, 3], [76, 3], [72, 1.5], [67, .5], [64, 1], [67, 1.5], [65, .5], [62, 1], [60, 6]], bass: '0M 0M 0M 0M 7M 7M 0M 0M 5M 5M 0M 0M 5M 5M 0M 0M 77 77 0M 0M 0M 77 0M 0M' },
  first: { m: 3, bpm: 92, key: 50, pick: 0, tune: [[66, .5], [64, .5], [62, 1.5], [64, .5], [66, .5], [67, .5], [69, 2], [71, .5], [73, .5], [74, 1], [73, 1], [71, 1], [69, 2], [71, .5], [73, .5], [74, 1], [73, 1], [71, 1], [69, 1], [71, 1], [73, 1], [74, 1], [69, 1], [67, 1], [66, 2], [66, .5], [64, .5], [62, 1.5], [64, .5], [66, .5], [67, .5], [69, 2], [74, .5], [73, .5], [71, 2], [71, 1], [69, 3], [74, 1], [73, 1], [71, 1], [69, 1], [71, 1], [73, 1], [74, 1], [69, 1], [67, 1], [66, 3]], bass: '0M 0M 5M 0M 5M 5M 0M 0M 0M 0M 0M 5M 0M 5M 5M 0M' },
};
export function old(name, k) { const S = OLD[name], spb = 60 / S.bpm, N = [], bars = read(S.bass), lead = S.pick, bl = bars.length * S.m, reps = Math.max(2, Math.min(4, Math.floor((SLOT / 1000 - 22) / (bl * spb)))); for (let r = 0; r < reps; r++) { let b = r * bl - lead; const i = name === 'syne' ? 'pn' : ['pn', 'fl', 'vln', 'pn'][r % 4]; for (const [p, d] of S.tune) { const up = i === 'pn' && name !== 'syne' ? 12 : i === 'pn' ? 0 : 12; N.push([(b + 1) * spb, i, p + up, d * spb, { pn: .42, fl: .3, vln: .22 }[i]]); if (name === 'syne' && r) N.push([(b + 1) * spb, 'vln', p + 12, d * spb, .24]); b += d; }
    bars.forEach((L, q) => L.forEach((c, s) => { const t = r * bl + q * S.m + s * S.m / 2 + 1, len = S.m / L.length, root = S.key + c.r, lo = root > 52 ? root - 24 : root - 12, v = [root, root + Q[c.k][1], root + 7].map((p) => (p > 64 ? p - 12 : p < 52 ? p + 12 : p)); N.push([t * spb, 'cb', lo < 28 ? lo + 12 : lo, len * spb * .9, .4]); if (S.m === 3) v.forEach((p, j) => N.push([(t + j) * spb, 'pn', p, 1.6 * spb, .16])); else v.forEach((p) => { N.push([t * spb, 'pn', p, len * spb * .9, .17]); if (L.length === 1) N.push([(t + 2) * spb, 'pn', p, 1.8 * spb, .13]); }); if (r > 0 && name !== 'first') for (const [inst, x] of [['vla', v[1]], ['vc', v[0]]]) N.push([t * spb, inst, x, len * spb, .13]); })); }
  N.sort((a, b) => a[0] - b[0]); return { k, kind: name, notes: N, len: (reps * bl + 1) * spb + 3, bpm: S.bpm, m: S.m, lead: 'pn' }; }
const cache = new Map(); export const forgetSongs = () => cache.clear();
/** what's playing: { start, notes, len }. start is a time on the clock */
export function playing(t) {
  const y = new Date(t).getUTCFullYear(), ny = [Date.UTC(y, 0, 1), Date.UTC(y + 1, 0, 1)].find((x) => t >= x - 25e3 && t < x + SLOT); if (ny) { if (t < ny + 1.5e3) return { start: ny - 25e3, notes: [], len: 0, kind: 'hush', until: ny + 1.5e3 }; return { ...(cache.get('syne') ?? cache.set('syne', old('syne', 0)).get('syne')), start: ny + 1.5e3, until: ny + SLOT }; }
  const k = Math.floor(t / SLOT); if (!cache.has(k)) { if (cache.size > 6) cache.clear(); const d = new Date(k * SLOT), md = d.toISOString().slice(5, 10), xmas = (md === '12-24' && dice('xm', k) < .4) || (md === '12-25' && dice('xm', k) < .5) || (md > '12-14' && md < '12-24' && dice('xm', k) < .12); cache.set(k, xmas ? old(dice('which', k) < .5 ? 'silent' : 'first', k) : song(k)); } return { ...cache.get(k), start: k * SLOT, until: (k + 1) * SLOT };
}
