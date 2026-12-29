import { test } from 'node:test'
import assert from 'node:assert/strict'
import { averageKmh, BANDS, speedOf } from './speed.ts'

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
test('the average is the distance over the riding time, without short stops', () => {
  const HOUR = 3_600_000
  const stop = { start: T, end: T + HOUR / 2, lat: 0, lng: 0 }
  assert.equal(averageKmh({ distanceM: 30_000, tripMs: HOUR, shortStops: [] }), 30)
  assert.equal(averageKmh({ distanceM: 30_000, tripMs: 2 * HOUR, shortStops: [stop, stop] }), 30)
})
test('GPS that wanders during a short stop does not make the average faster', () => {
  const M = 1 / 111_195
  const [ride, wait] = [10 * 60_000, 4 * 60_000]
  // 5 km north, then 4 minutes of jumping 20 m to and fro
  const way = Array.from({ length: 61 }, (_, i): [number, number, number] => [i * 10_000, 67, i * (5000 / 60) * M])
  const jumps = Array.from({ length: 24 }, (_, i): [number, number, number] => [ride + (i + 1) * 10_000, 67, (5000 + (i % 2 ? 0 : 20)) * M])
  const all = [...way, ...jumps]
  const j = {
    distanceM: 5000 + 24 * 20, tripMs: ride + wait, shortStops: [{ start: ride, end: ride + wait, lat: 0, lng: 67 }],
    path: [all.map(([, x, y]): [number, number] => [x, y])], pace: [all.map(([t]): [number, number] => [t, 1])],
  }
  assert.ok(Math.abs(averageKmh(j)! - 30) < 0.1, String(averageKmh(j)))
})
test('no average without riding', () => {
  assert.equal(averageKmh({ distanceM: 0, tripMs: 0, shortStops: [] }), null)
  assert.equal(averageKmh({ distanceM: 10, tripMs: 1000, shortStops: [{ start: T, end: T + 1000, lat: 0, lng: 0 }] }), null)
})
test('the line is cut where the colour changes, and the parts touch', () => {
  const s = speedOf(line([10, 10, 40, 40, 70, 70]))!
  assert.deepEqual(s.parts.map((p) => BANDS[p.band].label), ['Under 15', '15 to 59', '60 km/h and over'])
  for (let i = 1; i < s.parts.length; i++) assert.deepEqual(s.parts[i].path[0], s.parts[i - 1].path.at(-1))
})
test('15 is no longer under 15, and 60 is the first of the fastest colour', () => {
  const band = (kmh: number) => speedOf(line([kmh, kmh]))!.parts[0].band
  assert.deepEqual([14.9, 15, 59.9, 60].map(band), [0, 1, 1, 2])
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
test('the colour between two places follows the speed halfway', () => {
  const band = (a: number, b: number) => speedOf(line([a, b]))!.parts[0].band
  assert.deepEqual([band(10, 18), band(18, 10), band(10, 21), band(21, 10)], [0, 0, 1, 1])
})
