// Every API action, without any web framework, so it can be tested directly.
import { randomInt, randomUUID } from 'node:crypto'
import { latestFor } from './appVersion.ts'
import { BETA_ENDS } from './beta.ts'
import type { Person } from './google.ts'
import { buildJourney, type Shift } from './journey.ts'
import { today } from './format.ts'
import { ATTEMPT_WINDOW_MS, dayRange, isBlocked, period, riderStatus, timeIn, weekStart } from './rules.ts'
import { cleanCode, hashSecret, newRiderCode, newTeamCode, newToken, readSession, seal, signSession, unseal } from './secrets.ts'
import { duties } from './rides.ts'
import type { OwnedTeam, RiderRow, Stats, Store, Team, TeamShift } from './store.ts'
import { batteryIn, drivingOf, phoneOf } from './signals.ts'
import { averageKmh, speedOf } from './speed.ts'
import { parseSync } from './sync.ts'

export type Reply = { status: number; body: any }
export type Api = ReturnType<typeof createApi>
/** Who is asking, and for which of their teams. Without a team, the one they opened last. */
type Session = string | undefined | { session?: string; team?: number }

export const SESSION_MS = 30 * 24 * 3_600_000
/** The page asks again every 15 seconds, so this ends soon after it is closed. */
const WATCHED_MS = 45_000
const SHARE_MS = 4 * 3_600_000
/** Logs this long before and after a day tell what was going on at midnight. */
const AROUND_MS = 12 * 3_600_000
/** A battery level this long before the last sign of a rider still counts. The phone logs it every 15 minutes. */
const LEVEL_MS = 3_600_000
const LOW_PERCENT = 20
const MAX_RIDERS = 50
const MAX_TEAMS = 10
const AT_ONCE = 8
const HISTORY_DAYS = 5
const LONGEST_DAY_MS = 26 * 3_600_000 // the clocks may go back

const ok = (body: object): Reply => ({ status: 200, body })
const fail = (status: number, error: string): Reply => ({ status, body: { error } })
const SIGN_IN = fail(401, 'Sign in first.')
const NO_TEAM = fail(404, 'No such team.')
const NO_RIDER = fail(404, 'No such rider.')

const cleanName = (v: unknown, max: number) => {
  const name = typeof v === 'string' ? v.trim() : ''
  return name && name.length <= max ? name : null
}

