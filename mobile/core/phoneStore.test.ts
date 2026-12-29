import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { phoneStore, type PhoneStore, type Sql } from './phoneStore.ts'
import { createSync } from './sync.ts'

const T0 = 1_766_200_000_000
let db: DatabaseSync
let store: PhoneStore
let n = 0
const sql = (): Sql => ({
  run: async (q, values = []) => void db.prepare(q).run(...values),
  all: async (q, values = []) => db.prepare(q).all(...values) as Record<string, unknown>[],
})
const open = () => phoneStore(sql(), () => `id${n++}`)
const fix = (seconds: number, lat = 24.86 + seconds * 0.0001) =>
  ({ lat, lng: 67.01, accuracy: 10, speed: 5, recordedAt: T0 + seconds * 1000 })

beforeEach(async () => {
  db = new DatabaseSync(':memory:')
  n = 0
  store = open()
  await store.setUp()
})

const sense = { cadence: 1.8, shake: 2.4, charging: false, satellites: 14, awakeMs: 500_000, boot: 7 }

test('storage that is already set up is ready after one question, so the app starts fast', async () => {
  await store.startDuty(T0)
  let asked = 0
  const counted = phoneStore({ run: async (q, v) => { asked++; await sql().run(q, v) }, all: async (q, v) => { asked++; return sql().all(q, v) } }, () => 'x')
  await counted.setUp()
  assert.equal(asked, 1)
  assert.equal(await counted.isWorking(), true)
})

test('storage that is set up still opens when nothing more can be written', async () => {
  await store.startDuty(T0)
  db.exec('PRAGMA user_version = 0')
  const full = phoneStore({ all: sql().all, run: async (q, v) => { if (!q.includes('IF NOT EXISTS')) throw new Error('disk is full'); await sql().run(q, v) } }, () => 'x')
  await full.setUp()
  assert.equal((await full.duty()).state, 'work')
})

test('logs are sent once, kept until the server has them, and are not counted as waiting', async () => {
  await store.log(T0, 'start', { firstScreenMs: 900 })
  await store.log(T0 + 5, 'pace', { parked: true })
  const sent = (await store.nextBatch(200)).logs
  assert.deepEqual(sent.map(({ at, kind, detail }) => ({ at, kind, detail })), [
    { at: T0, kind: 'start', detail: { firstScreenMs: 900 } }, { at: T0 + 5, kind: 'pace', detail: { parked: true } }])
  assert.equal(await store.waiting(), 0)
  await store.markDone([sent[0].id])
  assert.deepEqual((await store.nextBatch(200)).logs.map((l) => l.kind), ['pace'])
})

test('a phone with nothing but logs waiting sends them all', async () => {
  for (let i = 0; i < 150; i++) await store.log(T0 + i, 'pace', {})
  let sent = 0
  const sync = createSync(store, async (b) => { sent += b.logs.length; return { status: 200, savedIds: b.logs.map((l) => l.id), rejectedIds: [] } })
  assert.equal(await sync(), 'synced')
  assert.equal(sent, 150)
  assert.deepEqual((await store.nextBatch(200)).logs, [])
})

test('a phone that never gets online keeps only its newest three thousand logs', async () => {
  for (let i = 0; i < 3005; i++) await store.log(T0 + i, 'pace', {})
  assert.equal(Number((await sql().all('SELECT COUNT(*) AS n FROM logs'))[0].n), 3000)
  assert.equal(Number((await sql().all('SELECT MIN(at) AS t FROM logs'))[0].t), T0 + 5)
})

test('logs of one rider never go out under the next one', async () => {
  await store.joinAs('TEAM', 'Falcon')
  await store.log(T0, 'start', {})
  await store.joinAs('TEAM', 'Markhor')
  assert.deepEqual((await store.nextBatch(200)).logs, [])
})

