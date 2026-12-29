// Everything the phone must remember, in SQLite, so it survives closing the app or restarting the phone.
import type { Boot, Counter } from './clock.ts'
import { dayStart, daysUntil, shiftDays } from './history.ts'
import { follow, shouldRecord, type Fix, type Trail } from './recorder.ts'
import type { Batch, Kind, Outbox, SavedLog, SavedShift } from './sync.ts'

type Value = string | number | null
export type Sql = {
  run(sql: string, values?: Value[]): Promise<void>
  all(sql: string, values?: Value[]): Promise<Record<string, unknown>[]>
}
export type Duty = {
  state: 'off' | Kind
  /** Start duty was tapped. */
  startedAt: number | null
  /** The current stretch of work or break began. */
  since: number | null
  endedAt: number | null
}
/** Null: not known. averageKmh and topKmh are null without riding. */
export type DayTotals = {
  start: number; end: number; workedMs: number; breakMs: number
  distanceM: number | null; rideMs: number | null; averageKmh: number | null; topKmh: number | null
}
export type Summary = {
  workedTodayMs: number; breakTodayMs: number; distanceM: number; stops: number
  /** Null on the day of the update to 1.3.0, when only a part was measured. */
  rideTodayMs: number | null
  averageKmh: number | null; topKmh: number | null
}
export type PhoneStore = Outbox & {
  setUp(): Promise<void>
  /** Keeps the data when the same rider joins again. History is what the server remembers. Last: whom the unsent rides belong to. */
  joinAs(teamCode: string, name: string, history?: SavedShift[], last?: { teamCode: string; riderName: string } | null): Promise<void>
  /** The owner gave the rider another name. */
  renamed(teamCode: string, name: string): Promise<void>
  duty(): Promise<Duty>
  /** Cheap enough to ask with every position. */
  isWorking(): Promise<boolean>
  startDuty(now: number): Promise<void>
  takeBreak(now: number): Promise<void>
  resume(now: number): Promise<void>
  endDuty(now: number): Promise<void>
  /** Saves the fix if working and worth saving. madeAt: its time by the clock of the phone, which also counts the hours. */
  record(fix: Fix, madeAt?: number): Promise<boolean>
  summary(now: number): Promise<Summary>
  /**
   * Five days up to the one that began at `newest`. first: the first day with a duty. unsentFrom: the oldest position that
   * the server does not have yet.
   */
  history(newest: number, now: number): Promise<{ days: DayTotals[]; first: number | null; unsentFrom: number | null }>
  waiting(): Promise<number>
  /** The last switch-ons of this phone, newest first. */
  boots(): Promise<Boot[]>
  rememberBoot(b: Boot): Promise<void>
  /** How the app runs on this phone: start-up time, battery, why it stopped. Never a place. */
  log(at: number, kind: string, detail: SavedLog['detail']): Promise<void>
}

// A shift's state: what the server knows about it.
const SENT = 0
const CHANGED = 1
const SENDING = 2

/** Raise it when setUp changes, so that phones already set up do it once more. */
const SET_UP = 7
const MAX_LOGS = 3000 // some days without internet, at one air log a minute

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v))

