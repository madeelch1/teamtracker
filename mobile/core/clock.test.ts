import { test } from 'node:test'
import assert from 'node:assert/strict'
import { timeOnDuty, hourMinute } from './clock.ts'

test('time on duty', () => {
  assert.equal(timeOnDuty(0), '0:00')
  assert.equal(timeOnDuty(107 * 60_000), '1:47')
  assert.equal(timeOnDuty(-5), '0:00')
})

test('time of day, in the phone\'s own zone', () => {
  assert.equal(hourMinute(new Date(2026, 11, 20, 8, 5).getTime()), '08:05')
})
