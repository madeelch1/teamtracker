import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isDue, isUrgent, syncEveryMs } from './syncTiming.ts'

const NOW = 10_000_000
test('while nobody is watching, a moving rider is also sent about once a minute', () =>
  assert.equal(syncEveryMs([NOW - 20_000, NOW - 5_000], NOW), 55_000))
test('while parked, once a minute is enough', () =>
  assert.equal(syncEveryMs([NOW - 90_000, NOW - 25_000], NOW), 55_000))
test('with nothing saved yet, once a minute', () => assert.equal(syncEveryMs([], NOW), 55_000))
test('only the last 30 seconds count, and more than two positions still mean moving', () => {
  assert.equal(syncEveryMs([NOW - 30_000, NOW], NOW, true), 5_000)
  assert.equal(syncEveryMs([NOW - 31_000, NOW], NOW, true), 55_000)
  assert.equal(syncEveryMs([NOW - 10_000, NOW - 5_000, NOW], NOW, true), 5_000)
})
test('while the owner is watching, a moving rider is sent every 5 seconds, a parked one is not', () => {
  assert.equal(syncEveryMs([NOW - 20_000, NOW - 5_000], NOW, true), 5_000)
  assert.equal(syncEveryMs([NOW - 25_000], NOW, true), 55_000)
})
test('an upload is due after its time, and at once when the clock was set back', () => {
  assert.equal(isDue(NOW - 54_000, NOW, 55_000), false)
  assert.equal(isDue(NOW - 55_000, NOW, 55_000), true)
  assert.equal(isDue(NOW + 3_600_000, NOW, 55_000), true)
})

test('the owner hears at once that location went off or on, the rest can wait', () => {
  assert.equal(isUrgent([{ kind: 'battery' }, { kind: 'location' }]), true)
  assert.equal(isUrgent([{ kind: 'battery' }, { kind: 'pace' }]), false)
  assert.equal(isUrgent([]), false)
})
