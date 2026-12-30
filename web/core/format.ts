// Text shown on the website. Without a time zone, times are in the viewer's own.
import type { Journey, Ride } from './journey.ts'
import type { Status } from './rules.ts'
import type { Item, Warning } from './warnings.ts'

export const STATUS_WORDS: Record<Status, string> = { on_duty: 'On duty', on_break: 'On a break', no_signal: 'No signal', off_duty: 'Off duty' }
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function duration(ms: number): string {
  const minutes = Math.round(ms / 60_000)
  if (ms <= 0) return '0 min'
  if (minutes < 1) return 'under 1 min'
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return [h && `${h} h`, m && `${m} min`].filter(Boolean).join(' ')
}

/** 3:42 for 3 hours and 42 minutes. */
export function hours(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60_000)
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
}

export const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
export const kilometres = (m: number) => `${(m / 1000).toFixed(1)} km`
export const miles = (m: number) => `${(m / 1609.344).toFixed(1)} miles`
export const clock = (t: number, timeZone?: string) =>
  new Date(t).toLocaleTimeString('en-US', { timeZone, hour: 'numeric', minute: '2-digit' }).replace(/\s/, ' ')
/** 420 is 7 AM. */
export const minuteOfDay = (m: number) => `${Math.floor(m / 60) % 12 || 12}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''} ${m < 720 ? 'AM' : 'PM'}`
/** YYYY-MM-DD */
export const today = (t: number, timeZone?: string) => new Date(t).toLocaleDateString('en-CA', { timeZone })

export function shortDate(date: string): string {
  const [, month, day] = date.split('-').map(Number)
  return `${day} ${MONTHS[month - 1]}`
}

export function statusNote(
  r: { status: Status; lastSeenAt: number | null; dutyEndedAt: number | null; since?: number | null }, now: number, timeZone?: string,
): string {
  const when = (t: number) => (today(t, timeZone) === today(now, timeZone) ? clock(t, timeZone) : `${shortDate(today(t, timeZone))}, ${clock(t, timeZone)}`)
  if (r.status === 'off_duty') {
    if (r.dutyEndedAt === null) return 'No duty yet'
    return today(r.dutyEndedAt, timeZone) === today(now, timeZone) ? `Duty ended at ${clock(r.dutyEndedAt, timeZone)}` : `Last duty ended ${when(r.dutyEndedAt)}`
  }
  if (r.status === 'on_break') return r.since ? `On a break since ${when(r.since)}` : 'On a break'
  if (r.lastSeenAt === null) return 'Waiting for the first position'
  const age = Math.max(0, now - r.lastSeenAt)
  if (r.status === 'on_duty') return `Updated ${count(Math.round(age / 1000), 'second')} ago`
  return today(r.lastSeenAt, timeZone) === today(now, timeZone) ? `Last seen ${when(r.lastSeenAt)}, ${duration(age)} ago` : `Last seen ${when(r.lastSeenAt)}`
}

/** What is known about a stop. Walking is a guess from the GPS, so it says possible. */
export function stopWords(s: { start: number; end: number; onFoot?: boolean; atBase?: boolean }): string {
  const long = duration(s.end - s.start)
  if (s.atBase) return `At the base ${long}`
  return s.onFoot ? `On foot ${long} (possible)` : `Here ${long}`
}

/** Whether the rides are listed. One ride is, when the day has more than that ride, such as a duty without any riding. */
export const hasRideList = ({ segments, rides }: Pick<Journey, 'segments'> & { rides: Pick<Ride, 'segments'>[] }) =>
  rides.length > 1 || (rides.length === 1 && segments.length > rides[0].segments.length)

/** Up to two minutes without a position, before and after a break, are not marked on their own. */
const UNSEEN_MS = 4 * 60_000
/** What the rider did between a ride and the one before it. */
export function pauseWords({ segments, rides }: Pick<Journey, 'segments'> & { rides: Pick<Ride, 'start' | 'end'>[] }, index: number): string {
  const [from, to] = [rides[index - 1].end, rides[index].start]
  const long = duration(to - from)
  const between = segments.filter((s) => s.start < to && s.end > from)
  const known = between.reduce((sum, s) => sum + Math.min(s.end, to) - Math.max(s.start, from), 0)
  if (!between.length) return `Off duty ${long}`
  if (to - from - known > UNSEEN_MS) return `Stopped and off duty ${long}`
  if (between.length > 1) return `Stopped ${long}`
  const [only] = between
  return only.type === 'stop' ? stopWords(only) : `${{ no_data: 'No data', break: 'Break', trip: 'Stopped' }[only.type]} ${long}`
}

/** What the owner reads about hard braking, a sharp turn or a sudden speed-up. */
export const drivingWords = (what: 'brake' | 'turn' | 'speedup', { from, to }: { from: number; to: number }) =>
  what === 'turn' ? `Sharp turn at ${from} km/h` : `${what === 'brake' ? 'Braked hard' : 'Sped up'}, ${from} to ${to} km/h`

export function warningWords(w: Warning, now: number, timeZone?: string): string {
  if (w.kind === 'setup') return `Phone not ready: ${count(w.missing, 'setting')} missing`
  const day = today(w.since, timeZone)
  const when = `${day === today(now, timeZone) ? '' : `${shortDate(day)}, `}${clock(w.since, timeZone)}`
  if (w.kind === 'late') return `Has not started. Duty hours began at ${when}`
  return `${w.kind === 'off' ? 'Location off' : 'No connection'} since ${when}`
}

const BY_HAND = 'Duty starts only when the rider taps Start duty.'
const MISSING: Record<Item['key'], [string, string]> = {
  location: ['Location is not allowed all the time', 'Recording may stop when the app is closed.'],
  notifications: ['Notifications are off', 'The rider sees and hears no warnings.'],
  battery: ['Battery is limited', 'The phone may stop recording.'],
  automatic: ['Automatic start: not agreed or not allowed yet', BY_HAND],
  autostart: ['Autostart is not turned on yet', 'The phone may not let the app start by itself.'],
}
const FINE: Record<Item['key'], string> = {
  location: 'Location allowed all the time', notifications: 'Notifications on', battery: 'Battery: no limit',
  automatic: 'Automatic start: agreed', autostart: 'Autostart on',
}
/** A setting of the phone, and what it means when it needs a word. */
export function setupWords({ key, state }: Item): [string, string | null] {
  if (state === 'missing') return MISSING[key]
  if (state === 'no') return ['Automatic start: the rider said no', BY_HAND]
  if (state === 'said') return ['Autostart: the rider said yes', 'The phone does not let us check this.']
  return [FINE[key], null]
}
