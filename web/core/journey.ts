// Turns raw GPS points into trips, stops and gaps. Rules: docs/WORKFLOWS.md

/** speed: metres a second, as the phone measured it. givenAt: the time the phone gave, only when its clock was wrong and recordedAt is corrected. */
export type Point = { id: string; lat: number; lng: number; accuracy: number | null; speed?: number | null; recordedAt: number; sense?: Sense | null; givenAt?: number }
/**
 * What app 1.2.1 and later measured with a position. Only collected for now: no rule uses it until real rides
 * show that it is right. Null: the phone could not tell.
 */
export type Sense = {
  /** Steps a second felt by the movement sensor. 0: no steps. */
  cadence: number | null
  /** How strongly the phone shook, in m/s². */
  shake: number | null
  charging: boolean | null
  satellites: number | null
  /** The phone's counter since it was switched on, which nobody can set, and which switch-on this was. */
  awakeMs: number | null
  boot: number | null
  /**
   * When the phone was switched on, at the latest, by the server's clock. A slow upload makes it later, so the earliest
   * one of the same boot is nearest the truth. That plus awakeMs is the real time of a position.
   */
  bootedBy: number | null
}
/** Time on duty is a row of shifts. A break is a shift of its own kind, between two of work. */
export type Kind = 'work' | 'break'
export type Shift = { startedAt: number; endedAt: number | null; kind?: Kind }
export type Segment = {
  type: 'trip' | 'stop' | 'no_data' | 'break'
  start: number
  end: number
  distanceM: number
  stopNumber?: number
  lat?: number
  lng?: number
  /** How far around the middle of a stop the rider was, for its circle on the map. */
  radiusM?: number
  /** The rider seems to have walked around during the stop. A guess from the GPS, so shown as possible. */
  onFoot?: true
  /** The stop is at the base the owner chose. */
  atBase?: true
}
/** Part of a drive that went very slowly, such as in traffic. A guess, so shown as possible. */
export type Slow = { start: number; end: number; path: LngLat[] }
type LngLat = [number, number]
/** path: ridden lines. gaps: straight lines across missing data. Both are [longitude, latitude] for the map. */
export type Journey = {
  segments: Segment[]; path: LngLat[][]; gaps: [LngLat, LngLat][]; distanceM: number; tripMs: number; stopMs: number
  /** The day cut into rides at every long stop, long time without data, break or End duty, so each can be shown on its own. */
  rides: Ride[]
  slow: Slow[]
  shortStops: ShortStop[]
  /** Only when asked for. For each line of path, the time and the speed in km/h at each of its places. */
  pace?: Pace[][]
}
/** Standing still for a while, but not long enough to cut the trip: fuel, a long traffic light, a quick delivery. */
export type ShortStop = { start: number; end: number; lat: number; lng: number }
/** The time, and the speed in km/h. Null: not known. */
export type Pace = [at: number, kmh: number | null]
/** One ride: from leaving a long stop to the next one. Its segments are those inside it, such as short stops. */
export type Ride = { start: number; end: number; distanceM: number; segments: Segment[]; path: LngLat[][]; gaps: [LngLat, LngLat][]; slow: Slow[]; shortStops: ShortStop[]; pace?: Pace[][] }

