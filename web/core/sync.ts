// Checks what a phone sends before it reaches the database.

import type { Kind, Sense } from './journey.ts'
import type { Log } from './store.ts'

export const MAX_POINTS = 500
const MAX_SHIFTS = 100
const MAX_LOGS = 100
const MAX_DETAIL = 500
const CLOCK_TOLERANCE_MS = 10 * 60_000
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type SyncPoint = {
  id: string; shiftId: string; lat: number; lng: number; accuracy: number | null; speed: number | null; recordedAt: number
  sense: Sense | null
  /** The real time, when the phone's clock was wrong. The time it gave stays in recordedAt. */
  trueAt?: number | null
}
/** trueStartedAt and trueEndedAt: the real times, when the phone's clock was wrong. */
export type SyncShift = { id: string; kind: Kind; startedAt: number; endedAt: number | null; trueStartedAt?: number | null; trueEndedAt?: number | null }
/**
 * The phone may delete rejected items, because they can never be saved. Items with a time still to come, and no counter
 * to correct it, are in neither list: the phone's clock is ahead, so it sends them again until the time has come.
 */
type SyncBatch = { points: SyncPoint[]; shifts: SyncShift[]; logs: Log[]; rejectedIds: string[] }

const isId = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)
const between = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && v >= min && v <= max
/** The phone's counter since it was switched on, which nobody can set. boot changes with every restart. */
type Counter = { awakeMs?: unknown; boot?: unknown; duty?: unknown } | null | undefined

const MAX_AWAKE_MS = 5 * 365 * 24 * 3_600_000
/** A smaller difference may be a slow upload. */
const WRONG_CLOCK_MS = 30_000

/**
 * When this phone was switched on, by the server's clock: the time now less its counter. A slow upload makes it later,
 * so the earliest one of the same boot is kept. Null for older apps: their duty times have no counter, and correcting
 * only the positions would move them out of their duty.
 */
export function switchedOn(clock: unknown, known: { boot: number | null; bootedBy: number | null }, now: number): { boot: number; bootedBy: number } | null {
  const c = clock as Counter
  if (c?.duty !== true || !between(c.awakeMs, 0, MAX_AWAKE_MS) || !Number.isInteger(c.boot) || !between(c.boot, 0, 1e9)) return null
  const bootedBy = now - Math.round(c.awakeMs)
  return { boot: c.boot, bootedBy: known.boot === c.boot && known.bootedBy !== null ? Math.min(known.bootedBy, bootedBy) : bootedBy }
}
/** clock: the counter at the time of sending. The phone's own values are the same on every retry, only bootedBy is not. */
function parseSense(raw: any, clock: Counter, now: number): Sense | null {
  if (!raw || typeof raw !== 'object') return null
  const upTo = (v: unknown, max: number) => (between(v, 0, max) ? v : null)
  const whole = (v: unknown, max: number) => (Number.isInteger(v) ? upTo(v, max) : null)
  const awake = (v: unknown) => (between(v, 0, MAX_AWAKE_MS) ? Math.round(v) : null)
  const [awakeMs, boot, sentAt] = [awake(raw.awakeMs), whole(raw.boot, 1e9), awake(clock?.awakeMs)]
  const sense: Sense = {
    cadence: upTo(raw.cadence, 10), shake: upTo(raw.shake, 200),
    charging: typeof raw.charging === 'boolean' ? raw.charging : null,
    satellites: whole(raw.satellites, 200), awakeMs, boot,
    bootedBy: awakeMs !== null && boot !== null && sentAt !== null && boot === clock?.boot && sentAt >= awakeMs ? now - sentAt : null,
  }
  return Object.values(sense).some((v) => v !== null) ? sense : null
}
const positiveOrNull = (v: unknown) => (between(v, 0, 100_000) ? v : null)

/**
 * Times are kept exactly as sent. A late upload looks the same as a wrong phone clock from here, and a retry
 * must carry the same times, because the database keeps a point once per id and time.
 */
export function parseSync(body: unknown, now: number, bootedBy?: number): SyncBatch | null {
  const { points, shifts, logs, clock } = (body ?? {}) as { points?: unknown; shifts?: unknown; logs?: unknown; clock?: Counter }
  if (!Array.isArray(points) || !Array.isArray(shifts)) return null
  if (points.length > MAX_POINTS || shifts.length > MAX_SHIFTS) return null

  const isTime = (v: unknown): v is number => between(v, 1, now + CLOCK_TOLERANCE_MS)
  const isAhead = (v: unknown) => typeof v === 'number' && v > now + CLOCK_TOLERANCE_MS
  const on = switchedOn(clock, { boot: null, bootedBy: null }, now)
  /** The real time of something the phone counted, or null when the time it gave is right or cannot be checked. */
  const trueTime = (given: unknown, counter: Counter): number | null => {
    if (!on || typeof given !== 'number' || counter?.boot !== on.boot || !between(counter.awakeMs, 0, now - on.bootedBy)) return null
    const real = (bootedBy ?? on.bootedBy) + Math.round(counter.awakeMs)
    return Math.abs(given - real) > WRONG_CLOCK_MS ? real : null
  }
  /** A time that can be saved, though it may be wrong. */
  const isGiven = (v: unknown, real: number | null): v is number => (real === null ? isTime(v) : between(v, 1, Number.MAX_SAFE_INTEGER))
  const batch: SyncBatch = { points: [], shifts: [], logs: [], rejectedIds: [] }

  for (const s of shifts) {
    if (!isId(s?.id)) continue
    const endedAt = s.endedAt ?? null
    const [trueStartedAt, trueEndedAt] = [trueTime(s.startedAt, s.startedBy), endedAt === null ? null : trueTime(endedAt, s.endedBy)]
    if ((trueStartedAt === null && isAhead(s.startedAt)) || (trueEndedAt === null && isAhead(endedAt))) continue
    const kind = s.kind ?? 'work' // the first app version sends no kind
    if ((kind === 'work' || kind === 'break') && isGiven(s.startedAt, trueStartedAt)
      && (endedAt === null || (isGiven(endedAt, trueEndedAt) && (trueEndedAt ?? endedAt) >= (trueStartedAt ?? s.startedAt))))
      batch.shifts.push({ id: s.id, kind, startedAt: s.startedAt, endedAt, trueStartedAt, trueEndedAt })
    else batch.rejectedIds.push(s.id)
  }
  for (const p of points) {
    if (!isId(p?.id)) continue
    const trueAt = trueTime(p.recordedAt, p.sense)
    if (trueAt === null && isAhead(p.recordedAt)) continue
    if (isId(p.shiftId) && between(p.lat, -90, 90) && between(p.lng, -180, 180) && isGiven(p.recordedAt, trueAt))
      batch.points.push({
        id: p.id, shiftId: p.shiftId, lat: p.lat, lng: p.lng,
        accuracy: positiveOrNull(p.accuracy), speed: positiveOrNull(p.speed), recordedAt: p.recordedAt,
        sense: parseSense(p.sense, clock, now), trueAt,
      })
    else batch.rejectedIds.push(p.id)
  }
  for (const l of Array.isArray(logs) ? logs.slice(0, MAX_LOGS) : []) {
    if (!isId(l?.id) || isAhead(l.at)) continue
    const detail = JSON.stringify(l.detail ?? null)
    if (isTime(l.at) && typeof l.kind === 'string' && /^[a-z-]{1,30}$/.test(l.kind) && detail.length <= MAX_DETAIL)
      batch.logs.push({ id: l.id, at: Math.round(l.at), kind: l.kind, detail })
    else batch.rejectedIds.push(l.id)
  }
  return batch
}
