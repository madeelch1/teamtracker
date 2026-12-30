// Store kept in TiDB. `run` sends one SQL statement, so tests can use another driver.
import type { Kind, Point, Sense } from '../core/journey.ts'
import type { RiderRow, Store, Team } from '../core/store.ts'

type Value = string | number | null
export type Run = (sql: string, values?: Value[]) => Promise<{ rows: Record<string, unknown>[]; affected: number }>

const DAY_MS = 86_400_000
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v))
const marks = (rows: number, columns: number) =>
  Array(rows).fill(`(${Array(columns).fill('?').join(',')})`).join(',')

const toTeam = (t: Record<string, unknown>): Team => ({ id: Number(t.id), name: String(t.name), code: String(t.code) })
// The real time, when the clock of the phone was wrong. Otherwise the time it gave.
const START = 'COALESCE(true_started_at, started_at)'
const SHIFT = `kind, ${START} AS started_at, CASE WHEN ended_at IS NULL THEN NULL ELSE GREATEST(COALESCE(true_ended_at, ended_at), ${START}) END AS ended_at`
const toShift = (s: Record<string, unknown>) => ({
  kind: String(s.kind) as Kind, startedAt: Number(s.started_at), endedAt: num(s.ended_at),
})

const SENSED = ['cadence', 'shake', 'charging', 'satellites', 'awake_ms', 'boot', 'booted_by']
function toSense(p: Record<string, unknown>): Sense | null {
  if (SENSED.every((c) => num(p[c]) === null)) return null
  const charging = num(p.charging)
  return {
    cadence: num(p.cadence), shake: num(p.shake), charging: charging === null ? null : charging === 1,
    satellites: num(p.satellites), awakeMs: num(p.awake_ms), boot: num(p.boot), bootedBy: num(p.booted_by),
  }
}

const toContact = (r: Record<string, unknown>) => ({ contactAt: num(r.contact_at), locationOffAt: num(r.location_on) === 0 ? num(r.location_at) : null, locationOnAt: num(r.location_on) === 1 ? num(r.location_at) : null })

function toRider(r: Record<string, unknown>): RiderRow {
  const onDuty = num(r.started_at) !== null && num(r.ended_at) === null
  return {
    id: String(r.id), name: String(r.name), joined: r.token_hash !== null, codeSealed: r.code_sealed === null ? null : String(r.code_sealed),
    dutyFrom: Number(r.duty_from), dutyTo: Number(r.duty_to),
    onDuty, onBreak: onDuty && r.kind === 'break', since: num(r.started_at), dutyEndedAt: num(r.ended_at),
    lastSeenAt: num(r.last_seen_at), lat: num(r.last_lat), lng: num(r.last_lng), sharedUntil: num(r.shared_until),
    ...toContact(r), setup: r.setup === null ? null : String(r.setup),
  }
}

