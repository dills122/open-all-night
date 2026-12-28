// Whose town is it? The first time you look in, one gets made for you: a name, and a seed that nobody else has.
import { FIRST } from './almanac.js';
import { Town } from './town.js';
const A = 'Salt Merrow Fen Whin Gull Storm Pen Cod Brin Eel Sand Wren Marl Tarn Lamp Hollow Cockle Kelp Harl Skerry Tidd Mussel Plover Thrift'.split(' '), B = 'wick mouth haven ness by sea combe quay ford holm stead gate'.split(' ');
/** the day it opened, a dash, and five letters of luck */
export const SEED = /^[0-9a-z]{1,3}-[0-9a-z]{5}$/;
/** make a town that opens on day n. It tries a few and keeps the one with the most going on in its first two weeks */
export function found(n, { tries = 6, ms = 320, luck = Math.random } = {}) {
  const of = (a) => a[Math.floor(luck() * a.length)], day = Math.min(46655, Math.max(0, n - FIRST)).toString(36), t0 = performance.now(); let best = null;
  for (let i = 0; i < tries && (!best || performance.now() - t0 < ms); i++) {
    let a, b; do { a = of(A); b = of(B); } while (a.at(-1) === b[0]); const name = a + b, seed = `${day}-${Array.from({ length: 5 }, () => Math.floor(luck() * 36).toString(36)).join('')}`, T = new Town(name, seed); T.day(T.opened + 14);
    const life = new Set(T.log.filter((e) => e.n >= T.opened).map((e) => e.k)).size; if (!best || life > best.life) best = { name, seed, life };
  }
  return { name: best.name, seed: best.seed };
}
