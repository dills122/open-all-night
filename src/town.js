// The town. It starts with a few strangers a year or so before you first look in, and then it just carries on, a day at a time.
// Nothing here knows what's going to happen: patterns.js says what can, the dice say what does, and today depends on yesterday.
import { createHistory } from 'living-timeline';
import { dice, setLuck } from './kit.js';
import { FIRST, OPENING, openOn, DAY, H, dateOf, weekday, school, season, special, yearOf, forget } from './almanac.js';
import { weather } from './heavens.js';
import { PATTERNS } from './patterns.js';
import { NAMES, fill } from './names.js';
import { chalk, gist } from './chalk.js';
import { EVERY_YEAR, POOL, SOUPS, CATSOUP } from './words.js';
const HISTORY = 430, FRONTS = ['green', 'yellow', 'blue', 'red', 'pink'];
const PAIRS = [['w1a', 'w1b'], ['w2a', 'w2b'], ['w3a', 'w3b'], ['b1', 'b2']];
/** the kinds of regular there are, and how each of them does things */
const KINDS = {
  couple: { n: 2, age: [66, 84], tag: 'couple', make: (r, of) => ({ at: 7.1 + r() * .7 + (r() < .3 ? 2.6 : 0), len: .85, seats: ['w1a', 'w1b'], alt: [PAIRS[1], PAIRS[2], PAIRS[3]], act: 'together', old: 1, food: of(['toast', 'scone', 'teacake', 'crumpet', 'bun']), drink: of(['tea', 'tea', 'coffee']), p: .97, pri: 7, chat: ['they had the usual', '{B} had the crust', '{B} did the crossword. {A} held the pen', '{A} buttered {B.his} right to the edges', '{B} says the tea’s better when I’m cross', 'they argued about a gull', '{B} waved at the ferry. It didn’t wave back', '{A} told the joke about the herring. Again', 'brought me a marrow', 'shared a paper. {A} gets the middle'] }) },
  elder: { n: 1, age: [64, 88], tag: 'elder', make: (r, of) => ({ at: 9 + r() * 6, len: .8, seats: [of(['w1b', 'w3b', 'b2', 'w2a'])], alt: [['w1b'], ['w3b'], ['s1']], act: of(['paper', 'look']), food: of(['toast', 'scone', 'teacake', 'egg']), drink: 'tea', p: .85, pri: 5, chat: ['did the crossword in pen', 'fed {A.his} crusts to a gull', 'fixed the wobbly table with a beer mat', 'told me about 1961', 'stayed for a second cup', 'corrected the clock. The clock was right', 'brought back my umbrella. It isn’t mine'] }) },
  worker: { n: 1, age: [24, 60], tag: 'worker', make: (r, of) => ({ at: 6.2 + r() * 2.2, len: .4, seats: [of(['s1', 's4', 's3'])], alt: [['s1'], ['s4'], ['s2']], act: 'eat', items: of(['1 tea, 1 bacon roll', '1 coffee, 2 eggs', '1 full breakfast', '1 coffee, 1 porridge']), days: { on: [1, 2, 3, 4, 5] }, p: .9, pri: 4, chat: ['boots off at the door. Good {A.him}', 'ate it in four minutes', 'left {A.his} hard hat. Again', 'said the boats are late', 'asked for brown sauce. We talked about that', 'paint in {A.his} hair', 'off early, whistling'] }) },
  lunch: { n: 1, age: [28, 62], tag: 'lunch', make: (r, of) => ({ at: 12.1 + r() * 1.4, len: .6, seats: [of(['w3b', 'w2b', 's1'])], alt: [['s2'], ['b2'], ['s4']], act: of(['eat', 'phone', 'paper']), items: of(['1 soup, 1 roll', '1 cheese toastie', '1 pie, 1 tea', '2 eggs on toast']), days: { on: [1, 2, 3, 5] }, p: .85, pri: 4, chat: ['soup, and a face about it', 'on the phone the whole time. Mouthed “sorry”', 'sat in the sun with {A.his} eyes shut', 'said it’s quieter than the office. It isn’t', 'drew a plan on the napkin', 'had pudding. Told nobody'] }) },
  traveler: { n: 1, age: [38, 64], tag: 'traveler', make: (r, of) => ({ at: 27.05 + r() * .1, len: .68, seats: ['s4'], alt: [['s1'], ['s3']], act: 'eat', items: of(['1 pie, 1 tea', '1 pie, 1 coffee', '1 full breakfast']), days: { on: of([[1, 4], [2, 5], [2, 6], [0, 3]]) }, ferry: 1, p: .95, pri: 5, chat: ['two forks, one person', 'showed me the grandchildren again', 'and a postcard from Bergen', 'and a postcard from Gdansk', 'asleep sitting up for exactly nine minutes', 'says the fog’s bad at Esbjerg', 'left a tulip in the milk jug'] }) },
  pest: { n: 1, age: [40, 66], tag: 'pest', make: () => ({ at: 9, roam: 12, len: .13, seats: ['s3'], alt: [['s2'], ['s1'], ['s4']], act: 'look', items: '', p: .75, pri: 2, chat: ['tap water', 'used the loo', 'tap water, two slices of lemon', 'asked what was free', 'warmed {A.his} hands on the urn and left', 'read the whole paper standing up', 'wanted change for the phone. We don’t have a phone', 'said {A.hes} just looking', 'tap water. Sent it back', 'asked for a taste of the soup. And the pie', 'brought {A.his} own teabag'] }) },
  club: { n: 4, age: [55, 80], tag: 'club', make: (r, of) => ({ at: 13.9 + r() * .3, len: 1.9, seats: ['w2a', 'w2b', 'w3a', 'w3b'], act: 'knit', items: '4 teas, 1 cake', days: { on: [of([2, 3, 4])] }, p: 1, pri: 8, chat: ['4 forks', 'dropped a stitch and blamed the cake', 'it’s even longer now, and nobody will say what it is', '{B}’s started a rumor about the vicar', 'all four laughing. I had to sit down', '{A} counts out loud. So now I do'] }) },
  maker: { n: 1, age: [26, 58], tag: 'maker', make: (r) => ({ at: 23 + r() * .3, len: 2.8, seats: ['b1'], alt: [['b2'], ['w1a']], act: 'write', items: '3 coffees', days: { on: [1, 2, 3, 4, 5] }, p: .95, pri: 6, chat: [] }) },
  student: { n: 1, age: [20, 34], tag: 'student', make: (r) => ({ at: 6.25 + r() * .3, len: .75, seats: ['w3a'], alt: [['w2a'], ['b2']], act: 'nap', items: '1 coffee', days: { of: [5, 3] }, p: 1, pri: 6, chat: [] }) },
  nightowl: { n: 1, age: [24, 48], tag: 'nightowl', make: (r, of) => ({ at: 25.2, len: .36, seats: ['s2'], act: 'drink', items: '1 ' + of(['cocoa', 'tea', 'hot milk', 'coffee']), days: { not: 0 }, p: 1, pri: 8, chat: [] }) },
  earlybird: { n: 1, age: [24, 48], tag: 'earlybird', make: () => ({ at: 25.7, len: .4, seats: ['s2'], act: 'drink', items: '1 cocoa', days: { not: 0 }, p: 1, pri: 8, chat: [] }) },
  kid: { n: 1, age: [9, 11], tag: 'kid', make: () => ({ at: 15.75, len: 1.75, seats: ['w2a'], alt: [['b1'], ['w3a'], ['s1']], act: 'homework', items: '1 hot chocolate', days: { school: 1 }, p: .97, exact: 1, pri: 6, chat: [] }) },
};
const WANT = ['couple', 'elder', 'worker', 'traveler', 'pest', 'maker', 'club', 'lunch', 'worker', 'couple', 'elder'], COUNT = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen'];
const say2 = (d) => (/s$/.test(d) ? d : d + 's');
const list = (a) => a.length < 2 ? a[0] : a.slice(0, -1).join(', ') + ' & ' + a.at(-1);