const STOP_RADIUS_M = 50
const STOP_MIN_MS = 5 * 60_000
const SHORT_STOP_MS = 2 * 60_000 // less is normal in traffic
const STANDING_MS = 0.5 // slower than this, by the phone's own speed, is standing still
const PACE_GAP_MS = 30_000
const VISIT_RADIUS_M = 150 // the rider may walk this far from the vehicle during a stop
const DRIVING_MS = 10 / 3.6 // faster than this is driving, not walking
const DRIVE_M = 80 // a move of at least this far, faster than walking, is a drive and ends a stop
const DRIVE_MS = [15_000, 45_000] // measured over this long
const MOVED_SHARE = 0.7 // of the way that speed would cover
const MIN_CIRCLE_M = 25
const GAP_MS = 2 * 60_000
const PARKED_GAP_MS = 10 * 60_000 // silence up to this long at one place, such as inside a building, is still the stop
const MAX_ACCURACY_M = 50
const SPIKE_M = 100
const MAX_SPEED_MS = 120 / 3.6 // faster than this from the last good point is a GPS error
const TRUST_GAP_MS = 5 * 60_000 // after this long without a good point, start again from the next one
const GOOD_ACCURACY_M = 30 // weaker points are left out of the line when better ones are around
const LONG_STOP_MS = 10 * 60_000 // a stop, or a time without data, this long ends a ride
const MIN_RIDE_M = 300 // less than this between two long stops is moving around, not a ride
const BASE_RADIUS_M = 100
const WALK_MS = [1.5 / 3.6, 8 / 3.6] // slower is GPS drift, faster is a vehicle
const WALK_STEP_MS = 30_000
const STEP_M = 9 // the phone records a move of 10 m, by a slightly different formula
const WALK_M = 60 // walked in all
const WALK_AWAY_M = 25 // and at least this far from where the stop began
const OFTEN_MS = 10_000 // app 1.1.3 and later record a moving phone every 5 seconds, older ones every 16 or more
const SLOW_MS = 10 / 3.6
const SLOW_WINDOW_MS = 45_000 // speed is judged over this long before and after each point
const SLOW_MIN_MS = 2 * 60_000
const SLOW_MIN_M = 100 // it must get along the road, or it is a pause

export type LatLng = { lat: number; lng: number }

export function distanceMetres(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h))
}

/** base: the place the owner chose, if any. withPace: also the speeds, which only the owner may see. */
export function buildJourney(points: Point[], shifts: Shift[], base: LatLng | null = null, withPace = false): Journey {
  const clean = cleanPoints(points)
  const segments: Segment[] = []
  const path: LngLat[][] = []
  const gaps: [LngLat, LngLat][] = []
  const drawn: Point[][] = []
  const slow: Slow[] = []
  const shortStops: ShortStop[] = []
  const windows: { startedAt: number | null; endedAt: number | null; kind?: Kind }[] = shifts.length
    ? [...shifts].sort((a, b) => a.startedAt - b.startedAt)
    : [{ startedAt: null, endedAt: null }]

  for (const { startedAt, endedAt, kind } of windows) {
    if (kind === 'break') {
      segments.push({ type: 'break', start: startedAt!, end: endedAt ?? startedAt!, distanceM: 0 })
      continue
    }
    const inShift = clean.filter(
      (p) => p.recordedAt >= (startedAt ?? -Infinity) && p.recordedAt <= (endedAt ?? Infinity),
    )
    let lastEnd = startedAt
    let lastPlace: LngLat | null = null
    for (const run of joinParked(splitAtGaps(inShift).map(goodPoints))) {
      const start = run[0].recordedAt
      if (lastEnd !== null && start - lastEnd > GAP_MS) segments.push(gap(lastEnd, start))
      const parts = splitRun(run)
      for (const s of parts.segments) {
        if (s.type === 'trip') {
          const way = run.filter((p) => p.recordedAt >= s.start && p.recordedAt <= s.end)
          slow.push(...slowParts(way))
          shortStops.push(...shortStopsOf(way))
        }
        else {
          if (base && distanceMetres(base, { lat: s.lat!, lng: s.lng! }) <= BASE_RADIUS_M) s.atBase = true
          if (walkedAround(s, inShift)) s.onFoot = true
        }
      }
      segments.push(...parts.segments)
      const line = parts.line.map((p): LngLat => [p.lng, p.lat])
      if (lastPlace) gaps.push([lastPlace, line[0]])
      path.push(line)
      drawn.push(parts.line)
      lastPlace = line[line.length - 1]
      lastEnd = run[run.length - 1].recordedAt
    }
    if (endedAt !== null && lastEnd !== null && endedAt - lastEnd > GAP_MS) segments.push(gap(lastEnd, endedAt))
  }

  let stopNumber = 0
  for (const s of segments) if (s.type === 'stop') s.stopNumber = ++stopNumber
  const time = (type: Segment['type']) =>
    segments.filter((s) => s.type === type).reduce((sum, s) => sum + s.end - s.start, 0)
  return {
    segments,
    path,
    gaps,
    distanceM: segments.reduce((sum, s) => sum + s.distanceM, 0),
    tripMs: time('trip'),
    stopMs: time('stop'),
    rides: splitRides(segments, offDuty(windows), drawn, slow, shortStops, withPace),
    slow,
    shortStops,
    ...(withPace && { pace: drawn.map(paceOf) }),
  }
}

