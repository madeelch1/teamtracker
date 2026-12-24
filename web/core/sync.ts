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
}
export type SyncShift = { id: string; kind: Kind; startedAt: number; endedAt: number | null }
/**
 * The phone may delete rejected items, because they can never be saved. Items with a time still to come are in
 * neither list: the phone's clock is ahead, so it keeps them and sends them again until the time has come.
 */
type SyncBatch = { points: SyncPoint[]; shifts: SyncShift[]; logs: Log[]; rejectedIds: string[] }

const isId = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)
const between = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && v >= min && v <= max
/** The phone's counter since it was switched on, which nobody can set. boot changes with every restart. */
type Counter = { awakeMs?: unknown; boot?: unknown } | null | undefined

const MAX_AWAKE_MS = 5 * 365 * 24 * 3_600_000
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
export function parseSync(body: unknown, now: number): SyncBatch | null {
  const { points, shifts, logs, clock } = (body ?? {}) as { points?: unknown; shifts?: unknown; logs?: unknown; clock?: Counter }
  if (!Array.isArray(points) || !Array.isArray(shifts)) return null
  if (points.length > MAX_POINTS || shifts.length > MAX_SHIFTS) return null

  const isTime = (v: unknown): v is number => between(v, 1, now + CLOCK_TOLERANCE_MS)
  const isAhead = (v: unknown) => typeof v === 'number' && v > now + CLOCK_TOLERANCE_MS
  const batch: SyncBatch = { points: [], shifts: [], logs: [], rejectedIds: [] }

  for (const s of shifts) {
    if (!isId(s?.id)) continue
    const endedAt = s.endedAt ?? null
    if (isAhead(s.startedAt) || isAhead(endedAt)) continue
    const kind = s.kind ?? 'work' // the first app version sends no kind
    if ((kind === 'work' || kind === 'break') && isTime(s.startedAt) && (endedAt === null || (isTime(endedAt) && endedAt >= s.startedAt)))
      batch.shifts.push({ id: s.id, kind, startedAt: s.startedAt, endedAt })
    else batch.rejectedIds.push(s.id)
  }
  for (const p of points) {
    if (!isId(p?.id)) continue
    if (isAhead(p.recordedAt)) continue
    if (isId(p.shiftId) && between(p.lat, -90, 90) && between(p.lng, -180, 180) && isTime(p.recordedAt))
      batch.points.push({
        id: p.id, shiftId: p.shiftId, lat: p.lat, lng: p.lng,
        accuracy: positiveOrNull(p.accuracy), speed: positiveOrNull(p.speed), recordedAt: p.recordedAt,
        sense: parseSense(p.sense, clock, now),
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