export function createApi(deps: {
  store: Store; now: () => number; key: string; verifyGoogle: (token: unknown) => Promise<Person | null>
  /** Emails of the owners who also see what is still being tested. */
  testers?: string[]
}) {
  const { store, now, key, verifyGoogle } = deps
  const plain = (email: string) => email.trim().toLowerCase()
  const testers = new Set((deps.testers ?? []).map(plain).filter(Boolean))
  const isTester = (team: OwnedTeam) => testers.has(plain(team.email))

  const ownerOf = (who: Session) => readSession(typeof who === 'object' ? who.session : who, key, now())
  /** Runs an action for one of the signed-in owner's teams. */
  async function forOwner(who: Session, action: (team: OwnedTeam, ownerId: string) => Promise<Reply>): Promise<Reply> {
    const ownerId = ownerOf(who)
    if (!ownerId) return SIGN_IN
    const teamId = (typeof who === 'object' && who.team) || null
    const team = await store.ownerTeam(ownerId, teamId)
    return team ? action(team, ownerId) : teamId === null ? SIGN_IN : NO_TEAM
  }
  /** A few at a time, so a long list does not flood the database. */
  async function inTurn<T, R>(items: T[], work: (item: T) => Promise<R>): Promise<R[]> {
    const out: R[] = []
    for (let i = 0; i < items.length; i += AT_ONCE) out.push(...(await Promise.all(items.slice(i, i + AT_ONCE).map(work))))
    return out
  }

  const publicTeams = async () => (now() < BETA_ENDS ? store.demoTeams() : [])

  /** Every ride of the public teams, without routes, so the list stays small. */
  async function demoRides(): Promise<Reply> {
    const teams = await inTurn(await publicTeams(), async (team) => {
      const [rows, shifts] = await Promise.all([store.riders(team.id), store.teamShifts(team.id, 0, now())])
      return rows.map((rider) => ({ team, rider, rides: duties(shifts.filter((s) => s.riderId === rider.id)) }))
    })
    const active = teams.flat().filter((x) => x.rides.length > 0)
    const rides = await inTurn(active.flatMap((x) => x.rides.map((parts) => ({ ...x, parts }))), async ({ rider, parts }) => {
      const stats = await Promise.all(parts.filter((s) => s.kind !== 'break').map(statsOf))
      const [from, to] = [parts[0].startedAt, parts.at(-1)!.endedAt]
      return {
        id: parts[0].id, riderId: rider.id, startedAt: from, endedAt: to,
        workedMs: timeIn(parts, 'work', 0, Infinity, openUntil(rider)), breakMs: timeIn(parts, 'break', 0, Infinity, now()),
        distanceM: stats.reduce((n, x) => n + x.distanceM, 0), stops: stats.reduce((n, x) => n + x.stops, 0),
      }
    })
    return ok({
      rides: rides.sort((a, b) => b.startedAt - a.startedAt),
      // The last place on duty. Every ride on the demo is public, so this is too.
      riders: active.map(({ team, rider: r }) => ({
        id: r.id, name: r.name, teamName: team.name, status: riderStatus(r, now()), lastSeenAt: r.lastSeenAt,
        position: r.lat !== null && r.lng !== null ? { lat: r.lat, lng: r.lng } : null,
      })),
    })
  }

  /** One ride with its route. */
  async function demoRide(id: string): Promise<Reply> {
    for (const team of await publicTeams()) {
      const shifts = await store.teamShifts(team.id, 0, now())
      const first = shifts.find((s) => s.id === id)
      if (!first) continue
      const parts = duties(shifts.filter((s) => s.riderId === first.riderId)).find((d) => d[0].id === id)
      if (!parts) break
      const until = parts.at(-1)!.endedAt ?? now()
      const points = await store.points(first.riderId, parts[0].startedAt, until + 1)
      const drawn = parts.map((s) => ({ kind: s.kind, startedAt: s.startedAt, endedAt: s.kind === 'break' ? s.endedAt ?? now() : s.endedAt }))
      return ok({ id, ended: parts.at(-1)!.endedAt !== null, journey: buildJourney(points, drawn) })
    }
    return fail(404, 'No such ride.')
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
    const [rows, shifts] = await Promise.all([store.riders(team.id), store.teamShifts(team.id, monday, day.end)])
    // Only on duty and once this duty has a position, since a phone may be charged afterwards. A lost signal may be a battery that ran out.
    const seen = rows.flatMap((r) => (r.onDuty && r.lastSeenAt !== null && (r.onBreak || r.lastSeenAt >= (r.since ?? 0)) ? [{ riderId: r.id, since: r.lastSeenAt - LEVEL_MS }] : []))
    const levels = new Map((seen.length ? await store.batteries(seen) : []).map((l) => [l.riderId, batteryIn(l)?.percent ?? null]))
    const lowOf = (id: string) => { const percent = levels.get(id) ?? null; return percent !== null && percent <= LOW_PERCENT ? percent : null }
    const riders = rows.map((r) => {
      const own = shifts.filter((s) => s.riderId === r.id)
      return {
        id: r.id, name: r.name, ...place(r), lowBattery: lowOf(r.id), since: r.onDuty ? r.since : null, dutyEndedAt: r.onDuty ? null : r.dutyEndedAt,
        workedTodayMs: timeIn(own, 'work', day.start, day.end, openUntil(r)),
        workedWeekMs: timeIn(own, 'work', monday, day.end, openUntil(r)),
        sharedUntil: r.sharedUntil !== null && r.sharedUntil > now() ? r.sharedUntil : null,
      }
    })
    return ok({ teamName: team.name, riders })
  }

  /** Distance, riding and stops of one stretch of work. Finished ones are worked out once and kept. */
  async function statsOf(s: TeamShift): Promise<Stats> {
    if (s.stats && s.endedAt !== null) return s.stats
    const points = await store.points(s.riderId, s.startedAt, (s.endedAt ?? now()) + 1)
    const j = buildJourney(points, [s])
    const stats = { distanceM: j.distanceM, ridingMs: j.tripMs, stopMs: j.stopMs, stops: j.segments.filter((x) => x.type === 'stop').length }
    if (s.endedAt !== null) await store.saveStats(s.id, stats)
    return stats
  }

  async function summaryOf(team: Team, name: string, zone: string): Promise<Reply> {
    const date = safeToday(now(), zone)
    const span = date && period(name, date, zone)
    if (!span) return fail(400, 'Not a valid period or time zone.')
    const [rows, shifts] = await Promise.all([store.riders(team.id), store.teamShifts(team.id, span.start, span.end)])
    // A shift over midnight counts its distance and stops on the day it began. Its hours are split.
    const work = shifts.filter((s) => s.kind !== 'break' && s.startedAt >= span.start)
    const stats = new Map<string, Stats>()
    await inTurn(work, async (s) => stats.set(s.id, await statsOf(s)))

    const days = span.dates.map((d) => dayRange(d, zone)!)
    const riders = rows.map((r) => {
      const own = shifts.filter((s) => s.riderId === r.id)
      const done = own.flatMap((s) => stats.get(s.id) ?? [])
      const sum = (key: keyof Stats) => done.reduce((n, x) => n + x[key], 0)
      const perDay = days.map((d) => timeIn(own, 'work', d.start, d.end, openUntil(r)))
      return {
        id: r.id, name: r.name, status: riderStatus(r, now()),
        workedMs: timeIn(own, 'work', span.start, span.end, openUntil(r)),
        breakMs: timeIn(own, 'break', span.start, span.end, now()),
        daysWorked: perDay.filter((ms) => ms > 0).length, perDay,
        distanceM: sum('distanceM'), ridingMs: sum('ridingMs'), stopMs: sum('stopMs'), stops: sum('stops'),
      }
    })
    const total = (key: 'workedMs' | 'breakMs' | 'distanceM' | 'ridingMs' | 'stopMs' | 'stops') => riders.reduce((n, r) => n + r[key], 0)
    return ok({
      teamName: team.name, period: name, dates: span.dates, riders,
      perDay: days.map((_, i) => riders.reduce((n, r) => n + r.perDay[i], 0)),
      totals: {
        workedMs: total('workedMs'), breakMs: total('breakMs'), distanceM: total('distanceM'), ridingMs: total('ridingMs'),
        stopMs: total('stopMs'), stops: total('stops'), activeRiders: riders.filter((r) => r.workedMs > 0).length,
      },
    })
  }

  /** The parts of these shifts that are in the day. */
  const within = (shifts: Shift[], day: { start: number; end: number }) => shifts.map((s) => ({
    kind: s.kind ?? 'work', startedAt: Math.max(s.startedAt, day.start), endedAt: s.endedAt === null ? null : Math.min(s.endedAt, day.end),
  }))
  /** A break still going on is drawn up to now. */
  const drawn = (shifts: Shift[], day: { end: number }) =>
    shifts.map((s) => (s.kind === 'break' && s.endedAt === null ? { ...s, endedAt: Math.min(now(), day.end) } : s))

  async function journeyOf(team: OwnedTeam, riderId: string, date: string, zone: string): Promise<Reply> {
    const range = dayRange(date, zone)
    if (!range) return fail(400, 'Not a valid date or time zone.')
    if (date === safeToday(now(), zone)) await store.watch(team.id, riderId, now())
    const day = await store.day(team.id, riderId, range.start, range.end)
    if (!day) return NO_RIDER
    const shifts = within(day.shifts, range)
    const lastPoint = day.points.at(-1)?.recordedAt ?? 0
    const latest = day.shifts.at(-1)
    const logs = await store.logs(riderId, range.start - AROUND_MS, range.end + AROUND_MS)
    return ok({
      name: day.name, date, shifts, base: team.base,
      workedMs: timeIn(shifts, 'work', range.start, range.end, lastPoint),
      breakMs: timeIn(shifts, 'break', range.start, range.end, now()),
      journey: buildJourney(day.points, drawn(shifts, range), team.base, true),
      phone: phoneOf(logs, latest?.endedAt === null && latest.kind !== 'break', range, now(), day.points, day.shifts),
      ...(isTester(team) && { driving: drivingOf(logs, range, day.points) }),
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
      const phone = token ? await store.phone(hashSecret(token, key)) : null
      if (!phone) return fail(401, 'This phone is not joined.')
      const { app } = (body ?? {}) as { app?: unknown }
      const batch = parseSync(body, now())
      if (!batch) return fail(400, 'Not a valid batch.')
      await store.save(phone.id, batch.shifts, batch.points)
      await store.saveLogs(phone.id, batch.logs, now())
      const { autoStart, dutyFrom, dutyTo, watchedAt } = phone
      return ok({
        savedIds: [...batch.shifts, ...batch.points, ...batch.logs].map((x) => x.id), rejectedIds: batch.rejectedIds,
        latestApp: latestFor(app), now: now(), teamName: phone.teamName, riderName: phone.name,
        settings: { autoStart, dutyFrom, dutyTo }, watched: watchedAt !== null && now() - watchedAt < WATCHED_MS,
      })
    },

    /** The rider's own days, for the history in the app. The numbers are those the owner sees. */
    async history(token: string | undefined, body: unknown): Promise<Reply> {
      const phone = token ? await store.phone(hashSecret(token, key)) : null
      if (!phone) return fail(401, 'This phone is not joined.')
      const { days } = (body ?? {}) as { days?: unknown }
      const isDay = (d: any): d is { start: number; end: number } =>
        Number.isSafeInteger(d?.start) && Number.isSafeInteger(d.end) && d.start > 0 && d.end > d.start && d.end - d.start <= LONGEST_DAY_MS
      if (!Array.isArray(days) || days.length > HISTORY_DAYS || !days.every(isDay)) return fail(400, 'Not valid days.')
      const all = days.length ? await store.history(phone.id) : []
      return ok({
        days: await inTurn(days, async (day) => {
          const own = all.filter((s) => s.startedAt < day.end && (s.endedAt ?? Infinity) > day.start)
          const none = { start: day.start, distanceM: 0, rideMs: 0, averageKmh: null, topKmh: null }
          if (!own.length) return none
          const journey = buildJourney(await store.points(phone.id, day.start, day.end), drawn(within(own, day), day), null, true)
          return { ...none, distanceM: journey.distanceM, rideMs: journey.tripMs, averageKmh: averageKmh(journey), topKmh: speedOf(journey)?.fastest?.kmh ?? null }
        }),
      })
    },

    // For anyone

    demoRides,
    demoRide,

    async shared(token: string): Promise<Reply> {
      const s = await store.sharedRider(hashSecret(token, key), now())
      if (!s) return fail(410, 'This link has ended.')
      await store.watch(s.teamId, s.rider.id, now())
      return ok({ teamName: s.teamName, name: s.rider.name, ...place(s.rider), expiresAt: s.expiresAt })
    },

    // For signed-in owners

    async signIn(credential: unknown): Promise<Reply> {
      const person = await verifyGoogle(credential)
      if (!person) return fail(401, 'Google sign-in did not work. Try again.')
      const name = `${person.name.split(' ')[0].slice(0, 30)}'s team`
      const ownerId = await store.signIn(person, { ownerId: randomUUID(), team: newTeam(name) })
      return ok({ session: signSession(ownerId, now() + SESSION_MS, key) })
    },

    riders: (session: Session, zone = 'UTC') => forOwner(session, (team) => ridersOf(team, zone)),
    journey: (session: Session, riderId: string, date: string, zone: string) =>
      forOwner(session, (team) => journeyOf(team, riderId, date, zone)),

    /** Hours, distance, stops and breaks of every rider: today, this week or this month. */
    summary: (session: Session, name: string, zone: string) => forOwner(session, (team) => summaryOf(team, name, zone)),

    addTeam: (session: Session, rawName: unknown) =>
      forOwner(session, async (_, ownerId) => {
        const name = cleanName(rawName, 40)
        if (!name) return fail(400, 'Enter a team name of up to 40 characters.')
        if ((await store.teams(ownerId)).length >= MAX_TEAMS) return fail(400, `You can have up to ${MAX_TEAMS} teams.`)
        const team = newTeam(name)
        await store.addTeam(ownerId, team)
        await store.openTeam(ownerId, team.id)
        return ok({ teamId: team.id, teamName: name })
      }),

    openTeam: async (session: Session, teamId: number): Promise<Reply> => {
      const ownerId = ownerOf(session)
      if (!ownerId) return SIGN_IN
      return Number.isSafeInteger(teamId) && (await store.openTeam(ownerId, teamId)) ? ok({ teamId }) : NO_TEAM
    },

    teamView: (session: Session) =>
      forOwner(session, async (team, ownerId) => {
        const teams = (await store.teams(ownerId)).map(({ id, name }) => ({ id, name }))
        const riders = (await store.riders(team.id)).map((r) => ({
          id: r.id, name: r.name, joined: r.joined, riderCode: r.codeSealed && unseal(r.codeSealed, key), dutyFrom: r.dutyFrom, dutyTo: r.dutyTo,
        }))
        return ok({ teamId: team.id, teamName: team.name, teamCode: team.code, email: team.email, isPublic: team.isPublic, autoStart: team.autoStart, teams, riders, tester: isTester(team) })
      }),

    renameTeam: (session: Session, rawName: unknown) =>
      forOwner(session, async (team) => {
        const name = cleanName(rawName, 40)
        if (!name) return fail(400, 'Enter a team name of up to 40 characters.')
        await store.renameTeam(team.id, name)
        return ok({ teamName: name })
      }),

    /** Shows the team on the public demo, or takes it off. */
    setPublic: (session: Session, isPublic: unknown) =>
      forOwner(session, async (team) => {
        if (typeof isPublic !== 'boolean') return fail(400, 'Choose yes or no.')
        await store.setPublic(team.id, isPublic)
        return ok({ isPublic })
      }),

    /** Lets duty start by itself when a rider drives. Each rider must also agree in the app. */
    setAutoStart: (session: Session, autoStart: unknown) =>
      forOwner(session, async (team) => {
        if (typeof autoStart !== 'boolean') return fail(400, 'Choose yes or no.')
        await store.setAutoStart(team.id, autoStart)
        return ok({ autoStart })
      }),

    /** When duty may start by itself for this rider, in minutes of the day. To before from means a night shift. */
    setHours: (session: Session, id: string, raw: unknown) =>
      forOwner(session, async (team) => {
        const { from, to } = (raw ?? {}) as Record<string, unknown>
        const isMinute = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < 24 * 60
        if (!isMinute(from) || !isMinute(to) || from === to) return fail(400, 'Choose two different times.')
        return (await store.setHours(team.id, id, from, to)) ? ok({ from, to }) : NO_RIDER
      }),

    /** The place riders work from. Optional: null takes it off. */
    setBase: (session: Session, raw: unknown) =>
      forOwner(session, async (team) => {
        const { lat, lng } = (raw ?? {}) as Record<string, unknown>
        const within = (v: unknown, max: number): v is number => typeof v === 'number' && Math.abs(v) <= max
        const base = raw === null ? null : within(lat, 90) && within(lng, 180) ? { lat, lng } : undefined
        if (base === undefined) return fail(400, 'Choose a place.')
        await store.setBase(team.id, base)
        return ok({ base })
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
        await store.removeRider(team.id, id, now())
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

const newTeam = (name: string): Team => ({ id: randomInt(2, 2 ** 31 - 1), name, code: newTeamCode() })

function safeToday(now: number, zone: string): string | null {
  try {
    return today(now, zone)
  } catch {
    return null
  }
}
