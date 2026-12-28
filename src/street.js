// Listen from the opposite pavement. The same walk drives the feet and the sound.
import { clamp, ramp, dice } from './kit.js';
import { along, segAt, stepLength } from './plan.js';
import { looks } from './looks.js';
import { SEATS } from './seats.js';

export function seatedInside(tracks, t) {
  let count = 0;
  for (const k of tracks) {
    const s = k.segs[segAt(k, t)];
    if (!k.staff && s.do === 'sit' && SEATS[s.seat] && !SEATS[s.seat].out) count++;
  }
  return count;
}

// At half a stride the front foot meets the paving. Use the distance
// along the path rather than a timer, even as someone turns a corner.
export function footfalls(tracks, from, until) {
  const events = [];
  if (until <= from || until - from > 600) return events;
  for (const k of tracks) {
    for (let i = segAt(k, from); i < k.segs.length; i++) {
      const s = k.segs[i];
      if (s.a > until) break;
      if (s.do !== 'walk' || s.b <= from || !(s.v > 0)) continue;
      const stride = 1000 * stepLength(looks(k.id, s.a).h, s.v) / s.v;
      const first = Math.max(0, Math.floor((from - s.a) / stride - .5) + 1);
      for (let n = first; ; n++) {
        const time = s.a + (n + .5) * stride;
        if (time > until || time >= s.b) break;
        if (time <= from) continue;
        const { x, z } = along(s, time);
        const level = ramp(14, 2, Math.abs(x)) * ramp(.1, .85, z) * ramp(5, 2, z);
        if (!level) continue;
        events.push({ time, pan: clamp(x / 15, -.75, .75), level,
          shoe: dice('shoe', k.id), touch: dice('step', k.id, s.a, n) });
      }
    }
  }
  return events.sort((a, b) => a.time - b.time);
}

// Give each lane its own position. Cars passing in opposite directions
// should cross in stereo without the sound jumping from one to the other.
export function laneAt(cars, t, dir) {
  let level = 0, pan = 0, weight = 0;
  for (const car of cars) {
    if (car.dir !== dir) continue;
    const x = ((t - car.a) * car.v / 1000 - 34) * dir;
    const distance = Math.abs(x);
    if (distance > 48) continue;
    const amount = ramp(48, 22, distance) / (1 + (distance / 9) ** 2);
    const size = car.kind === 'bus' ? 1.45 : car.kind === 'van' ? 1.15 : 1;
    level += amount;
    pan += amount * clamp(x / 22, -.77, .77);
    weight += amount * size;
  }
  return { level: Math.min(level, 1.25), pan: level ? pan / level : 0, body: Math.min(weight, 1.5) };
}
