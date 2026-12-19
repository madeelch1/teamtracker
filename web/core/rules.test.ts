import { test } from 'node:test'
import assert from 'node:assert/strict'
import { riderStatus, pakistanDay, isBlocked } from './rules.ts'

const NOW = Date.parse('2026-12-20T10:00:00Z')

test('status: on duty, no signal, off duty', () => {
  assert.equal(riderStatus({ onDuty: true, lastSeenAt: NOW - 30_000 }, NOW), 'on_duty')
  assert.equal(riderStatus({ onDuty: true, lastSeenAt: NOW - 120_000 }, NOW), 'no_signal')
  assert.equal(riderStatus({ onDuty: true, lastSeenAt: null }, NOW), 'no_signal')
  assert.equal(riderStatus({ onDuty: false, lastSeenAt: NOW }, NOW), 'off_duty')
})

test('a Pakistan day runs from 19:00 UTC the day before', () => {
  assert.deepEqual(pakistanDay('2026-12-20'), {
    start: Date.parse('2026-12-19T19:00:00Z'),
    end: Date.parse('2026-12-20T19:00:00Z'),
  })
})

test('bad dates are refused', () => {
  for (const d of ['', 'today', '2026-13-01', '2026-02-30', '20-12-2026']) assert.equal(pakistanDay(d), null, d)
})

test('five wrong attempts in 15 minutes blocks the next one', () => {
  const recent = [1, 2, 3, 4].map((m) => NOW - m * 60_000)
  assert.equal(isBlocked(recent, NOW), false)
  assert.equal(isBlocked([...recent, NOW - 5 * 60_000], NOW), true)
  assert.equal(isBlocked([...recent, NOW - 16 * 60_000], NOW), false)
})
