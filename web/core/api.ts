// Every API action, without any web framework, so it can be tested directly.
import { randomUUID } from 'node:crypto'
import { buildJourney } from './journey.ts'
import { isBlocked, dayRange, riderStatus, ATTEMPT_WINDOW_MS } from './rules.ts'
import { cleanCode, hashSecret, newRiderCode, newToken, safeEqual, signSession, verifySession } from './secrets.ts'
import { parseSync } from './sync.ts'
import type { Store } from './store.ts'

export type Reply = { status: number; body: any }
export type Api = ReturnType<typeof createApi>

export const SESSION_MS = 12 * 3_600_000
const ok = (body: object): Reply => ({ status: 200, body })
const fail = (status: number, error: string): Reply => ({ status, body: { error } })
const SIGN_IN = fail(401, 'Enter the admin password.')
const WAIT = fail(429, 'Too many wrong tries. Wait 15 minutes.')

export function createApi(deps: { store: Store; now: () => number; key: string; adminPassword: string }) {
  const { store, now, key, adminPassword } = deps
  const signedIn = (session: string | undefined) => verifySession(session, key, now())
  const blocked = async (who: string) => isBlocked(await store.failures(who, now() - ATTEMPT_WINDOW_MS), now())
  // Addresses are hashed so none are stored.
  const visitor = (kind: string, ip: string) => hashSecret(`${kind}:${ip}`, key)

  return {
    async join(body: unknown, ip: string): Promise<Reply> {
      const who = visitor('join', ip)
      if (await blocked(who)) return WAIT
      const { teamCode, riderCode } = (body ?? {}) as Record<string, unknown>
      const team = await store.team()
      if (typeof teamCode === 'string' && typeof riderCode === 'string' && safeEqual(cleanCode(teamCode), team.code)) {
        const token = newToken()
        const rider = await store.claimCode(hashSecret(cleanCode(riderCode), key), hashSecret(token, key))
        if (rider) return ok({ token, riderName: rider.name, teamName: team.name, teamCode: team.code })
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

    async riders(): Promise<Reply> {
      const [team, rows] = await Promise.all([store.team(), store.riders()])
      const riders = rows.map((r) => {
        const status = riderStatus(r, now())
        const showPosition = status !== 'off_duty' && r.lat !== null && r.lng !== null
        return {
          id: r.id, name: r.name, status, lastSeenAt: r.lastSeenAt, dutyEndedAt: r.onDuty ? null : r.dutyEndedAt,
          position: showPosition ? { lat: r.lat, lng: r.lng } : null,
        }
      })
      return ok({ teamName: team.name, riders })
    },

    async journey(riderId: string, date: string, timeZone: string): Promise<Reply> {
      const range = dayRange(date, timeZone)
      if (!range) return fail(400, 'Not a valid date or time zone.')
      const day = await store.day(riderId, range.start, range.end)
      if (!day) return fail(404, 'No such rider.')
      const shifts = day.shifts.map((s) => ({
        startedAt: Math.max(s.startedAt, range.start),
        endedAt: s.endedAt === null ? null : Math.min(s.endedAt, range.end),
      }))
      const lastPoint = day.points.at(-1)?.recordedAt ?? 0
      const dutyMs = shifts.reduce((sum, s) => sum + Math.max(0, (s.endedAt ?? lastPoint) - s.startedAt), 0)
      return ok({ name: day.name, date, shifts, dutyMs, journey: buildJourney(day.points, shifts) })
    },

    async login(password: unknown, ip: string): Promise<Reply> {
      const who = visitor('admin', ip)
      if (await blocked(who)) return WAIT
      if (adminPassword && typeof password === 'string' && safeEqual(password, adminPassword))
        return ok({ session: signSession(now() + SESSION_MS, key) })
      await store.addFailure(who, now())
      return fail(401, 'Wrong password.')
    },

    async adminView(session: string | undefined): Promise<Reply> {
      if (!signedIn(session)) return SIGN_IN
      const [team, rows] = await Promise.all([store.team(), store.riders()])
      const riders = rows.map((r) => ({
        id: r.id, name: r.name, joined: r.joined, status: riderStatus(r, now()),
      }))
      return ok({ teamName: team.name, teamCode: team.code, riders })
    },

    async addRider(session: string | undefined, rawName: unknown): Promise<Reply> {
      if (!signedIn(session)) return SIGN_IN
      const name = typeof rawName === 'string' ? rawName.trim() : ''
      if (!name || name.length > 30) return fail(400, 'Enter a code name of up to 30 characters.')
      const id = randomUUID()
      const riderCode = newRiderCode()
      if (!(await store.addRider(id, name, hashSecret(riderCode, key)))) return fail(409, 'That name is already used.')
      return ok({ id, name, riderCode, teamCode: (await store.team()).code })
    },

    async newCode(session: string | undefined, id: string): Promise<Reply> {
      if (!signedIn(session)) return SIGN_IN
      const riderCode = newRiderCode()
      if (!(await store.setCode(id, hashSecret(riderCode, key)))) return fail(404, 'No such rider.')
      return ok({ id, riderCode, teamCode: (await store.team()).code })
    },

    async removeRider(session: string | undefined, id: string): Promise<Reply> {
      if (!signedIn(session)) return SIGN_IN
      await store.removeRider(id)
      return ok({})
    },
  }
}
