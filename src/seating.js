import { DAY, H, MIN, dateOf } from './almanac.js';
import { weather } from './heavens.js';
import { pick } from './kit.js';

// Both changes follow the café day, including on deep rewinds and shared links.
const SECOND_SITTING = '2027-01-01';
const SHARED_BREAKFAST = '2027-02-01';
const PAIRS = [['w1a', 'w1b'], ['w2a', 'w2b'], ['w3a', 'w3b'], ['b1', 'b2'], ['s1', 's2'], ['s3', 's4']];
const ONES = ['s1', 's4', 'w3b', 'w1b', 's2', 's3', 'b2', 'w2a', 'w3a', 'w2b', 'w1a', 'b1'].map(s => [s]);

// The edges of reservations give the possible openings, including the 3/4 minute buffers.
function breakfastOffsets(busy, arrival, departure, anchor) {
  const minutes = new Set([28, -13]);
  for (const bookings of Object.values(busy)) for (const [start, end] of bookings) {
    const delay = Math.ceil((end + 3 * MIN - arrival) / MIN);
    const early = Math.floor((start - 4 * MIN - departure) / MIN);
    if (delay > 27 && delay <= 120) minutes.add(delay);
    if (early < -12 && early >= -90) minutes.add(early);
    // With a promised time, either edge can be closer, on either side of the rush.
    if (anchor !== undefined) {
      if (delay < -12 && delay >= -90) minutes.add(delay);
      if (early > 27 && early <= 120) minutes.add(early);
    }
  }
  if (anchor === undefined) {
    // The original second sitting always tries later times first.
    const later = [...minutes].filter(m => m > 0).sort((a, b) => a - b);
    const earlier = [...minutes].filter(m => m < 0).sort((a, b) => b - a);
    return later.concat(earlier).map(m => m / 60);
  }
  // When rearranging breakfast, try to keep the time we already promised.
  const promised = Math.round((anchor - arrival) / MIN);
  minutes.add(promised);
  return [...minutes].sort((a, b) => Math.abs(a - promised) - Math.abs(b - promised) ||
    Math.abs(a) - Math.abs(b) || a - b).map(m => m / 60);
}

// Trials only append reservations. Copy the lists so a failed layout can't change a committed one.
function room(n, visits = [], busy = {}) {
  const T = h => n * DAY + h * H;
  const free = (s, a, b) => !(busy[s] ?? []).some(([x, y]) => a < y && b > x);
  const hold = (s, a, b) => (busy[s] ??= []).push([a, b]);
  function copy() {
    const bookings = {};
    for (const s in busy) bookings[s] = busy[s].slice();
    return room(n, visits.slice(), bookings);
  }

  function seat(v, offsets, retry = false) {
    const fallback = v.who.length === 2 ? PAIRS : v.who.length === 1 ? ONES : [];
    const tries = [v.seats, ...(v.alt ?? []), ...fallback];
    const assigned = Math.max(v.who.length, v.two ? 2 : 1);
    for (const offset of offsets) {
      const sit = T(v.at + offset), up = T(Math.min(v.at + offset + v.len, 28.6));
      if (sit < T(5.2)) continue;
      if (retry && visits.some(other => other.sit < up + 24 * MIN && other.up > sit - 24 * MIN &&
        other.who.some(id => v.who.includes(id)))) continue;
      const seats = tries.find(q => q.length >= (retry ? assigned : v.who.length) &&
        q.every(s => free(s, sit - 3 * MIN, up + 4 * MIN)));
      if (!seats) continue;
      seats.forEach(s => hold(s, sit - 3 * MIN, up + 4 * MIN));
      const e = v.ferry ? 'H' : pick(['L', 'R'], 'home', v.who[0]);
      visits.push({ ...v, seats: seats.slice(0, assigned), sit, up, from: e, to: e, bag: v.ferry });
      return true;
    }
    return false;
  }
  function retry(v, anchor) {
    return seat(v, breakfastOffsets(busy, T(v.at), T(v.at + v.len), anchor), true);
  }

  // Keep the original choice order, weights and request number, even in a different layout.
  function choose({ at, len, k, index, outside }) {
    const open = s => free(s, at - 3 * MIN, at + len + 4 * MIN);
    if (k === 2) {
      const pairs = [['w2a', 'w2b'], ['w3a', 'w3b'], ['w1a', 'w1b'], ['b1', 'b2']];
      if (outside) pairs.push(['o1a', 'o1b'], ['o2a', 'o2b'], ['o1a', 'o1b']);
      const choices = pairs.filter(pair => pair.every(open));
      return choices.length ? pick(choices, 'sp', n, index) : null;
    }
    const singles = ['s1', 's2', 's3', 's4', 's1', 's4', 'w2a', 'w3b', 'w1b', 'b2'];
    if (outside) singles.push('o1b', 'o2a', 'o2b');
    const choices = singles.filter(open);
    return choices.length ? [pick(choices, 'so', n, index)] : null;
  }
  function book(r, seats = choose(r)) {
    if (seats) for (const s of seats) hold(s, r.at - 3 * MIN, r.at + r.len + 4 * MIN);
    return seats;
  }
  return { visits, copy, seat, retry, book, hold, free };
}

