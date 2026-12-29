import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hasRideList, pauseWords } from './format.ts'
import type { Segment } from './journey.ts'

const MIN = 60_000
const rides = [{ start: 0, end: 10 * MIN }, { start: 40 * MIN, end: 50 * MIN }]
const part = (type: Segment['type'], from: number, to: number): Segment => ({ type, start: from * MIN, end: to * MIN, distanceM: 0 })
const words = (...between: Segment[]) => pauseWords({ rides, segments: [part('trip', 0, 10), ...between, part('trip', 40, 50)] }, 1)

test('what a rider did between two rides', () => {
  assert.equal(words(), 'Off duty 30 min')
  assert.equal(words(part('no_data', 10, 40)), 'No data 30 min')
  assert.equal(words(part('break', 10, 40)), 'Break 30 min')
  assert.equal(words(part('break', 11, 38)), 'Break 30 min', 'a moment without a position on both sides')
  assert.match(words(part('stop', 10, 40)), /30 min/)
  assert.doesNotMatch(words(part('stop', 10, 40)), /Off duty|No data|Break/)
  assert.equal(words(part('stop', 10, 20), part('no_data', 20, 25), part('stop', 25, 40)), 'Stopped 30 min')
  assert.equal(words(part('stop', 10, 20)), 'Stopped and off duty 30 min', 'End duty after a stop')
})

test('one ride gets a card of its own when the day has more than that ride', () => {
  const [ride] = [{ ...rides[0], segments: [part('trip', 0, 10)] }]
  assert.equal(hasRideList({ rides: [ride], segments: [part('trip', 0, 10)] }), false)
  assert.equal(hasRideList({ rides: [ride], segments: [part('trip', 0, 10), part('stop', 200, 230)] }), true)
  assert.equal(hasRideList({ rides: [ride, ride], segments: [] }), true)
  assert.equal(hasRideList({ rides: [], segments: [part('stop', 0, 10)] }), false)
})
