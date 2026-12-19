// Decides which GPS fixes are worth saving on the phone.

export type Fix = { lat: number; lng: number; accuracy: number | null; speed: number | null; recordedAt: number }

const MIN_MOVE_M = 10
const STILL_HERE_MS = 60_000
const MAX_ACCURACY_M = 100

export function shouldRecord(last: Fix | null, next: Fix): boolean {
  if (next.accuracy !== null && next.accuracy > MAX_ACCURACY_M) return false
  if (!last) return true
  const waited = next.recordedAt - last.recordedAt
  if (waited <= 0) return false
  return waited >= STILL_HERE_MS || metresBetween(last, next) >= MIN_MOVE_M
}

/** Flat-earth distance: accurate enough over a few metres. */
function metresBetween(a: Fix, b: Fix): number {
  const north = (b.lat - a.lat) * 111_195
  const east = (b.lng - a.lng) * 111_195 * Math.cos((a.lat * Math.PI) / 180)
  return Math.hypot(north, east)
}
