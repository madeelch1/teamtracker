import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { createApi, type Api } from './api.ts'
import { memoryStore } from './memoryStore.ts'

const T0 = Date.parse('2026-12-20T04:00:00Z') // 09:00 in Pakistan
const MIN = 60_000
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
let now = T0
let api: Api
const setup = { key: 'a-test-session-secret', adminPassword: 'correct-password' }

beforeEach(() => {
  now = T0
  api = createApi({ store: memoryStore({ name: 'Karachi Riders', code: 'K7MPQ4' }), now: () => now, ...setup })
})

async function admin() {
  const r = await api.login('correct-password', 'ip-admin')
  assert.equal(r.status, 200)
  return r.body.session as string
}
async function addRider(name: string) {
  const r = await api.addRider(await admin(), name)
  assert.equal(r.status, 200, JSON.stringify(r.body))
  return r.body as { id: string; name: string; riderCode: string; teamCode: string }
}
async function joined(name: string) {
  const rider = await addRider(name)
  const r = await api.join({ teamCode: rider.teamCode, riderCode: rider.riderCode }, 'ip')
  assert.equal(r.status, 200)
  return { ...rider, token: r.body.token as string }
}
const shift = (n: number, startedAt: number, endedAt: number | null = null) => ({ id: uuid(n), startedAt, endedAt })
const ride = (first: number, count: number, shiftId: string, start: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: uuid(first + i), shiftId, lat: 24.86 + i * 0.001, lng: 67.01, accuracy: 10, speed: 8, recordedAt: start + i * 15_000,
  }))

test('a rider joins with the team code and rider code', async () => {
  const { riderCode } = await addRider('Falcon')
  const r = await api.join({ teamCode: ' k7-mpq4', riderCode: `${riderCode.slice(0, 3)} ${riderCode.slice(3)}` }, 'ip')
  assert.equal(r.status, 200)
  assert.equal(r.body.riderName, 'Falcon')
  assert.equal(r.body.teamName, 'Karachi Riders')
  assert.equal(r.body.teamCode, 'K7MPQ4')
})

test('a rider code works only once', async () => {
  const { riderCode } = await addRider('Falcon')
  const body = { teamCode: 'K7MPQ4', riderCode }
  const both = await Promise.all([api.join(body, 'ip1'), api.join(body, 'ip2')])
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 400])
})

test('wrong team code, wrong rider code and nonsense are refused', async () => {
  const { riderCode } = await addRider('Falcon')
  assert.equal((await api.join({ teamCode: 'WRONG2', riderCode }, 'a')).status, 400)
  assert.equal((await api.join({ teamCode: 'K7MPQ4', riderCode: 'abc' }, 'b')).status, 400)
  for (const bad of [null, {}, { teamCode: 5, riderCode: [] }]) assert.equal((await api.join(bad, 'c')).status, 400)
})

test('after five wrong tries that address must wait, others need not', async () => {
  const { riderCode } = await addRider('Falcon')
  for (let i = 0; i < 5; i++) await api.join({ teamCode: 'WRONG2', riderCode }, 'guesser')
  const body = { teamCode: 'K7MPQ4', riderCode }
  assert.equal((await api.join(body, 'guesser')).status, 429)
  assert.equal((await api.join(body, 'someone')).status, 200)
})

test('sync needs a valid phone token', async () => {
  for (const t of [undefined, '', 'wrong']) assert.equal((await api.sync(t, { shifts: [], points: [] })).status, 401)
})

test('sync saves points, confirms each id, and repeating it changes nothing', async () => {
  const { token, id } = await joined('Falcon')
  const s = shift(1, T0)
  const batch = { shifts: [s], points: ride(100, 20, s.id, T0) }
  now = T0 + 5 * MIN
  const first = await api.sync(token, batch)
  assert.equal(first.status, 200)
  assert.equal(first.body.savedIds.length, 21)
  await api.sync(token, batch)
  const j = await api.journey(id, '2026-12-20', 'Asia/Karachi')
  assert.equal(j.body.journey.path[0].length, 20)
})