test('a set-up that was cut short is finished next time', async () => {
  db = new DatabaseSync(':memory:')
  const real = sql()
  let left = 3
  await assert.rejects(phoneStore({ all: real.all, run: async (q, v) => { if (left-- === 0) throw new Error('closed'); await real.run(q, v) } }, () => 'x').setUp())
  const again = open()
  await again.setUp()
  await again.startDuty(T0)
  assert.equal(await again.record({ ...fix(0), sense }), true)
})

test('whether the rider is working is known without reading the whole history', async () => {
  const seen = [await store.isWorking()]
  await store.startDuty(T0); seen.push(await store.isWorking())
  await store.takeBreak(T0 + 1000); seen.push(await store.isWorking())
  await store.resume(T0 + 2000); seen.push(await store.isWorking())
  await store.endDuty(T0 + 3000); seen.push(await store.isWorking())
  assert.deepEqual(seen, [false, true, false, true, false])
})

test('what the phone sensed is kept with the position until it is sent', async () => {
  await store.startDuty(T0)
  await store.record({ ...fix(0), sense })
  await store.record(fix(15))
  const reopened = open()
  await reopened.setUp()
  assert.deepEqual((await reopened.nextBatch(10)).points.map((p) => p.sense), [sense, null])
})

test('updating the app keeps unsent positions from the version before', async () => {
  db = new DatabaseSync(':memory:')
  db.exec(`CREATE TABLE shifts (id TEXT PRIMARY KEY, started_at INTEGER NOT NULL, ended_at INTEGER, state INTEGER NOT NULL, last_fix TEXT);
    CREATE TABLE points (id TEXT PRIMARY KEY, shift_id TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, accuracy REAL, speed REAL, recorded_at INTEGER NOT NULL);
    INSERT INTO shifts VALUES ('s', ${T0}, NULL, 1, NULL);
    INSERT INTO points VALUES ('old', 's', 24.86, 67.01, 10, 5, ${T0})`)
  const updated = open()
  for (let i = 0; i < 2; i++) await updated.setUp()
  assert.equal(await updated.record({ ...fix(15), sense }), true)
  assert.deepEqual((await updated.nextBatch(10)).points.map((p) => [p.recordedAt, p.sense]), [[T0, null], [T0 + 15_000, sense]])
})

test('off duty, nothing is recorded', async () => {
  assert.equal(await store.record(fix(0)), false)
  assert.equal(await store.waiting(), 0)
})

test('on duty, points are saved until End duty', async () => {
  await store.startDuty(T0)
  assert.equal(await store.record(fix(0)), true)
  await store.endDuty(T0 + 10_000)
  assert.equal(await store.record(fix(15)), false)
  const batch = await store.nextBatch(10)
  assert.equal(batch.points.length, 1)
  assert.equal(batch.points[0].shiftId, batch.shifts[0].id)
  assert.deepEqual(batch.shifts[0], { id: batch.shifts[0].id, kind: 'work', startedAt: T0, endedAt: T0 + 10_000, startedBy: null, endedBy: null })
})

test('starting twice keeps the first start', async () => {
  await store.startDuty(T0)
  await store.startDuty(T0 + 60_000)
  assert.equal((await store.duty()).startedAt, T0)
  assert.equal((await store.nextBatch(10)).shifts.length, 1)
})

test('duty and unsent points survive the app closing', async () => {
  await store.startDuty(T0)
  await store.record(fix(0))
  const reopened = open()
  await reopened.setUp()
  assert.deepEqual(await reopened.duty(), { state: 'work', startedAt: T0, since: T0, endedAt: null })
  assert.equal(await reopened.waiting(), 2)
})

test('standing still is thinned out, also after the earlier points were sent', async () => {
  await store.startDuty(T0)
  await store.record(fix(0, 24.86))
  const { points, shifts } = await store.nextBatch(10)
  await store.markDone([...points, ...shifts].map((x) => x.id))
  assert.equal(await store.record(fix(15, 24.86)), false)
  assert.equal(await store.record(fix(60, 24.86)), true)
})

