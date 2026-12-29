import { test } from 'node:test'
import assert from 'node:assert/strict'
import { distanceMetres, buildJourney, onlyRide, type Point, rideEnds } from './journey.ts'
import { rideOfDay } from '../app/ui/types.ts'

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

test('a stop of 10 minutes or more ends one ride and starts the next', () => {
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
  const day = [...track(0, 10, (m) => m * 500), ...still(10.25, 17, 5000), ...track(17.25, 27, (m) => 5000 + (m - 17) * 500)]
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

// Each limit, one step either side
const steady = (kmh: number) => track(0, 10, (m) => (m * kmh * 1000) / 60)
test('the speed limit is 120 km/h', () => {
  near(buildJourney(steady(117), []).distanceM, 19_500, 50)
  const over = track(0, 10, (m) => m * 500)
  over[20] = { ...over[20], lng: LNG + east(512) } // 125 km/h from the last point
  assert.ok(buildJourney(over, []).path.flat().every(([lng]) => lng < LNG + east(100)))
})
test('after 5 minutes without a good point, a far one is trusted again', () => {
  const far = (gapS: number) => [...track(0, 2, (m) => m * 500), ...track(2, 6, (m) => 20_000 + m * 500).map((p) => ({ ...p, recordedAt: p.recordedAt + gapS * 1000 }))]
  assert.deepEqual(buildJourney(far(300), []).path.map((line) => line.length), [9, 17])
  // Sooner than that, the far points are refused until 5 minutes have passed.
  near(buildJourney(far(60), []).path.flat().length, 9, 0)
})
test('a single point 150 m away and back is dropped, however slow that would be', () => {
  const parked = track(0, 4, () => 0)
  parked[8] = { ...parked[8], lng: LNG + east(150) }
  assert.ok(buildJourney(parked, []).path.flat().every(([lng]) => lng < LNG + east(100)))
})
test('weak means worse than 30 m, and unknown accuracy is trusted', () => {
  const drawn = (accuracy: number | null) => {
    const ride = track(0, 4, (m) => m * 500)
    ride[8] = { ...ride[8], accuracy }
    return buildJourney(ride, []).path.flat().length
  }
  assert.deepEqual([drawn(30), drawn(31), drawn(null)], [17, 16, 17])
})
test('one good point is too few to draw, so the weak ones are used, up to 50 m', () => {
  const ride = (accuracy: number) => track(0, 4, (m) => m * 500).map((p, i) => ({ ...p, accuracy: i === 8 ? 10 : accuracy }))
  assert.equal(buildJourney(ride(50), []).path.flat().length, 17)
  assert.equal(buildJourney(ride(51), []).path.flat().length, 0)
})
test('a ride ends at a stop of 10 minutes, not at one a little shorter', () => {
  // The stop runs from the last point within 50 m of it to the first one beyond.
  const day = (stopMin: number) => buildJourney([...track(0, 10, (m) => m * 500), ...track(10.25, 10 + stopMin, () => 5000), ...track(10.25 + stopMin, 20 + stopMin, (m) => 5000 + (m - 10 - stopMin) * 500)], [])
  const stopOf = (j: ReturnType<typeof day>) => { const s = j.segments.find((x) => x.type === 'stop')!; return (s.end - s.start) / MIN }
  assert.deepEqual([stopOf(day(10)), day(10).rides.length], [10, 2])
  assert.deepEqual([stopOf(day(9.75)), day(9.75).rides.length], [9.75, 1])
})
test('a ride is at least 300 m', () => {
  // The stops on both sides take in the first and last 50 m or so of the move.
  const day = (metres: number) => buildJourney([...track(0, 10, (m) => m * 500), ...still(10.25, 30, 5000),
    ...track(30.25, 35, (m) => 5000 + ((m - 30) / 5) * metres), ...still(35.25, 58, 5000 + metres), ...track(58.25, 68, (m) => 5000 + metres + (m - 58) * 500)], [])
  const middle = (metres: number) => day(metres).segments.filter((s) => s.type === 'trip')[1].distanceM
  near(middle(370), 296, 2)
  near(middle(384), 307, 2)
  assert.deepEqual([day(370).rides.length, day(384).rides.length], [2, 3])
})
test('a ride keeps its gap, and its riding and stopping time', () => {
  const day = [...track(0, 5, (m) => m * 500), ...still(5.25, 12, 2500), ...track(16, 20, (m) => 2500 + (m - 12) * 500)]
  const j = buildJourney(day, [])
  assert.equal(j.rides[0].gaps.length, 1)
  const only = onlyRide(j, 0)
  assert.deepEqual([only.tripMs, only.stopMs], [j.tripMs, j.stopMs])
  assert.ok(only.tripMs > 0 && only.stopMs > 0)
  assert.equal(onlyRide(j, 9), j)
})

// Parked, on foot, back to the car. Metres north and east of the start, a point every 5 seconds.
function moves(...legs: [minutes: number, north: number, east: number, wobble?: number][]): Point[] {
  const out: Point[] = [{ id: `m${id++}`, lat: LAT, lng: LNG, accuracy: 5, recordedAt: T0 }]
  let [t, n, e] = [0, 0, 0]
  for (const [minutes, toN, toE, wobble = 0] of legs) {
    const steps = Math.round(minutes * 12)
    for (let i = 1; i <= steps; i++) {
      const [y, x] = [n + ((toN - n) * i) / steps + wobble * Math.sin(i * 2), e + ((toE - e) * i) / steps + wobble * Math.cos(i * 3)]
      out.push({ id: `m${id++}`, lat: LAT + y * M, lng: LNG + east(x), accuracy: 5, recordedAt: T0 + t * MIN + i * 5000 })
    }
    ;[t, n, e] = [t + minutes, toN, toE]
  }
  return out
}
const eastOf = (path: [number, number][][]) => path.flat().map(([lng]) => (lng - LNG) / east(1))
const parkedVisit = () => moves([5, 2500, 0], [1.5, 2500, 90], [10, 2500, 90, 15], [1.5, 2500, 0], [5, 5000, 0])

test('parking, going inside on foot and coming back is one stop, and the walk is not drawn', () => {
  const j = buildJourney(parkedVisit(), [])
  assert.deepEqual(types(j), ['trip', 'stop', 'trip'])
  near((j.segments[1].end - j.segments[1].start) / MIN, 13, 0.3)
  assert.ok(Math.max(...eastOf(j.path)) < 5, 'the line stays on the road')
  near(j.distanceM, 5000, 60) // the walk is not driving
})

test('the circle of a stop covers where the rider was', () => {
  const stop = buildJourney(parkedVisit(), []).segments[1]
  near((stop.lng! - LNG) / east(1), 80, 15)
  assert.ok(stop.radiusM! >= 25 && stop.radiusM! <= 110, String(stop.radiusM))
  const still = buildJourney(moves([2, 1000, 0], [10, 1000, 0], [2, 2000, 0]), []).segments[1]
  assert.equal(still.radiusM, 25) // never too small to see
})

test('slow traffic is not a stop, however slow, because it ends further along the road', () => {
  const jam = buildJourney(moves([5, 2500, 0], [10, 2900, 0, 4], [5, 5400, 0]), []) // 2.4 km/h
  assert.deepEqual(types(jam), ['trip'])
  assert.ok(jam.path.flat().length > 200, 'every point of the jam is drawn')
})

test('a visit under 5 minutes is not a stop', () => {
  assert.deepEqual(types(buildJourney(moves([5, 2500, 0], [2, 2500, 90], [2, 2500, 0], [5, 5000, 0]), [])), ['trip'])
})

test('a visit counts when the rider stays near and comes back near', () => {
  const visit = (out: number, back: number) => types(buildJourney(moves([5, 2500, 0], [3, 2500, out], [3, 2500, back], [5, 5000, back]), []))
  assert.deepEqual(visit(145, 0), ['trip', 'stop', 'trip'])
  assert.deepEqual(visit(300, 0), ['trip']) // too far away to be one place
  assert.deepEqual(visit(145, 120), ['trip']) // never came back
})

test('a ride split at a visit starts and ends at the car', () => {
  const j = buildJourney(moves([5, 2500, 0], [2, 2500, 90], [20, 2500, 90, 15], [2, 2500, 0], [5, 5000, 0]), [])
  assert.equal(j.rides.length, 2)
  for (const r of j.rides) assert.ok(Math.max(...eastOf(r.path)) < 5)
})

test('a short silence at the same place is part of the stop, a longer one or a move is no data', () => {
  const quiet = (silentMin: number, moved: number) => [...moves([5, 2500, 0], [6, 2500, 0]),
    ...moves([6, 0, 0], [5, 2500, 0]).map((p) => ({ ...p, lat: p.lat + (2500 + moved) * M, recordedAt: p.recordedAt + (11 + silentMin) * MIN }))]
  const j = buildJourney(quiet(9, 5), [])
  assert.deepEqual(types(j), ['trip', 'stop', 'trip'])
  near((j.segments[1].end - j.segments[1].start) / MIN, 21, 0.3)
  assert.equal(j.gaps.length, 0)
  assert.ok(types(buildJourney(quiet(11, 5), [])).includes('no_data'))
  assert.ok(types(buildJourney(quiet(9, 60), [])).includes('no_data'))
})

// Driving close to one place is still driving. Found in review, 24 December 2026.
const around = (laps: number, haltMin: number) => moves([2, 1000, 0], ...Array.from({ length: laps }, () =>
  [[0.3, 1100, 0], [haltMin, 1100, 0], [0.3, 1100, 100], [haltMin, 1100, 100], [0.3, 1000, 100], [haltMin, 1000, 100], [0.3, 1000, 0], [haltMin, 1000, 0]] as [number, number, number][]).flat(), [2, 2000, 0])

test('deliveries around one block are driven and counted, with or without halts', () => {
  for (const [laps, halt] of [[10, 0], [5, 0.7], [3, 1.5]] as const) {
    const j = buildJourney(around(laps, halt), [])
    near(j.distanceM, 2000 + laps * 400, 100)
    assert.ok(!types(j).includes('stop'), `${laps} laps with ${halt} min halts`)
  }
})

test('short runs out from the base and back are counted', () => {
  const runs = Array.from({ length: 12 }, () => [[0.4, 1000, 140], [0.4, 1000, 0], [1, 1000, 0]] as [number, number, number][]).flat()
  const j = buildJourney(moves([2, 1000, 0], ...runs, [2, 2000, 0]), [])
  near(j.distanceM, 2000 + 12 * 280, 150)
})

test('driving between two stops at the same place keeps them apart, and is drawn', () => {
  const j = buildJourney(moves([2, 1000, 0], [6, 1000, 0], [0.9, 1000, 600], [0.9, 1000, 0], [6, 1000, 0], [2, 2000, 0]), [])
  assert.deepEqual(types(j), ['trip', 'stop', 'trip', 'stop', 'trip'])
  near(j.distanceM, 3200, 120)
  assert.ok(Math.max(...eastOf(j.path)) > 590)
})

test('a silence while parked does not cost the weak points after it', () => {
  const weak = moves([10, 5000, 0]).map((p) => ({ ...p, accuracy: 40, lat: p.lat + 1000 * M, recordedAt: p.recordedAt + 13 * MIN }))
  const j = buildJourney([...moves([4, 1000, 0], [6, 1000, 0]), ...weak], [])
  near(j.distanceM, 6000, 80)
})

test('a silence that is not part of a stop is no data', () => {
  const later = moves([2, 1000, 0]).map((p) => ({ ...p, lat: p.lat + 1000 * M, recordedAt: p.recordedAt + 6 * MIN }))
  assert.deepEqual(types(buildJourney([...moves([2, 1000, 0]), ...later], [])), ['trip', 'no_data', 'trip'])
})

test('a long day of driving around one yard is worked out quickly', () => {
  const day = moves(...Array.from({ length: 900 }, (_, i) => [1, i % 2 ? 0 : 140, 0] as [number, number, number]))
  const from = performance.now()
  buildJourney(day, [])
  assert.ok(day.length > 10_000 && performance.now() - from < 500, `${Math.round(performance.now() - from)} ms`)
})

// Each limit of a stop, one step either side. The vehicle comes and goes so fast that only the stay itself counts.
type Spot = readonly [north: number, east: number]
function stay(seconds: number, where: (s: number) => Spot, skip: (s: number) => boolean = () => false): Point[] {
  const fast = 130 // metres in 5 seconds, 94 km/h
  const [first, last] = [where(0), where(seconds)]
  const spots: [number, number, number][] = [4, 3, 2, 1].map((k) => [-5 * k, first[0] - fast * k, first[1]])
  for (let s = 0; s <= seconds; s += 5) if (!skip(s)) spots.push([s, ...where(s)])
  for (const k of [1, 2, 3, 4]) spots.push([seconds + 5 * k, last[0] + fast * k, last[1]])
  return spots.map(([s, n, e]) => ({ id: `s${id++}`, lat: LAT + n * M, lng: LNG + east(e), accuracy: 5, recordedAt: T0 + s * 1000 }))
}
const stopsIn = (p: Point[]) => buildJourney(p, []).segments.filter((s) => s.type === 'stop')
const outAndBack = (seconds: number, out: number, back: number) => (s: number): Spot =>
  [0, s < seconds / 2 ? (out * s) / (seconds / 2) : out - ((out - back) * (s - seconds / 2)) / (seconds / 2)]
/** Straight lines between [second, east] marks. */
const along = (...marks: [number, number][]) => (s: number): Spot => {
  const i = Math.max(1, marks.findIndex(([t]) => t >= s))
  const [[a, x], [b, y]] = [marks[i - 1], marks[i]]
  return [0, x + ((y - x) * (s - a)) / (b - a)]
}

test('a stop is 5 minutes, not less', () => {
  assert.equal(stopsIn(stay(300, () => [0, 0])).length, 1)
  assert.equal(stopsIn(stay(295, () => [0, 0])).length, 0)
})
test('coming back means within 50 m, and staying near means within 150 m', () => {
  const found = (out: number, back: number) => stopsIn(stay(300, outAndBack(300, out, back))).length
  assert.deepEqual([found(100, 49), found(100, 52)], [1, 0])
  assert.deepEqual([found(149, 0), found(152, 0)], [1, 0])
})
test('the circle holds nine in ten of the points', () => {
  near(stopsIn(stay(300, outAndBack(300, 100, 45)))[0].radiusM!, 41, 1)
})
test('a stop begins when the vehicle has arrived, unless it came at walking pace', () => {
  const arriving = (kmh: number) => { const s = 90 / (kmh / 3.6); return stopsIn(stay(400, (t) => [Math.min(0, -90 + (t * kmh) / 3.6), 0]))[0].start - T0 - s * 1000 }
  near(arriving(12), 0, 5000)
  assert.ok(arriving(8) < -15_000, 'walking up to the place is part of the visit')
})
test('two spots reached on foot are one place up to about 150 m apart, measured from the first', () => {
  const two = (apart: number) => stopsIn(stay(1330, along([0, 0], [600, 0], [730, apart], [1330, apart]))).length
  assert.deepEqual([two(138), two(160)], [1, 2])
  assert.equal(stopsIn(stay(1980, along([0, 0], [600, 0], [690, 80], [1290, 80], [1380, 160], [1980, 160]))).length, 2)
})
test('being away for more than 2 minutes makes two stops', () => {
  const away = (out: number) => stopsIn(stay(1300, along([0, 0], [600, 0], [600 + out / 2, out], [600 + out / 2 + (out - 20) / 2, 20], [1300, 20]))).length
  assert.deepEqual([away(165), away(290)], [1, 2]) // 2 m a second: about 105 and 230 seconds away
})
test('a stop leaves no point in the line twice', () => {
  const line = buildJourney(stay(300, outAndBack(300, 100, 45)), []).path.flat().map(String)
  assert.equal(new Set(line).size, line.length)
  assert.equal(line.length, 10) // four before, arriving, leaving, four after
})
test('a silence at one place belongs to the stop up to 10 minutes and 50 m', () => {
  const kinds = (silent: number, moved: number) => types(buildJourney(stay(800 + silent, (s) => [0, s < 500 ? 0 : moved], (s) => s > 400 && s < 400 + silent), []))
  assert.ok(!kinds(600, 0).includes('no_data'))
  assert.ok(kinds(605, 0).includes('no_data'))
  assert.ok(!kinds(540, 48).includes('no_data'))
  assert.ok(kinds(540, 52).includes('no_data'))
})
test('2 minutes between points is not yet a gap', () => {
  const ride = (silent: number) => types(buildJourney([...track(0, 5, (m) => m * 500), ...track(5, 10, (m) => m * 500 + 1000).map((p) => ({ ...p, recordedAt: p.recordedAt + silent * 1000 }))], []))
  assert.deepEqual(ride(120), ['trip'])
  assert.deepEqual(ride(121), ['trip', 'no_data', 'trip'])
})
test('leaving faster than walking for 80 m is a drive, a walk or a shorter move is not', () => {
  const trip = (metres: number, seconds: number) => stopsIn(stay(600, along([0, 0], [100, 0], [100 + seconds, metres], [100 + 2 * seconds, 0], [600, 0])))
  assert.equal(trip(100, 25)[0].start, T0 + (100 + 50) * 1000) // 14 km/h: the stop begins after coming back
  assert.equal(trip(100, 45)[0].start, T0) // 8 km/h: still a visit
  assert.equal(trip(70, 20)[0].start, T0) // too short to be a drive
})

test('a jump of the GPS while parked does not split the stop, for one point or for a while', () => {
  for (const seconds of [0, 60]) {
    const stops = stopsIn(stay(900, (s) => (s >= 400 && s <= 400 + seconds ? [0, 90] : [0, 0])))
    assert.deepEqual(stops.map((s) => (s.end - s.start) / 1000), [900], `${seconds} s`)
  }
})
test('no point is drawn twice when one line has several stops', () => {
  const p = moves([2, 1000, 0], [6, 1000, 0, 3], [2, 2000, 0], [6, 2000, 0, 3], [2, 3000, 0])
  const j = buildJourney(p, [])
  assert.deepEqual(types(j), ['trip', 'stop', 'trip', 'stop', 'trip'])
  const line = j.path.flat().map(String)
  assert.equal(new Set(line).size, line.length)
})

// The phone reports its own speed. Walking stays under 10 km/h, so two faster points in a row are a drive.
const withSpeed = (p: Point[]): Point[] => p.map((x, i) => ({ ...x, speed: i ? distanceMetres(p[i - 1], x) / ((x.recordedAt - p[i - 1].recordedAt) / 1000) : 0 }))
const shuttle = (metres: number, seconds: number, waitMin: number, times: number) => withSpeed(moves([2, 1000, 0],
  ...Array.from({ length: times }, () => [[seconds / 60, 1000, metres], [waitMin, 1000, metres], [seconds / 60, 1000, 0], [waitMin, 1000, 0]] as [number, number, number][]).flat(), [2, 2000, 0]))

test('short hops between nearby shops are drives when the phone says so', () => {
  near(buildJourney(shuttle(100, 15, 0.25, 15), []).distanceM, 2000 + 15 * 200, 250)
  near(buildJourney(shuttle(65, 15, 1, 10), []).distanceM, 2000 + 10 * 130, 200)
})
test('a visit on foot stays one stop when the phone reports walking speed', () => {
  const j = buildJourney(withSpeed(moves([5, 2500, 0], [1.5, 2500, 90], [10, 2500, 90], [1.5, 2500, 0], [5, 5000, 0])), [])
  assert.deepEqual(types(j), ['trip', 'stop', 'trip'])
  near(j.distanceM, 5000, 60)
})
test('one fast reading, or a speed without moving, is not a drive', () => {
  const stopped = (at: number[], metres = 0) => stopsIn(stay(900, (s) => [0, at.includes(s) ? metres * (1 + at.indexOf(s)) : 0]).map((p) => ({ ...p, speed: at.includes((p.recordedAt - T0) / 1000) ? 11 : 0 }))).length
  assert.deepEqual([stopped([]), stopped([400]), stopped([400, 405]), stopped([400, 405], 60)], [1, 1, 1, 2])
})
test('walking is up to 10 km/h', () => {
  // Out 45 m and back twice, at one speed throughout
  const pace = (kmh: number) => stopsIn(withSpeed(stay(900, (s) => { const m = Math.max(0, s - 400) * (kmh / 3.6); return [0, m > 180 ? 0 : 45 - Math.abs(45 - (m % 90))] }))).length
  assert.deepEqual([pace(9), pace(11)], [1, 2])
})
test('moving the vehicle up to 100 m between two waits is the same place', () => {
  const moved = (metres: number) => stopsIn(withSpeed(stay(1200, along([0, 0], [600, 0], [600 + metres / 5, metres], [1200, metres])))).length
  assert.deepEqual([moved(50), moved(95), moved(125)], [1, 1, 2])
})
test('a false speed in the middle of a short visit does not lose the stop', () =>
  assert.equal(stopsIn(stay(480, () => [0, 0]).map((p) => ({ ...p, speed: [T0 + 240_000, T0 + 245_000].includes(p.recordedAt) ? 11 : 0 }))).length, 1))

/** A drive to a place, 12 minutes there, and a drive on. The walk is metres north of the car at each second. */
function visitEvery(seconds: number, walk: (s: number) => number, speed = 25 / 3.6, minutes = 12): Point[] {
  const out: Point[] = []
  const [arrive, leave] = [300, 300 + minutes * 60]
  let last = -Infinity
  for (let s = 0; s <= leave + 300; s += seconds) {
    const north = s < arrive ? s * speed : s <= leave ? arrive * speed + walk(s - arrive) : arrive * speed + (s - leave) * speed
    // As the app does: a point for every 10 m, or one a minute
    const before = out[out.length - 1]
    if (before && s - last < 60 && Math.abs(north - (before.lat - LAT) / M) < 10) continue
    out.push({ id: `w${id++}`, lat: LAT + north * M, lng: LNG, accuracy: 8, recordedAt: T0 + s * 1000 })
    last = s
  }
  return out
}
const stroll = (s: number) => (s < 60 ? s : s < 120 ? 120 - s : 0) // 60 m and back at 3.6 km/h
const theStop = (points: Point[]) => {
  const stops = buildJourney(points, []).segments.filter((s) => s.type === 'stop')
  assert.equal(stops.length, 1)
  return stops[0]
}

test('walking around during a stop is marked, standing still is not', () => {
  assert.equal(theStop(visitEvery(5, stroll)).onFoot, true)
  assert.equal(theStop(visitEvery(5, () => 0)).onFoot, undefined)
})

test('points from older apps, about 18 seconds apart, are too rough to say anything about walking', () => {
  assert.equal(theStop(visitEvery(18, stroll)).onFoot, undefined)
})

test('a walk must be 60 m, at walking pace, and leave the spot', () => {
  const to = (m: number) => (s: number) => (s < m ? s : s < 2 * m ? 2 * m - s : 0)
  assert.equal(theStop(visitEvery(5, to(50))).onFoot, true)
  assert.equal(theStop(visitEvery(5, to(20))).onFoot, undefined, 'only 40 m')
  // Back and forth over 15 m for a long time never leaves the spot
  assert.equal(theStop(visitEvery(5, (s) => Math.abs((s % 30) - 15))).onFoot, undefined)
  // The vehicle creeping forward at 9 km/h is not walking
  assert.equal(theStop(visitEvery(5, (s) => (s < 16 ? s * 2.5 : s < 32 ? 80 - s * 2.5 : 0))).onFoot, undefined)
})

test('a stop at the start of duty is judged by the drive after it', () => {
  const leaving = (every: number) => visitEvery(every, stroll).filter((p) => p.recordedAt >= T0 + 300_000)
  assert.equal(theStop(leaving(5)).onFoot, true)
  assert.equal(theStop(leaving(18)).onFoot, undefined)
})

test('a stop before the app was updated is not judged by the drive after the update', () => {
  const update = T0 + (300 + 12 * 60) * 1000
  const old = visitEvery(18, stroll).filter((p) => p.recordedAt >= T0 + 300_000 && p.recordedAt < update)
  const fresh = visitEvery(5, stroll).filter((p) => p.recordedAt >= update)
  assert.equal(theStop([...old, ...fresh]).onFoot, undefined)
})

/** Metres along the road after each second, for a drive with slow traffic in the middle. */
const traffic = (slowKmh: number, seconds: number) => (s: number) =>
  s < 300 ? s * 10 : s < 300 + seconds ? 3000 + (s - 300) * (slowKmh / 3.6) : 3000 + seconds * (slowKmh / 3.6) + (s - 300 - seconds) * 10
const drive = (at: (s: number) => number, until = 1200, every = 5): Point[] =>
  Array.from({ length: until / every + 1 }, (_, i) => ({ id: `d${id++}`, lat: LAT + at(i * every) * M, lng: LNG, accuracy: 8, recordedAt: T0 + i * every * 1000 }))

test('a slow stretch of a drive is marked with its time and line, and stays part of the ride', () => {
  const j = buildJourney(drive(traffic(5, 360)), [])
  assert.deepEqual(types(j), ['trip'])
  assert.equal(j.slow.length, 1)
  near((j.slow[0].start - T0) / 1000, 320, 25)
  near((j.slow[0].end - T0) / 1000, 640, 25)
  const [first, last] = [j.slow[0].path[0], j.slow[0].path.at(-1)!]
  near(first[1], LAT + 3030 * M, 60 * M)
  near(last[1], LAT + 3480 * M, 60 * M)
  assert.deepEqual(j.rides[0].slow, j.slow)
  assert.deepEqual(onlyRide(j, 0).slow, j.slow)
})

test('normal driving, a short crawl and a pause are not slow traffic', () => {
  assert.deepEqual(buildJourney(drive((s) => s * 10), []).slow, [])
  assert.deepEqual(buildJourney(drive(traffic(12, 360)), []).slow, [], 'faster than 10 km/h')
  assert.deepEqual(buildJourney(drive(traffic(5, 100)), []).slow, [], 'under 2 minutes')
  assert.deepEqual(buildJourney(drive(traffic(0, 200)), []).slow, [], 'standing at a shop')
})

test('a ride has only its own slow stretches', () => {
  const later = drive(traffic(5, 360)).map((p) => ({ ...p, recordedAt: p.recordedAt + 60 * MIN }))
  const j = buildJourney([...drive((s) => s * 10), ...later], [{ startedAt: T0, endedAt: T0 + 20 * MIN }, { kind: 'break', startedAt: T0 + 20 * MIN, endedAt: T0 + 60 * MIN }, { startedAt: T0 + 60 * MIN, endedAt: T0 + 80 * MIN }])
  assert.deepEqual(j.rides.map((r) => r.slow.length), [0, 1])
})

test('a stop within 100 m of the base is at the base', () => {
  const points = visitEvery(5, () => 0)
  const at = theStop(points)
  const base = (metres: number) => buildJourney(points, [], { lat: at.lat! + metres * M, lng: LNG }).segments.filter((s) => s.type === 'stop').map((s) => s.atBase)
  assert.deepEqual(base(99), [true])
  assert.deepEqual(base(101), [undefined])
  assert.equal(theStop(points).atBase, undefined, 'no base chosen')
})

const inStop = (p: Point) => p.recordedAt >= T0 + 300_000 && p.recordedAt <= T0 + 1_020_000
const CAR = 300 * 25 / 3.6 // metres north of the start
/** Drives recorded every 5 s around a stop with points at [seconds into it, metres from the car], then one a minute. */
const placed = (moves: [number, number][]) => {
  const [end, still] = moves.at(-1)!
  const rest = Array.from({ length: 11 }, (_, i): [number, number] => [(i + 1) * 60, still]).filter(([s]) => s > end)
  return [...visitEvery(5, () => 0).filter((p) => p.recordedAt <= T0 + 300_000 || p.recordedAt >= T0 + 1_020_000),
    ...[...moves, ...rest].map(([s, m]) => ({ id: `m${id++}`, lat: LAT + (CAR + m) * M, lng: LNG, accuracy: 8, recordedAt: T0 + (300 + s) * 1000 }))]
}

test('weak points that jump around inside a building are not walking', () => {
  const points = visitEvery(5, stroll).map((p) => (inStop(p) && Math.abs((p.lat - LAT) / M - CAR) > 5 ? { ...p, accuracy: 40 } : p))
  assert.equal(theStop(points).onFoot, undefined)
})

test('walking needs five moves of a drive to judge by', () => {
  const all = visitEvery(5, stroll)
  const first = all.findIndex((p) => p.recordedAt >= T0 + 300_000)
  const lead = (n: number) => theStop(all.filter((p, i) => i >= first - n && p.recordedAt <= T0 + 1_020_000)).onFoot
  assert.deepEqual([lead(0), lead(4), lead(5)], [undefined, undefined, true])
})

test('a phone that records every 10 s says enough about walking, every 15 s does not', () => {
  assert.equal(theStop(visitEvery(10, stroll)).onFoot, true)
  assert.equal(theStop(visitEvery(15, stroll)).onFoot, undefined)
})

test('walking is 1.5 to 8 km/h, for 60 m, in moves of up to 30 s', () => {
  const pace = (kmh: number) => (s: number) => { const d = s * kmh / 3.6; return d < 80 ? d : d < 160 ? 160 - d : 0 }
  assert.equal(theStop(visitEvery(5, pace(7))).onFoot, true)
  assert.equal(theStop(visitEvery(5, pace(8.5))).onFoot, undefined)
  const drift = (m: number): [number, number][] => [[10, 10], ...[1, 2, 3, 4, 3, 2, 1, 0].map((k, i): [number, number] => [40 + i * 30, 10 + k * m])]
  assert.equal(theStop(placed(drift(11))).onFoot, undefined, '1.3 km/h')
  assert.equal(theStop(placed(drift(14))).onFoot, true, '1.7 km/h')
  const out = (m: number): [number, number][] => [[10, 10], [20, 20], [30, m], [40, 20], [50, 10], [60, 0]]
  assert.equal(theStop(placed(out(29))).onFoot, undefined, '58 m')
  assert.equal(theStop(placed(out(31))).onFoot, true, '62 m')
  assert.equal(theStop(placed([[10, 10], [70, 40], [130, 10], [190, 40], [250, 0]])).onFoot, undefined, 'a minute between points')
})

test('two positions handed over 1 s apart do not make an old recording frequent', () => {
  const update = T0 + 1_020_000
  const old = visitEvery(18, stroll).filter((p) => p.recordedAt >= T0 + 300_000 && p.recordedAt < update)
  const twin = { ...old[1], id: 'twin', recordedAt: old[1].recordedAt + 1000, lat: old[1].lat + 10 * M }
  assert.equal(theStop([...old, twin, ...visitEvery(5, stroll).filter((p) => p.recordedAt >= update)]).onFoot, undefined)
})

test('the usual time between points decides about walking, not one odd one', () => {
  const rough = visitEvery(18, stroll).filter((p) => !inStop(p) || p.recordedAt === T0 + 300_000)
  const odd = { ...rough[3], id: 'odd', recordedAt: rough[3].recordedAt + 5000, lat: rough[3].lat + 35 * M }
  assert.equal(theStop([...rough, odd, ...visitEvery(5, stroll).filter(inStop)]).onFoot, undefined)
  assert.equal(theStop(visitEvery(5, stroll).filter((p) => p.recordedAt < T0 + 250_000 || p.recordedAt > T0 + 270_000)).onFoot, true)
})

test('slow is under 10 km/h, for 2 minutes and 100 m', () => {
  const found = (kmh: number, seconds: number) => buildJourney(drive(traffic(kmh, seconds)), []).slow.length
  assert.deepEqual([found(9, 360), found(11, 360)], [1, 0])
  assert.deepEqual([found(5, 170), found(5, 200)], [0, 1]) // the 45 s windows shorten the marked part by about a minute
  assert.deepEqual([found(1.5, 230), found(3, 230)], [0, 1])
})

test('two jams with normal driving between them are two slow stretches', () => {
  const one = traffic(5, 360)
  assert.equal(buildJourney(drive((s) => (s < 960 ? one(s) : one(960) + one(s - 960)), 2000), []).slow.length, 2)
})

test('a slow stretch of the first ride is not in the second', () => {
  const later = drive((s) => s * 10).map((p) => ({ ...p, recordedAt: p.recordedAt + 60 * MIN }))
  const j = buildJourney([...drive(traffic(5, 360)), ...later], [
    { startedAt: T0, endedAt: T0 + 20 * MIN }, { kind: 'break', startedAt: T0 + 20 * MIN, endedAt: T0 + 60 * MIN }, { startedAt: T0 + 60 * MIN, endedAt: T0 + 80 * MIN },
  ])
  assert.deepEqual(j.rides.map((r) => r.slow.length), [1, 0])
})

test('a day and a ride say when they start and end, and one that goes on has no end', () => {
  const T = 1_766_200_000_000, min = 60_000
  const trip = (start: number, end: number) => ({ type: 'trip' as const, start, end, distanceM: 900 })
  const segments = [{ type: 'no_data' as const, start: T, end: T + 3 * min, distanceM: 0 }, trip(T + 3 * min, T + 9 * min), { type: 'stop' as const, start: T + 9 * min, end: T + 40 * min, distanceM: 0 }, trip(T + 40 * min, T + 50 * min)]
  const ride = (s: (typeof segments)[number]) => ({ start: s.start, end: s.end, distanceM: 900, segments: [s], path: [], gaps: [], slow: [] })
  const journey = { segments, path: [], gaps: [], distanceM: 1800, tripMs: 0, stopMs: 0, rides: [ride(segments[1]), ride(segments[3])], slow: [] }
  const day = (endedAt: number | null) => ({ name: '', date: '2025-12-20', workedMs: 0, breakMs: 0, journey, shifts: [{ startedAt: T, endedAt }] })
  const ends = (d: ReturnType<typeof day>, part: number | null) => { const x = rideOfDay(JSON.parse(JSON.stringify(d)), part)!; return rideEnds(x.journey, x.shifts) }
  assert.deepEqual(ends(day(T + 50 * min), null), { start: T + 3 * min, end: T + 50 * min }, 'from the first position')
  assert.deepEqual(ends(day(null), null), { start: T + 3 * min, end: null })
  assert.deepEqual(ends(day(null), 0), { start: T + 3 * min, end: T + 9 * min }, 'an earlier ride is over')
  assert.deepEqual(ends(day(null), 1), { start: T + 40 * min, end: null }, 'the newest ride goes on')
  assert.deepEqual(ends(day(T + 50 * min), 1), { start: T + 40 * min, end: T + 50 * min })
  assert.equal(rideEnds({ ...journey, segments: [segments[0]] }, []), null, 'nothing recorded')
  const later = (type: 'no_data' | 'stop' | 'break') => ({ type, start: T + 50 * min, end: T + 80 * min, distanceM: 0 })
  assert.equal(rideEnds({ segments: [...segments, later('no_data')] }, [{ startedAt: T, endedAt: T + 80 * min }])!.end, T + 50 * min, 'silence is not part of the ride')
  for (const type of ['stop', 'break'] as const)
    assert.equal(ends({ ...day(null), journey: { ...journey, segments: [...segments, later(type)] } } as never, 1)!.end, T + 50 * min, `over at a long ${type}`)
  const again = { ...day(null), shifts: [{ startedAt: T, endedAt: T + 50 * min }, { startedAt: T + 70 * min, endedAt: null }] }
  assert.equal(ends(again as never, 1)!.end, T + 50 * min, 'the ride of an earlier duty is over')
})

/** Points every 4 s with the phone's own speed, in km/h. */
const every4 = (from: number, to: number, at: (sec: number) => [north: number, kmh: number]): Point[] => {
  const out: Point[] = []
  for (let s = from; s <= to; s += 4) out.push({ id: `d${id++}`, lat: LAT + at(s)[0] * M, lng: LNG, accuracy: 10, speed: at(s)[1] / 3.6, recordedAt: T0 + s * 1000 })
  return out
}
/** Drives 1 km, stands with the GPS wandering 12 m, then drives 1 km more. */
const pumps = (standing: number) => every4(0, 200 + standing, (s) =>
  s < 100 ? [s * 10, 36] : s <= 100 + standing ? [1000 + (s % 8 ? 12 : 0), 0] : [1000 + (s - 100 - standing) * 10, 36])

test('GPS drift while standing still adds no distance and is not drawn', () => {
  const j = buildJourney(pumps(80), [])
  assert.deepEqual(types(j), ['trip'])
  near(j.distanceM, 2000, 15)
  assert.ok(j.path[0].length < 55, `${j.path[0].length} points drawn`)
})

test('a phone that always claims to stand still is still measured', () => {
  near(buildJourney(every4(0, 600, (s) => [s * 10, 0]), []).distanceM, 6000, 60)
  near(buildJourney(every4(0, 800, (s) => [(s <= 400 ? s : 800 - s) * 10, 0]), []).distanceM, 8000, 200)
})

test('two minutes at one place is a short stop, less is not, and a full stop is not also a short one', () => {
  const long = buildJourney(pumps(180), [])
  assert.deepEqual(types(long), ['trip'], 'the trip is not cut')
  assert.equal(long.shortStops.length, 1)
  near((long.shortStops[0].end - long.shortStops[0].start) / MIN, 3, 0.4)
  near(distanceMetres(long.shortStops[0], { lat: LAT + 1000 * M, lng: LNG }), 0, 25)
  assert.equal(buildJourney(pumps(80), []).shortStops.length, 0)
  const full = buildJourney(pumps(400), [])
  assert.deepEqual(types(full), ['trip', 'stop', 'trip'])
  assert.equal(full.shortStops.length, 0)
})

test('a ride has only its own short stops', () => {
  const j = buildJourney([...pumps(180), ...every4(384, 1500, () => [2000, 0]), ...every4(1504, 1700, (s) => [2000 + (s - 1500) * 10, 36])], [])
  assert.deepEqual(j.rides.map((r) => r.shortStops.length), [1, 0])
  assert.equal(onlyRide(j, 1).shortStops.length, 0)
})

test('speeds are given only when asked for, one for each place on the line', () => {
  assert.equal('pace' in buildJourney(pumps(80), []), false)
  const j = buildJourney(pumps(80), [], null, true)
  assert.deepEqual(j.pace!.map((p) => p.length), j.path.map((p) => p.length))
  near(j.pace![0][3][1]!, 36, 0.1)
  assert.equal(j.pace![0][0][0], T0)
  assert.deepEqual(j.rides[0].pace!.map((p) => p.length), j.rides[0].path.map((p) => p.length))
  assert.ok(onlyRide(j, 0).pace)
})

test('without the phone’s speed, it is worked out from the way, but not across a gap', () => {
  const j = buildJourney([...track(0, 2, (m) => m * 600), ...track(3.5, 5, (m) => m * 600)], [], null, true)
  near(j.pace![0][2][1]!, 36, 0.5)
  assert.equal(j.pace![0][9][1], null)
})

test('drift is left out below the standing speed, before a full stop too, but a crawl is kept', () => {
  const at = (kmh: number) => every4(0, 280, (s) => (s < 100 ? [s * 10, 36] : s <= 180 ? [1000 + (s % 8 ? 12 : 0), kmh] : [1000 + (s - 180) * 10, 36]))
  near(buildJourney(at(1), []).distanceM, 2000, 15)
  assert.ok(buildJourney(at(7), []).distanceM > 2150)
  near(buildJourney(every4(0, 700, (s) => (s < 100 ? [s * 10, 36] : s <= 180 ? [1000 + (s % 8 ? 12 : 0), 0] : s < 280 ? [1000 + (s - 180) * 10, 36] : [2000, 0])), []).distanceM, 2000, 15)
})

test('End duty also ends a ride, and the next Start duty begins another', () => {
  const north = (from: number, minutes: number, metres: number): Point[] => Array.from({ length: minutes * 4 + 1 }, (_, i) => ({
    id: `${from}-${i}`, lat: 31.5 + (metres + i * 125) / 111_195, lng: 74.3, accuracy: 8, speed: 8.3, recordedAt: from + i * 15_000 }))
  const H = 3_600_000
  const start = 1_766_200_000_000
  const [morning, evening] = [{ startedAt: start, endedAt: start + 10 * 60_000 }, { startedAt: start + 10 * H, endedAt: start + 10 * H + 12 * 60_000 }]
  const points = [...north(start, 10, 0), ...north(evening.startedAt, 12, 5000)]
  const { rides } = buildJourney(points, [morning, evening], null, true)
  assert.deepEqual(rides.map((r) => [r.start, r.end]), [[start, morning.endedAt], [evening.startedAt, evening.endedAt]])
  for (const [i, metres] of [5000, 6000].entries()) assert.ok(Math.abs(rides[i].distanceM - metres) < 60, String(rides[i].distanceM))
  const soon = { startedAt: morning.endedAt + 60_000, endedAt: morning.endedAt + 13 * 60_000 }
  assert.equal(buildJourney([...north(start, 10, 0), ...north(soon.startedAt, 12, 5000)], [morning, soon]).rides.length, 2, 'also a minute later')
  const next = { startedAt: morning.endedAt, endedAt: morning.endedAt + 12 * 60_000 }
  assert.equal(buildJourney([...north(start, 10, 0), ...north(next.startedAt + 15_000, 11, 5000)], [morning, next]).rides.length, 1, 'work that goes on is one ride')
})

test('ten minutes without moving end a ride, a little less does not', () => {
  const rides = (minutes: number) => buildJourney([...track(0, 10, (m) => m * 500), ...still(10.25, 10 + minutes, 5000),
    ...track(10.25 + minutes, 20 + minutes, (m) => 5000 + (m - 10 - minutes) * 500)], []).rides.length
  assert.deepEqual([rides(9), rides(11), rides(14)], [1, 2, 2])
})

test('ten minutes without data end a ride too, wherever the rider is afterwards', () => {
  const day = (minutes: number, at: number) => buildJourney([...track(0, 10, (m) => m * 500),
    ...track(10 + minutes, 20 + minutes, (m) => at + (m - 10 - minutes) * 500)], [{ startedAt: T0, endedAt: T0 + (20 + minutes) * MIN }], null, true)
  const far = day(12, 9000)
  assert.equal(far.rides.length, 2)
  assert.deepEqual(far.rides.map((r) => r.gaps.length), [0, 0], 'no line between them')
  for (const r of far.rides) near(r.distanceM, 5000, 60)
  assert.equal(day(12, 5000).rides.length, 2, 'at the same place')
  assert.equal(day(8, 9000).rides.length, 1)
})

test('a day with one ride starts and ends with that ride, not with a duty that stood still', () => {
  const H = 60
  const night = { startedAt: T0, endedAt: T0 + 7 * MIN }
  const evening = (endedAt: number | null) => ({ startedAt: T0 + 16 * H * MIN, endedAt })
  const points = [...track(1, 4, (m) => (m % 2) * 9), ...track(16 * H, 16 * H + 20, (m) => (m - 16 * H) * 500)]
  const over = buildJourney(points, [night, evening(T0 + (16 * H + 21) * MIN)], null, true)
  assert.equal(over.rides.length, 1)
  assert.deepEqual(rideEnds(over, [night, evening(T0 + (16 * H + 21) * MIN)]), { start: T0 + 16 * H * MIN, end: T0 + (16 * H + 20) * MIN })
  assert.deepEqual(rideEnds(buildJourney(points, [night, evening(null)]), [night, evening(null)]), { start: T0 + 16 * H * MIN, end: null })
  const after = { startedAt: T0 + 18 * H * MIN, endedAt: null }
  assert.equal(rideEnds(over, [night, evening(T0 + (16 * H + 21) * MIN), after])!.end, T0 + (16 * H + 20) * MIN, 'the next duty has not moved yet')
})
