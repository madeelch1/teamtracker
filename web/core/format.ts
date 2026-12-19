// Text shown on the website. Times are always Pakistan time.
import type { Status } from './rules.ts'

const ZONE = 'Asia/Karachi'
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function duration(ms: number): string {
  const minutes = Math.round(ms / 60_000)
  if (ms <= 0) return '0 min'
  if (minutes < 1) return 'under 1 min'
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return [h && `${h} h`, m && `${m} min`].filter(Boolean).join(' ')
}

export const kilometres = (m: number) => `${(m / 1000).toFixed(1)} km`
export const miles = (m: number) => `${(m / 1609.344).toFixed(1)} miles`
export const clock = (t: number) =>
  new Date(t).toLocaleTimeString('en-GB', { timeZone: ZONE, hour: '2-digit', minute: '2-digit' })
/** YYYY-MM-DD in Pakistan. */
export const today = (t: number) => new Date(t).toLocaleDateString('en-CA', { timeZone: ZONE })

export function shortDate(date: string): string {
  const [, month, day] = date.split('-').map(Number)
  return `${day} ${MONTHS[month - 1]}`
}

export function statusNote(
  r: { status: Status; lastSeenAt: number | null; dutyEndedAt: number | null }, now: number,
): string {
  const when = (t: number) => (today(t) === today(now) ? clock(t) : `${shortDate(today(t))}, ${clock(t)}`)
  if (r.status === 'off_duty') {
    if (r.dutyEndedAt === null) return 'No duty yet'
    return today(r.dutyEndedAt) === today(now) ? `Duty ended at ${clock(r.dutyEndedAt)}` : `Last duty ended ${when(r.dutyEndedAt)}`
  }
  if (r.lastSeenAt === null) return 'Waiting for the first position'
  const age = Math.max(0, now - r.lastSeenAt)
  if (r.status === 'on_duty') return `Updated ${Math.round(age / 1000)} seconds ago`
  return today(r.lastSeenAt) === today(now) ? `Last seen ${when(r.lastSeenAt)}, ${duration(age)} ago` : `Last seen ${when(r.lastSeenAt)}`
}