test('a new shift records its first point even in the same place', async () => {
  await store.startDuty(T0)
  await store.record(fix(0, 24.86))
  await store.endDuty(T0 + 5000)
  await store.startDuty(T0 + 10_000)
  assert.equal(await store.record(fix(15, 24.86)), true)
})

test('oldest points go first', async () => {
  await store.startDuty(T0)
  for (const s of [0, 15, 30]) await store.record(fix(s))
  assert.deepEqual((await store.nextBatch(2)).points.map((p) => p.recordedAt), [T0, T0 + 15_000])
})

test('End duty tapped while a sync is on its way is still sent', async () => {
  await store.startDuty(T0)
  const sent = await store.nextBatch(10)
  await store.endDuty(T0 + 5000)
  await store.markDone(sent.shifts.map((s) => s.id))
  assert.equal((await store.nextBatch(10)).shifts[0]?.endedAt, T0 + 5000)
})

test('a failed sync sends the same shift again', async () => {
  await store.startDuty(T0)
  await store.nextBatch(10)
  assert.equal((await store.nextBatch(10)).shifts.length, 1)
})

test('a long offline day syncs completely when internet returns', async () => {
  await store.startDuty(T0)
  for (let i = 0; i < 450; i++) await store.record(fix(i * 15))
  await store.endDuty(T0 + 450 * 15_000)
  let online = false
  let received = 0
  const sync = createSync(store, async (b) => {
    if (!online) throw new Error('offline')
    received += b.points.length
    return { status: 200, savedIds: [...b.points, ...b.shifts].map((x) => x.id), rejectedIds: [] }
  })
  assert.equal(await sync(), 'waiting')
  assert.equal(await store.waiting(), 451)
  online = true
  assert.equal(await sync(), 'synced')
  assert.equal(received, 450)
  assert.equal(await store.waiting(), 0)
})

test('joining as someone else clears the old rider\'s data, rejoining as the same one keeps it', async () => {
  await store.joinAs('K7MPQ4', 'Falcon')
  await store.startDuty(T0)
  await store.record(fix(0))
  await store.joinAs('K7MPQ4', 'Falcon')
  assert.equal(await store.waiting(), 2)
  await store.joinAs('K7MPQ4', 'Markhor')
  assert.equal(await store.waiting(), 0)
  assert.deepEqual(await store.duty(), { state: 'off', startedAt: null, since: null, endedAt: null })
})

const MIN = 60_000

test('break and resume are one duty', async () => {
  await store.startDuty(T0)
  await store.takeBreak(T0 + 10 * MIN)
  assert.deepEqual(await store.duty(), { state: 'break', startedAt: T0, since: T0 + 10 * MIN, endedAt: null })
  assert.equal(await store.record(fix(700)), false, 'nothing is recorded on a break')
  await store.resume(T0 + 30 * MIN)
  assert.deepEqual(await store.duty(), { state: 'work', startedAt: T0, since: T0 + 30 * MIN, endedAt: null })
  assert.equal(await store.record(fix(1900)), true)
  await store.endDuty(T0 + 40 * MIN)
  assert.deepEqual(await store.duty(), { state: 'off', startedAt: T0, since: T0 + 30 * MIN, endedAt: T0 + 40 * MIN })
  const { shifts } = await store.nextBatch(10)
  assert.deepEqual(shifts.map((s) => s.kind), ['work', 'break', 'work'])
})

test('duty can end during a break, and buttons pressed at the wrong time do nothing', async () => {
  await store.takeBreak(T0)
  await store.resume(T0)
  assert.equal((await store.duty()).state, 'off')
  await store.startDuty(T0)
  await store.resume(T0 + MIN)
  await store.takeBreak(T0 + 2 * MIN)
  await store.takeBreak(T0 + 3 * MIN)
  await store.startDuty(T0 + 4 * MIN)
  await store.endDuty(T0 + 5 * MIN)
  assert.deepEqual((await store.nextBatch(10)).shifts.map((s) => [s.kind, s.startedAt, s.endedAt]), [
    ['work', T0, T0 + 2 * MIN], ['break', T0 + 2 * MIN, T0 + 5 * MIN],
  ])
})

