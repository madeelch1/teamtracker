// What the API needs from a database. TiDB in production, memory in tests.
import type { Point, Shift } from './journey.ts'
import type { SyncPoint, SyncShift } from './sync.ts'

export type Team = { name: string; code: string }
export type RiderRow = {
  id: string
  name: string
  joined: boolean
  onDuty: boolean
  dutyEndedAt: number | null
  lastSeenAt: number | null
  lat: number | null
  lng: number | null
}

export interface Store {
  team(): Promise<Team>
  riders(): Promise<RiderRow[]>
  /** False when the name is taken. */
  addRider(id: string, name: string, codeHash: string): Promise<boolean>
  /** False when there is no such rider. */
  setCode(id: string, codeHash: string): Promise<boolean>
  removeRider(id: string): Promise<void>
  /** Uses up the code, replaces the phone and ends any open shift. Null when the code is not valid. */
  claimCode(codeHash: string, tokenHash: string): Promise<{ id: string; name: string } | null>
  riderByToken(tokenHash: string): Promise<string | null>
  /** Saving the same item twice must change nothing. */
  save(riderId: string, shifts: SyncShift[], points: SyncPoint[]): Promise<void>
  /** Null when there is no such rider. */
  day(riderId: string, start: number, end: number): Promise<{ name: string; shifts: Shift[]; points: Point[] } | null>
  addFailure(who: string, at: number): Promise<void>
  failures(who: string, since: number): Promise<number[]>
}
