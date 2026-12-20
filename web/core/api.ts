// Every API action, without any web framework, so it can be tested directly.
import { randomInt, randomUUID } from 'node:crypto'
import type { Person } from './google.ts'
import { buildJourney } from './journey.ts'
import { today } from './format.ts'
import { ATTEMPT_WINDOW_MS, dayRange, isBlocked, riderStatus, timeIn, weekStart } from './rules.ts'
import { cleanCode, hashSecret, newRiderCode, newTeamCode, newToken, readSession, seal, signSession, unseal } from './secrets.ts'
import type { RiderRow, Store, Team } from './store.ts'
import { parseSync } from './sync.ts'

export type Reply = { status: number; body: any }
export type Api = ReturnType<typeof createApi>
type Session = string | undefined

export const SESSION_MS = 30 * 24 * 3_600_000
const SHARE_MS = 4 * 3_600_000
const MAX_RIDERS = 50

const ok = (body: object): Reply => ({ status: 200, body })
const fail = (status: number, error: string): Reply => ({ status, body: { error } })
const SIGN_IN = fail(401, 'Sign in first.')
const NO_RIDER = fail(404, 'No such rider.')

const cleanName = (v: unknown, max: number) => {
  const name = typeof v === 'string' ? v.trim() : ''
  return name && name.length <= max ? name : null
}