const local = (day: number, hour = 0, minute = 0) => new Date(2026, 11, day, hour, minute).getTime()
const H = 60 * MIN
/** Rides north at 8 m/s, with a position every 5 seconds. */
async function rideNorth(from: number, minutes: number, metres = 0) {
  for (let s = 0; s <= minutes * 60; s += 5)
    await store.record({ lat: 24.86 + (metres + s * 8) / 111_195, lng: 67, accuracy: 8, speed: 8, recordedAt: from + s * 1000 })
}

test('hours today, without breaks', async () => {
  await store.joinAs('K7MPQ4', 'Falcon', [{ id: 'mon', kind: 'work', startedAt: local(14, 9), endedAt: local(14, 17) }])
  await store.startDuty(local(16, 9))
  await store.takeBreak(local(16, 11))
  await store.resume(local(16, 12))
  const s = await store.summary(local(16, 13))
  assert.equal(s.workedTodayMs, 3 * H)
  assert.equal(s.breakTodayMs, 1 * H)
})

test('today shows time riding, average and top speed, and nothing of yesterday', async () => {
  await store.startDuty(local(15, 9))
  await rideNorth(local(15, 9), 30)
  await store.endDuty(local(15, 10))
  await store.startDuty(local(16, 9))
  const none = await store.summary(local(16, 9, 1))
  assert.deepEqual([none.distanceM, none.rideTodayMs, none.averageKmh, none.topKmh], [0, 0, null, null])
  await rideNorth(local(16, 9), 10, 20_000)
  const s = await store.summary(local(16, 9, 20))
  assert.ok(Math.abs(s.distanceM - 4800) < 60, String(s.distanceM))
  assert.ok(Math.abs(s.rideTodayMs! - 10 * MIN) < MIN / 2, String(s.rideTodayMs))
  assert.ok(Math.abs(s.averageKmh! - 28.8) < 1, String(s.averageKmh))
  assert.ok(Math.abs(s.topKmh! - 28.8) < 0.1, String(s.topKmh))
})

test('history gives five days, the oldest first, each with its own numbers', async () => {
  await store.joinAs('K7MPQ4', 'Falcon', [{ id: 'old', kind: 'work', startedAt: local(3, 9), endedAt: local(3, 17) }])
  await store.startDuty(local(14, 9))
  await rideNorth(local(14, 9), 10)
  await store.takeBreak(local(14, 11))
  await store.resume(local(14, 12))
  await store.endDuty(local(14, 13))
  const { days, first, unsentFrom } = await store.history(local(16), local(16, 13))
  assert.deepEqual(days.map((d) => [d.start, d.end]), [12, 13, 14, 15, 16].map((d) => [local(d), local(d + 1)]))
  const [none, day] = [days[1], days[2]]
  assert.deepEqual([none.workedMs, none.breakMs, none.distanceM, none.rideMs, none.averageKmh, none.topKmh], [0, 0, null, null, null, null])
  assert.deepEqual([day.workedMs, day.breakMs], [3 * H, 1 * H])
  assert.ok(Math.abs(day.distanceM! - 4800) < 60)
  assert.ok(Math.abs(day.rideMs! - 10 * MIN) < MIN / 2)
  assert.ok(Math.abs(day.averageKmh! - 28.8) < 1)
  assert.ok(Math.abs(day.topKmh! - 28.8) < 0.1)
  assert.equal(first, local(3))
  assert.equal(unsentFrom, local(14, 9))
  const sent = await store.nextBatch(1000)
  await store.markDone(sent.points.map((x) => x.id))
  assert.equal((await store.history(local(16), local(16, 13))).unsentFrom, null)
  const older = (await store.history(local(6), local(16, 13))).days
  assert.deepEqual(older.map((d) => d.workedMs), [0, 8 * H, 0, 0, 0])
})

