// Turns raw GPS points into trips, stops and gaps. Rules: docs/WORKFLOWS.md

export type Point = { id: string; lat: number; lng: number; accuracy: number | null; recordedAt: number }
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
}
type LngLat = [number, number]
/** path: ridden lines. gaps: straight lines across missing data. Both are [longitude, latitude] for the map. */
export type Journey = {
  segments: Segment[]; path: LngLat[][]; gaps: [LngLat, LngLat][]; distanceM: number; tripMs: number; stopMs: number
}

const STOP_RADIUS_M = 50
const STOP_MIN_MS = 5 * 60_000
const GAP_MS = 2 * 60_000
const MAX_ACCURACY_M = 50
const SPIKE_M = 100
const MAX_SPEED_MS = 120 / 3.6 // faster than this from the last good point is a GPS error
const TRUST_GAP_MS = 5 * 60_000 // after this long without a good point, start again from the next one
const GOOD_ACCURACY_M = 30 // weaker points are left out of the line when better ones are around

type LatLng = { lat: number; lng: number }

export function distanceMetres(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h))
}

export function buildJourney(points: Point[], shifts: Shift[]): Journey {
  const clean = cleanPoints(points)
  const segments: Segment[] = []
  const path: LngLat[][] = []
  const gaps: [LngLat, LngLat][] = []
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
    for (const all of splitAtGaps(inShift)) {
      const good = all.filter((p) => p.accuracy === null || p.accuracy <= GOOD_ACCURACY_M)
      const run = good.length > 1 ? good : all
      const start = run[0].recordedAt
      if (lastEnd !== null && start - lastEnd > GAP_MS) segments.push(gap(lastEnd, start))
      segments.push(...splitRun(run))
      const line = run.map((p): LngLat => [p.lng, p.lat])
      if (lastPlace) gaps.push([lastPlace, line[0]])
      path.push(line)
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
  }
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

function splitRun(run: Point[]): Segment[] {
  const stops = findStops(run)
  const out: Segment[] = []
  let at = 0
  for (const [from, to] of stops) {
    if (from > at) out.push(trip(run, at, from))
    const mean = (key: 'lat' | 'lng') => {
      const part = run.slice(from, to + 1)
      return part.reduce((sum, p) => sum + p[key], 0) / part.length
    }
    out.push({
      type: 'stop', start: run[from].recordedAt, end: run[to].recordedAt, distanceM: 0, lat: mean('lat'), lng: mean('lng'),
    })
    at = to
  }
  if (at < run.length - 1) out.push(trip(run, at, run.length - 1))
  return out
}

/** Index ranges where the rider stayed near one place for long enough. */
function findStops(run: Point[]): [number, number][] {
  const stops: [number, number][] = []
  let i = 0
  while (i < run.length) {
    let j = i
    while (j + 1 < run.length && distanceMetres(run[i], run[j + 1]) <= STOP_RADIUS_M) j++
    if (run[j].recordedAt - run[i].recordedAt < STOP_MIN_MS) {
      i++
      continue
    }
    const last = stops[stops.length - 1]
    const samePlace =
      last &&
      run[i].recordedAt - run[last[1]].recordedAt <= GAP_MS &&
      distanceMetres(run[last[0]], run[i]) <= STOP_RADIUS_M * 2
    if (samePlace) last[1] = j
    else stops.push([i, j])
    i = j + 1
  }
  return stops
}

function trip(run: Point[], from: number, to: number): Segment {
  let distanceM = 0
  for (let i = from; i < to; i++) distanceM += distanceMetres(run[i], run[i + 1])
  return { type: 'trip', start: run[from].recordedAt, end: run[to].recordedAt, distanceM }
}
