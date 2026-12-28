import test from 'node:test'; import assert from 'node:assert/strict';
import { Town } from '../src/town.js'; import { OPENING, dateOf } from '../src/almanac.js';
const TOWNS = ['Kittisea', 'Gullhaven', 'Whinholm', 'x', 'Brinmouth'], YEARS = 10;
const text = (d) => [d.board.line, d.board.soup, ...d.visits.flatMap((v) => [v.note, v.label, v.items]), ...d.ghosts.flatMap((g) => [g.label, g.note])].filter(Boolean);
test('the same town always has the same history', () => { const a = new Town('Kittisea'), A = []; for (let n = OPENING; n < OPENING + 500; n++) A.push(JSON.stringify(a.day(n))); const b = new Town('Gullhaven'); b.day(OPENING + 50); const c = new Town('Kittisea'); c.day(OPENING + 499); assert.deepEqual(A, A.map((_, i) => JSON.stringify(c.day(OPENING + i)))); });
test('different towns have different ones', () => { const f = (x) => { const t = new Town(x); t.day(OPENING + 100); return t.log.map((e) => e.k + e.who).join(); }; assert.notEqual(f('Kittisea'), f('Gullhaven')); });
const OWN = [['Eelby', '0-aaaaa'], ['Codmouth', '4r-k3f9x'], ['Lampwick', 'a1-zz90q'], ['Fensea', 'bx-00001'], ['Tarnquay', '1jk-m4m4m']]; // opened in December, June, December, on a leap day, and years from now
for (const [name, seed] of [...TOWNS.map((x) => [x, '']), ...OWN]) test(`${name} ${seed}: ten years without anything going wrong`, () => {
  const T = new Town(name, seed), bad = [], lines = new Map(); const kinds = {}; for (let n = OPENING; n < OPENING + 365 * YEARS; n++) {
    const d = T.day(n), w = dateOf(n); for (const x of text(d)) if (/undefined|[{}]|null|NaN|  |\s[.,]|^\s|’s’s|\[object/.test(x)) bad.push(`${w} ${x}`); if (d.regulars < 9 || d.regulars > 19) bad.push(`${w} ${d.regulars} regulars`); (lines.get(d.board.line) ?? lines.set(d.board.line, []).get(d.board.line)).push(n);
    for (const v of d.visits) for (const id of v.who) { const p = T.people[id]; if (p.left && p.left < n && p.left > 0) bad.push(`${w} ${p.name} came back after leaving`); }
  }
  const hearts = {}; for (const [k, v] of Object.entries(T.ties)) if (v === 'married' || v === 'sweethearts') for (const id of k.split(',')) hearts[id] = (hearts[id] ?? 0) + 1; for (const id in hearts) if (hearts[id] > 1) bad.push(`${T.people[id].name} is in love with ${hearts[id]} people`);
  for (const e of T.log) kinds[e.k] = (kinds[e.k] ?? 0) + 1; for (const k of ['almost', 'work', 'twoteas', 'lastcup', '*wedding', 'stray', 'leak', 'paint', 'exam', 'kid']) if (!kinds[k]) bad.push(`no ${k} in ten years`);
  let twice = 0; for (const [, L] of lines) for (let i = 1; i < L.length; i++) if (L[i] - L[i - 1] < 40) twice++; if (twice > 8 * YEARS) bad.push(`${twice} lines came round again within forty days`); assert.deepEqual(bad.slice(0, 12), [], `${bad.length} odd things`);
});