export function sqlStore(run: Run): Store {
  async function pointsBetween(riderId: string, start: number, end: number): Promise<Point[]> {
    // Two questions, so that each uses its own index. Corrected points are left out of the first here and not in SQL,
    // where it would tempt the database to read all of a rider's points.
    const [given, corrected] = await Promise.all(['recorded_at', 'true_at'].map((time) => run(
      `SELECT id, lat, lng, accuracy, speed, recorded_at, true_at, ${time} AS at, ${SENSED} FROM points WHERE rider_id = ? AND ${time} >= ? AND ${time} < ?`, [riderId, start, end])))
    return [...given.rows.filter((p) => p.true_at === null), ...corrected.rows].sort((a, b) => Number(a.at) - Number(b.at)).map((p) => ({
      id: String(p.id), lat: Number(p.lat), lng: Number(p.lng), accuracy: num(p.accuracy), speed: num(p.speed), recordedAt: Number(p.at),
      sense: toSense(p), ...(p.true_at !== null && { givenAt: Number(p.recorded_at) }),
    }))
  }
  const inTeam = async (teamId: number, riderId: string) =>
    (await run('SELECT name, contact_at, location_at, location_on FROM riders WHERE id = ? AND team_id = ? AND removed_at = 0', [riderId, teamId])).rows[0]
  /**
   * Riders with their newest shift and the end of their last shared link.
   * Three plain queries, because TiDB Cloud's planner fails on one that joins them all.
   */
  async function ridersWhere(where: 'r.team_id = ?' | 'r.id = ?', value: string | number): Promise<RiderRow[]> {
    const [riders, shifts, shares] = await Promise.all([
      run(`SELECT r.* FROM riders r WHERE ${where} AND r.removed_at = 0 ORDER BY r.name`, [value]),
      run(`SELECT s.rider_id, ${SHIFT} FROM shifts s
           JOIN (SELECT x.rider_id, MAX(${START}) AS newest FROM shifts x JOIN riders r ON r.id = x.rider_id WHERE ${where} GROUP BY x.rider_id) n
             ON n.rider_id = s.rider_id AND n.newest = ${START}`, [value]),
      run(`SELECT h.rider_id, MAX(h.expires_at) AS shared_until FROM shares h JOIN riders r ON r.id = h.rider_id WHERE ${where} GROUP BY h.rider_id`, [value]),
    ])
    const extra = new Map<unknown, Record<string, unknown>>()
    // If two shifts began at the same moment, the one still open comes last and counts.
    const open = (s: Record<string, unknown>) => Number(s.ended_at === null)
    for (const row of [...shifts.rows.sort((a, b) => open(a) - open(b)), ...shares.rows])
      extra.set(row.rider_id, { ...extra.get(row.rider_id), ...row })
    return riders.rows.map((r) => toRider({ ...r, ...extra.get(r.id) }))
  }
  const ownerOf = async (sub: string) => (await run('SELECT id FROM owners WHERE google_sub = ?', [sub])).rows[0]

  return {
    async signIn({ sub, email }, { ownerId, team }) {
      const known = await ownerOf(sub)
      if (known) return String(known.id)
      const own = (teamId: number) => run('UPDATE teams SET owner_id = ?, claim_email = NULL WHERE id = ?', [ownerId, teamId])
      const insert = (teamId: number) =>
        run('INSERT IGNORE INTO owners (id, google_sub, email, team_id) VALUES (?, ?, ?, ?)', [ownerId, sub, email, teamId])
      const [kept] = (await run('SELECT id FROM teams WHERE claim_email = ?', [email])).rows
      if (kept && (await insert(Number(kept.id))).affected === 1) {
        await own(Number(kept.id))
        return ownerId
      }
      await run('INSERT INTO teams (id, name, code, owner_id) VALUES (?, ?, ?, ?)', [team.id, team.name, team.code, ownerId])
      if ((await insert(team.id)).affected === 1) return ownerId
      // The same person signed in twice at once. The other one won.
      await run('DELETE FROM teams WHERE id = ?', [team.id])
      const winner = await ownerOf(sub)
      if (!winner) throw new Error('Sign-in could not be saved.')
      return String(winner.id)
    },

    async ownerTeam(ownerId, teamId) {
      const [o] = (await run('SELECT email, team_id FROM owners WHERE id = ?', [ownerId])).rows
      if (!o) return null
      const [t] = (await run('SELECT id, name, code, base_lat, base_lng, auto_start FROM teams WHERE id = ? AND owner_id = ?', [teamId ?? Number(o.team_id), ownerId])).rows
      if (!t) return null
      const base = num(t.base_lat) === null || num(t.base_lng) === null ? null : { lat: Number(t.base_lat), lng: Number(t.base_lng) }
      return { ...toTeam(t), email: String(o.email), base, autoStart: Number(t.auto_start) === 1 }
    },

    async teams(ownerId) {
      return (await run('SELECT id, name, code FROM teams WHERE owner_id = ? ORDER BY name', [ownerId])).rows.map(toTeam)
    },

    async addTeam(ownerId, team) {
      await run('INSERT INTO teams (id, name, code, owner_id) VALUES (?, ?, ?, ?)', [team.id, team.name, team.code, ownerId])
    },

    async openTeam(ownerId, teamId) {
      const mine = (await run('SELECT id FROM teams WHERE id = ? AND owner_id = ?', [teamId, ownerId])).rows.length > 0
      if (mine) await run('UPDATE owners SET team_id = ? WHERE id = ?', [teamId, ownerId])
      return mine
    },

    async renameTeam(teamId, name) {
      await run('UPDATE teams SET name = ? WHERE id = ?', [name, teamId])
    },

    async setBase(teamId, base) {
      await run('UPDATE teams SET base_lat = ?, base_lng = ? WHERE id = ?', [base?.lat ?? null, base?.lng ?? null, teamId])
    },

    async setAutoStart(teamId, on) {
      await run('UPDATE teams SET auto_start = ? WHERE id = ?', [Number(on), teamId])
    },

    async riders(teamId) {
      return ridersWhere('r.team_id = ?', teamId)
    },

    async teamShifts(teamId, since, until) {
      const { rows } = await run(
        `SELECT * FROM (SELECT s.id, s.rider_id, ${SHIFT}, s.distance_m, s.riding_ms, s.stop_ms, s.stops
         FROM shifts s JOIN riders r ON r.id = s.rider_id WHERE r.team_id = ? AND r.removed_at = 0) t
         WHERE started_at < ? AND (ended_at IS NULL OR ended_at > ?)`, [teamId, until, since])
      return rows.map((s) => ({
        id: String(s.id), riderId: String(s.rider_id), ...toShift(s),
        stats: num(s.distance_m) === null ? null
          : { distanceM: Number(s.distance_m), ridingMs: Number(s.riding_ms), stopMs: Number(s.stop_ms), stops: Number(s.stops) },
      }))
    },

    points: pointsBetween,

    async saveStats(shiftId, { distanceM, ridingMs, stopMs, stops }) {
      await run('UPDATE shifts SET distance_m = ?, riding_ms = ?, stop_ms = ?, stops = ? WHERE id = ?', [distanceM, ridingMs, stopMs, stops, shiftId])
    },

    async addRider(teamId, id, name, codeHash, codeSealed) {
      const r = await run('INSERT IGNORE INTO riders (id, team_id, name, code_hash, code_sealed) VALUES (?, ?, ?, ?, ?)', [id, teamId, name, codeHash, codeSealed])
      return r.affected === 1
    },

    async setCode(teamId, id, codeHash, codeSealed) {
      return (await run('UPDATE riders SET code_hash = ?, code_sealed = ? WHERE id = ? AND team_id = ? AND removed_at = 0', [codeHash, codeSealed, id, teamId])).affected === 1
    },

    async setHours(teamId, id, from, to) {
      if (!(await inTeam(teamId, id))) return false
      await run('UPDATE riders SET duty_from = ?, duty_to = ? WHERE id = ? AND team_id = ?', [from, to, id, teamId])
      return true
    },

    async watch(teamId, id, now) {
      await run('UPDATE riders SET watched_at = ? WHERE id = ? AND team_id = ?', [now, id, teamId])
    },

    async removeRider(teamId, id, now) {
      await run('UPDATE riders SET removed_at = ? WHERE id = ? AND team_id = ? AND removed_at = 0', [now, id, teamId])
    },

    async day(teamId, id, start, end) {
      const [rider, shifts, points] = await Promise.all([
        inTeam(teamId, id),
        run(`SELECT * FROM (SELECT ${SHIFT} FROM shifts WHERE rider_id = ?) t WHERE started_at < ? AND (ended_at IS NULL OR ended_at > ?) ORDER BY started_at`, [id, end, start]),
        pointsBetween(id, start, end),
      ])
      if (!rider) return null
      return {
        name: String(rider.name), ...toContact(rider),
        shifts: shifts.rows.map(toShift),
        points,
      }
    },

    async heard(riderId, { at, location, setup }) {
      // Each value before its time, so that it is compared with the old time
      const sets = ['contact_at = GREATEST(COALESCE(contact_at, 0), ?)']
      const values: Value[] = [at]
      if (location) {
        sets.push('location_on = IF(COALESCE(location_at, 0) < ?, ?, location_on)', 'location_at = GREATEST(COALESCE(location_at, 0), ?)')
        values.push(location.at, Number(location.on), location.at)
      }
      if (setup) {
        sets.push('setup = IF(COALESCE(setup_at, 0) < ?, ?, setup)', 'setup_at = GREATEST(COALESCE(setup_at, 0), ?)')
        values.push(setup.at, setup.detail, setup.at)
      }
      await run(`UPDATE riders SET ${sets.join(', ')} WHERE id = ?`, [...values, riderId])
    },

    async claimCode(teamCode, codeHash, codeSealed, tokenHash) {
      const [r] = (await run(
        `SELECT r.id AS rider_id, r.name AS rider_name, r.last_seen_at, t.id, t.name, t.code
         FROM riders r JOIN teams t ON t.id = r.team_id WHERE r.code_hash = ? AND t.code = ? AND r.removed_at = 0`, [codeHash, teamCode])).rows
      if (!r) return null
      const id = String(r.rider_id)
      // The code is checked again here, in case the owner replaced it in between.
      const claimed = await run('UPDATE riders SET token_hash = ?, location_at = NULL, location_on = NULL, setup_at = NULL, setup = NULL, code_sealed = COALESCE(code_sealed, ?) WHERE id = ? AND code_hash = ? AND removed_at = 0', [tokenHash, codeSealed, id, codeHash])
      if (claimed.affected !== 1) return null
      // Not in true_ended_at, so that the phone can still send the real end
      await run(`UPDATE shifts SET ended_at = GREATEST(${START}, ?) WHERE rider_id = ? AND ended_at IS NULL`, [num(r.last_seen_at) ?? 0, id])
      return { id, name: String(r.rider_name), team: toTeam(r) }
    },

    async phone(tokenHash) {
      const [r] = (await run(
        `SELECT r.id, r.name, r.duty_from, r.duty_to, r.watched_at, t.auto_start, t.name AS team_name
         FROM riders r JOIN teams t ON t.id = r.team_id WHERE r.token_hash = ? AND r.removed_at = 0`, [tokenHash])).rows
      if (!r) return null
      return {
        id: String(r.id), name: String(r.name), teamName: String(r.team_name), dutyFrom: Number(r.duty_from), dutyTo: Number(r.duty_to),
        watchedAt: num(r.watched_at), autoStart: Number(r.auto_start) === 1,
      }
    },

    async saveLogs(riderId, logs, now) {
      if (!logs.length) return
      await run(`INSERT IGNORE INTO phone_logs (id, rider_id, at, kind, detail) VALUES ${marks(logs.length, 5)}`,
        logs.flatMap((l) => [l.id, riderId, l.at, l.kind, l.detail]))
      await run('DELETE FROM phone_logs WHERE rider_id = ? AND at < ?', [riderId, now - 30 * DAY_MS])
    },

    async logs(riderId, start = 0, end = Number.MAX_SAFE_INTEGER) {
      const { rows } = await run('SELECT id, at, kind, detail FROM phone_logs WHERE rider_id = ? AND at >= ? AND at < ? ORDER BY at', [riderId, start, end])
      return rows.map((l) => ({ id: String(l.id), at: Number(l.at), kind: String(l.kind), detail: String(l.detail) }))
    },

    async batteries(of) {
      if (!of.length) return []
      const { rows } = await run(
        `SELECT rider_id, id, at, kind, detail FROM phone_logs WHERE (${of.map(() => '(rider_id = ? AND at >= ?)').join(' OR ')})
         AND kind IN ('battery', 'battery-low') ORDER BY at`, of.flatMap((r) => [r.riderId, r.since]))
      const latest = new Map(rows.map((l) => [String(l.rider_id), l]))
      return [...latest].map(([riderId, l]) => ({ riderId, id: String(l.id), at: Number(l.at), kind: String(l.kind), detail: String(l.detail) }))
    },

    async save(riderId, shifts, points) {
      if (shifts.length)
        await run(
          // A corrected time never changes again, so the end of work and the start of the break after it stay the same
          `INSERT INTO shifts (id, rider_id, kind, started_at, ended_at, true_started_at, true_ended_at) VALUES ${marks(shifts.length, 7)}
           ON DUPLICATE KEY UPDATE true_started_at = IF(rider_id = VALUES(rider_id), COALESCE(true_started_at, VALUES(true_started_at)), true_started_at),
             true_ended_at = IF(rider_id = VALUES(rider_id), COALESCE(true_ended_at, VALUES(true_ended_at)), true_ended_at),
             ended_at = IF(rider_id = VALUES(rider_id), COALESCE(VALUES(ended_at), ended_at), ended_at)`,
          shifts.flatMap((s) => [s.id, riderId, s.kind, s.startedAt, s.endedAt, s.trueStartedAt ?? null, s.trueEndedAt ?? null]),
        )
      if (!points.length) return
      await run(
        `INSERT IGNORE INTO points (id, rider_id, shift_id, lat, lng, accuracy, speed, recorded_at, true_at, ${SENSED}) VALUES ${marks(points.length, 9 + SENSED.length)}`,
        points.flatMap((p) => [p.id, riderId, p.shiftId, p.lat, p.lng, p.accuracy, p.speed, p.recordedAt, p.trueAt ?? null,
          p.sense?.cadence ?? null, p.sense?.shake ?? null, p.sense?.charging == null ? null : Number(p.sense.charging),
          p.sense?.satellites ?? null, p.sense?.awakeMs ?? null, p.sense?.boot ?? null, p.sense?.bootedBy ?? null]),
      )
      // The totals of these shifts must be worked out again.
      const touched = [...new Set(points.map((p) => p.shiftId))]
      await run(`UPDATE shifts SET distance_m = NULL WHERE id IN (${touched.map(() => '?').join(',')}) AND rider_id = ? AND distance_m IS NOT NULL`, [...touched, riderId])
      const at = (p: (typeof points)[number]) => p.trueAt ?? p.recordedAt
      const last = points.reduce((a, b) => (at(b) > at(a) ? b : a))
      await run(
        'UPDATE riders SET last_seen_at = ?, last_lat = ?, last_lng = ? WHERE id = ? AND (last_seen_at IS NULL OR last_seen_at < ?)',
        [at(last), last.lat, last.lng, riderId, at(last)],
      )
    },

    async history(riderId) {
      const { rows } = await run(`SELECT id, ${SHIFT} FROM shifts WHERE rider_id = ? ORDER BY ${START} DESC LIMIT 2000`, [riderId])
      return rows.reverse().map((s) => ({ id: String(s.id), ...toShift(s) }))
    },

    async addShare(tokenHash, teamId, riderId, expiresAt) {
      if (!(await inTeam(teamId, riderId))) return false
      await run('INSERT INTO shares (token_hash, rider_id, expires_at) VALUES (?, ?, ?)', [tokenHash, riderId, expiresAt])
      return true
    },

    async stopShares(teamId, riderId) {
      if (await inTeam(teamId, riderId)) await run('DELETE FROM shares WHERE rider_id = ?', [riderId])
    },

    async sharedRider(tokenHash, now) {
      const [s] = (await run(
        `SELECT s.rider_id, s.expires_at, t.id AS team_id, t.name FROM shares s JOIN riders r ON r.id = s.rider_id JOIN teams t ON t.id = r.team_id
         WHERE s.token_hash = ? AND s.expires_at > ?`, [tokenHash, now])).rows
      if (!s) return null
      const [rider] = await ridersWhere('r.id = ?', String(s.rider_id))
      return rider ? { teamId: Number(s.team_id), teamName: String(s.name), rider, expiresAt: Number(s.expires_at) } : null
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
