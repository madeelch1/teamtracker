import type { Journey, Shift } from '../../core/journey.ts'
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
export type Team = {
  teamId: number; teamName: string; teamCode: string; email: string
  teams: { id: number; name: string }[]
  riders: { id: string; name: string; joined: boolean; riderCode: string | null }[]
}
export type Day = { name: string; date: string; shifts: Shift[]; workedMs: number; breakMs: number; journey: Journey }
export const NO_DAY: Day = {
  name: '', date: '', shifts: [], workedMs: 0, breakMs: 0,
  journey: { segments: [], path: [], gaps: [], distanceM: 0, tripMs: 0, stopMs: 0 },
}
