import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hoursText, minuteOfDay, timeOnDuty, hourMinute } from './clock.ts'

test('time on duty', () => {
  assert.equal(timeOnDuty(0), '0:00')
  assert.equal(timeOnDuty(107 * 60_000), '1:47')
  assert.equal(timeOnDuty(-5), '0:00')
})

test('time of day, in the phone\'s own zone', () => {
  const at = (h: number, m: number) => hourMinute(new Date(2026, 11, 20, h, m).getTime())
  assert.deepEqual([at(8, 5), at(0, 0), at(12, 30), at(23, 59)], ['8:05 AM', '12:00 AM', '12:30 PM', '11:59 PM'])
})

test('duty hours in words', () => {
  assert.deepEqual([0, 420, 720, 1320, 1439].map(minuteOfDay), ['12 AM', '7 AM', '12 PM', '10 PM', '11:59 PM'])
  assert.equal(hoursText({ dutyFrom: 420, dutyTo: 1320 }), '7 AM and 10 PM')
})
