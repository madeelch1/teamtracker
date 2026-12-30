// What an owner should know at once about a rider: location off, no connection, not started, a phone that is not ready.
import { today } from './format.ts'
import { dayRange, riderStatus, type Status } from './rules.ts'
import type { RiderRow } from './store.ts'

const MIN = 60_000
const DAY_MS = 24 * 60 * MIN
/** The phone notes that location is off a moment before the duty is saved, and may still hand over a last position. */
const NEAR_MS = MIN
/** Without positions the phone is in touch every 15 minutes. One lost upload is not yet a lost phone. */
const TOUCH_MS = 35 * MIN
const OFFLINE_MS = 20 * MIN
const LATE_MS = 15 * MIN
const IN_USE_MS = 7 * DAY_MS

type OnDuty = Pick<RiderRow, 'onDuty' | 'onBreak' | 'since' | 'lastSeenAt' | 'contactAt' | 'locationOffAt' | 'locationOnAt'>
type Rider = OnDuty & Pick<RiderRow, 'joined' | 'dutyEndedAt' | 'dutyFrom' | 'dutyTo' | 'setup'>
export type Warning = { kind: 'off' | 'offline' | 'late'; since: number } | { kind: 'setup'; missing: number }
/** said: only the rider's word. no: the rider does not want it. */
export type Item = { key: 'location' | 'notifications' | 'battery' | 'automatic' | 'autostart'; state: 'ok' | 'missing' | 'said' | 'no' }

/** Since when location is off in this duty, or null. */
export function offSince(r: OnDuty): number | null {
  const { onDuty, onBreak, locationOffAt: off, lastSeenAt } = r
  const since = r.since ?? 0
  if (!onDuty || onBreak || off === null || off < since - NEAR_MS || (lastSeenAt ?? 0) > off + NEAR_MS) return null
  return Math.max(off, since)
}
const inTouch = (r: OnDuty, now: number) => r.contactAt !== null && now - r.contactAt < TOUCH_MS

/** Without location there are no positions, so being in touch is enough. */
export const statusOf = (r: OnDuty, now: number): Status => (offSince(r) !== null && inTouch(r, now) ? 'on_duty' : riderStatus(r, now))

/** Until when an open shift counts as worked: the last sign of the rider, if the signal is lost. */
export function workedUntil(r: OnDuty, now: number): number {
  if (statusOf(r, now) !== 'no_signal') return now
  // Location that is on again was off until then, with the phone in touch
  const sign = offSince(r) === null ? r.locationOnAt : r.contactAt
  return Math.max(r.lastSeenAt ?? 0, sign ?? 0, r.since ?? 0) || now
}

/** When the duty hours that are going on now began, in the zone of the owner. Null outside them. */
export function hoursBegan(from: number, to: number, now: number, zone: string): number | null {
  const start = dayRange(today(now, zone), zone)!.start
  const minute = (now - start) / MIN
  if (from < to) return minute >= from && minute < to ? start + from * MIN : null
  if (minute >= from) return start + from * MIN
  return minute < to ? dayRange(today(start - 1, zone), zone)!.start + from * MIN : null
}

function read(setup: string | null): Record<string, unknown> | null {
  try {
    const s = JSON.parse(setup ?? 'null')
    return s && ['always', 'using', 'none'].includes(s.location) ? s : null
  } catch {
    return null
  }
}

/** The settings the phone reported. Null when it did not, as in older apps. */
export function setupItems(setup: string | null, autoStart: boolean): Item[] | null {
  const s = read(setup)
  if (!s) return null
  const is = (ok: boolean) => (ok ? 'ok' : 'missing')
  return [
    { key: 'location', state: is(s.location === 'always') },
    { key: 'notifications', state: is(s.notifications === true) },
    { key: 'battery', state: is(s.battery === true) },
    ...(autoStart ? [{ key: 'automatic', state: s.agreed === false ? 'no' : is(s.agreed === true && s.activity === true) } as const] : []),
    ...(typeof s.autostart === 'boolean' ? [{ key: 'autostart', state: s.autostart ? 'said' : 'missing' } as const] : []),
  ]
}

/** One at a time, the most urgent first. */
export function warningOf(r: Rider, autoStart: boolean, now: number, zone: string): Warning | null {
  const last = Math.max(r.lastSeenAt ?? 0, r.contactAt ?? 0)
  if (statusOf(r, now) === 'no_signal' && last > 0 && now - last >= OFFLINE_MS) return { kind: 'offline', since: Math.max(last, r.since ?? 0) }
  const off = offSince(r)
  if (off !== null) return { kind: 'off', since: off }
  const began = hoursBegan(r.dutyFrom, r.dutyTo, now, zone)
  if (!r.onDuty && r.joined && began !== null && now - began >= LATE_MS && (r.dutyEndedAt ?? 0) < began && now - last < IN_USE_MS) return { kind: 'late', since: began }
  const missing = setupItems(r.setup, autoStart)?.filter((i) => i.state === 'missing').length ?? 0
  return missing ? { kind: 'setup', missing } : null
}
