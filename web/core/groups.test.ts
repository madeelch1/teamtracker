import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byDay, byRider, dayTitle, inPeriod, partOfDay } from './groups.ts'

const PK = 'Asia/Karachi'
const at = (text: string) => Date.parse(`${text}+05:00`)
const NOW = at('2026-12-20T15:00:00')
const ride = (riderId: string, start: string, live = false) =>
  ({ id: `${riderId}${start}`, riderId, startedAt: at(start), endedAt: live ? null : at(start) + 3_600_000 })

test('a ride belongs to the day it began, in the viewer\'s time zone', () => {
  const late = ride('a', '2026-12-19T23:50:00')
  assert.equal(inPeriod(late, 'yesterday', NOW, PK), true)
  assert.equal(inPeriod(late, 'today', NOW, PK), false)
  assert.equal(inPeriod(ride('a', '2026-12-20T00:10:00'), 'today', NOW, PK), true)
  assert.equal(inPeriod(ride('a', '2026-12-20T02:00:00'), 'yesterday', NOW, 'America/New_York'), true)
})

test('7 days is today and the six before it, and all is everything', () => {
  assert.equal(inPeriod(ride('a', '2026-12-14T08:00:00'), 'week', NOW, PK), true)
  assert.equal(inPeriod(ride('a', '2026-12-13T23:00:00'), 'week', NOW, PK), false)
  assert.equal(inPeriod(ride('a', '2025-01-01T08:00:00'), 'all', NOW, PK), true)
})

test('each rider is listed once: on duty first, then the most recent', () => {
  const g = byRider([ride('a', '2026-12-20T08:00:00'), ride('b', '2026-12-18T08:00:00', true), ride('c', '2026-12-20T09:00:00'), ride('a', '2026-12-19T08:00:00')])
  assert.deepEqual(g.map((x) => [x.key, x.rides.length]), [['b', 1], ['c', 1], ['a', 2]])
  assert.ok(g[2].rides[0].startedAt > g[2].rides[1].startedAt, 'newest ride first')
})

test('days are listed newest first', () => {
  const g = byDay([ride('a', '2026-12-18T08:00:00'), ride('b', '2026-12-20T08:00:00'), ride('c', '2026-12-18T20:00:00')], PK)
  assert.deepEqual(g.map((x) => [x.key, x.rides.length]), [['2026-12-20', 1], ['2026-12-18', 2]])
})

test('morning, afternoon and evening', () => {
  const part = (time: string) => partOfDay(at(`2026-12-20T${time}:00`), PK)
  assert.deepEqual(['00:00', '11:59', '12:00', '16:59', '17:00', '23:59'].map(part), ['Morning', 'Morning', 'Afternoon', 'Afternoon', 'Evening', 'Evening'])
})

test('day titles', () => {
  assert.equal(dayTitle('2026-12-20', NOW, PK), 'Today, 20 Dec')
  assert.equal(dayTitle('2026-12-19', NOW, PK), 'Yesterday, 19 Dec')
  assert.equal(dayTitle('2026-12-16', NOW, PK), 'Wed 16 Dec')
  assert.equal(dayTitle('2025-12-16', NOW, PK), 'Tue 16 Dec 2025')
})
