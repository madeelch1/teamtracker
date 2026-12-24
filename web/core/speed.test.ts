import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BANDS, speedOf } from './speed.ts'

const T = 1_766_200_000_000
/** One line with a place and a speed every 4 seconds. */
const line = (kmh: (number | null)[]) => ({
  path: [kmh.map((_, i): [number, number] => [67 + i / 1000, 24.8])],
  pace: [kmh.map((v, i): [number, number | null] => [T + i * 4000, v])],
})

test('the fastest speed needs three positions in a row, so one GPS jump does not count', () => {
  const s = speedOf(line([20, 30, 90, 30, 40, 44, 42, 20]))!
  assert.equal(s.fastest!.kmh, 40)
  assert.equal(s.fastest!.at, T + 5 * 4000)
  assert.deepEqual(s.fastest!.place, [67.005, 24.8])
})
test('three positions far apart in time do not prove a speed', () => {
  const l = line([50, 50, 50])
  l.pace[0][2][0] += 60_000
  assert.equal(speedOf(l)!.fastest, null)
})
test('the average leaves out standing still', () => assert.equal(speedOf(line([0, 0, 20, 40, 3]))!.averageKmh, 30))
test('the line is cut where the colour changes, and the parts touch', () => {
  const s = speedOf(line([10, 10, 10, 40, 40, 60, 60]))!
  assert.deepEqual(s.parts.map((p) => BANDS[p.band].label), ['Under 15', '15 to 35', '35 to 50', 'Over 50 km/h'])
  for (let i = 1; i < s.parts.length; i++) assert.deepEqual(s.parts[i].path[0], s.parts[i - 1].path.at(-1))
})
test('a part with no known speed has no colour', () => {
  const s = speedOf(line([20, 20, null, null, 20, 20]))!
  assert.deepEqual(s.parts.map((p) => p.path.length), [2, 2])
})
test('nothing to show without speeds', () => {
  assert.equal(speedOf({ path: [[[67, 24]]] }), null)
  assert.equal(speedOf(line([null, null])), null)
  assert.equal(speedOf({ path: [], pace: [] }), null)
})
