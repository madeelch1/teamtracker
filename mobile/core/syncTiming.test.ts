import { test } from 'node:test'
import assert from 'node:assert/strict'
import { syncEveryMs } from './syncTiming.ts'

const NOW = 10_000_000
test('while moving, points are sent every 15 seconds', () =>
  assert.equal(syncEveryMs([NOW - 20_000, NOW - 5_000], NOW), 15_000))
test('while parked, once a minute is enough', () =>
  assert.equal(syncEveryMs([NOW - 90_000, NOW - 25_000], NOW), 60_000))
test('with nothing saved yet, once a minute', () => assert.equal(syncEveryMs([], NOW), 60_000))
