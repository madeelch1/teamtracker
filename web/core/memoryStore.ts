// Store for tests and for previewing the website without a database.
import type { LatLng } from './journey.ts'
import { DAY_SHIFT, type DutyHours, type Log, type News, type RiderRow, type Stats, type Store, type Team } from './store.ts'
import type { SyncPoint, SyncShift } from './sync.ts'

type Rider = DutyHours & { watchedAt: number | null; id: string; teamId: number; name: string; codeHash: string; codeSealed: string | null; tokenHash: string | null; removedAt: number; contactAt?: number; location?: News['location']; setup?: News['setup'] }
const LOG_DAYS_MS = 30 * 86_400_000
type Share = { tokenHash: string; riderId: string; expiresAt: number }

export function memoryStore(demo: Team): Store {
  const teams: (Team & { ownerId?: string; base?: LatLng | null; autoStart?: boolean })[] = [{ ...demo }]
  const stats = new Map<string, Stats>()
  const owners: { id: string; sub: string; email: string; teamId: number }[] = []
  const riders: Rider[] = []
  /** Without those the owner removed. */
  const present = () => riders.filter((r) => r.removedAt === 0)
  let shares: Share[] = []
  const shifts = new Map<string, SyncShift & { riderId: string }>()
  // Keyed like the real table: the same id under another time is another point.
  const points = new Map<string, SyncPoint & { riderId: string }>()
  const pointKey = (riderId: string, p: SyncPoint) => `${riderId} ${p.recordedAt} ${p.id}`
  // Keyed like the real table too
  const logs = new Map<string, Log & { riderId: string }>()
  const logKey = (riderId: string, l: Log) => `${riderId} ${l.at} ${l.id}`
  const failed: { who: string; at: number }[] = []

  const find = (teamId: number, id: string) => present().find((r) => r.id === id && r.teamId === teamId)
  // With the real times, when the clock of the phone was wrong
  const shiftsOf = (id: string) => [...shifts.values()].filter((s) => s.riderId === id).map((s) => {
    const startedAt = s.trueStartedAt ?? s.startedAt
    return { ...s, startedAt, endedAt: s.endedAt === null ? null : Math.max(startedAt, s.trueEndedAt ?? s.endedAt) }
  }).sort((a, b) => a.startedAt - b.startedAt)
  const pointsOf = (id: string) => [...points.values()].filter((p) => p.riderId === id)
    .map((p) => ({ ...p, ...(p.trueAt != null && { recordedAt: p.trueAt, givenAt: p.recordedAt }) })).sort((a, b) => a.recordedAt - b.recordedAt)
  const plain = ({ id, kind, startedAt, endedAt }: SyncShift): SyncShift => ({ id, kind, startedAt, endedAt })
  const contactOf = (r: Rider) => ({ contactAt: r.contactAt ?? null, locationOffAt: r.location?.on === false ? r.location.at : null, locationOnAt: r.location?.on ? r.location.at : null })
  const toRow = (r: Rider): RiderRow => {
    const last = pointsOf(r.id).at(-1)
    const shift = shiftsOf(r.id).at(-1)
    const open = shift !== undefined && shift.endedAt === null
    const until = shares.filter((s) => s.riderId === r.id).map((s) => s.expiresAt)
    return {
      id: r.id, name: r.name, joined: r.tokenHash !== null, codeSealed: r.codeSealed, dutyFrom: r.dutyFrom, dutyTo: r.dutyTo,
      onDuty: open, onBreak: open && shift.kind === 'break', since: shift?.startedAt ?? null, dutyEndedAt: shift?.endedAt ?? null,
      lastSeenAt: last?.recordedAt ?? null, lat: last?.lat ?? null, lng: last?.lng ?? null,
      sharedUntil: until.length ? Math.max(...until) : null, ...contactOf(r), setup: r.setup?.detail ?? null,
    }
  }

  return {
    signIn: async ({ sub, email }, fresh) => {
      const known = owners.find((o) => o.sub === sub)
      if (known) return known.id
      teams.push({ ...fresh.team, ownerId: fresh.ownerId })
      owners.push({ id: fresh.ownerId, sub, email, teamId: fresh.team.id })
      return fresh.ownerId
    },
    ownerTeam: async (ownerId, teamId) => {
      const o = owners.find((x) => x.id === ownerId)
      const t = o && teams.find((x) => x.id === (teamId ?? o.teamId) && x.ownerId === ownerId)
      return t ? { id: t.id, name: t.name, code: t.code, email: o.email, base: t.base ?? null, autoStart: t.autoStart ?? false } : null
    },
    teams: async (ownerId) => teams.filter((t) => t.ownerId === ownerId).map(({ id, name, code }) => ({ id, name, code })),
    addTeam: async (ownerId, team) => void teams.push({ ...team, ownerId }),
    openTeam: async (ownerId, teamId) => {
      const o = owners.find((x) => x.id === ownerId)
      if (!o || !teams.some((t) => t.id === teamId && t.ownerId === ownerId)) return false
      o.teamId = teamId
      return true
    },
    renameTeam: async (teamId, name) => void (teams.find((t) => t.id === teamId)!.name = name),
    setBase: async (teamId, base) => void (teams.find((t) => t.id === teamId)!.base = base),
    setAutoStart: async (teamId, on) => void (teams.find((t) => t.id === teamId)!.autoStart = on),

    riders: async (teamId) => present().filter((r) => r.teamId === teamId).map(toRow),
    teamShifts: async (teamId, since, until) =>
      present().filter((r) => r.teamId === teamId).flatMap((r) =>
        shiftsOf(r.id).filter((s) => s.startedAt < until && (s.endedAt === null || s.endedAt > since)).map((s) => ({ ...s, stats: stats.get(s.id) ?? null }))),
    points: async (riderId, start, end) => pointsOf(riderId).filter((p) => p.recordedAt >= start && p.recordedAt < end),
    saveStats: async (shiftId, s) => void stats.set(shiftId, s),
    addRider: async (teamId, id, name, codeHash, codeSealed) => {
      if (present().some((r) => r.teamId === teamId && r.name.toLowerCase() === name.toLowerCase())) return false
      riders.push({ id, teamId, name, codeHash, codeSealed, tokenHash: null, ...DAY_SHIFT, watchedAt: null, removedAt: 0 })
      return true
    },
    setCode: async (teamId, id, codeHash, codeSealed) => {
      const r = find(teamId, id)
      if (r) Object.assign(r, { codeHash, codeSealed })
      return Boolean(r)
    },
    setHours: async (teamId, id, dutyFrom, dutyTo) => {
      const r = find(teamId, id)
      if (r) Object.assign(r, { dutyFrom, dutyTo })
      return Boolean(r)
    },
    watch: async (teamId, id, now) => {
      const r = find(teamId, id)
      if (r) r.watchedAt = now
    },
    removeRider: async (teamId, id, now) => {
      const r = find(teamId, id)
      if (r) r.removedAt = now
    },
    day: async (teamId, id, start, end) => {
      const r = find(teamId, id)
      if (!r) return null
      return {
        name: r.name, ...contactOf(r),
        shifts: shiftsOf(id).filter((s) => s.startedAt < end && (s.endedAt === null || s.endedAt > start)),
        points: pointsOf(id).filter((p) => p.recordedAt >= start && p.recordedAt < end),
      }
    },

    heard: async (riderId, news) => {
      const r = riders.find((x) => x.id === riderId)
      if (!r) return
      r.contactAt = Math.max(r.contactAt ?? 0, news.at)
      if (news.location && news.location.at > (r.location?.at ?? 0)) r.location = news.location
      if (news.setup && news.setup.at > (r.setup?.at ?? 0)) r.setup = news.setup
    },
    claimCode: async (teamCode, codeHash, codeSealed, tokenHash) => {
      const team = teams.find((t) => t.code === teamCode)
      const r = present().find((x) => x.codeHash === codeHash && x.teamId === team?.id)
      if (!team || !r) return null
      r.tokenHash = tokenHash
      r.codeSealed ??= codeSealed
      r.location = r.setup = undefined
      const seen = pointsOf(r.id).at(-1)?.recordedAt ?? 0
      for (const s of shifts.values()) {
        if (s.riderId !== r.id || s.endedAt !== null) continue
        s.endedAt = Math.max(s.trueStartedAt ?? s.startedAt, seen) // not in trueEndedAt, so that the phone can still send the real end
      }
      return { id: r.id, name: r.name, team: { id: team.id, name: team.name, code: team.code } }
    },
    phone: async (tokenHash) => {
      const r = present().find((x) => x.tokenHash === tokenHash)
      if (!r) return null
      const { id, name, dutyFrom, dutyTo, watchedAt } = r
      const team = teams.find((t) => t.id === r.teamId)!
      return { id, name, teamName: team.name, dutyFrom, dutyTo, watchedAt, autoStart: team.autoStart ?? false }
    },
    saveLogs: async (riderId, fresh, now) => {
      if (!fresh.length) return
      for (const l of fresh) if (!logs.has(logKey(riderId, l))) logs.set(logKey(riderId, l), { ...l, riderId })
      for (const [k, l] of logs) if (l.riderId === riderId && l.at < now - LOG_DAYS_MS) logs.delete(k)
    },
    logs: async (riderId, start = 0, end = Infinity) => [...logs.values()].filter((l) => l.riderId === riderId && l.at >= start && l.at < end).sort((a, b) => a.at - b.at)
      .map(({ id, at, kind, detail }) => ({ id, at, kind, detail })),
    batteries: async (of) => of.flatMap(({ riderId, since }) =>
      [...logs.values()].filter((l) => l.riderId === riderId && l.at >= since && ['battery', 'battery-low'].includes(l.kind)).sort((a, b) => a.at - b.at).slice(-1)),
    save: async (riderId, newShifts, newPoints) => {
      for (const s of newShifts) {
        const old = shifts.get(s.id)
        if (!old) shifts.set(s.id, { ...s, riderId })
        else if (old.riderId === riderId) Object.assign(old, { endedAt: s.endedAt ?? old.endedAt, trueStartedAt: old.trueStartedAt ?? s.trueStartedAt, trueEndedAt: old.trueEndedAt ?? s.trueEndedAt })
      }
      for (const p of newPoints) {
        const k = pointKey(riderId, p)
        if (!points.has(k)) points.set(k, { ...p, riderId })
        stats.delete(p.shiftId)
      }
    },
    history: async (riderId) => shiftsOf(riderId).map(plain),

    addShare: async (tokenHash, teamId, riderId, expiresAt) => {
      if (!find(teamId, riderId)) return false
      shares.push({ tokenHash, riderId, expiresAt })
      return true
    },
    stopShares: async (teamId, riderId) => {
      if (find(teamId, riderId)) shares = shares.filter((s) => s.riderId !== riderId)
    },
    sharedRider: async (tokenHash, now) => {
      const share = shares.find((s) => s.tokenHash === tokenHash && s.expiresAt > now)
      const r = share && present().find((x) => x.id === share.riderId)
      if (!share || !r) return null
      return { teamId: r.teamId, teamName: teams.find((t) => t.id === r.teamId)!.name, rider: toRow(r), expiresAt: share.expiresAt }
    },

    addFailure: async (who, at) => void failed.push({ who, at }),
    failures: async (who, since) => failed.filter((f) => f.who === who && f.at >= since).map((f) => f.at),
  }
}
