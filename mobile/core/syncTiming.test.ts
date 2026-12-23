import { test } from 'node:test'
import assert from 'node:assert/strict'
import { syncEveryMs } from './syncTiming.ts'

const NOW = 10_000_000
test('while moving, points are sent every 15 seconds', () =>
  assert.equal(syncEveryMs([NOW - 20_000, NOW - 5_000], NOW), 15_000))
test('while parked, once a minute is enough', () =>
  assert.equal(syncEveryMs([NOW - 90_000, NOW - 25_000], NOW), 60_000))
test('with nothing saved yet, once a minute', () => assert.equal(syncEveryMs([], NOW), 60_000))
test('only the last 30 seconds count, and more than two positions still mean moving', () => {
  assert.equal(syncEveryMs([NOW - 30_000, NOW], NOW), 15_000)
  assert.equal(syncEveryMs([NOW - 31_000, NOW], NOW), 60_000)
  assert.equal(syncEveryMs([NOW - 10_000, NOW - 5_000, NOW], NOW), 15_000)
})
