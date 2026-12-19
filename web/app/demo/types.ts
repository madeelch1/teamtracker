import type { Journey, Shift } from '../../core/journey.ts'
import type { Status } from '../../core/rules.ts'

export type Rider = {
  id: string
  name: string
  status: Status
  lastSeenAt: number | null
  dutyEndedAt: number | null
  position: { lat: number; lng: number } | null
}
export type Day = { name: string; date: string; shifts: Shift[]; dutyMs: number; journey: Journey }
