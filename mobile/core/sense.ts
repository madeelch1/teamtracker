// What the phone felt with each position, and what the rider should be told.

/** From our own Kotlin module. Null: this phone cannot tell. awakeMs counts since the phone was switched on. */
export type Reading = {
  cadence: number | null; shake: number | null; charging: boolean | null; satellites: number | null
  awakeMs: number; boot: number | null
}

const JUST_NOW_MS = 5_000
const LATE_MS = 10_000
const WEAK_AFTER_MS = 2 * 60_000

/** Android may hand over several positions at once. Only the newest belong to what the phone feels now.
 * When it froze the app first, even the newest is old, and nothing fits any more. now: by the phone's clock. */
export function senseFor(reading: Reading | null, recordedAt: number, newestAt: number, now: number): Reading | null {
  if (!reading || Math.abs(now - newestAt) > LATE_MS) return null
  const ago = Math.max(0, newestAt - recordedAt)
  const awakeMs = reading.awakeMs - ago
  return ago < JUST_NOW_MS ? { ...reading, awakeMs } : { cadence: null, shake: null, charging: null, satellites: null, awakeMs, boot: reading.boot }
}

/** Whether `latest` is a newer version than `mine`. */
export function isOlder(mine: string, latest: unknown): boolean {
  const parts = (v: unknown) => (typeof v === 'string' && /^\d+\.\d+\.\d+$/.test(v) ? v.split('.').map(Number) : null)
  const [a, b] = [parts(mine), parts(latest)]
  if (!a || !b) return false
  const i = a.findIndex((n, k) => n !== b[k])
  return i >= 0 && a[i] < b[i]
}

/** since: when this stretch of work began. goodAt: the last position good enough for the route. */
export function weakGps({ since, goodAt }: { since: number | null; goodAt: number | null }, now: number): boolean {
  return since !== null && now - Math.max(since, goodAt ?? 0) >= WEAK_AFTER_MS
}