function shareBreakfast(first, requests, retries, baseline) {
  const morning = requests.filter(r => r.hour < 11);
  const seated = r => baseline.seats[r.index];
  // Replay just the walk-ins before retries to identify displaced arrivals.
  const original = first.copy(), eligible = [], extras = [];
  for (const r of morning) {
    const hadSeat = original.book(r);
    if (hadSeat || seated(r)) eligible.push(r);
    if (hadSeat && !seated(r)) extras.push(r);
  }
  if (!extras.length) return baseline;

  // Lunch can overlap a long breakfast. Keep every later booking exactly where it was.
  for (const r of requests) if (r.hour >= 11 && seated(r)) first.book(r, seated(r));
  const current = morning.filter(seated);
  const pairsFirst = (a, b) => b.k - a.k || a.index - b.index;
  const fixed = current.concat(extras);
  const layouts = [fixed, eligible, eligible.slice().sort(pairsFirst),
    current.slice().sort(pairsFirst).concat(extras), eligible.slice().reverse()];
  const orders = [retries];
  const longest = retries.slice().sort((a, b) => b.request.len - a.request.len);
  if (longest.some((v, i) => v !== retries[i])) orders.push(longest);
  if (retries.length > 1) orders.push(retries.slice().reverse());

  // Start with all displaced parties. Only accept a gain that keeps every existing visit.
  let best = baseline, gained = 0, diners = 0;
  for (let limit = extras.length; limit > gained; limit--) {
    nextLayout: for (const layout of layouts) {
      const trial = first.copy(), seats = baseline.seats.slice();
      let tried = 0, added = 0, people = 0;
      for (const r of layout) {
        const keep = seated(r);
        if (!keep && ++tried > limit) continue;
        const place = trial.book(r, layout === fixed && keep ? keep : undefined);
        if (!place && keep) continue nextLayout;
        seats[r.index] = place;
        if (place && !keep) { added++; people += r.k; }
      }
      if (added < gained || (added === gained && people <= diners)) continue;
      for (const order of orders) {
        const attempt = trial.copy();
        if (!order.every(v => attempt.retry(v.request, v.sit))) continue;
        best = { ...baseline, visits: attempt.visits, free: attempt.free, seats };
        gained = added;
        diners = people;
        if (gained === limit) return best;
        break;
      }
    }
  }
  return best;
}

export function seatDay(n, today, arrivals, tables) {
  const date = dateOf(n), first = room(n);
  if (today.ghosts.length) {
    for (const seat of PAIRS[0]) first.hold(seat, n * DAY + 5 * H, n * DAY + 11 * H);
  }
  const waiting = [];
  for (const v of today.visits) {
    if (!first.seat(v, v.exact ? [0, .06] : [0, .2, -.2, .45])) waiting.push(v);
  }
  const share = date >= SHARED_BREAKFAST && waiting.length > 0;
  const standard = share ? first.copy() : first;
  const retries = [], missed = [];
  for (const v of waiting) {
    if (date >= SECOND_SITTING && v.at >= 7 && v.at < 8 && !v.exact && !v.ferry && !v.party &&
        v.who.length <= 2 && standard.retry(v)) {
      retries.push({ request: v, sit: standard.visits.at(-1).sit });
    } else missed.push(v.label);
  }
  const requests = arrivals.map(({ at, len, k }, index) => {
    const hour = (at - n * DAY) / H;
    const outside = tables && hour > 9 && hour < 20.5 && weather(at).rain < .1;
    return { at, len, k, index, hour, outside };
  });
  const baseline = { visits: standard.visits, free: standard.free, seats: requests.map(r => standard.book(r)), missed };
  return share && retries.length ? shareBreakfast(first, requests, retries, baseline) : baseline;
}
