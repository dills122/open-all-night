import test from 'node:test'
import assert from 'node:assert/strict'
import { theTown } from '../src/town.js'
import { plan, forgetPlans } from '../src/plan.js'
import { DAY, H, MIN, num } from '../src/almanac.js'

function eelby() {
  theTown('Kittisea')
  return theTown('Eelby', '0-aaaaa')
}

test('the breakfast hybrid makes room for a walk-in and keeps the couple and first bookings', () => {
  const town = eelby()
  const n = town.opened + 873
  const day = town.day(n)
  const story = structuredClone(day)
  const p = plan(n)
  assert.deepEqual(day, story)
  assert.equal(p.missed, undefined)
  const couple = p.visits.find(v => v.label === 'Queenie & Norman')
  assert.equal(couple.sit, n * DAY + (couple.at + 55 / 60) * H)
  assert.deepEqual(couple.seats, ['w1a', 'w1b'])
  assert.ok(couple.served < couple.up)
  assert.ok(p.roll.some(r => r.label === couple.label))
  const usual = p.visits.find(v => v.label === 'Tilda & Sid')
  assert.deepEqual(usual.seats, ['w3a', 'w3b'])
  assert.equal(usual.sit, n * DAY + usual.at * H)
  const walkIns = p.visits.filter(v => v.who[0].startsWith('x'))
  assert.equal(walkIns.length, 83)
  const extra = walkIns.find(v => v.who[0] === `x${n}.11.0`)
  assert.deepEqual(extra.seats, ['s2'])
  assert.equal(extra.items, '2 eggs, 1 tea')
  assert.ok(extra.served < extra.up)
  forgetPlans()
  assert.deepEqual(plan(n), p)
  assert.deepEqual(town.day(n), story)
})

function crowded(date, changes = {}, edit = () => {}) {
  const n = num(date)
  const town = eelby()
  const day = town.day(n)
  // Six simultaneous pairs occupy every indoor pair for one hour.
  day.ghosts = []
  day.visits = Array.from({ length: 7 }, (_, i) => ({
    who: ['a' + i, 'b' + i], label: 'pair' + i, at: 7.25, len: 1,
    seats: ['w1a', 'w1b'], act: 'talk', items: '2 teas',
    ...(i === 6 ? changes : {})
  }))
  edit(day.visits)
  return plan(n)
}

test('the cutoff follows the café business date, including on a rewind', () => {
  const later = crowded('2027-01-01')
  assert.equal(later.missed, undefined)
  const pair = later.visits.find(v => v.label === 'pair6')
  assert.equal(pair.sit, num('2027-01-01') * DAY + 7.25 * H + 67 * MIN)
  assert.deepEqual(crowded('2026-12-31').missed, ['pair6'])
  assert.deepEqual(crowded('2027-01-01'), later)
})

test('breakfast retries leave appointments, ferries, parties and other hours alone', () => {
  for (const changes of [{ exact: 1 }, { ferry: 1 }, { party: 1 }, { at: 6.98 }]) {
    assert.deepEqual(crowded('2027-01-02', changes).missed, ['pair6'])
  }
})

test('a full second sitting can move breakfast earlier without displacing another visit', () => {
  const date = '2027-01-02', start = num(date) * DAY + 7.25 * H
  const longBrunch = visits => {
    for (const v of visits.slice(0, 6)) v.len = 2.2
  }
  const p = crowded(date, {}, longBrunch)
  assert.equal(p.missed, undefined)
  assert.equal(p.visits.find(v => v.label === 'pair6').up, start - 7 * MIN)
  const booked = crowded(date, {}, visits => {
    longBrunch(visits)
    visits.push({ ...visits[6], label: 'earlier', at: 6, len: .25, exact: 1 })
  })
  assert.deepEqual(booked.missed, ['pair6'])
  assert.equal(booked.visits.find(v => v.label === 'earlier').sit, num(date) * DAY + 6 * H)
})

test('promoting Walter never changes earlier walks, even after eviction and restore', () => {
  const town = eelby(), n = town.opened + 2987
  const earlier = structuredClone(plan(n))
  const eve = n + 417
  const yesterday = structuredClone(plan(eve))
  assert.ok(earlier.tracks.some(t => t.id === 'p92' && t.segs[0].v === .95))
  assert.equal(town.people.p92.age, 10)
  const firstShift = structuredClone(plan(eve + 1))
  assert.equal(town.people.p92.age, 18)
  const point = town.save()
  const check = (day, expected) => {
    forgetPlans()
    const actual = plan(day)
    assert.deepEqual(actual.tracks.filter(t => t.id === 'p92').map(t => t.segs[0].v),
      expected.tracks.filter(t => t.id === 'p92').map(t => t.segs[0].v))
    assert.deepEqual(actual, expected)
  }
  check(n, earlier)
  check(eve, yesterday)
  assert.equal(eelby().restore(point), true)
  check(eve, yesterday)
  check(eve + 1, firstShift)
  check(n, earlier)
})