/** The journey narrowed to one ride, for showing that ride alone on the map. */
export function onlyRide(journey: Journey, index: number): Journey {
  const ride = journey.rides[index]
  if (!ride) return journey
  const time = (type: Segment['type']) => ride.segments.filter((s) => s.type === type).reduce((sum, s) => sum + s.end - s.start, 0)
  return { segments: ride.segments, path: ride.path, gaps: ride.gaps, distanceM: ride.distanceM, tripMs: time('trip'), stopMs: time('stop'), rides: [ride], slow: ride.slow, shortStops: ride.shortStops, ...(ride.pace && { pace: ride.pace }) }
}

/** When the drawn line starts and ends: with its only ride, if there is one. No end while the ride goes on. */
export function rideEnds(journey: Pick<Journey, 'segments'> & { rides?: Pick<Ride, 'start' | 'end' | 'segments'>[] }, shifts: Shift[]): { start: number; end: number | null } | null {
  const duty = shifts.at(-1)
  if (journey.rides?.length === 1) {
    const [ride] = journey.rides
    const goesOn = duty?.endedAt === null && ride.end >= duty.startedAt && journey.segments.at(-1)?.start === ride.segments.at(-1)?.start
    return { start: ride.start, end: goesOn ? null : ride.end }
  }
  const seen = journey.segments.filter((s) => s.type === 'trip' || s.type === 'stop')
  return seen.length ? { start: seen[0].start, end: duty?.endedAt == null ? null : seen[seen.length - 1].end } : null
}

/** The times between End duty and the next Start duty. Work that goes on has none. */
function offDuty(windows: { startedAt: number | null; endedAt: number | null }[]): Cut[] {
  return windows.slice(1).flatMap(({ startedAt }, i) => {
    const { endedAt } = windows[i]
    return endedAt !== null && startedAt !== null && startedAt > endedAt ? [{ start: endedAt, end: startedAt }] : []
  })
}

type Cut = { start: number; end: number }
/** Cuts the day at every long stop, long time without data, break and End duty. A stretch without any riding is not a ride. */
function splitRides(segments: Segment[], offDuty: Cut[], drawn: Point[][], slow: Slow[], shortStops: ShortStop[], withPace: boolean): Ride[] {
  const long = segments.filter((s) => s.type === 'break' || ((s.type === 'stop' || s.type === 'no_data') && s.end - s.start >= LONG_STOP_MS))
  const cuts = [...long, ...offDuty].sort((a, b) => a.start - b.start || a.end - b.end)
  const bounds = [-Infinity, ...cuts.flatMap((c) => [c.start, c.end]), Infinity]
  const rides: Ride[] = []
  for (let i = 0; i < bounds.length; i += 2) {
    const [from, to] = [bounds[i], bounds[i + 1]]
    const inside = segments.filter((s) => s.type !== 'break' && s.start >= from && s.end <= to)
    if (inside.reduce((sum, s) => sum + s.distanceM, 0) < MIN_RIDE_M) continue
    const runs = drawn.map((run) => run.filter((p) => p.recordedAt >= from && p.recordedAt <= to)).filter((run) => run.length > 1)
    if (!runs.length) continue
    const path = runs.map((run) => run.map((p): LngLat => [p.lng, p.lat]))
    rides.push({
      start: runs[0][0].recordedAt,
      end: runs[runs.length - 1][runs[runs.length - 1].length - 1].recordedAt,
      distanceM: inside.reduce((sum, s) => sum + s.distanceM, 0),
      segments: inside,
      path,
      gaps: path.slice(1).map((line, k): [LngLat, LngLat] => [path[k][path[k].length - 1], line[0]]),
      slow: slow.filter((s) => s.start >= from && s.end <= to),
      shortStops: shortStops.filter((s) => s.start >= from && s.end <= to),
      ...(withPace && { pace: runs.map(paceOf) }),
    })
  }
  return rides
}

const gap = (start: number, end: number): Segment => ({ type: 'no_data', start, end, distanceM: 0 })

