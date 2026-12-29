import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildJourney, onlyRide, type Point } from './journey.ts'
import { replayOf, replayAt } from './replay.ts'

const T0 = Date.parse('2026-12-20T04:00:00Z')
const MIN = 60_000
const M = 1 / 111_195
let id = 0
/** Points every 5 s. `northAt` gives metres north of the start at each minute. */
const track = (from: number, to: number, northAt: (min: number) => number): Point[] =>
  Array.from({ length: (to - from) * 12 + 1 }, (_, i) => {
    const m = from + i / 12
    return { id: `p${id++}`, lat: 31.5 + northAt(m) * M, lng: 74.3, accuracy: 5, recordedAt: T0 + m * MIN }
  })
const near = (a: number, b: number, by: number) => assert.ok(Math.abs(a - b) <= by, `${a} is not within ${by} of ${b}`)
/** 10 minutes of riding, 20 at one place, 10 of riding: 500 m a minute, or 30 km/h. */
const day = (rest = 20) => buildJourney(track(0, 20 + rest, (m) => 500 * (m <= 10 ? m : Math.max(10, m - rest))), [], null, true)

test('a replay goes on through the riding and skips the rests', () => {
  const r = replayOf(day())!
  near(r.total, 20 * MIN, MIN)
  assert.equal(r.rests.length, 1)
  near(r.rests[0].t, 10 * MIN, MIN)
  near(r.rests[0].ms, 20 * MIN, MIN)
  assert.equal(r.rests[0].known, true)
  assert.equal(replayAt(r, 0).at, r.frames[0].at)
  assert.equal(replayAt(r, r.total).at, r.frames.at(-1)!.at)
})
test('between two positions the rider is in between', () => {
  const r = replayOf(day())!
  const [a, b] = [r.frames[10], r.frames[11]]
  const middle = replayAt(r, (a.t + b.t) / 2)
  near(middle.at, (a.at + b.at) / 2, 1)
  near(middle.place[1], (a.place[1] + b.place[1]) / 2, 1e-9)
  near(middle.gone, (a.gone + b.gone) / 2, 1e-6)
  assert.equal(middle.index, 10)
  assert.equal(middle.moving, true)
})
test('the rider does not slide across a rest', () => {
  const r = replayOf(day())!
  const last = r.frames.findIndex((f) => f.part === 1) - 1
  const at = replayAt(r, r.frames[last].t - 1)
  assert.ok(at.index < last)
  assert.ok(r.frames[last + 1].at - r.frames[last].at > 15 * MIN)
  assert.equal(r.frames[last + 1].t, r.frames[last].t, 'a rest takes no time')
})
test('the way travelled ends at the distance of the ride', () => {
  const j = day()
  near(replayAt(replayOf(j)!, Infinity).gone, j.distanceM, 0.01)
  assert.equal(replayAt(replayOf(j)!, -5).gone, 0)
  const one = onlyRide(j, 0)
  assert.equal(j.rides.length, 2)
  near(replayAt(replayOf(one)!, Infinity).gone, one.distanceM, 0.01)
  assert.equal(replayOf(one)!.rests.length, 0)
})
test('a short stop is skipped too', () => {
  const j = day(3)
  assert.equal(j.shortStops.length, 1)
  const r = replayOf(j)!
  assert.equal(r.rests.length, 1)
  near(r.rests[0].ms, 3 * MIN, MIN)
})
test('time without data is skipped, and is not called a rest', () => {
  const points = track(0, 30, (m) => 500 * m).filter((p) => p.recordedAt <= T0 + 10 * MIN || p.recordedAt >= T0 + 20 * MIN)
  const r = replayOf(buildJourney(points, [], null, true))!
  assert.deepEqual(r.rests.map((x) => x.known), [false])
  near(r.rests[0].ms, 10 * MIN, 1)
})
test('each part of the line knows its speed colour and whether it was slow', () => {
  const j = buildJourney(track(0, 20, (m) => (m < 10 ? 500 * m : 5000 + 1200 * (m - 10))), [], null, true)
  const r = replayOf(j)!
  assert.equal(r.frames[20].band, 1)
  assert.equal(r.frames.at(-20)!.band, 2)
  assert.equal(r.frames.some((f) => f.slow), false)
  const slow = buildJourney([...track(0, 5, (m) => 500 * m), ...track(5, 10, (m) => 2500 + 100 * (m - 5)).slice(1), ...track(10, 15, (m) => 3000 + 500 * (m - 10)).slice(1)], [], null, true)
  assert.equal(slow.slow.length, 1)
  assert.ok(replayOf(slow)!.frames.some((f) => f.slow))
})
test('a ride of only very short trips can be replayed too', () => {
  const j = buildJourney([...track(0, 1, (m) => 250 * m), ...track(1, 8, () => 250).slice(1), ...track(8, 9, (m) => 250 + 250 * (m - 8)).slice(1)], [], null, true)
  assert.ok(j.segments.filter((s) => s.type === 'trip').every((s) => s.distanceM < 300))
  assert.equal(j.rides.length, 1)
  near(replayAt(replayOf(onlyRide(j, 0))!, Infinity).gone, j.rides[0].distanceM, 0.01)
})
test('nothing to replay without riding or without speeds', () => {
  assert.equal(replayOf(buildJourney([], [])), null)
  assert.equal(replayOf(buildJourney(track(0, 10, (m) => 500 * m), [])), null, 'the public demo has no speeds')
  assert.equal(replayOf(buildJourney(track(0, 30, () => 0), [], null, true)), null)
})
test('only the slow part is slow', () => {
  const j = buildJourney([...track(0, 5, (m) => 500 * m), ...track(5, 10, (m) => 2500 + 100 * (m - 5)).slice(1), ...track(10, 15, (m) => 3000 + 500 * (m - 10)).slice(1)], [], null, true)
  const { frames } = replayOf(j)!
  const slowAt = (minute: number) => frames.find((f) => f.at >= T0 + minute * MIN)!.slow
  assert.deepEqual([slowAt(2), slowAt(7), slowAt(13)], [false, true, false])
})
test('a rest and a time without data on one day are told apart', () => {
  const at = (m: number) => 500 * (m <= 10 ? m : Math.max(10, m - 20))
  const points = track(0, 60, at).filter((p) => p.recordedAt <= T0 + 40 * MIN || p.recordedAt >= T0 + 48 * MIN)
  assert.deepEqual(replayOf(buildJourney(points, [], null, true))!.rests.map((r) => r.known), [true, false])
})
test('a very short trip between long ones is skipped, and its metres still count', () => {
  const at = (m: number) => (m <= 10 ? 500 * m : m <= 20 ? 5000 : m <= 21 ? 5000 + 250 * (m - 20) : m <= 31 ? 5250 : 5250 + 500 * (m - 31))
  const j = buildJourney(track(0, 41, at), [], null, true)
  assert.equal(j.segments.filter((s) => s.type === 'trip').length, 3)
  const r = replayOf(j)!
  assert.equal(r.rests.length, 1)
  near(replayAt(r, Infinity).gone, j.distanceM, 0.01)
})
test('the rider moves east as well as north, at the speed of the last position', () => {
  const points = track(0, 10, () => 0).map((p, i) => ({ ...p, lng: 74.3 + i * 0.0005 }))
  const r = replayOf(buildJourney(points, [], null, true))!
  const [a, b] = [r.frames[10], r.frames[11]]
  const middle = replayAt(r, (a.t + b.t) / 2)
  near(middle.place[0], (a.place[0] + b.place[0]) / 2, 1e-9)
  assert.ok(b.place[0] > a.place[0])
  assert.deepEqual([middle.kmh, replayAt(r, a.t).kmh], [a.kmh, a.kmh])
  assert.ok(a.kmh! > 10)
})
test('a rider who hardly moved has nothing to replay', () => {
  assert.equal(replayOf(buildJourney(track(0, 4, (m) => 40 * m), [], null, true)), null)
})
