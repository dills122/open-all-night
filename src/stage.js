// One moment of the café, complete. Give it a time and it puts everything where it should be. It never remembers anything.
import * as T from 'three';
import { makePlace } from './place.js';
import { U, setHour } from './light.js';
import { Bag } from './kitbag.js';
import { weather, ground, tide } from './heavens.js';
import { props } from './props.js';
import { now } from './plan.js';
import { dayOf, special, DAY, H } from './almanac.js';
import { body, draw } from './folk.js';
import { cups, sheet, theCat, shopfront, inside, traffic, gulls, fireworks, harbor } from './things.js';
import { clamp, ramp, mix, dice, drift } from './kit.js';
import { theTown } from './town.js';
import { makeWay, tablesOut } from './room.js';
export const PAINT = { green: '#0f3a29', yellow: '#d98a1f', blue: '#1f4f78', red: '#962b1d', pink: '#d47a86' };
export class Stage {
  constructor() { this.place = makePlace(); this.bag = new Bag(this.place.scene); this.steam = []; this.head = { x: 0, y: 0, z: 0, w: 0 }; this.glows = []; this.lamp = false; this.slow = null; }
  /** somebody's moved to another town */
  reset() { this.slow = this.chalked = this.leafDay = null; }
  /** t: milliseconds. o: pretend the weather's different, for looking at things */
  at(t, o = {}) {
    const { place, bag: B, steam } = this, w = { ...weather(t), ...o }, minute = Math.floor(t / 6e4); if (this.slow !== minute || o.wet != null) { this.slow = minute; this.g = { ...ground(t), ...o }; this.W = props(t); }
    const W = this.W, g = this.g, { s } = setHour(t, w), night = U.uNight.value, n = dayOf(t), sec = t / 1000 % 86400, N = now(t), P = N.plan; W.fire = props(t).fire; w.night = night; w.wet = g.wet; steam.length = 0; B.empty();
    U.uWet.value = g.wet; U.uSnow.value = g.snow; U.uTide.value = tide(t); U.uCandle.value = W.dark ? 1 : 0; const power = W.dark ? .3 : 1; U.uRoom.value = power * mix(.62, 1, night); U.uSpill.value = power * mix(.12, 1, night); const pend = [.62, .62, .62, .5, .85, .85]; U.uPend.value.forEach((p, i) => { p.w = pend[i] * (W.dark ? .5 + .05 * drift(sec * 2, i) : mix(.75, 1, night)); });
    U.uFrontA.value.set(PAINT[W.was]); U.uFrontB.value.set(PAINT[W.to]); U.uFront.value = W.front; place.bulbs.forEach((b) => { b.material.uniforms.uAux.value.y = W.dark ? 0 : 3.2; }); place.lightsOn(W.dark ? 0 : ramp(4, -2, s.alt)); place.neon.forEach((m, i) => { if (m) m.material.uniforms.uAux.value.y = W.dark || W.neon.includes(i) ? .02 : mix(1.3, 2.4, night); });
    const d = new Date(t), h = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600; place.hands[0].rotation.z = -h / 12 * Math.PI * 2; place.hands[1].rotation.z = -h * Math.PI * 2; if (this.leafDay !== n) { this.leafDay = n; place.setLeaves(W.full, W.turn); }
    // who's still up: Nell's flat is over the shop, and everyone else keeps their own hours
    for (let i = 0; i < 24; i++) { const q = (h + 24 - 12) % 24, bed = 10 + dice('bed', i, n) * 3, up = 17.6 + dice('up', i, n) * 1.6, nell = i > 0 && i < 7, on = nell ? (q > 4.5 && q < 9.8 && (i < 3 || i === 5)) || (q > 20.05 && q < 21 && i === 2) : i === 18 || i === 19 ? P.ferry.some(([a, b]) => t > a - 1.5 * H && t < b + .3 * H) : (q > 4 + dice('ho', i, n) * 3 && q < bed && dice('in', i, n) < .75) || (q > up && q < 21.5) || dice('owl', i, n) < .05; U.uLit.value[i] = on && !W.dark ? ramp(.25, .55, night) : 0; }
    // the board is yesterday's until Nell has done today's
    const day = t < P.boardAt ? theTown().day(n - 1).board : P.board; if (this.chalked !== day) { this.chalked = day; place.setBoard([day.soup, day.line]); }
    // people
    const env = { rain: w.rain, cold: w.cold, night, awning: W.awning, knit: W.knit, blanket: true, lamp: this.lamp, grand: W.fire > 0 ? ramp(60, 63, sec) * (1 - ramp(74, 77, sec)) * 1 : 0 }; let open = 0, back = 0; const L = []; for (const k of N.tracks) { const b = body(k, t, env); if (b.x < -15 || b.x > 15.5) continue; L.push(b); if (b.z < -5.6 && b.x > 5.2) back = Math.max(back, ramp(1.25, .5, Math.hypot(b.x - 6.4, (b.z + 7) * .9))); const near = Math.max(0, 1 - Math.abs(b.z) / 1.25) * (Math.abs(b.x - 6.04) < .75 ? 1 : 0); open = Math.max(open, ramp(.02, .45, near)); }
    makeWay(L, t, tablesOut(t)); for (const b of L) { draw(B, b, t, env); if (b.hold.sheet) sheet(B, b, W.pages); } this.bodies = L; /* somebody always holds the door for her */ const puss = this.cat = theCat(B, W, t, P); if (puss?.moving) open = Math.max(open, .34 * ramp(.5, .22, Math.abs(puss.z)) * ramp(.6, .3, Math.abs(puss.x - 5.42))); place.door.rotation.y = -1.45 * open; place.back.rotation.y = -1.5 * back; this.door = open;
    cups(B, N.cups, t, L, steam); shopfront(B, W, t, w, P); inside(B, W, t, w, steam); traffic(B, P.cars, t, night, this.head); U.uHead.value.set(this.head.x, this.head.y, this.head.z, this.head.w); gulls(B, t, w, night); this.glows.length = 0; fireworks(B, t, W.fire, this.glows); this.beam = harbor(place, t, P.ferry, night, U, W); let flash = 0; for (const [, , , gl, c] of this.glows) flash = Math.max(flash, gl); if (flash > .01) { const c = new T.Color(this.glows[0][4]); U.uUp.value.lerp(c, .05 * Math.min(1, flash / 3)); }
    const on = W.dark ? 0 : ramp(4, -2, s.alt), F = place.ferry; this.halos = [[-5.05, 4.58, 2.55, 2.3, [1, .8, .5], .55 * on], [-13, 4.58, 2.4, 2.3, [1, .8, .5], .55 * on], [14.2, 4.58, 2.4, 2.3, [1, .8, .5], .55 * on], [-30, 4.58, -28.5, 2.6, [1, .8, .5], .5 * on], [-16.5, 4.58, -28.5, 2.6, [1, .8, .5], .5 * on], [1.7, 3.6, .3, 4.2, [1, .36, .2], .22 * on], [1.6, 1.9, .3, 6.5, [1, .72, .38], .26 * night], [-134, 18.3, -234, 16, [1, .95, .8], this.beam * night * 1.6]]; const seated = L.filter((b) => b.z < 0).length; place.glass[0].material.uniforms.uMist.value = clamp(ramp(9, 0, w.cold) * (.25 + seated * .045) + (w.rain + g.wet * .3) * .2, 0, .5); B.full(); this.night = night; this.weather = w; this.moment = N; return this;
  }
}
export { DAY, special };