test('a bad batch is refused', async () => {
  const { token } = await joined('Falcon')
  assert.equal((await api.sync(token, { points: 'x' })).status, 400)
})

test('the riders list shows on duty, then no signal, then off duty', async () => {
  const { token } = await joined('Falcon')
  const s = shift(1, T0)
  const get = async () => (await api.riders()).body.riders[0]
  assert.equal((await get()).status, 'off_duty')
  now = T0 + 5 * MIN
  await api.sync(token, { shifts: [s], points: ride(100, 20, s.id, T0) })
  let r = await get()
  assert.equal(r.status, 'on_duty')
  assert.equal(r.lastSeenAt, T0 + 19 * 15_000)
  now += 10 * MIN
  r = await get()
  assert.equal(r.status, 'no_signal')
  assert.ok(r.position, 'the last known position stays on the map')
  await api.sync(token, { shifts: [{ ...s, endedAt: now }], points: [] })
  r = await get()
  assert.equal(r.status, 'off_duty')
  assert.equal(r.position, null, 'off duty positions are never public')
  assert.equal(r.dutyEndedAt, now)
})

test('late points do not move the marker back', async () => {
  const { token } = await joined('Falcon')
  const s = shift(1, T0)
  now = T0 + 10 * MIN
  await api.sync(token, { shifts: [s], points: ride(200, 1, s.id, T0 + 9 * MIN) })
  await api.sync(token, { shifts: [], points: ride(300, 1, s.id, T0) })
  assert.equal((await api.riders()).body.riders[0].lastSeenAt, T0 + 9 * MIN)
})

test('the public list gives no codes or tokens', async () => {
  const { token, riderCode } = await joined('Falcon')
  const text = JSON.stringify((await api.riders()).body)
  for (const secret of [token, riderCode, 'K7MPQ4', 'hash', 'Hash']) assert.ok(!text.includes(secret), secret)
})

test('a journey covers one Pakistan day, with a shift over midnight cut at midnight', async () => {
  const { token, id } = await joined('Falcon')
  const midnight = Date.parse('2026-12-20T19:00:00Z')
  const s = shift(1, midnight - 5 * MIN, midnight + 5 * MIN)
  now = midnight + 6 * MIN
  await api.sync(token, { shifts: [s], points: ride(100, 41, s.id, midnight - 5 * MIN) })
  const a = (await api.journey(id, '2026-12-20', 'Asia/Karachi')).body
  const b = (await api.journey(id, '2026-12-21', 'Asia/Karachi')).body
  assert.equal(a.shifts[0].endedAt, midnight)
  assert.equal(b.shifts[0].startedAt, midnight)
  assert.equal(a.journey.path[0].length + b.journey.path[0].length, 41)
  assert.equal(a.dutyMs, 5 * MIN)
})

test('the same shift falls on each viewer\'s own day', async () => {
  const { token, id } = await joined('Eagle')
  const start = Date.parse('2026-12-20T21:00:00Z') // 16:00 in New York, 02:00 the next day in Pakistan
  const s = shift(1, start, start + 5 * MIN)
  now = start + 6 * MIN
  await api.sync(token, { shifts: [s], points: ride(100, 21, s.id, start) })
  assert.equal((await api.journey(id, '2026-12-20', 'America/New_York')).body.dutyMs, 5 * MIN)
  assert.equal((await api.journey(id, '2026-12-20', 'Asia/Karachi')).body.dutyMs, 0)
  assert.equal((await api.journey(id, '2026-12-21', 'Asia/Karachi')).body.dutyMs, 5 * MIN)
})

test('duty time of a shift in progress runs to the last update', async () => {
  const { token, id } = await joined('Falcon')
  const s = shift(1, T0)
  now = T0 + 60 * MIN
  await api.sync(token, { shifts: [s], points: ride(100, 21, s.id, T0) })
  assert.equal((await api.journey(id, '2026-12-20', 'Asia/Karachi')).body.dutyMs, 5 * MIN)
})

