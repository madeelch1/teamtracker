import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setupWords, warningWords, duration, kilometres, miles, clock, hours, today, statusNote, stopWords, minuteOfDay } from './format.ts'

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

test('the owner reads what is wrong with a rider, with its time', () => {
  const at = Date.parse('2026-12-30T09:13:00+05:00')
  const now = at + 3_600_000
  const words = (w: Parameters<typeof warningWords>[0], t = now) => warningWords(w, t, 'Asia/Karachi')
  assert.equal(words({ kind: 'off', since: at }), 'Location off since 9:13 AM')
  assert.equal(words({ kind: 'offline', since: at }), 'No connection since 9:13 AM')
  assert.equal(words({ kind: 'offline', since: at }, now + 24 * 3_600_000), 'No connection since 30 Dec, 9:13 AM')
  assert.equal(words({ kind: 'late', since: at }), 'Has not started. Duty hours began at 9:13 AM')
  assert.equal(words({ kind: 'setup', missing: 1 }), 'Phone not ready: 1 setting missing')
  assert.equal(words({ kind: 'setup', missing: 2 }), 'Phone not ready: 2 settings missing')
})

test('each setting of the phone has its words, and says what it means when it is missing', () => {
  assert.deepEqual(setupWords({ key: 'location', state: 'ok' }), ['Location allowed all the time', null])
  assert.deepEqual(setupWords({ key: 'battery', state: 'missing' }), ['Battery is limited', 'The phone may stop recording.'])
  assert.deepEqual(setupWords({ key: 'automatic', state: 'missing' }), ['Automatic start: not agreed or not allowed yet', 'Duty starts only when the rider taps Start duty.'])
  assert.deepEqual(setupWords({ key: 'automatic', state: 'no' }), ['Automatic start: the rider said no', 'Duty starts only when the rider taps Start duty.'])
  assert.deepEqual(setupWords({ key: 'autostart', state: 'said' }), ['Autostart: the rider said yes', 'The phone does not let us check this.'])
  const words = (state: 'ok' | 'missing') => (['location', 'notifications', 'battery', 'automatic', 'autostart'] as const).map((key) => setupWords({ key, state })[0])
  assert.deepEqual(words('ok'), ['Location allowed all the time', 'Notifications on', 'Battery: no limit', 'Automatic start: agreed', 'Autostart on'])
  assert.deepEqual(words('missing'), ['Location is not allowed all the time', 'Notifications are off', 'Battery is limited', 'Automatic start: not agreed or not allowed yet', 'Autostart is not turned on yet'])
})