export function createApi(deps: {
  store: Store; now: () => number; key: string; verifyGoogle: (token: unknown) => Promise<Person | null>
}) {
  const { store, now, key, verifyGoogle } = deps

  /** Runs an action for the signed-in owner's team. */
  async function forOwner(session: Session, action: (team: Team & { email: string }) => Promise<Reply>): Promise<Reply> {
    const ownerId = readSession(session, key, now())
    const team = ownerId && (await store.ownerTeam(ownerId))
    return team ? action(team) : SIGN_IN
  }
  async function forDemo(action: (team: Team) => Promise<Reply>): Promise<Reply> {
    const team = await store.demoTeam()
    return team ? action(team) : fail(404, 'There is no demo.')
  }

  /** Where a rider is, unless they are off duty. */
  function place(r: RiderRow) {
    const status = riderStatus(r, now())
    const shown = status !== 'off_duty' && r.lat !== null && r.lng !== null
    return { status, lastSeenAt: r.lastSeenAt, position: shown ? { lat: r.lat, lng: r.lng } : null }
  }
  /** Until when an open shift counts as worked: the last sign of the rider, if the signal is lost. */
  const openUntil = (r: RiderRow) => (riderStatus(r, now()) === 'no_signal' ? (r.lastSeenAt ?? r.since ?? now()) : now())

  async function ridersOf(team: Team, zone: string): Promise<Reply> {
    const date = safeToday(now(), zone)
    const day = date && dayRange(date, zone)
    const monday = date && weekStart(date, zone)
    if (!day || !monday) return fail(400, 'Not a valid time zone.')
    const [rows, shifts] = await Promise.all([store.riders(team.id), store.teamShifts(team.id, monday)])
    const riders = rows.map((r) => {
      const own = shifts.filter((s) => s.riderId === r.id)
      return {
        id: r.id, name: r.name, ...place(r), since: r.onDuty ? r.since : null, dutyEndedAt: r.onDuty ? null : r.dutyEndedAt,
        workedTodayMs: timeIn(own, 'work', day.start, day.end, openUntil(r)),
        workedWeekMs: timeIn(own, 'work', monday, day.end, openUntil(r)),
        sharedUntil: r.sharedUntil !== null && r.sharedUntil > now() ? r.sharedUntil : null,
      }
    })
    return ok({ teamName: team.name, riders })
  }

  async function journeyOf(team: Team, riderId: string, date: string, zone: string): Promise<Reply> {
    const range = dayRange(date, zone)
    if (!range) return fail(400, 'Not a valid date or time zone.')
    const day = await store.day(team.id, riderId, range.start, range.end)
    if (!day) return NO_RIDER
    const shifts = day.shifts.map((s) => ({
      kind: s.kind ?? 'work',
      startedAt: Math.max(s.startedAt, range.start),
      endedAt: s.endedAt === null ? null : Math.min(s.endedAt, range.end),
    }))
    const lastPoint = day.points.at(-1)?.recordedAt ?? 0
    // A break still going on is drawn up to now.
    const drawn = shifts.map((s) => (s.kind === 'break' && s.endedAt === null ? { ...s, endedAt: Math.min(now(), range.end) } : s))
    return ok({
      name: day.name, date, shifts,
      workedMs: timeIn(shifts, 'work', range.start, range.end, lastPoint),
      breakMs: timeIn(shifts, 'break', range.start, range.end, now()),
      journey: buildJourney(day.points, drawn),
    })
  }

  return {
    // For the rider's phone

    async join(body: unknown, ip: string): Promise<Reply> {
      // The address is hashed, so none are stored.
      const who = hashSecret(`join:${ip}`, key)
      if (isBlocked(await store.failures(who, now() - ATTEMPT_WINDOW_MS), now())) return fail(429, 'Too many wrong tries. Wait 15 minutes.')
      const { teamCode, riderCode, history } = (body ?? {}) as Record<string, unknown>
      if (typeof teamCode === 'string' && typeof riderCode === 'string') {
        const token = newToken()
        const code = cleanCode(riderCode)
        const rider = await store.claimCode(cleanCode(teamCode), hashSecret(code, key), seal(code, key), hashSecret(token, key))
        if (rider)
          return ok({
            token, riderName: rider.name, teamName: rider.team.name, teamCode: rider.team.code,
            ...(history === true && { history: await store.history(rider.id) }),
          })
      }
      await store.addFailure(who, now())
      return fail(400, 'Check the codes, or ask for a new one.')
    },

    async sync(token: string | undefined, body: unknown): Promise<Reply> {
      const riderId = token ? await store.riderByToken(hashSecret(token, key)) : null
      if (!riderId) return fail(401, 'This phone is not joined.')
      const batch = parseSync(body, now())
      if (!batch) return fail(400, 'Not a valid batch.')
      await store.save(riderId, batch.shifts, batch.points)
      return ok({ savedIds: [...batch.shifts, ...batch.points].map((x) => x.id), rejectedIds: batch.rejectedIds })
    },

    // For anyone

    demoRiders: (zone = 'UTC') => forDemo((team) => ridersOf(team, zone)),
    demoJourney: (riderId: string, date: string, zone: string) => forDemo((team) => journeyOf(team, riderId, date, zone)),

    async shared(token: string): Promise<Reply> {
      const s = await store.sharedRider(hashSecret(token, key), now())
      if (!s) return fail(410, 'This link has ended.')
      return ok({ teamName: s.teamName, name: s.rider.name, ...place(s.rider), expiresAt: s.expiresAt })
    },

    // For signed-in owners

    async signIn(credential: unknown): Promise<Reply> {
      const person = await verifyGoogle(credential)
      if (!person) return fail(401, 'Google sign-in did not work. Try again.')
      const name = `${person.name.split(' ')[0].slice(0, 30)}'s team`
      const ownerId = await store.signIn(person, { ownerId: randomUUID(), team: { id: randomInt(2, 2 ** 31 - 1), name, code: newTeamCode() } })
      return ok({ session: signSession(ownerId, now() + SESSION_MS, key) })
    },

    riders: (session: Session, zone = 'UTC') => forOwner(session, (team) => ridersOf(team, zone)),
    journey: (session: Session, riderId: string, date: string, zone: string) =>
      forOwner(session, (team) => journeyOf(team, riderId, date, zone)),

    teamView: (session: Session) =>
      forOwner(session, async (team) => {
        const riders = (await store.riders(team.id)).map((r) => ({
          id: r.id, name: r.name, joined: r.joined, riderCode: r.codeSealed && unseal(r.codeSealed, key),
        }))
        return ok({ teamName: team.name, teamCode: team.code, email: team.email, riders })
      }),

    renameTeam: (session: Session, rawName: unknown) =>
      forOwner(session, async (team) => {
        const name = cleanName(rawName, 40)
        if (!name) return fail(400, 'Enter a team name of up to 40 characters.')
        await store.renameTeam(team.id, name)
        return ok({ teamName: name })
      }),

    addRider: (session: Session, rawName: unknown) =>
      forOwner(session, async (team) => {
        const name = cleanName(rawName, 30)
        if (!name) return fail(400, 'Enter a code name of up to 30 characters.')
        if ((await store.riders(team.id)).length >= MAX_RIDERS) return fail(400, `A team can have up to ${MAX_RIDERS} riders.`)
        const id = randomUUID()
        const riderCode = newRiderCode()
        if (!(await store.addRider(team.id, id, name, hashSecret(riderCode, key), seal(riderCode, key)))) return fail(409, 'That name is already used.')
        return ok({ id, name, riderCode, teamCode: team.code })
      }),

    newCode: (session: Session, id: string) =>
      forOwner(session, async (team) => {
        const riderCode = newRiderCode()
        if (!(await store.setCode(team.id, id, hashSecret(riderCode, key), seal(riderCode, key)))) return NO_RIDER
        return ok({ id, riderCode, teamCode: team.code })
      }),

    removeRider: (session: Session, id: string) =>
      forOwner(session, async (team) => {
        await store.removeRider(team.id, id)
        return ok({})
      }),

    shareRider: (session: Session, id: string) =>
      forOwner(session, async (team) => {
        const token = newToken()
        const expiresAt = now() + SHARE_MS
        return (await store.addShare(hashSecret(token, key), team.id, id, expiresAt)) ? ok({ token, expiresAt }) : NO_RIDER
      }),

    stopSharing: (session: Session, id: string) =>
      forOwner(session, async (team) => {
        await store.stopShares(team.id, id)
        return ok({})
      }),
  }
}

function safeToday(now: number, zone: string): string | null {
  try {
    return today(now, zone)
  } catch {
    return null
  }
}
