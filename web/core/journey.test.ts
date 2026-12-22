import { test } from 'node:test'
import assert from 'node:assert/strict'
import { distanceMetres, buildJourney, onlyRide, type Point } from './journey.ts'

const T0 = Date.parse('2026-12-20T04:00:00Z')
const MIN = 60_000
const LAT = 31.5204
const LNG = 74.3587
const M = 1 / 111_195 // degrees of latitude in one metre

let id = 0
/** Points every 15 s. `northAt` gives metres north of the start at each step. */
function track(fromMin: number, toMin: number, northAt: (min: number) => number): Point[] {
  const out: Point[] = []
  for (let t = fromMin * MIN; t <= toMin * MIN; t += 15_000) {
    out.push({ id: `p${id++}`, lat: LAT + northAt(t / MIN) * M, lng: LNG, accuracy: 10, recordedAt: T0 + t })
  }
  return out
}
const types = (j: { segments: { type: string }[] }) => j.segments.map((s) => s.type)
const near = (actual: number, expected: number, tolerance: number) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`)

test('distance: one degree of latitude is about 111.2 km', () => {
  near(distanceMetres({ lat: 31, lng: 74 }, { lat: 32, lng: 74 }), 111_195, 100)
})

test('no points and no shift gives an empty journey', () => {
  const j = buildJourney([], [])
  assert.deepEqual(j.segments, [])
  assert.equal(j.distanceM, 0)
})

test('steady riding is one trip with its distance and time', () => {
  const j = buildJourney(track(0, 10, (m) => m * 500), [])
  assert.deepEqual(types(j), ['trip'])
  near(j.segments[0].distanceM, 5000, 10)
  assert.equal(j.segments[0].end - j.segments[0].start, 10 * MIN)
})

test('ride, 10 minute stop, ride gives trip, stop, trip', () => {
  const j = buildJourney(track(0, 30, (m) => (m < 10 ? m * 500 : m < 20 ? 5000 : 5000 + (m - 20) * 500)), [])
  assert.deepEqual(types(j), ['trip', 'stop', 'trip'])
  near((j.segments[1].end - j.segments[1].start) / MIN, 10, 0.5)
  near(j.distanceM, 10_000, 120)
  assert.equal(j.segments[1].stopNumber, 1)
})

test('a 3 minute pause is not a stop', () => {
  const j = buildJourney(track(0, 13, (m) => (m < 5 ? m * 500 : m < 8 ? 2500 : 2500 + (m - 8) * 500)), [])
  assert.deepEqual(types(j), ['trip'])
})

test('GPS drift of 20 m does not break a stop or add distance', () => {
  const j = buildJourney(track(0, 20, (m) => Math.sin(m * 7) * 20), [])
  assert.deepEqual(types(j), ['stop'])
  assert.equal(j.distanceM, 0)
})

test('one bad GPS jump during a stop does not split it', () => {
  const pts = track(0, 20, () => 0)
  pts[40] = { ...pts[40], lat: LAT + 400 * M }
  const j = buildJourney(pts, [])
  assert.deepEqual(types(j), ['stop'])
  assert.equal(j.distanceM, 0)
})

test('a silence of more than 2 minutes is no data, and adds no distance', () => {
  const j = buildJourney([...track(0, 5, (m) => m * 500), ...track(15, 20, (m) => m * 500)], [])
  assert.deepEqual(types(j), ['trip', 'no_data', 'trip'])
  assert.equal(j.segments[1].end - j.segments[1].start, 10 * MIN)
  near(j.distanceM, 5000, 10)
})

test('silence after Start duty and before End duty is no data', () => {
  const j = buildJourney(track(5, 10, (m) => m * 500), [{ startedAt: T0, endedAt: T0 + 20 * MIN }])
  assert.deepEqual(types(j), ['no_data', 'trip', 'no_data'])
})

test('a shift still in progress does not end with no data', () => {
  const j = buildJourney(track(0, 10, (m) => m * 500), [{ startedAt: T0, endedAt: null }])
  assert.deepEqual(types(j), ['trip'])
})

test('time off duty between two shifts is left out', () => {
  const j = buildJourney(
    [...track(0, 10, (m) => m * 500), ...track(60, 70, (m) => m * 500)],
    [{ startedAt: T0, endedAt: T0 + 10 * MIN }, { startedAt: T0 + 60 * MIN, endedAt: T0 + 70 * MIN }],
  )
  assert.deepEqual(types(j), ['trip', 'trip'])
})

test('late, repeated and shuffled points give the same journey', () => {
  const pts = track(0, 30, (m) => (m < 10 ? m * 500 : m < 20 ? 5000 : 5000 + (m - 20) * 500))
  const messy = [...pts.slice(50), ...pts.slice(0, 70)].reverse()
  assert.deepEqual(buildJourney(messy, []), buildJourney(pts, []))
})

test('points with poor accuracy are ignored', () => {
  const pts = track(0, 10, (m) => m * 500)
  pts[20] = { ...pts[20], lat: LAT + 0.5, accuracy: 900 }
  near(buildJourney(pts, []).distanceM, 5000, 10)
})

test('totals add up trips and stops', () => {
  const j = buildJourney(track(0, 30, (m) => (m < 10 ? m * 500 : m < 20 ? 5000 : 5000 + (m - 20) * 500)), [])
  assert.equal(j.tripMs + j.stopMs, 30 * MIN)
})

test('a break is its own part, with no line drawn across it', () => {
  const j = buildJourney(
    [...track(0, 10, (m) => m * 500), ...track(30, 40, (m) => m * 500)],
    [
      { startedAt: T0, endedAt: T0 + 10 * MIN, kind: 'work' },
      { startedAt: T0 + 10 * MIN, endedAt: T0 + 30 * MIN, kind: 'break' },
      { startedAt: T0 + 30 * MIN, endedAt: T0 + 40 * MIN, kind: 'work' },
    ],
  )
  assert.deepEqual(types(j), ['trip', 'break', 'trip'])
  assert.deepEqual(j.gaps, [])
  near(j.distanceM, 10_000, 20)
  assert.equal(j.stopMs, 0)
})

// Accuracy rules learned from a real 13-hour ride (22 December 2026)
const east = (metres: number) => metres / (111_195 * Math.cos((LAT * Math.PI) / 180))

test('a point far off the road is dropped even when the phone claims it is accurate', () => {
  const ride = track(0, 10, (m) => m * 500) // 30 km/h north
  const bad = ride[20]
  ride[20] = { ...bad, lng: LNG + east(10_000), accuracy: 17 } // 10 km east, "17 m accurate"
  const j = buildJourney(ride, [])
  near(j.distanceM, 5000, 20)
  assert.ok(j.path.flat().every(([lng]) => lng < LNG + east(100)), 'the far point is not drawn')
})

test('a short run of wrong points that would need more than 120 km/h is dropped', () => {
  const ride = track(0, 10, (m) => m * 500)
  for (const i of [20, 21, 22]) ride[i] = { ...ride[i], lng: LNG + east(3000) }
  near(buildJourney(ride, []).distanceM, 5000, 20)
})

test('fast but possible riding, 100 km/h, is kept', () => {
  const ride = track(0, 10, (m) => m * 1667)
  near(buildJourney(ride, []).distanceM, 16_670, 30)
})

test('weak points, worse than 30 m, are left out of the line without making a gap', () => {
  const ride = track(0, 10, (m) => m * 500)
  for (let i = 1; i < ride.length - 1; i += 3) ride[i] = { ...ride[i], lng: LNG + east(60), accuracy: 45 } // zigzag
  const j = buildJourney(ride, [])
  near(j.distanceM, 5000, 20)
  assert.deepEqual(types(j), ['trip'])
  assert.equal(j.gaps.length, 0)
})

test('a stretch with only weak points is still drawn, rather than lost', () => {
  const ride = track(0, 10, (m) => m * 500).map((p) => ({ ...p, accuracy: 45 }))
  const j = buildJourney(ride, [])
  near(j.distanceM, 5000, 20)
  assert.ok(j.path.flat().length > 2)
})

// A day split into rides at long stops: drivers on long shifts go back to a base between trips
const still = (fromMin: number, toMin: number, at: number) => track(fromMin, toMin, () => at)
const lngs = (path: [number, number][][]) => path.flat().map(([, lat]) => lat)

test('a stop of 15 minutes or more ends one ride and starts the next', () => {
  const day = [...track(0, 10, (m) => m * 500), ...still(10.25, 30, 5000), ...track(30.25, 40, (m) => 5000 + (m - 30) * 500)]
  const j = buildJourney(day, [])
  assert.equal(j.rides.length, 2)
  near(j.rides[0].distanceM, 5000, 30)
  near(j.rides[1].distanceM, 5000, 30)
  assert.ok(Math.max(...lngs(j.rides[0].path)) <= LAT + 5050 * M, 'ride 1 does not include ride 2')
  assert.ok(Math.min(...lngs(j.rides[1].path)) >= LAT + 4950 * M, 'ride 2 does not include ride 1')
  near(j.rides[0].distanceM + j.rides[1].distanceM, j.distanceM, 1)
})

test('a shorter stop stays inside one ride', () => {
  const day = [...track(0, 10, (m) => m * 500), ...still(10.25, 20, 5000), ...track(20.25, 30, (m) => 5000 + (m - 20) * 500)]
  const j = buildJourney(day, [])
  assert.equal(j.rides.length, 1)
  assert.equal(j.rides[0].segments.filter((s) => s.type === 'stop').length, 1)
})

test('a break also separates two rides', () => {
  const day = [...track(0, 10, (m) => m * 500), ...track(20, 30, (m) => 5000 + (m - 20) * 500)]
  const shifts = [
    { startedAt: T0, endedAt: T0 + 10 * MIN, kind: 'work' as const },
    { startedAt: T0 + 10 * MIN, endedAt: T0 + 20 * MIN, kind: 'break' as const },
    { startedAt: T0 + 20 * MIN, endedAt: T0 + 30 * MIN, kind: 'work' as const },
  ]
  const j = buildJourney(day, shifts)
  assert.equal(j.rides.length, 2)
  assert.equal(j.rides[0].start, T0)
  assert.equal(j.rides[1].end, T0 + 30 * MIN)
})

test('standing still between two long stops is not a ride', () => {
  const day = [...track(0, 10, (m) => m * 500), ...still(10.25, 70, 5000), ...track(70.25, 80, (m) => 5000 + (m - 70) * 500)]
  assert.equal(buildJourney(day, []).rides.length, 2)
})

test('moving a few metres between two long stops, such as in a car park, is not a ride', () => {
  const day = [...track(0, 10, (m) => m * 500), ...still(10.25, 30, 5000), ...track(30.25, 32.5, (m) => 5000 + (m - 30) * 100),
    ...still(32.75, 55, 5250), ...track(55.25, 65, (m) => 5250 + (m - 55) * 500)]
  assert.equal(buildJourney(day, []).rides.length, 2)
})

test('one ride on its own has only its own line, stops and distance', () => {
  const day = [...track(0, 10, (m) => m * 500), ...still(10.25, 30, 5000), ...track(30.25, 40, (m) => 5000 + (m - 30) * 500)]
  const j = buildJourney(day, [])
  const second = onlyRide(j, 1)
  assert.deepEqual(second.path, j.rides[1].path)
  assert.equal(second.distanceM, j.rides[1].distanceM)
  assert.deepEqual(second.rides, [j.rides[1]])
  assert.ok(second.segments.every((s) => s.start >= j.rides[1].start))
})