test('a duty over midnight is split between the days', async () => {
  await store.startDuty(local(15, 23))
  await rideNorth(local(15, 23, 50), 20)
  const { days } = await store.history(local(16), local(16, 1))
  const [before, after] = days.slice(3)
  assert.deepEqual([before.workedMs, after.workedMs], [1 * H, 1 * H])
  for (const d of [before, after]) assert.ok(Math.abs(d.distanceM! - 4800) < 60, String(d.distanceM))
  const today = await store.summary(local(16, 1))
  assert.ok(Math.abs(today.distanceM - after.distanceM!) < 0.01, 'the first screen says the same')
})

test('a rider without any duty has no first day', async () => {
  assert.equal((await store.history(local(16), local(16, 1))).first, null)
})

test('another rider on this phone does not see the days of the one before', async () => {
  await store.joinAs('K7MPQ4', 'Falcon')
  await store.startDuty(local(16, 9))
  await rideNorth(local(16, 9), 10)
  await store.endDuty(local(16, 10))
  await store.joinAs('K7MPQ4', 'Falcon')
  assert.ok((await store.summary(local(16, 11))).distanceM > 4000, 'the same rider keeps them')
  await store.joinAs('K7MPQ4', 'Eagle')
  const s = await store.summary(local(16, 11))
  assert.deepEqual([s.distanceM, s.rideTodayMs, s.topKmh], [0, 0, null])
})

test('an update from 1.2.4 keeps the distances, and does not make up what was not measured', async () => {
  const start = local(16, 9)
  db.exec(`DROP TABLE IF EXISTS days; PRAGMA user_version = 6;
    INSERT INTO shifts (id, kind, started_at, ended_at, state, distance_m, stops) VALUES ('a', 'work', ${local(15, 9)}, ${local(15, 10)}, 0, 1000, 1), ('b', 'work', ${local(15, 11)}, ${local(15, 12)}, 0, 500, 1), ('c', 'work', ${start}, NULL, 1, 3000, 0)`)
  await store.setUp()
  const yesterday = (await store.history(local(16), start + H)).days[3]
  assert.deepEqual([yesterday.distanceM, yesterday.rideMs, yesterday.averageKmh, yesterday.topKmh], [1500, null, null, null])
  await rideNorth(start + H, 10)
  const s = await store.summary(start + 2 * H)
  assert.ok(Math.abs(s.distanceM - 7800) < 60, String(s.distanceM))
  assert.deepEqual([s.rideTodayMs, s.averageKmh, s.topKmh], [null, null, null], 'a part of the day would look like all of it')
  await rideNorth(local(17, 9), 10, 20_000)
  assert.ok((await store.summary(local(17, 10))).rideTodayMs! > 9 * MIN, 'the next day is measured in full')
})

test('past hours from the server are not sent back', async () => {
  await store.joinAs('K7MPQ4', 'Falcon', [{ id: 'old', kind: 'work', startedAt: T0, endedAt: T0 + MIN }])
  assert.equal(await store.waiting(), 0)
})

test('distance and stops today are counted on the phone, also after sending', async () => {
  const start = new Date(2026, 11, 16, 9).getTime()
  const at = (s: number, metres: number) => ({ lat: 24.86 + metres / 111_195, lng: 67, accuracy: 8, speed: null, recordedAt: start + s * 1000 })
  await store.startDuty(start)
  for (let s = 0; s <= 600; s += 15) await store.record(at(s, s * 8))
  for (let s = 615; s <= 1215; s += 15) await store.record(at(s, 4800 + (s % 30 ? 6 : 0)))
  const sent = await store.nextBatch(1000)
  await store.markDone([...sent.points, ...sent.shifts].map((x) => x.id))
  const { distanceM, stops } = await store.summary(start + 1300 * 1000)
  assert.ok(Math.abs(distanceM - 4800) < 60, String(distanceM))
  assert.equal(stops, 1)
})

