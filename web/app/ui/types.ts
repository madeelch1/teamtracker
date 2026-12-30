import { onlyRide, type Journey, type LatLng, type Shift } from '../../core/journey.ts'
import type { Status } from '../../core/rules.ts'
import type { Driving, Phone } from '../../core/signals.ts'
import type { Item, Warning } from '../../core/warnings.ts'

export type Rider = {
  id: string
  name: string
  status: Status
  since: number | null
  lastSeenAt: number | null
  dutyEndedAt: number | null
  position: { lat: number; lng: number } | null
  workedTodayMs: number
  workedWeekMs: number
  sharedUntil: number | null
  /** In percent. Null when it is not low, not known, or the rider is off duty. */
  lowBattery: number | null
  /** The most urgent thing the owner should know, or null. */
  warning: Warning | null
  /** The settings the phone reported. Null from apps before 1.4.0. */
  setup: Item[] | null
}
/** One duty on the public demo. Its route is loaded on its own. */
export type Ride = {
  id: string; riderId: string
  startedAt: number; endedAt: number | null
  workedMs: number; breakMs: number; distanceM: number; stops: number
}
export type DemoRider = Pick<Rider, 'id' | 'name' | 'status' | 'lastSeenAt' | 'position'> & { teamName: string }
export type Team = {
  teamId: number; teamName: string; teamCode: string; email: string; autoStart: boolean
  /** Also sees what is still being tested. */
  tester: boolean
  teams: { id: number; name: string }[]
  riders: { id: string; name: string; joined: boolean; riderCode: string | null; dutyFrom: number; dutyTo: number }[]
}
export type Day = { name: string; date: string; shifts: Shift[]; workedMs: number; breakMs: number; journey: Journey; base?: LatLng | null; phone?: Phone; driving?: Driving }
/** The day with only one of its rides, so the map shows that ride alone, with its start and end. */
export function rideOfDay(day: Day | null, part: number | null): Day | null {
  const ride = day && part !== null ? day.journey.rides[part] : undefined
  if (!day || !ride) return day
  const duty = day.shifts.at(-1)
  const goesOn = duty?.endedAt === null && ride.end >= duty.startedAt && day.journey.segments.at(-1)?.start === ride.segments.at(-1)?.start
  return { ...day, date: `${day.date} ride ${part}`, shifts: [{ startedAt: ride.start, endedAt: goesOn ? null : ride.end }], journey: onlyRide(day.journey, part!) }
}
export const NO_DAY: Day = {
  name: '', date: '', shifts: [], workedMs: 0, breakMs: 0,
  journey: { segments: [], path: [], gaps: [], distanceM: 0, tripMs: 0, stopMs: 0, rides: [], slow: [], shortStops: [] },
}