test('journey: unknown rider is 404, bad date is 400', async () => {
  const { id } = await addRider('Falcon')
  assert.equal((await api.journey(uuid(5), '2026-12-20', 'Asia/Karachi')).status, 404)
  assert.equal((await api.journey(id, 'yesterday', 'Asia/Karachi')).status, 400)
  assert.equal((await api.journey(id, '2026-12-20', 'Mars/Base')).status, 400)
})

test('admin actions need a session', async () => {
  for (const s of [undefined, 'fake.session']) {
    assert.equal((await api.adminView(s)).status, 401)
    assert.equal((await api.addRider(s, 'X')).status, 401)
    assert.equal((await api.newCode(s, uuid(1))).status, 401)
    assert.equal((await api.removeRider(s, uuid(1))).status, 401)
  }
})

test('wrong admin passwords are refused, then blocked', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await api.login('guess', 'ip')).status, 401)
  assert.equal((await api.login('correct-password', 'ip')).status, 429)
  now += 16 * MIN
  assert.equal((await api.login('correct-password', 'ip')).status, 200)
})

test('an empty admin password setting never lets anyone in', async () => {
  const open = createApi({ store: memoryStore({ name: 'T', code: 'K7MPQ4' }), now: () => now, key: 'k', adminPassword: '' })
  assert.notEqual((await open.login('', 'ip')).status, 200)
})

test('rider names are trimmed, limited and unique', async () => {
  const s = await admin()
  assert.equal((await api.addRider(s, '  Falcon ')).body.name, 'Falcon')
  assert.equal((await api.addRider(s, 'falcon')).status, 409)
  for (const bad of ['', '   ', 'x'.repeat(31), 7]) assert.equal((await api.addRider(s, bad)).status, 400)
})

test('a new code replaces the phone only once the new phone joins', async () => {
  const { id, token } = await joined('Falcon')
  const fresh = (await api.newCode(await admin(), id)).body
  const empty = { shifts: [], points: [] }
  assert.equal((await api.sync(token, empty)).status, 200)
  const again = await api.join({ teamCode: fresh.teamCode, riderCode: fresh.riderCode }, 'ip')
  assert.equal(again.status, 200)
  assert.equal((await api.sync(token, empty)).status, 401)
  assert.equal((await api.sync(again.body.token, empty)).status, 200)
})

test('joining on a new phone ends a shift the old phone left open', async () => {
  const { id, token } = await joined('Falcon')
  const s = shift(1, T0)
  now = T0 + 10 * MIN
  await api.sync(token, { shifts: [s], points: ride(100, 20, s.id, T0) })
  const fresh = (await api.newCode(await admin(), id)).body
  await api.join({ teamCode: fresh.teamCode, riderCode: fresh.riderCode }, 'ip')
  const r = (await api.riders()).body.riders[0]
  assert.equal(r.status, 'off_duty')
  assert.equal(r.dutyEndedAt, T0 + 19 * 15_000)
})

test('removing a rider deletes the journey and stops the phone', async () => {
  const { id, token } = await joined('Falcon')
  assert.equal((await api.removeRider(await admin(), id)).status, 200)
  assert.deepEqual((await api.riders()).body.riders, [])
  assert.equal((await api.sync(token, { shifts: [], points: [] })).status, 401)
  assert.equal((await api.journey(id, '2026-12-20', 'Asia/Karachi')).status, 404)
})

test('one rider cannot change another rider\'s shift', async () => {
  const a = await joined('Falcon')
  const b = await joined('Markhor')
  const s = shift(1, T0)
  now = T0 + MIN
  await api.sync(a.token, { shifts: [s], points: ride(100, 4, s.id, T0) })
  await api.sync(b.token, { shifts: [{ ...s, endedAt: now }], points: [] })
  const falcon = (await api.riders()).body.riders.find((r: { name: string }) => r.name === 'Falcon')
  assert.equal(falcon.status, 'on_duty')
})