function cleanPoints(points: Point[]): Point[] {
  const unique = [...new Map(points.map((p) => [p.id, p])).values()]
    .filter((p) => p.accuracy === null || p.accuracy <= MAX_ACCURACY_M)
    .sort((a, b) => a.recordedAt - b.recordedAt || (a.id < b.id ? -1 : 1))
  // A single point that jumps away and straight back is a GPS error.
  const steady = unique.filter((p, i) => {
    const prev = unique[i - 1]
    const next = unique[i + 1]
    if (!prev || !next) return true
    const jumpedBack = distanceMetres(prev, next) < STOP_RADIUS_M
    return !(jumpedBack && distanceMetres(prev, p) > SPIKE_M && distanceMetres(p, next) > SPIKE_M)
  })
  // A point the rider could not have reached from the last good one is a GPS error, whatever accuracy it claims.
  const kept: Point[] = []
  for (const p of steady) {
    const last = kept[kept.length - 1]
    const ms = last ? p.recordedAt - last.recordedAt : 0
    if (last && ms < TRUST_GAP_MS && distanceMetres(last, p) > MAX_SPEED_MS * Math.max(ms / 1000, 1)) continue
    kept.push(p)
  }
  return kept
}

/** Continuous runs of points. A lone point cannot show movement, so it is left out. */
function splitAtGaps(points: Point[]): Point[][] {
  const runs: Point[][] = []
  points.forEach((p, i) => {
    if (i === 0 || p.recordedAt - points[i - 1].recordedAt > GAP_MS) runs.push([])
    runs[runs.length - 1].push(p)
  })
  return runs.filter((r) => r.length > 1)
}

function goodPoints(run: Point[]): Point[] {
  const good = run.filter((p) => p.accuracy === null || p.accuracy <= GOOD_ACCURACY_M)
  return good.length > 1 ? good : run
}

/** Joins two runs when the silence between them falls inside a stop, such as when a parked phone goes quiet. */
function joinParked(runs: Point[][]): Point[][] {
  const out: Point[][] = []
  for (const run of runs) {
    const before = out[out.length - 1]
    const last = before?.[before.length - 1]
    if (last && run[0].recordedAt - last.recordedAt <= PARKED_GAP_MS && distanceMetres(last, run[0]) <= STOP_RADIUS_M) {
      const near = before.filter((p) => last.recordedAt - p.recordedAt <= STOP_MIN_MS)
      const next = run.filter((p) => p.recordedAt - run[0].recordedAt <= STOP_MIN_MS)
      if (findStops([...near, ...next]).some(([from, to]) => from < near.length && to >= near.length)) {
        out[out.length - 1] = [...before, ...run]
        continue
      }
    }
    out.push(run)
  }
  return out
}

/** The parts of a run, and its line. What happens during a stop, such as walking inside a building, is not drawn. */
function splitRun(run: Point[]): { segments: Segment[]; line: Point[] } {
  const segments: Segment[] = []
  const line: Point[] = []
  let at = 0
  for (const [from, to] of findStops(run)) {
    const way = withoutDrift(run.slice(at, from + 1))
    if (from > at) segments.push(trip(way))
    line.push(...way.slice(line.length ? 1 : 0))
    segments.push(stop(run.slice(from, to + 1)))
    line.push(run[to])
    at = to
  }
  const way = withoutDrift(run.slice(at))
  if (way.length > 1) segments.push(trip(way))
  line.push(...way.slice(line.length ? 1 : 0))
  return { segments, line }
}

const standing = (p: Point) => p.speed != null && p.speed < STANDING_MS
/**
 * Leaves out what the GPS wanders while the vehicle stands still, so it adds no distance. The place where it began to
 * stand stays. A phone that wrongly reports no speed is still followed, because it soon gets too far away.
 */
function withoutDrift(points: Point[]): Point[] {
  const kept: Point[] = []
  points.forEach((p, i) => {
    const last = kept[kept.length - 1]
    if (last && i < points.length - 1 && standing(p) && standing(last) && distanceMetres(last, p) <= STOP_RADIUS_M) return
    kept.push(p)
  })
  return kept
}

