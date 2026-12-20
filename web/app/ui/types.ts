import type { Journey, LngLat, Shift } from '../../core/journey.ts'
import type { Status } from '../../core/rules.ts'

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
}
/** One duty on the public demo. */
export type Ride = {
  id: string; riderId: string; name: string; teamName: string
  startedAt: number; endedAt: number | null
  workedMs: number; distanceM: number; stops: number
  path: LngLat[][]
}
export type Team = {
  teamId: number; teamName: string; teamCode: string; email: string; isPublic: boolean
  teams: { id: number; name: string }[]
  riders: { id: string; name: string; joined: boolean; riderCode: string | null }[]
}
export type Day = { name: string; date: string; shifts: Shift[]; workedMs: number; breakMs: number; journey: Journey }
export const NO_DAY: Day = {
  name: '', date: '', shifts: [], workedMs: 0, breakMs: 0,
  journey: { segments: [], path: [], gaps: [], distanceM: 0, tripMs: 0, stopMs: 0 },
}
