import { test } from 'node:test'
import assert from 'node:assert/strict'
import { duration, kilometres, miles, clock, hours, today, statusNote, stopWords, minuteOfDay, brakeWords } from './format.ts'

const PK = 'Asia/Karachi'
const NOW = Date.parse('2026-12-20T12:52:00Z') // 17:52 in Pakistan

test('durations', () => {
  assert.equal(duration(38 * 60_000), '38 min')
  assert.equal(duration(72 * 60_000), '1 h 12 min')
  assert.equal(duration(120 * 60_000), '2 h')
  assert.equal(duration(20_000), 'under 1 min')
  assert.equal(duration(0), '0 min')
})

test('distance in km and miles', () => {
  assert.equal(kilometres(86_400), '86.4 km')
  assert.equal(miles(86_400), '53.7 miles')
})

test('times and dates follow the viewer\'s time zone', () => {
  assert.equal(clock(NOW, PK), '5:52 PM')
  assert.equal(clock(NOW, 'America/New_York'), '7:52 AM')
  const late = Date.parse('2026-12-20T20:00:00Z')
  assert.equal(today(late, PK), '2026-12-21')
  assert.equal(today(late, 'America/New_York'), '2026-12-20')
})

test('status note tells the owner how old the position is', () => {
  const r = { lastSeenAt: NOW - 12_000, dutyEndedAt: null }
  assert.equal(statusNote({ ...r, status: 'on_duty' }, NOW, PK), 'Updated 12 seconds ago')
  assert.equal(statusNote({ ...r, status: 'on_duty', lastSeenAt: NOW - 1000 }, NOW, PK), 'Updated 1 second ago')
  assert.equal(statusNote({ ...r, status: 'no_signal', lastSeenAt: NOW - 31 * 60_000 }, NOW, PK), 'Last seen 5:21 PM, 31 min ago')
  assert.equal(statusNote({ ...r, status: 'no_signal', lastSeenAt: null }, NOW, PK), 'Waiting for the first position')
  assert.equal(statusNote({ ...r, status: 'off_duty', dutyEndedAt: NOW - 7 * 60_000 }, NOW, PK), 'Duty ended at 5:45 PM')
  assert.equal(statusNote({ ...r, status: 'off_duty', dutyEndedAt: NOW - 24 * 3_600_000 }, NOW, PK), 'Last duty ended 19 Dec, 5:52 PM')
  assert.equal(statusNote({ status: 'off_duty', lastSeenAt: null, dutyEndedAt: null }, NOW, PK), 'No duty yet')
})

test('a last seen time from another day includes the date', () => {
  assert.equal(
    statusNote({ status: 'no_signal', lastSeenAt: NOW - 24 * 3_600_000, dutyEndedAt: null }, NOW, PK),
    'Last seen 19 Dec, 5:52 PM',
  )
})

test('hours and minutes as on a clock', () => {
  assert.equal(hours(0), '0:00')
  assert.equal(hours(3 * 3_600_000 + 42 * 60_000), '3:42')
  assert.equal(hours(39.5 * 3_600_000), '39:30')
})

test('a break says since when', () => {
  assert.equal(statusNote({ status: 'on_break', lastSeenAt: NOW, dutyEndedAt: null, since: NOW - 12 * 60_000 }, NOW, PK), 'On a break since 5:40 PM')
})

test('midnight and noon in AM and PM', () => {
  assert.equal(clock(Date.parse('2026-12-20T19:05:00Z'), PK), '12:05 AM')
  assert.equal(clock(Date.parse('2026-12-20T07:00:00Z'), PK), '12:00 PM')
})

test('a stop says what is known about it, and never more', () => {
  const stop = { start: NOW, end: NOW + 19 * 60_000 }
  assert.equal(stopWords(stop), 'Here 19 min')
  assert.equal(stopWords({ ...stop, onFoot: true }), 'On foot 19 min (possible)')
  assert.equal(stopWords({ ...stop, atBase: true, onFoot: true }), 'At the base 19 min')
})

test('a minute of the day reads like a clock', () => {
  assert.deepEqual([0, 420, 720, 1320, 1439].map(minuteOfDay), ['12 AM', '7 AM', '12 PM', '10 PM', '11:59 PM'])
})

test('possible hard braking says it may be wrong, and its speeds', () => {
  assert.equal(brakeWords({ before: 12, after: 1.5 }), 'Hard braking? 43 to 5 km/h')
  assert.equal(brakeWords({ before: 12, after: null }), 'Hard braking? From 43 km/h')
})
