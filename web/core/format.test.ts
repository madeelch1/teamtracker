import { test } from 'node:test'
import assert from 'node:assert/strict'
import { duration, kilometres, miles, clock, hours, today, statusNote } from './format.ts'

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
  assert.equal(clock(NOW, PK), '17:52')
  assert.equal(clock(NOW, 'America/New_York'), '07:52')
  const late = Date.parse('2026-12-20T20:00:00Z')
  assert.equal(today(late, PK), '2026-12-21')
  assert.equal(today(late, 'America/New_York'), '2026-12-20')
})

test('status note tells the owner how old the position is', () => {
  const r = { lastSeenAt: NOW - 12_000, dutyEndedAt: null }
  assert.equal(statusNote({ ...r, status: 'on_duty' }, NOW, PK), 'Updated 12 seconds ago')
  assert.equal(statusNote({ ...r, status: 'on_duty', lastSeenAt: NOW - 1000 }, NOW, PK), 'Updated 1 second ago')
  assert.equal(statusNote({ ...r, status: 'no_signal', lastSeenAt: NOW - 31 * 60_000 }, NOW, PK), 'Last seen 17:21, 31 min ago')
  assert.equal(statusNote({ ...r, status: 'no_signal', lastSeenAt: null }, NOW, PK), 'Waiting for the first position')
  assert.equal(statusNote({ ...r, status: 'off_duty', dutyEndedAt: NOW - 7 * 60_000 }, NOW, PK), 'Duty ended at 17:45')
  assert.equal(statusNote({ ...r, status: 'off_duty', dutyEndedAt: NOW - 24 * 3_600_000 }, NOW, PK), 'Last duty ended 19 Dec, 17:52')
  assert.equal(statusNote({ status: 'off_duty', lastSeenAt: null, dutyEndedAt: null }, NOW, PK), 'No duty yet')
})

test('a last seen time from another day includes the date', () => {
  assert.equal(
    statusNote({ status: 'no_signal', lastSeenAt: NOW - 24 * 3_600_000, dutyEndedAt: null }, NOW, PK),
    'Last seen 19 Dec, 17:52',
  )
})

test('hours and minutes as on a clock', () => {
  assert.equal(hours(0), '0:00')
  assert.equal(hours(3 * 3_600_000 + 42 * 60_000), '3:42')
  assert.equal(hours(39.5 * 3_600_000), '39:30')
})

test('a break says since when', () => {
  assert.equal(statusNote({ status: 'on_break', lastSeenAt: NOW, dutyEndedAt: null, since: NOW - 12 * 60_000 }, NOW, PK), 'On a break since 17:40')
})
