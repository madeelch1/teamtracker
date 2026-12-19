// Store for tests and for previewing the website without a database.
import type { Store, Team } from './store.ts'
import type { SyncPoint, SyncShift } from './sync.ts'

type Row = { id: string; name: string; codeHash: string | null; tokenHash: string | null }

export function memoryStore(team: Team): Store {
  const riders: Row[] = []
  const shifts = new Map<string, SyncShift & { riderId: string }>()
  const points = new Map<string, SyncPoint & { riderId: string }>()
  const failed: { who: string; at: number }[] = []
  const shiftsOf = (id: string) => [...shifts.values()].filter((s) => s.riderId === id).sort((a, b) => a.startedAt - b.startedAt)
  const pointsOf = (id: string) => [...points.values()].filter((p) => p.riderId === id).sort((a, b) => a.recordedAt - b.recordedAt)

  return {
    team: async () => team,
    riders: async () =>
      riders.map((r) => {
        const last = pointsOf(r.id).at(-1)
        const shift = shiftsOf(r.id).at(-1)
        return {
          id: r.id, name: r.name, joined: r.tokenHash !== null,
          onDuty: shift !== undefined && shift.endedAt === null, dutyEndedAt: shift?.endedAt ?? null,
          lastSeenAt: last?.recordedAt ?? null, lat: last?.lat ?? null, lng: last?.lng ?? null,
        }
      }),
    addRider: async (id, name, codeHash) => {
      if (riders.some((r) => r.name.toLowerCase() === name.toLowerCase())) return false
      riders.push({ id, name, codeHash, tokenHash: null })
      return true
    },
    setCode: async (id, codeHash) => {
      const r = riders.find((x) => x.id === id)
      if (r) r.codeHash = codeHash
      return Boolean(r)
    },
    removeRider: async (id) => {
      riders.splice(0, riders.length, ...riders.filter((r) => r.id !== id))
      for (const s of shiftsOf(id)) shifts.delete(s.id)
      for (const p of pointsOf(id)) points.delete(p.id)
    },
    claimCode: async (codeHash, tokenHash) => {
      const r = riders.find((x) => x.codeHash === codeHash)
      if (!r) return null
      r.codeHash = null
      r.tokenHash = tokenHash
      for (const s of shiftsOf(r.id))
        if (s.endedAt === null) s.endedAt = Math.max(s.startedAt, pointsOf(r.id).at(-1)?.recordedAt ?? 0)
      return { id: r.id, name: r.name }
    },
    riderByToken: async (tokenHash) => riders.find((r) => r.tokenHash === tokenHash)?.id ?? null,
    save: async (riderId, newShifts, newPoints) => {
      for (const s of newShifts) {
        const old = shifts.get(s.id)
        if (!old) shifts.set(s.id, { ...s, riderId })
        else if (old.riderId === riderId) old.endedAt = s.endedAt ?? old.endedAt
      }
      for (const p of newPoints) if (!points.has(p.id)) points.set(p.id, { ...p, riderId })
    },
    day: async (id, start, end) => {
      const r = riders.find((x) => x.id === id)
      if (!r) return null
      return {
        name: r.name,
        shifts: shiftsOf(id).filter((s) => s.startedAt < end && (s.endedAt === null || s.endedAt > start)),
        points: pointsOf(id).filter((p) => p.recordedAt >= start && p.recordedAt < end),
      }
    },
    addFailure: async (who, at) => void failed.push({ who, at }),
    failures: async (who, since) => failed.filter((f) => f.who === who && f.at >= since).map((f) => f.at),
  }
}
