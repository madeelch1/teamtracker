// Decides which GPS fixes are worth saving, and keeps the day's distance and stops on the phone.

import type { Reading } from './sense.ts'

/** mocked is true when a fake-GPS app made the position. It is never saved. */
export type Fix = { lat: number; lng: number; accuracy: number | null; speed: number | null; recordedAt: number; mocked?: boolean; sense?: Reading | null }
type Place = { lat: number; lng: number }

const MIN_MOVE_M = 10
const STILL_HERE_MS = 55_000 // a parked phone gives a position about once a minute, sometimes a little early
const MAX_ACCURACY_M = 100
const GAP_MS = 2 * 60_000
const STEP_M = 25 // shorter moves are GPS drift
const STANDING_MS = 0.5 // slower than this, by the phone's own speed, is standing still
const STOP_RADIUS_M = 50
const STOP_MIN_MS = 5 * 60_000
const SHORT_STOP_MS = 2 * 60_000 // a wait this long does not count for the average speed
const GOOD_M = 30 // weaker positions tell no speed
const TOGETHER_MS = 60_000
const MAX_SPEED_MS = 120 / 3.6 // faster than this from the last saved position is a GPS error
const TRUST_GAP_MS = 5 * 60_000 // after this long, a far position is trusted again

export function shouldRecord(last: Fix | null, next: Fix): boolean {
  if (next.mocked) return false
  if (next.accuracy !== null && next.accuracy > MAX_ACCURACY_M) return false
  if (!last) return true
  // By the phone's counter where there is one, because the clock may be set back during duty
  const [a, b] = [last.sense, next.sense]
  if (a && b && a.boot !== null && b.boot !== null && a.boot !== b.boot) return true // restarted: the times cannot be compared
  const waited = a && b && a.boot !== null && a.boot === b.boot ? b.awakeMs - a.awakeMs : next.recordedAt - last.recordedAt
  if (waited <= 0) return false
  if (waited < TRUST_GAP_MS && metresBetween(last, next) > MAX_SPEED_MS * (waited / 1000)) return false
  return waited >= STILL_HERE_MS || metresBetween(last, next) >= MIN_MOVE_M
}

/** What must be remembered between fixes to count distance and stops. speeds: the last two, not there before version 1.3.0. */
export type Trail = { fix: Fix; measuredFrom: Place; stay: Place & { since: number; counted: boolean }; speeds?: Speed[] }
type Speed = [at: number, kmh: number | null]
/** rideMs: time riding, with waits of less than 5 minutes. movingMs: the same with less than 2 minutes, for the average. kmh: a speed that three positions in a row reached. */
export type Step = { trail: Trail; movedM: number; newStop: boolean; rideMs: number; movingMs: number; kmh: number | null }

/** Adds one saved fix. The server works out the exact figures later, so these are estimates. */
export function follow(trail: Trail | null, fix: Fix): Step {
  const here = { lat: fix.lat, lng: fix.lng }
  const arrived = { ...here, since: fix.recordedAt, counted: false }
  if (!trail || fix.recordedAt - trail.fix.recordedAt > GAP_MS)
    return { trail: { fix, measuredFrom: here, stay: arrived, speeds: speedsAfter([], fix) }, movedM: 0, newStop: false, rideMs: 0, movingMs: 0, kmh: null }

  const step = metresBetween(trail.measuredFrom, fix)
  // While it stands still, a move is GPS drift, unless it is too far for that.
  const moved = step >= (fix.speed !== null && fix.speed < STANDING_MS ? STOP_RADIUS_M : STEP_M)
  const left = metresBetween(trail.stay, fix) > STOP_RADIUS_M
  const stay = left ? arrived : trail.stay
  // A ride is a row of short stays, each ending 50 m further
  const stayed = left ? Math.max(0, fix.recordedAt - trail.stay.since) : 0
  const speeds = speedsAfter(trail.speeds ?? [], fix)
  const newStop = !stay.counted && fix.recordedAt - stay.since >= STOP_MIN_MS
  return {
    trail: { fix, measuredFrom: moved ? here : trail.measuredFrom, stay: newStop ? { ...stay, counted: true } : stay, speeds: speeds.slice(-2) },
    movedM: moved ? step : 0,
    newStop,
    rideMs: stayed < STOP_MIN_MS ? stayed : 0,
    movingMs: stayed < SHORT_STOP_MS ? stayed : 0,
    kmh: speeds === trail.speeds ? null : slowest(speeds),
  }
}

/** Up to three speeds in a row. Unchanged by a weak position. */
const speedsAfter = (before: Speed[], fix: Fix): Speed[] =>
  fix.accuracy !== null && fix.accuracy > GOOD_M ? before : [...before.slice(-2), [fix.recordedAt, fix.speed === null ? null : fix.speed * 3.6]]
/** The slowest of three in a row, so one wrong position cannot make a rider look fast. */
function slowest(speeds: Speed[]): number | null {
  if (speeds.length < 3 || speeds[2][0] - speeds[0][0] >= TOGETHER_MS) return null
  const known = speeds.flatMap(([, kmh]) => (kmh === null ? [] : [kmh]))
  return known.length < 3 ? null : Math.min(...known)
}

/** Flat-earth distance: accurate enough between two fixes. */
function metresBetween(a: Place, b: Place): number {
  const north = (b.lat - a.lat) * 111_195
  const east = (b.lng - a.lng) * 111_195 * Math.cos((a.lat * Math.PI) / 180)
  return Math.hypot(north, east)
}
