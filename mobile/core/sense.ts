// What the phone felt with each position, and what the rider should be told.

/** From our own Kotlin module. Null: this phone cannot tell. awakeMs counts since the phone was switched on. */
export type Reading = {
  cadence: number | null; shake: number | null; charging: boolean | null; satellites: number | null
  awakeMs: number; boot: number | null
}

const WEAK_AFTER_MS = 2 * 60_000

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
