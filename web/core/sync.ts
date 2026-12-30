// Checks what a phone sends before it reaches the database.

import type { Kind, Sense } from './journey.ts'
import type { Log, News } from './store.ts'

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
/** news: what the logs tell about location and settings, at the real time. */
type SyncBatch = { points: SyncPoint[]; shifts: SyncShift[]; logs: Log[]; rejectedIds: string[]; news?: Omit<News, 'at'> }

const isId = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)
const between = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && v >= min && v <= max
/** The phone's counter since it was switched on, which nobody can set. boot changes with every restart. */
type Counter = { awakeMs?: unknown; boot?: unknown; boots?: unknown; at?: unknown } | null | undefined

const MAX_AWAKE_MS = 5 * 365 * 24 * 3_600_000
/** The phone's own measurement can be some seconds off. */
const WRONG_CLOCK_MS = 30_000

/**
 * When the phone was switched on, by the server's clock, for its last few switch-ons. The phone measures it once and
 * sends the same value each time, so a slow or repeated upload corrects nothing differently. Empty for older apps:
 * their duty times have no counter, and correcting only the positions would move them out of their duty.
 */
function switchOns(clock: Counter): Map<number, number> {
  const list = Array.isArray(clock?.boots) ? clock.boots.slice(0, 10) : []
  return new Map(list.flatMap((b) => (Number.isInteger(b?.boot) && between(b.bootedBy, 1, Number.MAX_SAFE_INTEGER) ? [[b.boot, b.bootedBy] as const] : [])))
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

/** The newest of each counts. */
function addNews(batch: SyncBatch, kind: unknown, at: number, detail: any): void {
  const news = batch.news
  if (kind === 'location' && typeof detail?.on === 'boolean' && at > (news?.location?.at ?? 0)) batch.news = { ...news, location: { at, on: detail.on } }
  const setup = kind === 'setup' ? JSON.stringify(detail ?? null) : null
  if (setup && setup.length <= MAX_DETAIL && at > (news?.setup?.at ?? 0)) batch.news = { ...news, setup: { at, detail: setup } }
}

/**
 * Times are kept exactly as sent. A late upload looks the same as a wrong phone clock from here, and a retry
 * must carry the same times, because the database keeps a point once per id and time.
 */
export function parseSync(body: unknown, now: number): SyncBatch | null {
  const { points, shifts, logs, clock } = (body ?? {}) as { points?: unknown; shifts?: unknown; logs?: unknown; clock?: Counter }
  if (!Array.isArray(points) || !Array.isArray(shifts)) return null
  if (points.length > MAX_POINTS || shifts.length > MAX_SHIFTS) return null

  const isTime = (v: unknown): v is number => between(v, 1, now + CLOCK_TOLERANCE_MS)
  const isAhead = (v: unknown) => typeof v === 'number' && v > now + CLOCK_TOLERANCE_MS
  const boots = switchOns(clock)
  /** The real time of something the phone counted, or null when that cannot be known. */
  const realTime = (counter: Counter): number | null => {
    const on = boots.get(counter?.boot as number)
    if (on === undefined || !between(counter?.awakeMs, 0, MAX_AWAKE_MS)) return null
    const real = Math.round(on + counter.awakeMs)
    return real <= now + WRONG_CLOCK_MS ? real : null
  }
  /** The real time, only when the time the phone gave is wrong. */
  const trueTime = (given: unknown, counter: Counter): number | null => {
    const real = realTime(counter)
    return real !== null && typeof given === 'number' && Math.abs(given - real) > WRONG_CLOCK_MS ? real : null
  }
  /** A time that can be saved, though it may be wrong. */
  const isGiven = (v: unknown, real: number | null): v is number => (real === null ? isTime(v) : between(v, 1, Number.MAX_SAFE_INTEGER))
  const batch: SyncBatch = { points: [], shifts: [], logs: [], rejectedIds: [] }
  // How far the phone's clock is ahead, from app 1.4.0. Only when the times of its duties are corrected too
  const ahead = typeof clock?.at === 'number' && Math.abs(clock.at - now) > WRONG_CLOCK_MS && boots.has(clock.boot as number) ? clock.at - now : 0

  for (const s of shifts) {
    if (!isId(s?.id)) continue
    const endedAt = s.endedAt ?? null
    const trueEndedAt = endedAt === null ? null : trueTime(endedAt, s.endedBy)
    // A start that cannot be checked was as wrong as the end
    const trueStartedAt = trueEndedAt !== null && realTime(s.startedBy) === null && typeof s.startedAt === 'number'
      ? s.startedAt - (endedAt - trueEndedAt) : trueTime(s.startedAt, s.startedBy)
    const corrected = trueStartedAt !== null || trueEndedAt !== null
    if ((trueStartedAt === null && isAhead(s.startedAt)) || (trueEndedAt === null && isAhead(endedAt))) continue
    const kind = s.kind ?? 'work' // the first app version sends no kind
    if ((kind === 'work' || kind === 'break') && isGiven(s.startedAt, trueStartedAt)
      && (endedAt === null || (isGiven(endedAt, trueEndedAt) && (corrected || endedAt >= s.startedAt)))) // the store puts a corrected end after its start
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
    if (!isId(l?.id)) continue
    if (typeof l.at === 'number' && isTime(l.at - ahead)) addNews(batch, l.kind, Math.round(l.at - ahead), l.detail)
    if (isAhead(l.at)) continue
    const detail = JSON.stringify(l.detail ?? null)
    if (isTime(l.at) && typeof l.kind === 'string' && /^[a-z-]{1,30}$/.test(l.kind) && detail.length <= MAX_DETAIL)
      batch.logs.push({ id: l.id, at: Math.round(l.at), kind: l.kind, detail })
    else batch.rejectedIds.push(l.id)
  }
  return batch
}
