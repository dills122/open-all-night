// Things that are there today and weren't always: some because it's December, and some because of what's happened.
import { clamp, ramp } from './kit.js';
import { DAY, H, MIN, dayOf, dateOf, num, special, dark, year, yearOf, OPENING } from './almanac.js';
import { theTown } from './town.js';
export function props(t) {
  const n = dayOf(t), d = dateOf(n), h = (t - n * DAY) / H, md = d.slice(5), y = yearOf(n), x = t / DAY, town = theTown(), today = town.day(n), F = today.flag, P = { ...F, dark: dark(t) }, D = (s) => num(`${y}-${s}`);
  const wet = F.painted < 4; P.to = F.color; P.was = F.old; P.front = wet ? (F.painted + clamp((h - 9) / 7)) / 4 : 1; P.ladder = F.ladder === n && h > 8.8 && h < 17; P.neon = F.neon >= 0 ? [F.neon] : [];
  const s = [n - 1, n - 2, n - 3, n - 4, n - 5].find((k) => special(k).snow); P.snowman = s == null ? 0 : n === s + 1 ? clamp((h - 10) / 1.5) : 1 - ramp(s + 2.5, s + 6, x) * .85;
  P.awning = md >= '05-24' && md < '09-20' && h > 9 && h < 21; P.tables = md >= '06-01' && md < '09-13'; P.bunting = special(n).bunting; P.fairy = md >= '12-01' || md < '01-07'; P.tree = md >= '12-06' || md < '01-07'; P.pumpkin = md >= '10-25' && md < '11-04'; P.flower = md === '02-14'; P.catNew = F.cat && !town.day(n - 1)?.flag.cat;
  const club = today.regulars ? (n - OPENING + 430) % 330 / 330 : 0; P.knit = club; P.age = (n - OPENING) / 365;
  const mid = Date.parse(`${y + 1}-01-01T00:00Z`); P.fire = md === '12-31' ? ramp(mid - 5e3, mid + 8e3, t) * (1 - ramp(mid + 9 * MIN, mid + 11 * MIN, t)) : 0; P.moves = Math.max(0, (n - num('2026-12-28')) * 2 + (h >= 5.6 ? 1 : 0) + (h >= 12.55 ? 1 : 0)); P.reserved = F.reserved === n && h < 11;
  P.turn = md > '09-15' ? ramp(D('09-20'), D('10-28'), x) : 0; P.full = md < '09-15' ? ramp(D('04-08'), D('05-22'), x) : 1 - ramp(D('10-12'), D('11-20'), x); return P;
}
export { year };
