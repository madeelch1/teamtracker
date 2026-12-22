// Checks what a phone sends before it reaches the database.

import type { Kind } from './journey.ts'

export const MAX_POINTS = 500
const MAX_SHIFTS = 100
const CLOCK_TOLERANCE_MS = 10 * 60_000
const CLOCK_OK_MS = 30_000 // a phone clock off by more than this is corrected
const CLOCK_MAX_FIX_MS = 24 * 3_600_000 // larger differences are not trusted
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type SyncPoint = {
  id: string; shiftId: string; lat: number; lng: number; accuracy: number | null; speed: number | null; recordedAt: number
}
export type SyncShift = { id: string; kind: Kind; startedAt: number; endedAt: number | null }
/** The phone may delete rejected items, because they can never be saved. */
type SyncBatch = { points: SyncPoint[]; shifts: SyncShift[]; rejectedIds: string[] }

const isId = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)
const between = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && v >= min && v <= max
const positiveOrNull = (v: unknown) => (between(v, 0, 100_000) ? v : null)

export function parseSync(body: unknown, now: number): SyncBatch | null {
  const { points, shifts, sentAt } = (body ?? {}) as { points?: unknown; shifts?: unknown; sentAt?: unknown }
  if (!Array.isArray(points) || !Array.isArray(shifts)) return null
  if (points.length > MAX_POINTS || shifts.length > MAX_SHIFTS) return null

  // Cheap phones' clocks drift. The phone says what time it thinks it is when sending, so its times can be moved by the difference.
  const drift = typeof sentAt === 'number' ? now - sentAt : 0
  const shiftBy = Math.abs(drift) > CLOCK_OK_MS && Math.abs(drift) < CLOCK_MAX_FIX_MS ? drift : 0
  const fixed = (v: unknown) => (typeof v === 'number' ? v + shiftBy : v)
  const isTime = (v: unknown): v is number => between(v, 1, now + CLOCK_TOLERANCE_MS)
  const batch: SyncBatch = { points: [], shifts: [], rejectedIds: [] }

  for (const s of shifts) {
    if (!isId(s?.id)) continue
    const startedAt = fixed(s.startedAt)
    const endedAt = fixed(s.endedAt ?? null)
    const kind = s.kind ?? 'work' // the first app version sends no kind
    if ((kind === 'work' || kind === 'break') && isTime(startedAt) && (endedAt === null || (isTime(endedAt) && endedAt >= startedAt)))
      batch.shifts.push({ id: s.id, kind, startedAt, endedAt })
    else batch.rejectedIds.push(s.id)
  }
  for (const p of points) {
    if (!isId(p?.id)) continue
    const recordedAt = fixed(p.recordedAt)
    if (isId(p.shiftId) && between(p.lat, -90, 90) && between(p.lng, -180, 180) && isTime(recordedAt))
      batch.points.push({
        id: p.id, shiftId: p.shiftId, lat: p.lat, lng: p.lng,
        accuracy: positiveOrNull(p.accuracy), speed: positiveOrNull(p.speed), recordedAt,
      })
    else batch.rejectedIds.push(p.id)
  }
  return batch
}