// The old weather and dice helpers have one active town. Restore its context
// when another town has been simulated, including the candidates in found().
let current;
function activate(town) {
  if (current === town.identity && OPENING === town.opened) return;
  current = town.identity;
  openOn(town.opened);
  setLuck(town.identity);
  forget();
}

class Story {
  /** a name is enough. With a seed as well it's somebody's own, and it opened on the day the seed says */
  constructor(name, seed = '') {
    this.name = name; this.seed = seed; this.opened = FIRST + (seed ? parseInt(seed, 36) : 0); const BORN = this.born = this.opened - HISTORY; this.identity = seed ? `${name}#${seed}` : name; activate(this); this.n = BORN - 1; this.people = {}; this.habits = []; this.past = {}; this.threads = []; this.done = {}; this.ties = {}; this.log = []; this.ids = 0; this.said = new Map(); this.later = []; this.used = new Map(); this.staff = { day: null, eve: null }; this.lastJoin = 0; this.cover = null; this.anniv = [];
    this.flag = { cat: 0, catName: null, kittens: 0, leak: 0, jar: -1, scaffold: 0, neon: -1, color: 'green', old: 'green', painted: 4, ladder: 0, scone: 0, pages: 0, kind: null, reserved: 0, cards: 3, frames: 0, clumsy: 0, yearly: dateOf(BORN + 40 + Math.floor(dice('yearly') * 280)).slice(5) };
    if (seed) this.flag.color = this.flag.old = FRONTS[Math.floor(dice('front') * FRONTS.length)];
    let i = 0; const r = () => dice('dawn', i++); this.people.nell = { id: 'nell', name: 'Nell', g: 's', kind: 'nell', age: 57, born: BORN }; this.people.yearly = { id: 'yearly', name: 'Somebody', g: r() < .5 ? 'h' : 's', kind: 'yearly', age: 60, born: BORN };
    this.staff.day = this.hire('day', r); this.staff.eve = this.hire('eve', r); for (const k of ['couple', 'elder', 'worker', 'pest', 'traveler', 'lunch', 'maker', 'club', 'worker', 'couple']) this.join(k, r, BORN - Math.floor(r() * 200));
  }
  name_(r, g) { const now = new Set(Object.values(this.people).filter((p) => !p.left || this.n - p.left < 900).map((p) => p.name)), L = NAMES.filter(([n, x]) => !now.has(n) && (!g || x === g)); return L[Math.floor(r() * L.length)]; }
  person(r, kind, age, g) { const [name, gg] = this.name_(r, g), id = 'p' + ++this.ids; this.people[id] = { id, name, g: gg, kind, age, born: this.n }; return id; }
  hire(slot, r) { const id = this.person(r, 'staff', slot === 'eve' ? 18 + Math.floor(r() * 9) : 28 + Math.floor(r() * 30)); this.people[id].hand = slot === 'eve' ? (r() < .7 ? 'loud' : 'dry') : r() < .6 ? 'neat' : 'dry'; return id; }
  join(kind, r, born = this.n) { const K = KINDS[kind], who = []; for (let i = 0; i < K.n; i++) who.push(this.person(r, kind, Math.floor(K.age[0] + r() * (K.age[1] - K.age[0])))); const of = (a) => a[Math.floor(r() * a.length)], h = { id: 'h' + ++this.ids, who, tag: K.tag, born, ...K.make(r, of) }; if (h.food) h.items = this.order(h, K.n, K.n > 1); if (kind === 'kid') h.parent = this.person(r, 'parent', 34 + Math.floor(r() * 12)); this.habits.push(h); this.lastJoin = this.n; return h; }
  order(h, k = 1, knives = false) { const d = h.drink ?? 'tea', f = h.food ?? 'toast'; return `${k} ${k > 1 ? say2(d) : d}, 1 ${f}` + (knives ? ', 2 knives' : ''); }
  busy(id) { return this.threads.some((t) => !PATTERNS[t.name].loose && (t.v.A === id || t.v.B === id)); }
  passed(v, stage) { return v._done.includes(stage); }
  /** what patterns are allowed to touch */
  hands(n, key, today) {
    let i = 0; const T = this, r = () => dice(key, n, i++), of = (a) => a[Math.floor(r() * a.length)], c = {
      n, r, of, flag: T.flag, town: T, habits: T.habits, pick: (a) => (a.length ? of(a) : null), take: (a) => a.splice(Math.floor(r() * a.length), 1)[0], habit: (id) => T.habits.find((h) => h.id === id) ?? T.past[id] ?? { who: [], gone: 1 }, busy: (id) => T.busy(id), count: (k) => COUNT[k] ?? String(k), name: (tag) => { const h = T.habits.find((h) => h.tag === tag); return h ? T.people[h.who[0]].name : null; },
      say: (a, t) => { let best = [], low = Infinity; for (const x of a) { const s = T.said.get(x) ?? -1e6 + 0; if (s < low - 4) { low = s; best = [x]; } else if (Math.abs(s - low) <= 4) best.push(x); } const x = of(best); T.said.set(x, n); return t ? fill(x, t, T.people) : x; },
      fresh: (a) => { const x = c.say(a.map((q) => q[0])); return a.find((q) => q[0] === x); },
      skip: (h) => { today.skip.add(h.id); }, note: (h, a, t, p = 1) => { if (r() < p && !(today.notes[h.id]?.pri >= 2)) today.notes[h.id] = { pri: 2, text: c.say(a, t) }; }, tell: (h, text, t) => { if (!(today.notes[h.id]?.pri >= 3)) today.notes[h.id] = { pri: 3, text: fill(text, t, T.people) }; }, ghost: (h, note) => today.ghosts.push({ at: h.at, label: list(h.who.map((x) => T.people[x].name)), note }),
      visit: ({ t, ...v }) => { today.extra.push({ pri: 7, act: 'drink', ...v, note: v.note ? fill(v.note, t ?? { A: v.who[0], B: v.who[1] }, T.people) : '' }); }, board: (text, pri, t, wait = 0) => T.later.push({ n: n + wait, text: fill(text, t ?? {}, T.people), pri, news: pri, die: n + wait + (pri >= 9 ? 4 : 1) }),
      part: (id, how) => { for (const h of T.habits) if (h.who.length > 1 && h.tag !== 'club' && h.who.includes(id)) { h.who = h.who.filter((x) => x !== id); Object.assign(h, { tag: 'elder', items: T.order(h), act: 'paper', chat: KINDS.elder.make(r, of).chat, days: null, pram: 0 }); } T.people[id].left = n; T.people[id].how = how; if (how === 'gone') T.anniv.push({ n: n + 365, text: 'There’s two cups out on the window table today.' }); }, tag: (id, k) => { T.people[id][k] = 1; }, tie: (a, b, k) => { T.ties[[a, b].sort().join()] = k; }, tied: (a, b) => T.ties[[a, b].sort().join()],
      free: (kind) => T.habits.find((h) => h.tag === kind && T.people[h.who[0]].kind === kind && !T.busy(h.who[0])), free_person: (id) => { T.people[id].kind = 'worker'; }, join: (kind) => (T.habits.length < 18 ? T.join(kind, r) : null), end: (id) => { const h = T.habits.find((x) => x.id === id); if (h) { T.past[id] = h; T.habits = T.habits.filter((x) => x !== h); } }, start_habit: (o) => { const h = { id: 'h' + ++T.ids, born: n, p: 1, pri: 6, ...o }; T.habits.push(h); return h; },
      party: (A, B, at, len, items, note) => { const g = [A, ...(B ? [B] : [])]; for (const h of T.habits) if (!['pest'].includes(h.tag)) for (const x of h.who) if (!g.includes(x) && g.length < 8) g.push(x); today.extra.push({ who: g, at, len, seats: ['w2a', 'w2b', 'w3a', 'w3b', 'w1a', 'w1b', 's1', 's2'].slice(0, g.length), items, note, act: 'talk', pri: 12, exact: 1, party: 1, label: list((B ? [A, B] : [A]).map((x) => T.people[x].name)) }); },
      event: (k, t) => { const N = (x) => T.people[t[x]]?.name; T.log.push({ n, k: '*' + k, who: [N('A'), N('B')].filter(Boolean).join(' & ') }); if (['wedding', 'born', 'finished', 'passed'].includes(k)) T.flag.frames++; const y = { wedding: `${N('A')} and ${N('B')}: one year married. Cake’s on the counter.`, born: `${t.name} is one today. There’s a candle.`, met: `It’s a year since ${N('A')} and ${N('B')} got stuck in here.`, passed: `A year ago today, ${N('A')} passed the exam. We still talk about the cake.`, finished: `A year since ${N('A')} finished the ${t.what}. It’s on the shelf by the till. Mind the gravy.` }[k]; if (y) T.anniv.push({ n: n + 365, text: y, who: [t.A, t.B] }); },
      anyone: (tags, not) => { const h = c.pick(T.habits.filter((h) => tags.includes(h.tag) && h.who[0] !== not && !T.busy(h.who[0]))); return h ? of(h.who.slice(0, h.tag === 'club' ? 4 : 2)) : null; }, wetNight: () => weather(n * DAY + 23 * H).rain > .15, freshName: () => T.name_(r)[0],
      lastday: (slot) => { today.after.push(() => { const id = T.staff[slot]; T.staff[slot] = null; if (id) c.part(id, 'moved'); }); }, hire: (slot) => (T.staff[slot] = T.hire(slot, r)), promote: (id, slot) => { T.staff[slot] = id; Object.assign(T.people[id], { kind: 'staff', hand: 'neat', age: 18 }); }, stranger: () => T.person(r, 'elder', 26 + Math.floor(r() * 40)), settle: (id) => { const K = KINDS.elder; c.start_habit({ who: [id], tag: 'elder', p: .85, pri: 5, ...K.make(r, of), items: '1 tea, 1 scone', chat: ['still here', 'knows where the spoons live', 'corrected somebody about the tide', 'waved the ferry off', 'has a favorite chair now'] }); },
      wanted: () => { const have = {}; for (const h of T.habits) { const k = ['alone', 'pals', 'family'].includes(h.tag) ? 'elder' : h.tag; have[k] = (have[k] ?? 0) + 1; } for (const k of WANT) { if (have[k] > 0) have[k]--; else return k; } return null; },
    }; return c;
  }
  begin(name, c) { const P = PATTERNS[name], v = P.cast(c); if (!v) return false; for (const k of ['A', 'B']) if (v[k] && this.busy(v[k])) return false; if (v.A && v.A === v.B) return false; v._done = []; const t = { name, v, s: -1, k: 0, len: 0, since: c.n }; this.threads.push(t); if (this.step(t, c, 0)) this.log.push({ n: c.n, k: name, who: [v.A, v.B].filter(Boolean).map((x) => this.people[x]?.name).join(' & ') }); return true; }
  /** moves a story to a stage, passing over any that don't apply */
  step(t, c, s) { const S = PATTERNS[t.name].stages; for (;;) { if (s >= S.length) { t.over = 1; return false; } const st = S[s]; if (!st.when || st.when({ c, t: t.v, k: 0 })) { t.s = s; t.k = 0; t.len = st.days ? st.days[0] + Math.floor(c.r() * (st.days[1] - st.days[0] + 1)) : Infinity; t.v._done.push(st.name); st.enter?.({ c, t: t.v }); return true; } s++; } }
  due(h, n) { const w = weekday(n), d = h.days; if (!d) return true; if (d.school) return school(n); if (d.on) return d.on.includes(w); if (d.of) return n % d.of[0] < d.of[1]; if (d.not != null) return w !== d.not; return true; }
  live(n) {
    const today = { skip: new Set(), notes: {}, ghosts: [], extra: [], after: [] }, T = this, md = dateOf(n).slice(5); this.n = n; const cover = this.cover;
    // stories already going
    for (const t of [...this.threads]) { const c = this.hands(n, t.name + t.since, today), st = PATTERNS[t.name].stages; t.k++; const cur = st[t.s]; if (cur.until ? cur.until({ c, t: t.v, k: t.k }) : t.k >= t.len) { this.step(t, c, cur.next ? cur.next({ c, t: t.v }) : t.s + 1); } if (!t.over) st[t.s].day?.({ c, t: t.v, k: t.k }); else { this.threads = this.threads.filter((x) => x !== t); this.done[t.name] = n; } }
    // new ones
    const c = this.hands(n, 'fate', today), big = this.threads.filter((t) => PATTERNS[t.name].big && !PATTERNS[t.name].loose).length, small = this.threads.filter((t) => !PATTERNS[t.name].big).length, quiet = md >= '12-23' && md <= '12-26';
    const can = (b) => Object.entries(PATTERNS).filter(([k, P]) => !!P.big === b && P.w && !(P.later && n < this.opened + 2) && !this.threads.some((t) => t.name === k) && n - (this.done[k] ?? -1e6) >= P.rest && !(P.sad && this.threads.some((t) => PATTERNS[t.name].sad))), start = (b) => { const L = can(b); for (let i = 0; i < 4 && L.length; i++) { let x = c.r() * L.reduce((a, [, P]) => a + P.w, 0), j = 0; while (j < L.length - 1 && (x -= L[j][1].w) > 0) j++; if (this.begin(L[j][0], this.hands(n, L[j][0] + n, today))) return; L.splice(j, 1); } };
    if (!quiet) { if (big < 5 && c.r() < .13) start(true); if (small < 2 && c.r() < .16) start(false); if (n - this.lastJoin > 8 && c.r() < .22 && !this.threads.some((t) => t.name === 'newcomer')) this.begin('newcomer', this.hands(n, 'newcomer' + n, today)); if (md === this.flag.yearly) this.begin('yearly', this.hands(n, 'yearly' + n, today)); }
    // who's coming in
    const N = (id) => this.people[id].name, visits = [...today.extra], ill = [cover, this.cover].filter((x) => x && n - x.n < 2).map((x) => x.who);
    for (const h of this.habits) { if (today.skip.has(h.id) || !this.due(h, n) || h.born > n) continue; const r = (k) => dice('hb', h.id, n, k); if (r('p') > (h.p ?? 1) && !(today.notes[h.id]?.pri >= 3)) continue; if (h.ferry && (special(n).cut || md === '12-24')) continue; const at = h.at + (h.roam ? r('roam') * h.roam : 0) + (h.exact ? 0 : (r('at') - .5) * .16), note = today.notes[h.id]?.text ?? (h.chat?.length && r('ch') < (h.tag === 'pest' ? 1 : .42) ? this.hands(n, 'chat' + h.id, today).say(h.chat, { A: h.who[0], B: h.who[1], ...h.t }) : ''); visits.push({ ...h, h: h.id, at: h.slow ? at + .2 : at, len: h.len * (h.exact ? 1 : .9 + .25 * r('len')), note, pest: h.tag === 'pest' && h.buys !== n, chat: undefined, t: undefined }); }
    if (md === '12-25') { visits.length = 0; const all = [this.staff.day, this.staff.eve, ...this.habits.flatMap((h) => [...h.who, ...(h.parent ? [h.parent] : [])])].filter((x, i, a) => x && a.indexOf(x) === i), S = ['w1a', 'w1b', 'w2a', 'w2b', 'w3a', 'w3b', 'b1', 'b2', 's1', 's2', 's3', 's4']; all.slice(0, 12).forEach((id, i) => visits.push({ who: [id], seats: [S[i]], at: 12.5 + dice('xm', n, id) * .5, len: 4 + 2 * dice('xl', n, id), act: i % 2 ? 'eat' : 'talk', crown: 1, pri: 9, items: i ? null : `${Math.min(12, all.length)} Christmas dinners`, note: i ? '' : 'on the house, all of it', label: i ? '' : 'Everyone' })); }
    if (md === '12-31') for (let i = visits.length - 1; i >= 0; i--) if (visits[i].at + visits[i].len > 23.4 && visits[i].at < 24.5) visits.splice(i, 1); // they're all outside
    visits.sort((a, b) => (b.pri ?? 0) - (a.pri ?? 0)); const seen = {}, ok = visits.filter((v) => { const a = v.at - .4, b = v.at + v.len + .4; if (v.who.some((w) => ill.includes(w) || seen[w]?.some(([x, y]) => a < y && b > x))) return false; v.who.forEach((w) => (seen[w] ??= []).push([a, b])); v.label ??= list(v.who.slice(0, v.tag === 'club' ? 4 : 2).map(N)); return true; });
    // the board
    for (const a of this.anniv) if (a.n === n && !(a.who ?? []).some((w) => w && this.people[w]?.left)) this.later.push({ n, text: a.text, pri: 9, die: n }); this.anniv = this.anniv.filter((a) => a.n > n); const s = special(n); if (s.snow) this.later.push({ n, text: 'Snow tonight, they say. We’ll be here.', pri: 9.5, die: n }); if (special(n - 1).snow) this.later.push({ n, text: c.say(['It’s snowing. Come in and drip.', 'Whoever built the snowman gave him my good ladle.', 'The whole street’s gone quiet. Listen.']), pri: 9.5, die: n }); if (special(n - 1).cut) this.later.push({ n, text: c.say(['The lights went out. We didn’t.', 'We did it all by candle last night. I’m thinking of doing it again.']), pri: 11, die: n }); if (s.regatta) this.later.push({ n, text: 'Regatta! If you can see this, you’re in the queue.', pri: 11, die: n }); if (n === special0(n)) this.later.push({ n, text: c.say(['Too hot for soup. There’s soup.', 'Tables outside. Shade’s first come, first served.']), pri: 8, die: n });
    const fixed = EVERY_YEAR[md]; if (fixed) this.later.push({ n, text: fixed, pri: 10.5, die: n }); this.later = this.later.filter((b) => b.die >= n); const now = this.later.filter((b) => b.n <= n).sort((a, b) => b.pri - a.pri || a.n - b.n)[0]; let line = now?.text; if (now) this.later = this.later.filter((b) => b !== now); line ??= this.everyday(n, c);
    const soups = SOUPS[season(n)], soup = soups[Math.floor(dice('soup', n) * soups.length)].toLowerCase(), out = { n, visits: ok, ghosts: today.ghosts, board: { soup: `Soup: ${soup}`, line, news: now?.news ?? 0 }, by: { day: this.staff.day, eve: this.staff.eve, cover: this.cover?.n === n ? this.cover.who : null, prev: cover && cover.n === n - 1 ? cover.who : null }, flag: { ...this.flag }, regulars: this.habits.length, crowd: this.habits.filter((h) => h.tag !== 'club').flatMap((h) => h.who) };
    today.after.forEach((f) => f()); return out;
  }
  /** nothing much happened, so what does Nell say about it? */
  everyday(n, c) {
    const first = (tag, i = 0) => this.habits.find((h) => h.tag === tag)?.who[i], t = { D: this.staff.day, E: this.staff.eve, P: first('pest'), R: first('couple') ?? first('elder'), K: first('kid'), J: first('traveler'), C: first('club', 1), cat: this.flag.catName }, w = weekday(n), month = +dateOf(n).slice(5, 7), fresh = (k, y = 420) => n - (this.used.get(k) ?? -1e6) >= y;
    const ok = (x) => { const q = x.match(/\|(m?)(\d+)$/); return !(q && (q[1] ? +q[2] !== month : +q[2] !== w)) && fresh(x) && ![...x.matchAll(/\{(\w+)/g)].some((m) => !t[m[1]]); }, S = POOL[season(n)].filter(ok), A = [...POOL.any, ...(this.flag.cat ? CATSOUP : [])].filter(ok);
    let x = c.r() < .5 || !(S.length + A.length) ? chalk(n, c, t, fresh) : null; if (x) this.used.set(gist(x), n); else { const L = S.length && (c.r() < .5 || !A.length) ? S : A; if (!L.length) return 'Still open.'; x = c.of(L); this.used.set(x, n); }
    const [line, ...more] = x.replace(/\|m?\d+$/, '').split(' >> '); let k = n; for (const m of more) { k += 1 + Math.floor(c.r() * 3); this.later.push({ n: k, text: fill(m, t, this.people), pri: 6.5, die: k + 6 }); } return fill(line, t, this.people);
  }
}

// The calendar keeps recent receipts and the story that produced them together.
// Replaying an old day uses an independent Story, leaving today's people intact.
export class Town {
  #history;
  #youngWalkers = new WeakMap();

