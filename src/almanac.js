// The calendar, and the weather each year has up its sleeve. Every year is different, but always the same for the same town.
import { dice, ramp } from './kit.js';
export const DAY = 864e5, H = 36e5, MIN = 6e4, START = 5 * H;
export const dayOf = (t) => Math.floor((t - START) / DAY), dateOf = (n) => new Date(n * DAY).toISOString().slice(0, 10), num = (d) => Date.parse(d) / DAY, weekday = (n) => (((n + 4) % 7) + 7) % 7;
/** the day somebody first looked in. The shared towns all opened on the first one. A town of your own opens when you turn up */
export const FIRST = num('2026-12-27'); export let OPENING = FIRST; export const openOn = (n) => { OPENING = n; };
const years = new Map(); export const forget = () => years.clear();
const sat = (n) => n + ((6 - weekday(n)) + 7) % 7;
/** what one winter-to-winter year has in store */
export function year(y) {
  if (years.has(y)) return years.get(y); const a = num(`${y}-01-01`), r = (...k) => dice('year', y, ...k), at = (k, x, y2) => a + Math.floor(x + (y2 - x) * r(k)), Y = { snow: [], fog: [], cut: null, book: [] }, B = (from, to, w) => Y.book.push([from, to, w]), T = (n, h) => n * DAY + h * H;
  // snow, once or twice after New Year and sometimes before Christmas
  const snows = [at('s1', 12, 32)]; if (r('s2?') < .55) snows.push(at('s2', 38, 58)); if (r('s3?') < .4) snows.push(at('s3', 334, 346)); for (const n of snows) { const len = 2 + Math.floor(r('sl', n) * 3); Y.snow.push(n); B(T(n, 18 + 4 * r('sh', n)), T(n + 1, 9 + 4 * r('se', n)), { wet: .5 + .4 * r('sw', n), cloud: 1, cold: -3, fog: 0, wind: .3 }); B(T(n + 1, 14), T(n + 1 + len, 9), { cold: -2, cloud: .3, wet: 0, fog: 0 }); }
  if (r('white') < .4) { const n = a + 357; Y.snow.push(n); B(T(n, 15), T(n + 1, 7), { wet: .5, cloud: .95, cold: -2, fog: 0 }); B(T(n + 1, 8.5), T(n + 3, 6), { cold: -1.5, cloud: .3, wet: 0, fog: 0 }); }
  // one storm that takes the lights out
  { const n = r('st') < .6 ? at('sn', 280, 325) : at('sn', 52, 74); Y.cut = { n, a: T(n, 21 + r('sc')), b: T(n + 1, 5 + .6 * r('sd')) }; B(T(n, 15), T(n + 1, 5.5), { wet: 1, cloud: 1, wind: 1, fog: 0, cold: 8 }); B(Y.cut.a, Y.cut.b, { dark: 1 }); }
  { const n = at('heat', 178, 215); Y.heat = [n, n + 6 + Math.floor(5 * r('hl'))]; B(T(n, 6), T(Y.heat[1], 22), { cloud: .1, wet: 0, fog: 0, cold: 26 }); } B(T(a + 171, 18), T(a + 173, 6), { cloud: .2, wet: 0, fog: 0 }); Y.regatta = sat(a + 233); B(T(Y.regatta, 5), T(Y.regatta + 1, 2), { cloud: .25, wet: 0, fog: 0, wind: .6 });
  // thick fog, four or five nights
  for (let i = 0; i < 5; i++) { const n = at('f' + i, 40 + i * 58, 40 + i * 58 + 44); if ([...Y.snow, Y.cut.n, Y.regatta].some((s) => Math.abs(s - n) < 5) || (n > Y.heat[0] - 3 && n < Y.heat[1] + 3)) continue; Y.fog.push(n); B(T(n, 20.5 + 2 * r('fh', i)), T(n + 1, 5 + 2 * r('fe', i)), { fog: 1, cloud: .7, wet: 0, wind: 0 }); }
  B(T(num(`${y}-12-31`), 20), T(num(`${y}-12-31`), 27), { cloud: .12, wet: 0, fog: 0 }); if (y === 2026) B(T(FIRST, 17), T(FIRST + 1, 4.5), { wet: .42, cloud: .8, fog: 0, cold: 5 });
  years.set(y, Y); return Y;
}
export const yearOf = (n) => +dateOf(n).slice(0, 4);
/** everything booked that could touch this moment */
export function booked(t) { const y = new Date(t).getUTCFullYear(), m = new Date(t).getUTCMonth(); return m === 0 && t - Date.UTC(y, 0, 1) < 3 * DAY ? [...year(y - 1).book, ...year(y).book] : year(y).book; }
export const special = (n) => { const Y = year(yearOf(n)); return { snow: Y.snow.includes(n), fog: Y.fog.includes(n), cut: Y.cut.n === n ? Y.cut : null, heat: n >= Y.heat[0] && n < Y.heat[1], regatta: n === Y.regatta, bunting: n >= Y.regatta - 3 && n <= Y.regatta + 2 }; };
export const dark = (t) => { const n = dayOf(t); for (const k of [n, n - 1]) { const c = special(k).cut; if (c && t >= c.a && t < c.b) return true; } return false; };
const TERMS = [['01-05', '02-13'], ['02-22', '03-26'], ['04-12', '05-29'], ['06-07', '07-22'], ['09-02', '10-23'], ['11-01', '12-18']];
export const school = (n) => { const w = weekday(n), md = dateOf(n).slice(5); return w > 0 && w < 6 && TERMS.some(([a, b]) => md >= a && md < b); };
export const season = (n) => ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][+dateOf(n).slice(5, 7) - 1];
/** the ferry stays in on the night of the big storm and at Christmas */
export const ferry = (n) => { const md = dateOf(n).slice(5); return !special(n).cut && md !== '12-24' && md !== '12-25'; };
export { ramp };
