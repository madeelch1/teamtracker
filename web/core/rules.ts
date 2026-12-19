// Small rules shared by the API routes. Values: docs/WORKFLOWS.md

const SIGNAL_MS = 2 * 60_000
const DAY_MS = 24 * 3_600_000
export const ATTEMPT_WINDOW_MS = 15 * 60_000
const MAX_ATTEMPTS = 5

export type Status = 'on_duty' | 'no_signal' | 'off_duty'

export function riderStatus(r: { onDuty: boolean; lastSeenAt: number | null }, now: number): Status {
  if (!r.onDuty) return 'off_duty'
  return r.lastSeenAt !== null && now - r.lastSeenAt < SIGNAL_MS ? 'on_duty' : 'no_signal'
}

/** Start and end (exclusive) of a YYYY-MM-DD day in a time zone, or null if either is not real. */
export function dayRange(date: string, timeZone: string): { start: number; end: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const utc = Date.parse(`${date}T00:00:00Z`)
  if (Number.isNaN(utc) || new Date(utc).toISOString().slice(0, 10) !== date) return null
  try {
    return { start: midnight(utc, timeZone), end: midnight(utc + DAY_MS, timeZone) }
  } catch {
    return null // not a time zone
  }
}

/** The moment it is midnight in the zone, given the same midnight in UTC. */
function midnight(utc: number, timeZone: string): number {
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  })
  const offset = (t: number) => {
    const p = Object.fromEntries(format.formatToParts(t).map((x) => [x.type, Number(x.value)]))
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - t
  }
  const guess = utc - offset(utc)
  return utc - offset(guess) // again, in case the clocks changed in between
}

/** True when there were too many wrong codes or passwords recently. */
export function isBlocked(failedAt: number[], now: number): boolean {
  return failedAt.filter((t) => now - t < ATTEMPT_WINDOW_MS).length >= MAX_ATTEMPTS
}
