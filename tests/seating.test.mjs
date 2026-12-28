import test from 'node:test'
import assert from 'node:assert/strict'
import { dayOf, num, DAY, H, MIN, START } from '../src/almanac.js'
import { theTown } from '../src/town.js'
import { seatDay } from '../src/seating.js'

const pairs = () => Array.from({ length: 7 }, (_, i) => ({
  who: ['a' + i, 'b' + i], label: 'pair' + i, at: 7.25, len: 1, seats: ['w1a', 'w1b']
}))
const rush = n => Array.from({ length: 4 }, () => ({ at: n * DAY + 8.4 * H, len: H, k: 2 }))
const sitting = result => result.visits.find(v => v.label === 'pair6')
const count = result => result.seats.filter(Boolean).length

test('the three seating rules replay by business date on both sides of 5 a.m.', () => {
  theTown('Eelby', '0-aaaaa')
  const today = { visits: pairs(), ghosts: [] }
  const day = n => seatDay(n, today, rush(n), false)
  const cutoff = num('2027-02-01') * DAY + START
  const after = day(dayOf(cutoff))
  assert.equal(count(after), 4)
  assert.deepEqual(after.missed, [])
  assert.deepEqual(sitting(after).seats, ['s1', 's2'])
  assert.equal(after.free('s2', cutoff + 3.5 * H, cutoff + 4 * H), false)
  const january = day(dayOf(cutoff - 1))
  assert.equal(count(january), 3)
  assert.deepEqual(january.missed, [])
  assert.deepEqual(sitting(january).seats, ['w1a', 'w1b'])
  assert.equal(sitting(after).sit - sitting(january).sit, DAY)
  const december = day(num('2026-12-31'))
  assert.deepEqual(december.missed, ['pair6'])
  assert.equal(count(december), 4)
  assert.deepEqual(day(dayOf(cutoff)).seats, after.seats)
  assert.deepEqual(day(dayOf(cutoff - 1)).visits, january.visits)
})

test('an infeasible extra party leaves the second sitting and appointments intact', () => {
  theTown('Eelby', '0-aaaaa')
  const n = num('2027-02-01'), visits = pairs()
  visits.push({ ...visits[6], at: 6.25, len: .5, exact: true, label: 'meeting' })
  for (const i of [1, 3]) {
    visits.push({ who: ['c' + i, 'd' + i], at: 8.4, len: 2, exact: true,
      label: 'reserved', seats: ['s' + i, 's' + (i + 1)] })
  }
  const result = seatDay(n, { visits, ghosts: [] }, rush(n), false)
  assert.equal(count(result), 3)
  assert.deepEqual(result.missed, [])
  assert.deepEqual(sitting(result).seats, ['w1a', 'w1b'])
  assert.equal(sitting(result).sit, n * DAY + 7.25 * H + 67 * MIN)
  assert.equal(result.visits.find(v => v.label === 'meeting').sit, n * DAY + 6.25 * H)
})

test('generated breakfast queues retain current visits, recover only displaced arrivals and leave lunch alone', () => {
  theTown('Kittisea')
  let seed = 8173, gains = 0, unchanged = 0
  const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32)
  for (let i = 0; i < 240; i++) {
    const n = num('2027-02-01') + i, visits = pairs()
    const arrivals = Array.from({ length: 5 + Math.floor(random() * 50) }, () => ({
      at: n * DAY + (5 + random() * 8) * H, len: (10 + random() * 36) * MIN, k: random() < .5 ? 1 : 2
    })).sort((a, b) => a.at - b.at)
    const run = requests => seatDay(n, { visits: requests, ghosts: [] }, arrivals, false)
    const first = visits.slice(0, 6)
    // Holding the seventh pair's usual 08:22 table reproduces the pre-hybrid queue on the same seed.
    const standard = run([...first, { ...visits[6], at: 7.25 + 67 / 60, exact: true }])
    const original = run(first)
    const result = run(visits)
    assert.deepEqual(result.missed, [])
    assert.deepEqual(result.visits.slice(0, 6), standard.visits.slice(0, 6))
    assert.deepEqual(run(visits).seats, result.seats)
    const delta = (sitting(result).sit - n * DAY - 7.25 * H) / MIN
    assert.ok(delta >= -90 && delta <= 120)
    const bookings = []
    function check(seats, from, until) {
      for (const seat of seats) {
        assert.ok(bookings.every(b => b.seat !== seat || b.until <= from || b.from >= until))
        bookings.push({ seat, from, until })
      }
    }
    for (const v of result.visits) check(v.seats, v.sit - 3 * MIN, v.up + 4 * MIN)
    for (const [index, r] of arrivals.entries()) {
      const place = result.seats[index]
      if (standard.seats[index]) assert.ok(place)
      else if (place) assert.ok(original.seats[index])
      if (r.at >= n * DAY + 11 * H) assert.deepEqual(place, standard.seats[index])
      if (place) {
        assert.equal(place.length, r.k)
        check(place, r.at - 3 * MIN, r.at + r.len + 4 * MIN)
      }
    }
    if (count(result) > count(standard)) gains++
    else {
      unchanged++
      assert.deepEqual(result.seats, standard.seats)
      assert.deepEqual(sitting(result).seats, sitting(standard).seats)
      assert.equal(sitting(result).sit, sitting(standard).sit)
    }
  }
  assert.ok(gains > 0 && unchanged > 0)
})