test('a phone updated from version 1 keeps its duty and unsent points', async () => {
  const old = new DatabaseSync(':memory:')
  old.exec(`CREATE TABLE rider (name TEXT NOT NULL);
    CREATE TABLE shifts (id TEXT PRIMARY KEY, started_at INTEGER NOT NULL, ended_at INTEGER, state INTEGER NOT NULL, last_fix TEXT);
    CREATE TABLE points (id TEXT PRIMARY KEY, shift_id TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, accuracy REAL, speed REAL, recorded_at INTEGER NOT NULL);
    INSERT INTO shifts VALUES ('s', ${T0}, NULL, 1, '{"lat":24.86,"lng":67.01,"accuracy":8,"speed":null,"recordedAt":${T0}}');
    INSERT INTO points VALUES ('p', 's', 24.86, 67.01, 8, NULL, ${T0});`)
  db = old
  store = open()
  await store.setUp()
  await store.setUp()
  assert.equal((await store.duty()).state, 'work')
  assert.equal(await store.record(fix(30)), true)
  assert.equal((await store.nextBatch(10)).points.length, 2)
  assert.equal((await store.nextBatch(10)).shifts[0].kind, 'work')
})

test('the same code name in another team is someone else', async () => {
  await store.joinAs('K7MPQ4', 'Falcon')
  await store.startDuty(T0)
  await store.record(fix(0))
  await store.joinAs('LAH0RE', 'Falcon')
  assert.equal(await store.waiting(), 0)
})

test('data from an app version that kept only the name is not lost', async () => {
  await sql().run('INSERT INTO rider (name) VALUES (?)', ['Falcon'])
  await store.startDuty(T0)
  await store.record(fix(0))
  await store.joinAs('K7MPQ4', 'Falcon')
  assert.equal(await store.waiting(), 2)
  await store.joinAs('LAH0RE', 'Falcon')
  assert.equal(await store.waiting(), 0)
})

test('rides kept for one team never go out under another, also when the phone remembers only the name', async () => {
  await sql().run('INSERT INTO rider (name) VALUES (?)', ['Falcon']) // joined with 1.0.2 or older
  await store.startDuty(T0)
  await store.record(fix(0))
  await store.joinAs('LAH0RE', 'Falcon', [], { teamCode: 'K7MPQ4', riderName: 'Falcon' })
  assert.equal(await store.waiting(), 0)
})

test('a change of team that was cut short does not carry rides over the next time', async () => {
  const old = { teamCode: 'K7MPQ4', riderName: 'Falcon' }
  await store.joinAs('LAH0RE', 'Falcon', [], old) // then the app was closed, so the phone still signs in as the old rider
  await store.startDuty(T0)
  await store.record(fix(0))
  await store.joinAs('LAH0RE', 'Falcon', [], old)
  assert.equal(await store.waiting(), 0)
})

test('after a change that was cut short, joining the old team again keeps the rides made for it', async () => {
  const old = { teamCode: 'K7MPQ4', riderName: 'Falcon' }
  await store.joinAs('LAH0RE', 'Falcon', [], old)
  await store.startDuty(T0)
  await store.record(fix(0))
  await store.joinAs('K7MPQ4', 'Falcon', [], old)
  assert.equal(await store.waiting(), 2)
})

test('duty times carry the phone’s own counter, and a break touches the work before it', async () => {
  const asked: number[] = []
  const counting = phoneStore(sql(), () => `c${n++}`, (at) => { asked.push(at); return { awakeMs: at - T0 + 500 + asked.length, boot: 3 } })
  await counting.startDuty(T0)
  await counting.takeBreak(T0 + 60_000)
  await counting.endDuty(T0 + 90_000)
  const [work, rest] = (await counting.nextBatch(10)).shifts
  assert.deepEqual(work.startedBy, { awakeMs: 501, boot: 3 })
  assert.deepEqual(work.endedBy, { awakeMs: 60_502, boot: 3 })
  assert.deepEqual(rest.startedBy, work.endedBy)
  assert.deepEqual(rest.endedBy, { awakeMs: 90_503, boot: 3 })
})

