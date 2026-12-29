import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pauseWords } from './format.ts'
import type { Segment } from './journey.ts'

const MIN = 60_000
const rides = [{ start: 0, end: 10 * MIN }, { start: 40 * MIN, end: 50 * MIN }]
const part = (type: Segment['type'], from: number, to: number): Segment => ({ type, start: from * MIN, end: to * MIN, distanceM: 0 })
const words = (...between: Segment[]) => pauseWords({ rides, segments: [part('trip', 0, 10), ...between, part('trip', 40, 50)] }, 1)

test('what a rider did between two rides', () => {
  assert.equal(words(), 'Off duty 30 min')
  assert.equal(words(part('no_data', 10, 40)), 'No data 30 min')
  assert.equal(words(part('break', 10, 40)), 'Break 30 min')
  assert.match(words(part('stop', 10, 40)), /30 min/)
  assert.doesNotMatch(words(part('stop', 10, 40)), /Off duty|No data|Break/)
  assert.equal(words(part('stop', 10, 20), part('no_data', 20, 25), part('stop', 25, 40)), 'Stopped 30 min')
  assert.equal(words(part('stop', 10, 20)), 'Stopped and off duty 30 min', 'End duty after a stop')
})