/** The speed at each place of a line: what the phone measured, or else the way since the place before. */
function paceOf(line: Point[]): Pace[] {
  return line.map((p, i) => {
    const before = line[i - 1]
    const ms = before ? p.recordedAt - before.recordedAt : Infinity
    const kmh = p.speed != null ? p.speed * 3.6 : ms > 0 && ms <= PACE_GAP_MS ? (distanceMetres(before, p) / ms) * 3600 : null
    return [p.recordedAt, kmh === null ? null : Math.round(kmh * 10) / 10]
  })
}

function shortStopsOf(way: Point[]): ShortStop[] {
  return findStops(way, SHORT_STOP_MS).map(([from, to]) => {
    const { start, end, lat, lng } = stop(way.slice(from, to + 1))
    return { start, end, lat: lat!, lng: lng! }
  })
}

function stop(points: Point[]): Segment {
  const mean = (key: 'lat' | 'lng') => points.reduce((sum, p) => sum + p[key], 0) / points.length
  const middle = { lat: mean('lat'), lng: mean('lng') }
  const away = points.map((p) => distanceMetres(middle, p)).sort((a, b) => a - b)
  return {
    type: 'stop', start: points[0].recordedAt, end: points[points.length - 1].recordedAt, distanceM: 0, ...middle,
    radiusM: Math.max(MIN_CIRCLE_M, Math.round(away[Math.floor((away.length - 1) * 0.9)])),
  }
}

/**
 * Whether the rider seems to have walked during a stop. Only when the phone recorded often enough on the way there,
 * or on the way out: points far apart jump around a parked phone in the same way.
 */
function walkedAround(stop: Segment, points: Point[]): boolean {
  const good = points.filter((p) => p.accuracy === null || p.accuracy <= GOOD_ACCURACY_M)
  const steps = (from: number, to: number) => {
    const part = good.filter((p) => p.recordedAt >= from && p.recordedAt <= to)
    return part.slice(1).map((p, i) => ({ ms: p.recordedAt - part[i].recordedAt, metres: distanceMetres(part[i], p), away: distanceMetres(part[0], p) }))
  }
  const waits = [steps(stop.start - 2 * STOP_MIN_MS, stop.start), steps(stop.end, stop.end + 2 * STOP_MIN_MS)]
    .map((way) => way.filter((s) => s.metres >= STEP_M && s.ms <= 2 * WALK_STEP_MS).map((s) => s.ms).sort((a, b) => a - b))
    .find((way) => way.length >= 5)
  if (!waits || waits[Math.floor(waits.length / 2)] > OFTEN_MS) return false
  const inside = steps(stop.start, stop.end)
  if (!inside.some((s) => s.metres >= STEP_M && s.ms > 2000 && s.ms <= OFTEN_MS)) return false // the stop itself was recorded often too
  const pace = (s: { ms: number; metres: number }) => s.metres / Math.max(s.ms / 1000, 1)
  const walked = inside.filter((s) => s.ms <= WALK_STEP_MS && pace(s) >= WALK_MS[0] && pace(s) <= WALK_MS[1])
  return walked.reduce((sum, s) => sum + s.metres, 0) >= WALK_M && inside.some((s) => s.away >= WALK_AWAY_M)
}

/** Stretches of a drive under 10 km/h that still got along the road. */
function slowParts(trip: Point[]): Slow[] {
  const far = [0]
  for (let i = 1; i < trip.length; i++) far.push(far[i - 1] + distanceMetres(trip[i - 1], trip[i]))
  const parts: [number, number][] = []
  let [a, b] = [0, 0]
  trip.forEach((p, i) => {
    while (p.recordedAt - trip[a].recordedAt > SLOW_WINDOW_MS) a++
    while (b < trip.length - 1 && trip[b + 1].recordedAt - p.recordedAt <= SLOW_WINDOW_MS) b++
    const seconds = (trip[b].recordedAt - trip[a].recordedAt) / 1000
    if (seconds * 1000 <= SLOW_WINDOW_MS || (far[b] - far[a]) / seconds >= SLOW_MS) return
    const last = parts[parts.length - 1]
    if (last && i - last[1] <= 2) last[1] = i
    else parts.push([i, i])
  })
  return parts
    .filter(([from, to]) => trip[to].recordedAt - trip[from].recordedAt >= SLOW_MIN_MS && distanceMetres(trip[from], trip[to]) >= SLOW_MIN_M)
    .map(([from, to]) => ({ start: trip[from].recordedAt, end: trip[to].recordedAt, path: trip.slice(from, to + 1).map((p): LngLat => [p.lng, p.lat]) }))
}

