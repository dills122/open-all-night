// Real sun, real moon, real tide, invented weather. All of it depends only on the time.
import { clamp, mix, ramp, dice, drift } from './kit.js';
import { DAY, booked } from './almanac.js';
export const LAT = 55.6, LON = -1.6, FACING = 262; // where the café is, and which way you're looking
const R = Math.PI / 180, sin = (d) => Math.sin(d * R), cos = (d) => Math.cos(d * R), wrap = (d) => ((d % 360) + 360) % 360;
const place = (ra, dec, d) => { const H = wrap(280.46061837 + 360.98564736629 * d + LON - ra), alt = Math.asin(sin(LAT) * sin(dec) + cos(LAT) * cos(dec) * cos(H)) / R, az = wrap(Math.atan2(-cos(dec) * sin(H), sin(dec) * cos(LAT) - cos(dec) * cos(H) * sin(LAT)) / R); return { alt, az, H }; };
const eq = (lon, lat, d) => { const e = 23.439 - 4e-7 * d; return [Math.atan2(sin(lon) * cos(e) - Math.tan(lat * R) * sin(e), cos(lon)) / R, Math.asin(sin(lat) * cos(e) + cos(lat) * sin(e) * sin(lon)) / R]; };
const since = (t) => t / DAY - 10957.5, sunLon = (d) => { const g = 357.529 + .98560028 * d; return 280.459 + .98564736 * d + 1.915 * sin(g) + .02 * sin(2 * g); };
export function sun(t) { const d = since(t); return place(...eq(sunLon(d), 0, d), d); }
export function moon(t) { const d = since(t), L = 218.316 + 13.176396 * d, m = 134.963 + 13.064993 * d, F = 93.272 + 13.22935 * d, s = sunLon(d), D = L - s, lon = L + 6.289 * sin(m) - 1.274 * sin(m - 2 * D) + .658 * sin(2 * D), p = place(...eq(lon, 5.128 * sin(F), d), d), e = wrap(lon - s); return { ...p, age: e / 360, lit: (1 - Math.cos(e * R)) / 2 }; }
/** -1 low to 1 high */
export function tide(t) { const d = since(t), H = moon(t).H, e = wrap(218.316 + 13.176396 * d - sunLon(d)); return Math.cos((2 * H - 60) * R) * (.75 + .25 * Math.cos(2 * e * R)); }
/** 0 in the dead of winter, 1 at midsummer */
export const warmth = (t) => { const y = new Date(t).getUTCFullYear(), n = (t - Date.UTC(y, 0, 1)) / DAY; return .5 - .5 * Math.cos((n - 22) / 365.25 * 2 * Math.PI); };
export const degrees = (t) => mix(3, 17, warmth(t)) + 4 * drift(t / DAY / 3.1, 'temp') + 2.5 * Math.sin((t / DAY - .375) * 2 * Math.PI);
const soft = (t, a, b, edge = 27e5) => ramp(a - edge, a, t) * (1 - ramp(b, b + edge, t));
export function weather(t) {
  const d = t / DAY; let cloud = clamp(.5 + .75 * drift(d * 1.35, 'cloud') + .3 * drift(d * 5.1, 'cloud2')), wet = clamp((drift(d * 2.3, 'rain') * .7 + drift(d * 9.7, 'rain2') * .45 + cloud - .95) * 2.4), fog = clamp((drift(d * 1.9, 'fog') - .52) * 3) * (1 - wet), wind = clamp(.35 + .4 * drift(d * 2.9, 'wind') + wet * .25), cold = degrees(t), dark = 0;
  for (const [a, b, w] of booked(t)) { const k = soft(t, a, b); if (!k) continue; if (w.cloud != null) cloud = mix(cloud, w.cloud, k); if (w.wet != null) wet = mix(wet, w.wet, k); if (w.fog != null) fog = mix(fog, w.fog, k); if (w.wind != null) wind = mix(wind, w.wind, k); if (w.cold != null) cold = mix(cold, w.cold, k); if (w.dark) dark = Math.max(dark, t >= a && t < b ? 1 : 0); }
  if (wet > .05) cloud = Math.max(cloud, .55 + wet * .45); const snow = wet * (1 - ramp(.2, 1.4, cold)); return { cloud, rain: wet - snow, snow, fog, wind, cold, dark };
}
/** what the ground remembers: how wet it is and how much snow has settled. Looks back four and a half days. */
export function ground(t) { let wet = 0, snow = 0; const step = 36e5, t0 = Math.floor(t / step) * step; for (let i = 108; i >= 0; i--) { const s = t0 - i * step, w = weather(s), sunny = clamp(sun(s).alt / 30) * (1 - w.cloud); wet = clamp(wet + w.rain * 1.6 - (.048 + sunny * .24 + w.wind * .048) * (1 - w.rain)); snow = clamp(snow + w.snow * .3 - ramp(1, 5, w.cold) * .06 - w.rain * .4 - sunny * .02); if (snow > .1) wet = Math.max(wet, .25 * ramp(0, 3, w.cold)); } return { wet, snow }; }
/** where the light comes from, in the picture's own directions: x right, y up, z towards you */
export const towards = ({ alt, az }) => { const a = az - FACING; return [cos(alt) * sin(a), sin(alt), -cos(alt) * cos(a)]; };