  // Promotion changes a child's age to 18. Remember the walking group while
  // this day's own Story is current, without changing saved day records.
  #rememberWalkers(day, people, beforePromotion) {
    for (const visit of day.visits) for (const id of visit.who) {
      if (people[id]?.age < 14 || beforePromotion?.has(id)) {
        if (!this.#youngWalkers.has(day)) this.#youngWalkers.set(day, new Set());
        this.#youngWalkers.get(day).add(id);
      }
    }
    return day;
  }

  wasChild(day, id) { return this.#youngWalkers.get(day)?.has(id) ?? false; }

  constructor(name, seed = '') {
    const opened = FIRST + (seed ? parseInt(seed, 36) : 0);
    this.#history = createHistory({
      key: 'open-all-night/town', revision: '1', seed: JSON.stringify([name, seed]),
      start: opened - HISTORY, keep: 32,
      initial: () => new Story(name, seed),
      step: (story, n) => this.#rememberWalkers(story.live(n), story.people),
      hydrate: (state, day, records) => {
        const valid = state.name === name && state.seed === seed && state.opened === opened &&
          state.n === day && state.people?.nell && Array.isArray(state.log) &&
          Array.isArray(state.habits) && Array.isArray(state.threads) &&
          state.used instanceof Map && state.said instanceof Map &&
          records.every((r, i) => r.n === day - records.length + 1 + i && r.board && Array.isArray(r.visits));
        if (!valid) throw new Error('Invalid town checkpoint');
        // Saves contain the latest ages. Work backwards across the retained
        // days. A *job marks a promotion on the evening shift, starting that day.
        const promotions = new Set(state.log.filter(e => e.k === '*job').map(e => e.n));
        const beforePromotion = new Set();
        for (let i = records.length - 1; i >= 0; i--) {
          const record = records[i];
          this.#rememberWalkers(record, state.people, beforePromotion);
          if (promotions.has(record.n)) beforePromotion.add(record.by.eve);
        }
        return Object.setPrototypeOf(state, Story.prototype);
      }
    });
  }
  get name() { return this.#history.state.name; }
  get seed() { return this.#history.state.seed; }
  get identity() { return this.#history.state.identity; }
  get opened() { return this.#history.state.opened; }
  get born() { return this.#history.state.born; }
  get n() { return this.#history.state.n; }
  get log() { return this.#history.state.log; }
  get people() { return this.#history.state.people; }
  get flag() { return this.#history.state.flag; }
  get ties() { return this.#history.state.ties; }
  get recentDays() { return this.#history.size; }
  day(n) {
    activate(this);
    return this.#history.at(Math.max(n, this.born));
  }
  save() { return this.#history.save(); }
  restore(point) { return this.#history.restore(point); }
  load(through) { return this.#history.load(through); }
  flush() { return this.#history.flush(); }
}
const special0 = (n) => (special(n).heat && !special(n - 1).heat ? n : -1);
export const HOME = 'Kittisea';
let town = null; export const theTown = (name, seed = '') => { if (!town || (name && (town.name !== name || town.seed !== seed))) town = new Town(name ?? HOME, seed); activate(town); return town; };
export { yearOf };
