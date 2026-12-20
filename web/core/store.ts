// What the API needs from a database. TiDB in production, memory in tests.
import type { Point, Shift } from './journey.ts'
import type { SyncPoint, SyncShift } from './sync.ts'

export type Team = { id: number; name: string; code: string }
export type RiderRow = {
  id: string
  name: string
  joined: boolean
  codeSealed: string | null
  onDuty: boolean
  onBreak: boolean
  /** When the latest shift or break started. */
  since: number | null
  dutyEndedAt: number | null
  lastSeenAt: number | null
  lat: number | null
  lng: number | null
  sharedUntil: number | null
}

export interface Store {
  /** Finds the owner, or makes one with a new team. Returns the owner's ID. */
  signIn(google: { sub: string; email: string }, fresh: { ownerId: string; team: Team }): Promise<string>
  ownerTeam(ownerId: string): Promise<(Team & { email: string }) | null>
  renameTeam(teamId: number, name: string): Promise<void>
  /** The one team shown publicly, if there is one. */
  demoTeam(): Promise<Team | null>

  riders(teamId: number): Promise<RiderRow[]>
  /** Shifts and breaks that were still going after `since`. */
  teamShifts(teamId: number, since: number): Promise<(Shift & { riderId: string })[]>
  /** False when the name is taken. */
  addRider(teamId: number, id: string, name: string, codeHash: string, codeSealed: string): Promise<boolean>
  /** False when the team has no such rider. */
  setCode(teamId: number, id: string, codeHash: string, codeSealed: string): Promise<boolean>
  removeRider(teamId: number, id: string): Promise<void>
  /** Null when the team has no such rider. */
  day(teamId: number, riderId: string, start: number, end: number): Promise<{ name: string; shifts: Shift[]; points: Point[] } | null>

  /** Links a phone, unlinks the rider's old one and ends any open shift. Null when the codes are not valid. */
  claimCode(teamCode: string, codeHash: string, codeSealed: string, tokenHash: string): Promise<{ id: string; name: string; team: Team } | null>
  riderByToken(tokenHash: string): Promise<string | null>
  /** Saving the same item twice must change nothing. */
  save(riderId: string, shifts: SyncShift[], points: SyncPoint[]): Promise<void>
  /** The rider's shifts, oldest first. */
  history(riderId: string): Promise<SyncShift[]>

  /** False when the team has no such rider. */
  addShare(tokenHash: string, teamId: number, riderId: string, expiresAt: number): Promise<boolean>
  stopShares(teamId: number, riderId: string): Promise<void>
  sharedRider(tokenHash: string, now: number): Promise<{ teamName: string; rider: RiderRow; expiresAt: number } | null>

  addFailure(who: string, at: number): Promise<void>
  failures(who: string, since: number): Promise<number[]>
}
