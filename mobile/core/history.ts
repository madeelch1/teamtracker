// The rider's past days, five at a time.
import { timeOnDuty } from './clock.ts'
import type { DayTotals } from './phoneStore.ts'

export const DAYS_SHOWN = 5
/** What the website worked out for one day. */
export type ServerDay = { start: number } & Pick<DayTotals, 'rideMs' | 'averageKmh' | 'topKmh' | 'distanceM'>

/** The midnight on which the day of this moment began, by the clock of the phone. */
export const dayStart = (time: number) => new Date(time).setHours(0, 0, 0, 0)
export function shiftDays(start: number, by: number): number {
  const d = new Date(start)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + by).getTime()
}
/** The days on screen, the oldest first. */
export const daysUntil = (newest: number) => Array.from({ length: DAYS_SHOWN }, (_, i) => shiftDays(newest, i - DAYS_SHOWN + 1))

/** Whether the arrows lead anywhere. first: the first day the rider worked. */
export const pages = (newest: number, today: number, first: number | null) =>
  ({ older: first !== null && daysUntil(newest)[0] > first, newer: newest < today })

const hasWork = (d: DayTotals) => d.workedMs + d.breakMs > 0
export const pick = (days: DayTotals[], chosen: number | null): DayTotals =>
  days.find((d) => d.start === chosen) ?? days.findLast(hasWork) ?? days[days.length - 1]

/** No more than the hours worked: they are measured apart. */
const riding = (d: DayTotals) => Math.min(d.rideMs ?? 0, d.workedMs)
/** The parts of a bar, where 1 is the longest of these days. unknown: work of which the riding is not known. */
export function barOf(day: DayTotals, days: DayTotals[]) {
  const longest = Math.max(1, ...days.map((d) => d.workedMs + d.breakMs))
  const known = day.rideMs !== null
  return {
    ride: riding(day) / longest, still: known ? (day.workedMs - riding(day)) / longest : 0,
    rest: day.breakMs / longest, unknown: known ? 0 : day.workedMs / longest,
  }
}

const UNKNOWN = '–'
export const speedText = (kmh: number | null) => (kmh === null ? UNKNOWN : `${Math.round(kmh)} km/h`)
export const distanceText = (metres: number | null) => (metres === null ? UNKNOWN : `${(metres / 1000).toFixed(1)} km`)
export const detailOf = (d: DayTotals) => ({
  work: timeOnDuty(d.workedMs), riding: d.rideMs === null ? UNKNOWN : timeOnDuty(riding(d)),
  still: d.rideMs === null ? UNKNOWN : timeOnDuty(d.workedMs - riding(d)), rest: timeOnDuty(d.breakMs),
  distance: distanceText(d.distanceM), average: speedText(d.averageKmh), top: speedText(d.topKmh),
})

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const weekday = (start: number) => WEEKDAYS[new Date(start).getDay()]
export const dayName = (start: number) => `${weekday(start)}, ${new Date(start).getDate()} ${MONTHS[new Date(start).getMonth()]}`
export function spanName(starts: number[]): string {
  const [a, b] = [new Date(starts[0]), new Date(starts[starts.length - 1])]
  const month = (d: Date) => MONTHS[d.getMonth()].slice(0, 3)
  return `${a.getDate()}${month(a) === month(b) ? '' : ` ${month(a)}`} to ${b.getDate()} ${month(b)}`
}

/**
 * Past days as the owner sees them, where the server has all of them. Hours always come from the phone.
 * unsentFrom: the oldest position that is still only on the phone.
 */
export const withServer = (days: DayTotals[], server: ServerDay[], today: number, unsentFrom: number | null): DayTotals[] =>
  days.map((d) => {
    const known = d.start < today && (unsentFrom === null || unsentFrom >= d.end) ? server.find((s) => s.start === d.start) : undefined
    // Nothing at all there, but rides here: the clock of the phone was wrong, so the server has them on another day
    if (known && !known.distanceM && !known.rideMs && d.distanceM) return d
    return known ? { ...d, distanceM: known.distanceM, rideMs: known.rideMs, averageKmh: known.averageKmh, topKmh: known.topKmh } : d
  })
