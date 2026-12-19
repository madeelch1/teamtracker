// Everything the phone must remember, in SQLite, so it survives closing the app or restarting the phone.
import { shouldRecord, type Fix } from './recorder.ts'
import type { Batch, Outbox } from './sync.ts'

type Value = string | number | null
export type Sql = {
  run(sql: string, values?: Value[]): Promise<void>
  all(sql: string, values?: Value[]): Promise<Record<string, unknown>[]>
}
export type Duty = { startedAt: number | null; endedAt: number | null }
export type PhoneStore = Outbox & {
  setUp(): Promise<void>
  joinAs(rider: string): Promise<void>
  /** The latest shift, or nulls before the first one. */
  duty(): Promise<Duty>
  startDuty(now: number): Promise<void>
  endDuty(now: number): Promise<void>
  /** Saves the fix if on duty and worth saving. */
  record(fix: Fix): Promise<boolean>
  waiting(): Promise<number>
}

// A shift's state: what the server knows about it.
const SENT = 0
const CHANGED = 1
const SENDING = 2

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v))

export function phoneStore(sql: Sql, newId: () => string): PhoneStore {
  const openShift = async () =>
    (await sql.all('SELECT id, last_fix FROM shifts WHERE ended_at IS NULL ORDER BY started_at DESC LIMIT 1'))[0]

  return {
    async setUp() {
      await sql.run('CREATE TABLE IF NOT EXISTS rider (name TEXT NOT NULL)')
      await sql.run('CREATE TABLE IF NOT EXISTS shifts (id TEXT PRIMARY KEY, started_at INTEGER NOT NULL, ended_at INTEGER, state INTEGER NOT NULL, last_fix TEXT)')
      await sql.run('CREATE TABLE IF NOT EXISTS points (id TEXT PRIMARY KEY, shift_id TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, accuracy REAL, speed REAL, recorded_at INTEGER NOT NULL)')
      await sql.run('CREATE INDEX IF NOT EXISTS points_time ON points (recorded_at)')
    },

    async joinAs(rider) {
      const [old] = await sql.all('SELECT name FROM rider')
      if (old?.name === rider) return
      for (const table of ['points', 'shifts', 'rider']) await sql.run(`DELETE FROM ${table}`)
      await sql.run('INSERT INTO rider (name) VALUES (?)', [rider])
    },

    async duty() {
      const [s] = await sql.all('SELECT started_at, ended_at FROM shifts ORDER BY started_at DESC LIMIT 1')
      return { startedAt: num(s?.started_at), endedAt: num(s?.ended_at) }
    },

    async startDuty(now) {
      if (await openShift()) return
      await sql.run('INSERT INTO shifts (id, started_at, ended_at, state) VALUES (?, ?, NULL, ?)', [newId(), now, CHANGED])
    },

    async endDuty(now) {
      await sql.run('UPDATE shifts SET ended_at = MAX(started_at, ?), state = ? WHERE ended_at IS NULL', [now, CHANGED])
    },

    async record(fix) {
      const shift = await openShift()
      if (!shift) return false
      const last = shift.last_fix ? (JSON.parse(String(shift.last_fix)) as Fix) : null
      if (!shouldRecord(last, fix)) return false
      await sql.run(
        'INSERT INTO points (id, shift_id, lat, lng, accuracy, speed, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [newId(), String(shift.id), fix.lat, fix.lng, fix.accuracy, fix.speed, fix.recordedAt],
      )
      await sql.run('UPDATE shifts SET last_fix = ? WHERE id = ?', [JSON.stringify(fix), String(shift.id)])
      return true
    },

    async nextBatch(limit): Promise<Batch> {
      await sql.run('UPDATE shifts SET state = ? WHERE state = ?', [SENDING, CHANGED])
      const shifts = await sql.all('SELECT id, started_at, ended_at FROM shifts WHERE state = ? ORDER BY started_at LIMIT 100', [SENDING])
      const points = await sql.all('SELECT * FROM points ORDER BY recorded_at LIMIT ?', [limit])
      return {
        shifts: shifts.map((s) => ({ id: String(s.id), startedAt: Number(s.started_at), endedAt: num(s.ended_at) })),
        points: points.map((p) => ({
          id: String(p.id), shiftId: String(p.shift_id), lat: Number(p.lat), lng: Number(p.lng),
          accuracy: num(p.accuracy), speed: num(p.speed), recordedAt: Number(p.recorded_at),
        })),
      }
    },

    async markDone(ids) {
      for (let i = 0; i < ids.length; i += 200) {
        const part = ids.slice(i, i + 200)
        const marks = part.map(() => '?').join(',')
        await sql.run(`DELETE FROM points WHERE id IN (${marks})`, part)
        // A shift changed since it was sent is CHANGED again, so it stays in line.
        await sql.run(`UPDATE shifts SET state = ${SENT} WHERE state = ${SENDING} AND id IN (${marks})`, part)
      }
    },

    async waiting() {
      const [r] = await sql.all(`SELECT (SELECT COUNT(*) FROM points) + (SELECT COUNT(*) FROM shifts WHERE state <> ${SENT}) AS n`)
      return Number(r.n)
    },
  }
}
