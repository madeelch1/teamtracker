// Sorts many rides into riders, days and parts of the day, for the public demo.
import { shortDate, today } from './format.ts'

export type Period = 'today' | 'yesterday' | 'week' | 'all'
type Timed = { riderId: string; startedAt: number; endedAt: number | null }
export type Group<R> = { key: string; rides: R[] }

const DAY_MS = 86_400_000
const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY_MS
const daysAgo = (date: string, now: number, zone?: string) => dayNumber(today(now, zone)) - dayNumber(date)

export function inPeriod(ride: Timed, period: Period, now: number, zone?: string): boolean {
  const ago = daysAgo(today(ride.startedAt, zone), now, zone)
  return period === 'all' || (period === 'today' ? ago === 0 : period === 'yesterday' ? ago === 1 : ago >= 0 && ago < 7)
}

function group<R>(rides: R[], keyOf: (r: R) => string): Group<R>[] {
  const groups = new Map<string, R[]>()
  for (const r of rides) groups.set(keyOf(r), [...(groups.get(keyOf(r)) ?? []), r])
  return [...groups].map(([key, own]) => ({ key, rides: own }))
}
const newestFirst = (a: Timed, b: Timed) => b.startedAt - a.startedAt

/** One group per rider: on duty first, then whoever rode last. */
export function byRider<R extends Timed>(rides: R[]): Group<R>[] {
  const live = (g: Group<R>) => Number(g.rides.some((r) => r.endedAt === null))
  return group([...rides].sort(newestFirst), (r) => r.riderId)
    .sort((a, b) => live(b) - live(a) || newestFirst(a.rides[0], b.rides[0]))
}

/** One group per date, newest first. */
export const byDay = <R extends Timed>(rides: R[], zone?: string): Group<R>[] =>
  group([...rides].sort(newestFirst), (r) => today(r.startedAt, zone))

export const PARTS = ['Morning', 'Afternoon', 'Evening'] as const
export function partOfDay(time: number, zone?: string): (typeof PARTS)[number] {
  const hour = Number(new Date(time).toLocaleTimeString('en-GB', { timeZone: zone, hour: '2-digit' }).slice(0, 2))
  return hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : 'Evening'
}

export function dayTitle(date: string, now: number, zone?: string): string {
  const ago = daysAgo(date, now, zone)
  if (ago === 0) return `Today, ${shortDate(date)}`
  if (ago === 1) return `Yesterday, ${shortDate(date)}`
  const weekday = new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })
  const year = date.slice(0, 4)
  return `${weekday} ${shortDate(date)}${year === today(now, zone).slice(0, 4) ? '' : ` ${year}`}`
}