test('without a counter, duty works as before', async () => {
  await store.startDuty(T0)
  const [s] = (await store.nextBatch(10)).shifts
  assert.deepEqual([s.startedBy, s.endedBy], [null, null])
})

test('remembers the last switch-ons, the newest measurement of each', async () => {
  for (let boot = 1; boot <= 7; boot++) await store.rememberBoot({ boot, bootedBy: boot * 10, measuredAt: 5 })
  await store.rememberBoot({ boot: 7, bootedBy: 71, measuredAt: 6 })
  assert.deepEqual((await store.boots()).map((b) => [b.boot, b.bootedBy, b.measuredAt]), [[7, 71, 6], [6, 60, 5], [5, 50, 5], [4, 40, 5], [3, 30, 5]])
})

test('a duty that is open during the update gets its counter then, and is sent again', async () => {
  db = new DatabaseSync(':memory:')
  for (const q of ["CREATE TABLE shifts (id TEXT PRIMARY KEY, started_at INTEGER NOT NULL, ended_at INTEGER, state INTEGER NOT NULL, last_fix TEXT, kind TEXT NOT NULL DEFAULT 'work', distance_m REAL NOT NULL DEFAULT 0, stops INTEGER NOT NULL DEFAULT 0)", `INSERT INTO shifts (id, started_at, ended_at, state) VALUES ('done', 1, 2, 0), ('open', ${T0}, NULL, 0)`, 'PRAGMA user_version = 4']) db.exec(q)
  const updated = phoneStore(sql(), () => 'x', (at) => ({ awakeMs: at - T0 + 7, boot: 2 }))
  await updated.setUp()
  assert.deepEqual((await updated.nextBatch(10)).shifts.map((x) => [x.id, x.startedBy]), [['open', { awakeMs: 7, boot: 2 }]])
})

test('a duty from the version before keeps going after the update', async () => {
  const old = new DatabaseSync(':memory:')
  db = old
  for (const q of ['CREATE TABLE rider (name TEXT NOT NULL)', "CREATE TABLE shifts (id TEXT PRIMARY KEY, started_at INTEGER NOT NULL, ended_at INTEGER, state INTEGER NOT NULL, last_fix TEXT, kind TEXT NOT NULL DEFAULT 'work', distance_m REAL NOT NULL DEFAULT 0, stops INTEGER NOT NULL DEFAULT 0)", `INSERT INTO shifts (id, started_at, state) VALUES ('old', ${T0}, 1)`, 'PRAGMA user_version = 4']) old.exec(q)
  const updated = open()
  await updated.setUp()
  assert.equal((await updated.duty()).state, 'work')
  await updated.endDuty(T0 + 1000)
  assert.equal((await updated.nextBatch(10)).shifts[0].endedAt, T0 + 1000)
})

test('a new name of the rider keeps their data when they join again', async () => {
  await store.joinAs('K7MPQ4', 'Falcon')
  await store.startDuty(T0)
  await store.renamed('K7MPQ4', 'Falcon One')
  await store.joinAs('K7MPQ4', 'Falcon One')
  assert.equal((await store.duty()).state, 'work')
})

test('an update that is cut short copies the old distances when it goes on', async () => {
  db.exec(`DROP TABLE IF EXISTS days; PRAGMA user_version = 6;
    INSERT INTO shifts (id, kind, started_at, ended_at, state, distance_m, stops) VALUES ('a', 'work', ${local(15, 9)}, ${local(15, 10)}, 0, 1000, 1), ('b', 'work', ${local(16, 9)}, ${local(16, 10)}, 0, 500, 1)`)
  for (const allowed of [0, 1]) {
    let left = allowed
    const full = phoneStore({ all: sql().all, run: async (q, v) => { if (q.includes('INTO days') && left-- <= 0) throw new Error('disk is full'); await sql().run(q, v) } }, () => 'x')
    await full.setUp().catch(() => {})
    await store.setUp()
    assert.deepEqual((await store.history(local(16), local(16, 11))).days.slice(3).map((d) => d.distanceM), [1000, 500])
    db.exec('DROP TABLE days; PRAGMA user_version = 6')
  }
})

