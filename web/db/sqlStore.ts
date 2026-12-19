// Store kept in TiDB. `run` sends one SQL statement, so tests can use another driver.
import type { Store } from '../core/store.ts'

type Value = string | number | null
export type Run = (sql: string, values?: Value[]) => Promise<{ rows: Record<string, unknown>[]; affected: number }>

const DAY_MS = 86_400_000
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v))
const marks = (rows: number, columns: number) =>
  Array(rows).fill(`(${Array(columns).fill('?').join(',')})`).join(',')

export function sqlStore(run: Run): Store {
  return {
    async team() {
      const [t] = (await run('SELECT name, code FROM teams WHERE id = 1')).rows
      if (!t) throw new Error('No team yet. Run the team setup step in docs/SETUP.md.')
      return { name: String(t.name), code: String(t.code) }
    },

    async riders() {
      const { rows } = await run(`
        SELECT r.id, r.name, r.token_hash IS NOT NULL AS joined, r.last_seen_at, r.last_lat, r.last_lng, s.started_at, s.ended_at
        FROM riders r
        LEFT JOIN (
          SELECT rider_id, started_at, ended_at, ROW_NUMBER() OVER (PARTITION BY rider_id ORDER BY started_at DESC) AS newest
          FROM shifts
        ) s ON s.rider_id = r.id AND s.newest = 1
        ORDER BY r.name`)
      return rows.map((r) => ({
        id: String(r.id), name: String(r.name), joined: Boolean(Number(r.joined)),
        onDuty: r.started_at !== null && r.ended_at === null, dutyEndedAt: num(r.ended_at),
        lastSeenAt: num(r.last_seen_at), lat: num(r.last_lat), lng: num(r.last_lng),
      }))
    },

    async addRider(id, name, codeHash) {
      const r = await run('INSERT IGNORE INTO riders (id, team_id, name, code_hash) VALUES (?, 1, ?, ?)', [id, name, codeHash])
      return r.affected === 1
    },

    async setCode(id, codeHash) {
      return (await run('UPDATE riders SET code_hash = ? WHERE id = ?', [codeHash, id])).affected === 1
    },

    async removeRider(id) {
      await run('DELETE FROM points WHERE rider_id = ?', [id])
      await run('DELETE FROM shifts WHERE rider_id = ?', [id])
      await run('DELETE FROM riders WHERE id = ?', [id])
    },

    async claimCode(codeHash, tokenHash) {
      const [r] = (await run('SELECT id, name, last_seen_at FROM riders WHERE code_hash = ?', [codeHash])).rows
      if (!r) return null
      // Only one phone can win, because the code is cleared in the same statement.
      const claimed = await run('UPDATE riders SET code_hash = NULL, token_hash = ? WHERE code_hash = ?', [tokenHash, codeHash])
      if (claimed.affected !== 1) return null
      await run('UPDATE shifts SET ended_at = GREATEST(started_at, ?) WHERE rider_id = ? AND ended_at IS NULL', [num(r.last_seen_at) ?? 0, String(r.id)])
      return { id: String(r.id), name: String(r.name) }
    },

    async riderByToken(tokenHash) {
      const [r] = (await run('SELECT id FROM riders WHERE token_hash = ?', [tokenHash])).rows
      return r ? String(r.id) : null
    },

    async save(riderId, shifts, points) {
      if (shifts.length)
        await run(
          `INSERT INTO shifts (id, rider_id, started_at, ended_at) VALUES ${marks(shifts.length, 4)}
           ON DUPLICATE KEY UPDATE ended_at = IF(rider_id = VALUES(rider_id), COALESCE(VALUES(ended_at), ended_at), ended_at)`,
          shifts.flatMap((s) => [s.id, riderId, s.startedAt, s.endedAt]),
        )
      if (!points.length) return
      await run(
        `INSERT IGNORE INTO points (id, rider_id, shift_id, lat, lng, accuracy, speed, recorded_at) VALUES ${marks(points.length, 8)}`,
        points.flatMap((p) => [p.id, riderId, p.shiftId, p.lat, p.lng, p.accuracy, p.speed, p.recordedAt]),
      )
      const last = points.reduce((a, b) => (b.recordedAt > a.recordedAt ? b : a))
      await run(
        'UPDATE riders SET last_seen_at = ?, last_lat = ?, last_lng = ? WHERE id = ? AND (last_seen_at IS NULL OR last_seen_at < ?)',
        [last.recordedAt, last.lat, last.lng, riderId, last.recordedAt],
      )
    },

    async day(id, start, end) {
      const [rider, shifts, points] = await Promise.all([
        run('SELECT name FROM riders WHERE id = ?', [id]),
        run('SELECT started_at, ended_at FROM shifts WHERE rider_id = ? AND started_at < ? AND (ended_at IS NULL OR ended_at > ?) ORDER BY started_at', [id, end, start]),
        run('SELECT id, lat, lng, accuracy, recorded_at FROM points WHERE rider_id = ? AND recorded_at >= ? AND recorded_at < ? ORDER BY recorded_at', [id, start, end]),
      ])
      if (!rider.rows[0]) return null
      return {
        name: String(rider.rows[0].name),
        shifts: shifts.rows.map((s) => ({ startedAt: Number(s.started_at), endedAt: num(s.ended_at) })),
        points: points.rows.map((p) => ({
          id: String(p.id), lat: Number(p.lat), lng: Number(p.lng), accuracy: num(p.accuracy), recordedAt: Number(p.recorded_at),
        })),
      }
    },

    async addFailure(who, at) {
      await run('INSERT INTO failed_attempts (who, at) VALUES (?, ?)', [who, at])
      await run('DELETE FROM failed_attempts WHERE at < ?', [at - DAY_MS])
    },

    async failures(who, since) {
      const { rows } = await run('SELECT at FROM failed_attempts WHERE who = ? AND at >= ?', [who, since])
      return rows.map((r) => Number(r.at))
    },
  }
}
