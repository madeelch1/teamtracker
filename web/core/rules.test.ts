import { test } from 'node:test'
import assert from 'node:assert/strict'
import { riderStatus, dayRange, weekStart, timeIn, period, isBlocked, sameSite } from './rules.ts'

const NOW = Date.parse('2026-12-20T10:00:00Z')

test('status: on duty, no signal, off duty', () => {
  assert.equal(riderStatus({ onDuty: true, lastSeenAt: NOW - 30_000 }, NOW), 'on_duty')
  assert.equal(riderStatus({ onDuty: true, lastSeenAt: NOW - 180_000 }, NOW), 'no_signal')
  assert.equal(riderStatus({ onDuty: true, lastSeenAt: NOW - 150_000 }, NOW), 'on_duty', 'one lost upload')
  assert.equal(riderStatus({ onDuty: true, lastSeenAt: null }, NOW), 'no_signal')
  assert.equal(riderStatus({ onDuty: false, lastSeenAt: NOW }, NOW), 'off_duty')
  assert.equal(riderStatus({ onDuty: true, onBreak: true, lastSeenAt: null }, NOW), 'on_break')
})

test('a day starts and ends at midnight in the viewer\'s time zone', () => {
  assert.deepEqual(dayRange('2026-12-20', 'America/New_York'), {
    start: Date.parse('2026-12-20T05:00:00Z'),
    end: Date.parse('2026-12-21T05:00:00Z'),
  })
  assert.deepEqual(dayRange('2026-12-20', 'Asia/Karachi'), {
    start: Date.parse('2026-12-19T19:00:00Z'),
    end: Date.parse('2026-12-20T19:00:00Z'),
  })
})

test('days when the clocks change are 23 or 25 hours', () => {
  const hours = (d: string) => {
    const r = dayRange(d, 'America/New_York')!
    return (r.end - r.start) / 3_600_000
  }
  assert.equal(hours('2026-03-08'), 23)
  assert.equal(hours('2026-11-01'), 25)
})

test('bad dates and time zones are refused', () => {
  for (const z of ['', 'Mars/Base', "x'; DROP"]) assert.equal(dayRange('2026-12-20', z), null, z)
  for (const d of ['', 'today', '2026-13-01', '2026-02-30', '20-12-2026']) assert.equal(dayRange(d, 'Asia/Karachi'), null, d)
})

test('five wrong attempts in 15 minutes blocks the next one', () => {
  const recent = [1, 2, 3, 4].map((m) => NOW - m * 60_000)
  assert.equal(isBlocked(recent, NOW), false)
  assert.equal(isBlocked([...recent, NOW - 5 * 60_000], NOW), true)
  assert.equal(isBlocked([...recent, NOW - 16 * 60_000], NOW), false)
})

test('a week starts on Monday in the viewer\'s time zone', () => {
  for (const d of ['2026-12-14', '2026-12-16', '2026-12-20'])
    assert.equal(weekStart(d, 'Asia/Karachi'), Date.parse('2026-12-13T19:00:00Z'), d)
})

test('time worked counts only work, only inside the range, and an open shift up to a moment', () => {
  const rows = [
    { startedAt: 0, endedAt: 100, kind: 'work' as const },
    { startedAt: 100, endedAt: 130, kind: 'break' as const },
    { startedAt: 130, endedAt: null, kind: 'work' as const },
  ]
  assert.equal(timeIn(rows, 'work', 0, 1000, 200), 170)
  assert.equal(timeIn(rows, 'break', 0, 1000, 200), 30)
  assert.equal(timeIn(rows, 'work', 50, 150, 200), 70)
  assert.equal(timeIn(rows, 'work', 0, 1000, 120), 100, 'never negative')
})

test('periods run from their first day to the end of today', () => {
  const at = (d: string) => dayRange(d, 'Asia/Karachi')!
  assert.deepEqual(period('today', '2026-12-16', 'Asia/Karachi'), { start: at('2026-12-16').start, end: at('2026-12-16').end, dates: ['2026-12-16'] })
  assert.deepEqual(period('week', '2026-12-16', 'Asia/Karachi')?.dates, ['2026-12-14', '2026-12-15', '2026-12-16'])
  const month = period('month', '2026-12-03', 'Asia/Karachi')!
  assert.deepEqual(month.dates, ['2026-12-01', '2026-12-02', '2026-12-03'])
  assert.equal(month.start, at('2026-12-01').start)
  assert.equal(period('year', '2026-12-03', 'Asia/Karachi'), null)
  assert.equal(period('week', '2026-12-03', 'Mars/Base'), null)
})

test('changes are accepted only from our own pages', () => {
  assert.equal(sameSite('https://tracker.example', 'tracker.example'), true)
  assert.equal(sameSite('https://evil.example', 'tracker.example'), false)
  for (const odd of [null, '', 'null', 'not an address']) assert.equal(sameSite(odd, 'tracker.example'), false, String(odd))
})