/**
 * For each point, where the latest drive to it began: by the phone's own speed, and by how far apart the points are.
 * Older apps often report no speed. A jump of the GPS has no points along the way, so it is not a drive. -1 for none.
 */
function drivesTo(run: Point[]): { bySpeed: number[]; byDistance: number[] } {
  const onTheWay = (a: Point, b: Point, between: Point[], metres: number) =>
    !between.length || between.some((q) => distanceMetres(a, q) < metres * 0.85 && distanceMetres(q, b) < metres * 0.85)
  const fast = (p: Point) => (p.speed ?? 0) > DRIVING_MS
  const bySpeed = run.map((p, i) => {
    const before = run[i - 1]
    if (!before || !fast(before) || !fast(p)) return -1
    const ms = p.recordedAt - before.recordedAt
    // The phone must also have moved: a parked phone sometimes reports a speed.
    return ms <= DRIVE_MS[1] && distanceMetres(before, p) > (DRIVING_MS * MOVED_SHARE * ms) / 1000 ? i - 1 : -1
  })
  const byDistance = run.map((p, i) => {
    for (let k = i - 1; k >= 0; k--) {
      const ms = p.recordedAt - run[k].recordedAt
      if (ms > DRIVE_MS[1]) return -1
      const metres = distanceMetres(run[k], p)
      if (ms >= DRIVE_MS[0] && metres >= DRIVE_M && metres > (DRIVING_MS * ms) / 1000 && onTheWay(run[k], p, run.slice(k + 1, i), metres)) return k
    }
    return -1
  })
  return { bySpeed, byDistance }
}

/**
 * Index ranges where the vehicle stood still for long enough. The rider may walk around the place, but comes back to
 * where the stop began. Slow traffic does not: it ends further along the road. Driving around the place ends the stop.
 */
function findStops(run: Point[], minMs = STOP_MIN_MS): [number, number][] {
  const stops: [number, number][] = []
  const { bySpeed, byDistance } = drivesTo(run)
  /** The last point near the start of the stop, before the rider went too far to be at one place. */
  const back = (i: number) => {
    let last = i
    for (let j = i + 1; j < run.length; j++) {
      const away = distanceMetres(run[i], run[j])
      // A drive that began before the stop is the arrival. Without the phone's speed, small moves may be GPS drift.
      if (away > VISIT_RADIUS_M || bySpeed[j] >= i || (away > STOP_RADIUS_M && byDistance[j] >= 0)) break
      if (away <= STOP_RADIUS_M) last = j
    }
    return last
  }
  const long = (i: number, j: number) => run[j].recordedAt - run[i].recordedAt >= minMs
  let i = 0
  while (i < run.length) {
    if (!long(i, back(i))) {
      i++
      continue
    }
    // Still driving up to the place: the stop begins where the vehicle does.  A short stop also trusts the phone's speed.
    while (!(minMs < STOP_MIN_MS && standing(run[i])) && distanceMetres(run[i], run[i + 1]) > (DRIVING_MS * (run[i + 1].recordedAt - run[i].recordedAt)) / 1000 && long(i + 1, back(i + 1))) i++
    const j = back(i)
    const last = stops[stops.length - 1]
    const samePlace =
      last &&
      run[i].recordedAt - run[last[1]].recordedAt <= GAP_MS &&
      distanceMetres(run[last[0]], run[i]) <= STOP_RADIUS_M * 2 &&
      // Moving the vehicle to a better spot nearby is not a drive.
      (trip(run.slice(last[1], i + 1)).distanceM < DRIVE_M || !run.some((_, k) => k > last[1] && k <= i && (bySpeed[k] >= last[1] || byDistance[k] >= last[1])))
    if (samePlace) last[1] = j
    else stops.push([i, j])
    i = j + 1
  }
  return stops
}

function trip(way: Point[]): Segment {
  let distanceM = 0
  for (let i = 1; i < way.length; i++) distanceM += distanceMetres(way[i - 1], way[i])
  return { type: 'trip', start: way[0].recordedAt, end: way[way.length - 1].recordedAt, distanceM }
}