/** counterAt: the phone's counter at a moment, if it has one. */
export function phoneStore(sql: Sql, newId: () => string, counterAt: (at: number) => Counter | null = () => null): PhoneStore {
  const counted = (at: number) => JSON.stringify(counterAt(at))
  // A row of shifts is one stretch of work or break. Stretches that touch are one duty.
  const openShift = async () =>
    (await sql.all('SELECT id, kind, last_fix FROM shifts WHERE ended_at IS NULL ORDER BY started_at DESC LIMIT 1'))[0]
  const begin = (kind: Kind, now: number, by = counted(now)) =>
    sql.run('INSERT INTO shifts (id, kind, started_at, ended_at, state, started_by) VALUES (?, ?, ?, NULL, ?, ?)', [newId(), kind, now, CHANGED, by])
  const finish = (now: number, by = counted(now)) =>
    sql.run('UPDATE shifts SET ended_at = MAX(started_at, ?), state = ?, ended_by = ? WHERE ended_at IS NULL', [now, CHANGED, by])
  /** From work to a break, or back. Both have the same counter, so they still touch when the server corrects the clock. */
  const change = async (kind: Kind, now: number) => {
    const by = counted(now)
    await finish(now, by)
    await begin(kind, now, by)
  }
  const allShifts = async () =>
    (await sql.all('SELECT * FROM shifts ORDER BY started_at, rowid')).map((s) => ({
      kind: String(s.kind) as Kind, startedAt: Number(s.started_at), endedAt: num(s.ended_at), distanceM: Number(s.distance_m), stops: Number(s.stops),
    }))

  const rideDays = (from: number, to: number) => sql.all('SELECT * FROM days WHERE start BETWEEN ? AND ?', [from, to])
  type Stretch = Awaited<ReturnType<typeof allShifts>>[number]
  function totalsOf(all: Stretch[], rides: Record<string, unknown>[], now: number, start: number): DayTotals {
    const end = shiftDays(start, 1)
    const time = (kind: Kind) =>
      all.filter((s) => s.kind === kind).reduce((sum, s) => sum + Math.max(0, Math.min(s.endedAt ?? now, end) - Math.max(s.startedAt, start)), 0)
    const ride = rides.find((d) => Number(d.start) === start)
    const movingMs = Number(ride?.moving_ms ?? 0)
    return {
      start, end, workedMs: time('work'), breakMs: time('break'), distanceM: num(ride?.distance_m), rideMs: num(ride?.ride_ms),
      averageKmh: movingMs > 0 ? (Number(ride!.moving_m) / movingMs) * 3600 : null, topKmh: num(ride?.top_kmh),
    }
  }

  return {
    async setUp() {
      const [version] = await sql.all('PRAGMA user_version')
      if (Number(version?.user_version) === SET_UP) return
      await sql.run('CREATE TABLE IF NOT EXISTS rider (name TEXT NOT NULL)')
      await sql.run('CREATE TABLE IF NOT EXISTS shifts (id TEXT PRIMARY KEY, started_at INTEGER NOT NULL, ended_at INTEGER, state INTEGER NOT NULL, last_fix TEXT)')
      await sql.run('CREATE TABLE IF NOT EXISTS points (id TEXT PRIMARY KEY, shift_id TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, accuracy REAL, speed REAL, recorded_at INTEGER NOT NULL)')
      await sql.run('CREATE INDEX IF NOT EXISTS points_time ON points (recorded_at)')
      // Added in 1.2.2
      await sql.run('CREATE TABLE IF NOT EXISTS logs (id TEXT PRIMARY KEY, at INTEGER NOT NULL, kind TEXT NOT NULL, detail TEXT NOT NULL)')
      const columnsOf = async (table: string) => new Set((await sql.all(`PRAGMA table_info(${table})`)).map((c) => c.name))
      // Added in 1.2.1
      if (!(await columnsOf('points')).has('sense')) await sql.run('ALTER TABLE points ADD COLUMN sense TEXT')
      // Added in version 2
      const columns = await columnsOf('shifts')
      for (const [name, type] of [['kind', "TEXT NOT NULL DEFAULT 'work'"], ['distance_m', 'REAL NOT NULL DEFAULT 0'], ['stops', 'INTEGER NOT NULL DEFAULT 0'], ['started_by', 'TEXT'], ['ended_by', 'TEXT']]) // the last two in 1.2.3
        if (!columns.has(name)) await sql.run(`ALTER TABLE shifts ADD COLUMN ${name} ${type}`)
      // Added in 1.3.0. moving_m: the part of the distance for which moving_ms was measured. Null: not measured.
      await sql.run('CREATE TABLE IF NOT EXISTS days (start INTEGER PRIMARY KEY, distance_m REAL NOT NULL, ride_ms INTEGER, moving_m REAL, moving_ms INTEGER, top_kmh REAL)')
      if (!(await sql.all('SELECT start FROM days LIMIT 1')).length) {
        const metres = new Map<number, number>()
        for (const s of await sql.all('SELECT started_at, distance_m, last_fix FROM shifts WHERE distance_m > 0')) {
          const start = dayStart(Number(s.started_at))
          metres.set(start, (metres.get(start) ?? 0) + Number(s.distance_m))
          // A duty that went on past midnight: what it rode on the later day is not known either
          const last = s.last_fix ? JSON.parse(String(s.last_fix)) : null
          const until = dayStart(Number(last?.fix?.recordedAt ?? last?.recordedAt ?? start))
          if (!metres.has(until)) metres.set(until, 0)
        }
        // In one statement, so that a set-up that is cut short copies all of them or none
        if (metres.size) await sql.run(`INSERT INTO days (start, distance_m) VALUES ${[...metres].map((day) => `(${day.join(', ')})`).join(', ')}`)
      }
      await sql.run('CREATE TABLE IF NOT EXISTS boots (boot INTEGER PRIMARY KEY, booted_by INTEGER NOT NULL, measured_at INTEGER NOT NULL)')
      // A duty that was open during the update to 1.2.3 gets its counter now
      for (const s of await sql.all('SELECT id, started_at FROM shifts WHERE ended_at IS NULL AND started_by IS NULL'))
        await sql.run('UPDATE shifts SET started_by = ?, state = ? WHERE id = ?', [counted(Number(s.started_at)), CHANGED, String(s.id)])
      // Last, so a set-up that was cut short starts again. Without it the app only starts slower.
      await sql.run(`PRAGMA user_version = ${SET_UP}`).catch(() => {})
    },

    async joinAs(teamCode, name, history = [], last = null) {
      const rider = `${teamCode}/${name}`
      const [old] = await sql.all('SELECT name FROM rider')
      // Rides were sent as `last`, so that decides. What is saved here can be wrong after a join that was cut short.
      const same = last?.teamCode ? last.teamCode === teamCode && last.riderName === name
        : old?.name === rider || old?.name === name // up to 1.0.2, only the name was kept
      if (!same) for (const table of ['points', 'shifts', 'logs', 'days']) await sql.run(`DELETE FROM ${table}`)
      await sql.run('DELETE FROM rider')
      await sql.run('INSERT INTO rider (name) VALUES (?)', [rider])
      for (const s of history)
        if (s.endedAt !== null)
          await sql.run('INSERT OR IGNORE INTO shifts (id, kind, started_at, ended_at, state) VALUES (?, ?, ?, ?, ?)', [s.id, s.kind, s.startedAt, s.endedAt, SENT])
    },

    async renamed(teamCode, name) {
      await sql.run('UPDATE rider SET name = ?', [`${teamCode}/${name}`])
    },

    async duty() {
      const all = await allShifts()
      const last = all.at(-1)
      if (!last) return { state: 'off', startedAt: null, since: null, endedAt: null }
      let first = all.length - 1
      while (first > 0 && all[first - 1].endedAt === all[first].startedAt) first--
      return { state: last.endedAt === null ? last.kind : 'off', startedAt: all[first].startedAt, since: last.startedAt, endedAt: last.endedAt }
    },

    async isWorking() {
      return (await openShift())?.kind === 'work'
    },

    async startDuty(now) {
      if (!(await openShift())) await begin('work', now)
    },

    async takeBreak(now) {
      if ((await openShift())?.kind !== 'work') return
      await change('break', now)
    },

    async resume(now) {
      if ((await openShift())?.kind !== 'break') return
      await change('work', now)
    },

    endDuty: (now) => finish(now),

    async record(fix, madeAt = fix.recordedAt) {
      const shift = await openShift()
      if (shift?.kind !== 'work') return false
      const saved = shift.last_fix ? JSON.parse(String(shift.last_fix)) : null
      const trail: Trail | null = saved?.fix ? saved : null // version 1 kept only the fix
      if (!shouldRecord(trail?.fix ?? saved, fix)) return false
      await sql.run(
        'INSERT INTO points (id, shift_id, lat, lng, accuracy, speed, recorded_at, sense) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [newId(), String(shift.id), fix.lat, fix.lng, fix.accuracy, fix.speed, fix.recordedAt, fix.sense ? JSON.stringify(fix.sense) : null],
      )
      const next = follow(trail, fix)
      await sql.run('UPDATE shifts SET last_fix = ?, distance_m = distance_m + ?, stops = stops + ? WHERE id = ?', [
        JSON.stringify(next.trail), next.movedM, next.newStop ? 1 : 0, String(shift.id),
      ])
      await sql.run(
        `INSERT INTO days (start, distance_m, ride_ms, moving_m, moving_ms, top_kmh) VALUES (?1, ?2, ?3, ?2, ?4, ?5)
         ON CONFLICT (start) DO UPDATE SET distance_m = distance_m + ?2, ride_ms = ride_ms + ?3, moving_m = moving_m + ?2, moving_ms = moving_ms + ?4,
         top_kmh = CASE WHEN ride_ms IS NOT NULL THEN COALESCE(MAX(top_kmh, ?5), top_kmh, ?5) END`, // a day not measured from its beginning stays unknown
        [dayStart(madeAt), next.movedM, next.rideMs, next.movingMs, next.kmh],
      )
      return true
    },

    async summary(now) {
      const start = dayStart(now)
      const all = await allShifts()
      const today = totalsOf(all, await rideDays(start, start), now, start)
      return {
        workedTodayMs: today.workedMs, breakTodayMs: today.breakMs, rideTodayMs: today.distanceM === null ? 0 : today.rideMs, distanceM: today.distanceM ?? 0,
        stops: all.filter((s) => (s.endedAt ?? now) > start).reduce((sum, s) => sum + s.stops, 0),
        averageKmh: today.averageKmh, topKmh: today.topKmh,
      }
    },

    async history(newest, now) {
      const starts = daysUntil(newest)
      const [all, rides, [unsent]] = await Promise.all([allShifts(), rideDays(starts[0], newest), sql.all('SELECT MIN(recorded_at) AS at FROM points')])
      return {
        days: starts.map((start) => totalsOf(all, rides, now, start)),
        first: all.length ? dayStart(all[0].startedAt) : null, unsentFrom: num(unsent?.at),
      }
    },

    async nextBatch(limit): Promise<Batch> {
      await sql.run('UPDATE shifts SET state = ? WHERE state = ?', [SENDING, CHANGED])
      const shifts = await sql.all('SELECT id, kind, started_at, ended_at, started_by, ended_by FROM shifts WHERE state = ? ORDER BY started_at LIMIT 100', [SENDING])
      const points = await sql.all('SELECT * FROM points ORDER BY recorded_at LIMIT ?', [limit])
      const logs = await sql.all('SELECT * FROM logs ORDER BY at, rowid LIMIT 100')
      return {
        logs: logs.map((l) => ({ id: String(l.id), at: Number(l.at), kind: String(l.kind), detail: JSON.parse(String(l.detail)) })),
        shifts: shifts.map((s) => ({ id: String(s.id), kind: String(s.kind) as Kind, startedAt: Number(s.started_at), endedAt: num(s.ended_at),
          startedBy: s.started_by ? JSON.parse(String(s.started_by)) : null, endedBy: s.ended_by ? JSON.parse(String(s.ended_by)) : null })),
        points: points.map((p) => ({
          id: String(p.id), shiftId: String(p.shift_id), lat: Number(p.lat), lng: Number(p.lng),
          accuracy: num(p.accuracy), speed: num(p.speed), recordedAt: Number(p.recorded_at),
          sense: p.sense ? JSON.parse(String(p.sense)) : null,
        })),
      }
    },

    async markDone(ids) {
      for (let i = 0; i < ids.length; i += 200) {
        const part = ids.slice(i, i + 200)
        const marks = part.map(() => '?').join(',')
        await sql.run(`DELETE FROM points WHERE id IN (${marks})`, part)
        await sql.run(`DELETE FROM logs WHERE id IN (${marks})`, part)
        // A shift changed since it was sent is CHANGED again, so it stays in line.
        await sql.run(`UPDATE shifts SET state = ${SENT} WHERE state = ${SENDING} AND id IN (${marks})`, part)
      }
    },

    async log(at, kind, detail) {
      await sql.run('INSERT INTO logs (id, at, kind, detail) VALUES (?, ?, ?, ?)', [newId(), at, kind, JSON.stringify(detail)])
      await sql.run('DELETE FROM logs WHERE rowid <= (SELECT MAX(rowid) FROM logs) - ?', [MAX_LOGS])
    },

    async boots() {
      return (await sql.all('SELECT * FROM boots ORDER BY boot DESC')).map((b) => ({ boot: Number(b.boot), bootedBy: Number(b.booted_by), measuredAt: Number(b.measured_at) }))
    },

    async rememberBoot({ boot, bootedBy, measuredAt }) {
      await sql.run('INSERT OR REPLACE INTO boots (boot, booted_by, measured_at) VALUES (?, ?, ?)', [boot, bootedBy, measuredAt])
      await sql.run('DELETE FROM boots WHERE boot NOT IN (SELECT boot FROM boots ORDER BY boot DESC LIMIT 5)')
    },

    async waiting() {
      const [r] = await sql.all(`SELECT (SELECT COUNT(*) FROM points) + (SELECT COUNT(*) FROM shifts WHERE state <> ${SENT}) AS n`)
      return Number(r.n)
    },
  }
}
