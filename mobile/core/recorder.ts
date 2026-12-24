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

/** What must be remembered between fixes to count distance and stops. */
export type Trail = { fix: Fix; measuredFrom: Place; stay: Place & { since: number; counted: boolean } }

/** Adds one saved fix. The server works out the exact figures later, so these are estimates. */
export function follow(trail: Trail | null, fix: Fix): { trail: Trail; movedM: number; newStop: boolean } {
  const here = { lat: fix.lat, lng: fix.lng }
  const arrived = { ...here, since: fix.recordedAt, counted: false }
  if (!trail || fix.recordedAt - trail.fix.recordedAt > GAP_MS)
    return { trail: { fix, measuredFrom: here, stay: arrived }, movedM: 0, newStop: false }

  const step = metresBetween(trail.measuredFrom, fix)
  // While it stands still, a move is GPS drift, unless it is too far for that.
  const moved = step >= (fix.speed !== null && fix.speed < STANDING_MS ? STOP_RADIUS_M : STEP_M)
  const stay = metresBetween(trail.stay, fix) > STOP_RADIUS_M ? arrived : trail.stay
  const newStop = !stay.counted && fix.recordedAt - stay.since >= STOP_MIN_MS
  return {
    trail: { fix, measuredFrom: moved ? here : trail.measuredFrom, stay: newStop ? { ...stay, counted: true } : stay },
    movedM: moved ? step : 0,
    newStop,
  }
}

/** Flat-earth distance: accurate enough between two fixes. */
function metresBetween(a: Place, b: Place): number {
  const north = (b.lat - a.lat) * 111_195
  const east = (b.lng - a.lng) * 111_195 * Math.cos((a.lat * Math.PI) / 180)
  return Math.hypot(north, east)
}
