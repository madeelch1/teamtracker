// What the API needs from a database. TiDB in production, memory in tests.
import type { LatLng, Point, Shift } from './journey.ts'
import type { SyncPoint, SyncShift } from './sync.ts'

export type Team = { id: number; name: string; code: string }
/** base: the place riders work from, if the owner chose one. Only the owner sees it. */
export type OwnedTeam = Team & { email: string; base: LatLng | null; autoStart: boolean }
/** What it takes for duty to start by itself: minutes of the day, by the clock of the phone. */
export type DutyHours = { dutyFrom: number; dutyTo: number }
export const DAY_SHIFT: DutyHours = { dutyFrom: 7 * 60, dutyTo: 22 * 60 }
/** What a phone must know. watchedAt: when the owner last had this rider open. */
export type Phone = DutyHours & {
  id: string; name: string; teamName: string; autoStart: boolean; watchedAt: number | null
}
export type Log = { id: string; at: number; kind: string; detail: string }
/** What one stretch of work came to. Worked out from its points, then kept. */
export type Stats = { distanceM: number; ridingMs: number; stopMs: number; stops: number }
export type TeamShift = Shift & { id: string; riderId: string; stats: Stats | null }
/** What a phone told besides its duties and positions. at: of an upload by the server's clock, of the rest by the phone's. */
export type News = { at: number; location?: { at: number; on: boolean }; setup?: { at: number; detail: string } }
/** contactAt: when the phone last reached the server. locationOffAt and locationOnAt: since when location is off or on. One of them is always null, both when it is not known. */
export type Contact = { contactAt: number | null; locationOffAt: number | null; locationOnAt: number | null }
export type RiderRow = DutyHours & Contact & {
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
  /** The settings of the phone as it reported them, JSON. */
  setup: string | null
}

/** Times of points and shifts come back corrected, when the phone's clock was wrong. The times it gave stay in the database. */
export interface Store {
  /** Finds the owner, or makes one with a new team. Returns the owner's ID. */
  signIn(google: { sub: string; email: string }, fresh: { ownerId: string; team: Team }): Promise<string>
  /** One of the owner's teams, or the one they opened last. Null when it is not theirs. */
  ownerTeam(ownerId: string, teamId: number | null): Promise<OwnedTeam | null>
  teams(ownerId: string): Promise<Team[]>
  addTeam(ownerId: string, team: Team): Promise<void>
  /** Remembers the team to open next time. False when it is not theirs. */
  openTeam(ownerId: string, teamId: number): Promise<boolean>
  renameTeam(teamId: number, name: string): Promise<void>
  setBase(teamId: number, base: LatLng | null): Promise<void>
  setAutoStart(teamId: number, on: boolean): Promise<void>

  riders(teamId: number): Promise<RiderRow[]>
  /** Shifts and breaks that were going on at some time between the two. */
  teamShifts(teamId: number, since: number, until: number): Promise<TeamShift[]>
  points(riderId: string, start: number, end: number): Promise<Point[]>
  /** Kept until more points arrive for that shift. */
  saveStats(shiftId: string, stats: Stats): Promise<void>
  /** False when the name is taken. */
  addRider(teamId: number, id: string, name: string, codeHash: string, codeSealed: string): Promise<boolean>
  /** False when the team has no such rider. */
  setCode(teamId: number, id: string, codeHash: string, codeSealed: string): Promise<boolean>
  /** False when the team has no such rider. */
  setHours(teamId: number, id: string, from: number, to: number): Promise<boolean>
  /** The owner has this rider open. */
  watch(teamId: number, id: string, now: number): Promise<void>
  /** Only marks the rider as removed. They are hidden and their phone stops, but nothing is deleted. */
  removeRider(teamId: number, id: string, now: number): Promise<void>
  /** Null when the team has no such rider. */
  day(teamId: number, riderId: string, start: number, end: number): Promise<(Contact & { name: string; shifts: Shift[]; points: Point[] }) | null>

  /** Keeps the newest of each. Older news changes nothing. */
  heard(riderId: string, news: News): Promise<void>
  /** Links a phone, unlinks the rider's old one, forgets its location and settings, and ends any open shift. Null when the codes are not valid. */
  claimCode(teamCode: string, codeHash: string, codeSealed: string, tokenHash: string): Promise<{ id: string; name: string; team: Team } | null>
  phone(tokenHash: string): Promise<Phone | null>
  /** Also deletes this rider's logs older than 30 days. Without new logs nothing changes. Saving the same one twice changes nothing. */
  saveLogs(riderId: string, logs: Log[], now: number): Promise<void>
  /** In order of time, from `start` and before `end`. All of them without these. */
  logs(riderId: string, start?: number, end?: number): Promise<Log[]>
  /** The latest battery log of each of these riders, not older than `since`. Riders without one are left out. */
  batteries(of: { riderId: string; since: number }[]): Promise<(Log & { riderId: string })[]>
  /** Saving the same item twice must change nothing. */
  save(riderId: string, shifts: SyncShift[], points: SyncPoint[]): Promise<void>
  /** The rider's shifts, oldest first. */
  history(riderId: string): Promise<SyncShift[]>

  /** False when the team has no such rider. */
  addShare(tokenHash: string, teamId: number, riderId: string, expiresAt: number): Promise<boolean>
  stopShares(teamId: number, riderId: string): Promise<void>
  sharedRider(tokenHash: string, now: number): Promise<{ teamId: number; teamName: string; rider: RiderRow; expiresAt: number } | null>

  addFailure(who: string, at: number): Promise<void>
  failures(who: string, since: number): Promise<number[]>
}
