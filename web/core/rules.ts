// Small rules shared by the API routes. Values: docs/WORKFLOWS.md
import type { Kind, Shift } from './journey.ts'

const SIGNAL_MS = 3 * 60_000 // phones send about once a minute, so one lost upload is not yet a lost signal
const DAY_MS = 24 * 3_600_000
export const ATTEMPT_WINDOW_MS = 15 * 60_000
const MAX_ATTEMPTS = 5

export type Status = 'on_duty' | 'on_break' | 'no_signal' | 'off_duty'

export function riderStatus(r: { onDuty: boolean; onBreak?: boolean; lastSeenAt: number | null }, now: number): Status {
  if (!r.onDuty) return 'off_duty'
  if (r.onBreak) return 'on_break'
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

/** Midnight at the start of the Monday of that date's week, or null if the date or zone is not real. */
export function weekStart(date: string, timeZone: string): number | null {
  if (!dayRange(date, timeZone)) return null
  const utc = Date.parse(`${date}T00:00:00Z`)
  const daysSinceMonday = (new Date(utc).getUTCDay() + 6) % 7
  return midnight(utc - daysSinceMonday * DAY_MS, timeZone)
}

export type Period = { start: number; end: number; dates: string[] }

/** Today, this week from Monday, or this month, up to the end of the given day. Null if anything is not real. */
export function period(name: string, date: string, timeZone: string): Period | null {
  const last = dayRange(date, timeZone)
  if (!last) return null
  const utc = Date.parse(`${date}T00:00:00Z`)
  const back = name === 'today' ? 0
    : name === 'week' ? (new Date(utc).getUTCDay() + 6) % 7
    : name === 'month' ? new Date(utc).getUTCDate() - 1
    : null
  if (back === null) return null
  const dates = Array.from({ length: back + 1 }, (_, i) => new Date(utc - (back - i) * DAY_MS).toISOString().slice(0, 10))
  return { start: dayRange(dates[0], timeZone)!.start, end: last.end, dates }
}

/** Time spent on one kind of shift between two moments. An open shift counts up to `openUntil`. */
export function timeIn(shifts: Shift[], kind: Kind, from: number, to: number, openUntil: number): number {
  return shifts
    .filter((s) => (s.kind ?? 'work') === kind)
    .reduce((sum, s) => sum + Math.max(0, Math.min(s.endedAt ?? openUntil, to) - Math.max(s.startedAt, from)), 0)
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

/** True when there were too many wrong codes recently. */
export function isBlocked(failedAt: number[], now: number): boolean {
  return failedAt.filter((t) => now - t < ATTEMPT_WINDOW_MS).length >= MAX_ATTEMPTS
}

/** True when a browser says the request came from a page on the same host. */
export const sameSite = (origin: string | null, host: string | null): boolean =>
  origin !== null && URL.canParse(origin) && new URL(origin).host === host
