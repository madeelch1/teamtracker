import { test } from 'node:test'
import assert from 'node:assert/strict'
import { riderStatus, dayRange, isBlocked } from './rules.ts'

const NOW = Date.parse('2026-12-20T10:00:00Z')

test('status: on duty, no signal, off duty', () => {
  assert.equal(riderStatus({ onDuty: true, lastSeenAt: NOW - 30_000 }, NOW), 'on_duty')
  assert.equal(riderStatus({ onDuty: true, lastSeenAt: NOW - 120_000 }, NOW), 'no_signal')
  assert.equal(riderStatus({ onDuty: true, lastSeenAt: null }, NOW), 'no_signal')
  assert.equal(riderStatus({ onDuty: false, lastSeenAt: NOW }, NOW), 'off_duty')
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
