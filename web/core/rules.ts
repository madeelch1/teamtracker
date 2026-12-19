// Small rules shared by the API routes. Values: docs/WORKFLOWS.md

const SIGNAL_MS = 2 * 60_000
const DAY_MS = 24 * 3_600_000
const PAKISTAN_OFFSET_MS = 5 * 3_600_000
export const ATTEMPT_WINDOW_MS = 15 * 60_000
const MAX_ATTEMPTS = 5

export type Status = 'on_duty' | 'no_signal' | 'off_duty'

export function riderStatus(r: { onDuty: boolean; lastSeenAt: number | null }, now: number): Status {
  if (!r.onDuty) return 'off_duty'
  return r.lastSeenAt !== null && now - r.lastSeenAt < SIGNAL_MS ? 'on_duty' : 'no_signal'
}

/** Start and end (exclusive) of a YYYY-MM-DD day in Pakistan, or null if the date is not real. */
export function pakistanDay(date: string): { start: number; end: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const utc = Date.parse(`${date}T00:00:00Z`)
  if (Number.isNaN(utc) || new Date(utc).toISOString().slice(0, 10) !== date) return null
  const start = utc - PAKISTAN_OFFSET_MS
  return { start, end: start + DAY_MS }
}

/** True when there were too many wrong codes or passwords recently. */
export function isBlocked(failedAt: number[], now: number): boolean {
  return failedAt.filter((t) => now - t < ATTEMPT_WINDOW_MS).length >= MAX_ATTEMPTS
}
