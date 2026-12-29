import { test } from 'node:test'
import assert from 'node:assert/strict'
import { drivingWords } from './format.ts'

test('driving in words', () => {
  assert.equal(drivingWords('brake', { from: 50, to: 14 }), 'Braked hard, 50 to 14 km/h')
  assert.equal(drivingWords('speedup', { from: 11, to: 43 }), 'Sped up, 11 to 43 km/h')
  assert.equal(drivingWords('turn', { from: 40, to: 36 }), 'Sharp turn at 40 km/h')
})