test('a position belongs to the day of the phone, as the hours do, when its clock is wrong', async () => {
  await store.startDuty(local(17, 9)) // the phone is a day ahead of the GPS
  for (let s = 0; s <= 600; s += 5)
    await store.record({ lat: 24.86 + (s * 8) / 111_195, lng: 67, accuracy: 8, speed: 8, recordedAt: local(16, 9) + s * 1000 }, local(17, 9) + s * 1000)
  const today = await store.summary(local(17, 10))
  assert.ok(Math.abs(today.distanceM - 4800) < 60, String(today.distanceM))
  assert.equal(today.workedTodayMs, 1 * H)
  assert.equal((await store.nextBatch(1)).points[0].recordedAt, local(16, 9), 'the time of the position itself stays')
})

const ride = async (from: number, speeds: number[], accuracy: number | null = 8, metres = 0) => {
  for (const [i, speed] of speeds.entries()) {
    await store.record({ lat: 24.86 + metres / 111_195, lng: 67, accuracy, speed, recordedAt: from + i * 5000 })
    metres += speed * 5
  }
  return metres
}

test('the top speed is the fastest of the day, not the latest, and weak positions tell none', async () => {
  const start = local(16, 9)
  await store.startDuty(start)
  const on = await ride(start, [...Array(10).fill(15), ...Array(10).fill(8)])
  await ride(start + 100_000, Array(10).fill(25), 31, on)
  assert.equal(Math.round((await store.summary(start + H)).topKmh!), 54)
  await store.startDuty(start)
  await ride(start + 200_000, Array(10).fill(20), null, on + 1200)
  assert.equal(Math.round((await store.summary(start + H)).topKmh!), 72, 'one of unknown accuracy counts')
})

test('a wait of three minutes is part of the riding time, but not of the average speed', async () => {
  const start = local(16, 9)
  await store.startDuty(start)
  const on = await ride(start, Array(61).fill(10))
  for (let s = 360; s < 480; s += 60) await store.record({ lat: 24.86 + on / 111_195, lng: 67, accuracy: 8, speed: 0, recordedAt: start + s * 1000 })
  await ride(start + 485_000, Array(61).fill(10), 8, on)
  const s = await store.summary(start + H)
  assert.ok(Math.abs(s.averageKmh! - 36) < 2.5, String(s.averageKmh))
  assert.ok(s.rideTodayMs! > 12.4 * MIN, String(s.rideTodayMs! / MIN))
})

test('stops of yesterday are not stops of today', async () => {
  await store.startDuty(local(15, 9))
  for (let m = 0; m <= 10; m++) await store.record({ lat: 24.86, lng: 67, accuracy: 8, speed: 0, recordedAt: local(15, 9, m) })
  assert.equal((await store.summary(local(15, 9, 11))).stops, 1)
  await store.endDuty(local(15, 10))
  await store.startDuty(local(16, 9))
  assert.equal((await store.summary(local(16, 9, 1))).stops, 0)
})

test('an update during a duty that began yesterday does not make up the riding of today', async () => {
  const last = JSON.stringify({ fix: { lat: 24.86, lng: 67, accuracy: 8, speed: 8, recordedAt: local(16, 8) }, measuredFrom: { lat: 24.86, lng: 67 }, stay: { lat: 24.86, lng: 67, since: local(16, 8), counted: false } })
  db.exec(`DROP TABLE IF EXISTS days; PRAGMA user_version = 6;
    INSERT INTO shifts (id, kind, started_at, ended_at, state, distance_m, stops, last_fix) VALUES ('a', 'work', ${local(15, 22)}, NULL, 1, 200000, 0, '${last}')`)
  await store.setUp()
  await rideNorth(local(16, 8), 60)
  const s = await store.summary(local(16, 9))
  assert.deepEqual([s.rideTodayMs, s.averageKmh, s.topKmh], [null, null, null])
})
