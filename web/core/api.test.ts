import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { demoRide, demoRides } from './demo.ts'
import { createApi, type Api } from './api.ts'
import { LATEST_APP, LATEST_TEST_APP } from './appVersion.ts'
import { memoryStore } from './memoryStore.ts'
import { summaryToCsv } from './summaryExport.ts'

const T0 = Date.parse('2026-12-20T04:00:00Z') // 09:00 in Pakistan
const MIN = 60_000
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
let now = T0
let api: Api
let owner: string
let store: ReturnType<typeof memoryStore>

beforeEach(async () => {
  now = T0
  store = memoryStore({ id: 1, name: 'Karachi Riders', code: 'K7MPQ4' })
  api = createApi({
    store,
    now: () => now,
    key: 'a-test-session-secret',
    testers: [' Tester@Example.com'],
    // Stands in for Google: "google:adeel" is Adeel's valid token.
    verifyGoogle: async (c) => {
      const who = typeof c === 'string' && c.startsWith('google:') ? c.slice(7) : null
      return who ? { sub: who, email: `${who}@example.com`, name: `${who} Khan` } : null
    },
  })
  owner = await signIn('adeel')
})

async function signIn(who: string): Promise<string> {
  const r = await api.signIn(`google:${who}`)
  assert.equal(r.status, 200)
  return r.body.session
}
async function addRider(name: string, session = owner) {
  const r = await api.addRider(session, name)
  assert.equal(r.status, 200, JSON.stringify(r.body))
  return r.body as { id: string; name: string; riderCode: string; teamCode: string }
}
async function joined(name: string, session = owner) {
  const rider = await addRider(name, session)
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
  const { riderCode, teamCode } = await addRider('Falcon')
  const typed = ` ${teamCode.slice(0, 2).toLowerCase()}-${teamCode.slice(2)}`
  const r = await api.join({ teamCode: typed, riderCode: `${riderCode.slice(0, 3)} ${riderCode.slice(3)}` }, 'ip')
  assert.equal(r.status, 200)
  assert.equal(r.body.riderName, 'Falcon')
  assert.equal(r.body.teamName, "adeel's team")
  assert.equal(r.body.teamCode, teamCode)
})

test('a rider code keeps working, and the newest phone wins', async () => {
  const { riderCode, teamCode } = await addRider('Falcon')
  const first = await api.join({ teamCode, riderCode }, 'ip')
  const second = await api.join({ teamCode, riderCode }, 'ip')
  assert.deepEqual([first.status, second.status], [200, 200])
  const empty = { shifts: [], points: [] }
  assert.equal((await api.sync(first.body.token, empty)).status, 401)
  assert.equal((await api.sync(second.body.token, empty)).status, 200)
})

test('wrong team code, wrong rider code and nonsense are refused', async () => {
  const { riderCode, teamCode } = await addRider('Falcon')
  assert.equal((await api.join({ teamCode: 'WRONG2', riderCode }, 'a')).status, 400)
  assert.equal((await api.join({ teamCode, riderCode: 'abc' }, 'b')).status, 400)
  for (const bad of [null, {}, { teamCode: 5, riderCode: [] }]) assert.equal((await api.join(bad, 'c')).status, 400)
})

test('after five wrong tries that address must wait, others need not', async () => {
  const { riderCode, teamCode } = await addRider('Falcon')
  for (let i = 0; i < 5; i++) await api.join({ teamCode: 'WRONG2', riderCode }, 'guesser')
  const body = { teamCode, riderCode }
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
  const j = await api.journey(owner, id, '2026-12-20', 'Asia/Karachi')
  assert.equal(j.body.journey.path[0].length, 20)
})

test('a bad batch is refused', async () => {
  const { token } = await joined('Falcon')
  assert.equal((await api.sync(token, { points: 'x' })).status, 400)
})

test('the riders list shows on duty, then no signal, then off duty', async () => {
  const { token } = await joined('Falcon')
  const s = shift(1, T0)
  const get = async () => (await api.riders(owner)).body.riders[0]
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
  assert.equal((await api.riders(owner)).body.riders[0].lastSeenAt, T0 + 9 * MIN)
})

test('the riders list gives no codes or tokens', async () => {
  const { token, riderCode, teamCode } = await joined('Falcon')
  const text = JSON.stringify((await api.riders(owner)).body)
  for (const secret of [token, riderCode, teamCode, 'hash', 'Hash']) assert.ok(!text.includes(secret), secret)
})

test('a journey covers one Pakistan day, with a shift over midnight cut at midnight', async () => {
  const { token, id } = await joined('Falcon')
  const midnight = Date.parse('2026-12-20T19:00:00Z')
  const s = shift(1, midnight - 5 * MIN, midnight + 5 * MIN)
  now = midnight + 6 * MIN
  await api.sync(token, { shifts: [s], points: ride(100, 41, s.id, midnight - 5 * MIN) })
  const a = (await api.journey(owner, id, '2026-12-20', 'Asia/Karachi')).body
  const b = (await api.journey(owner, id, '2026-12-21', 'Asia/Karachi')).body
  assert.equal(a.shifts[0].endedAt, midnight)
  assert.equal(b.shifts[0].startedAt, midnight)
  assert.equal(a.journey.path[0].length + b.journey.path[0].length, 41)
  assert.equal(a.workedMs, 5 * MIN)
})

test('the same shift falls on each viewer\'s own day', async () => {
  const { token, id } = await joined('Eagle')
  const start = Date.parse('2026-12-20T21:00:00Z') // 16:00 in New York, 02:00 the next day in Pakistan
  const s = shift(1, start, start + 5 * MIN)
  now = start + 6 * MIN
  await api.sync(token, { shifts: [s], points: ride(100, 21, s.id, start) })
  assert.equal((await api.journey(owner, id, '2026-12-20', 'America/New_York')).body.workedMs, 5 * MIN)
  assert.equal((await api.journey(owner, id, '2026-12-20', 'Asia/Karachi')).body.workedMs, 0)
  assert.equal((await api.journey(owner, id, '2026-12-21', 'Asia/Karachi')).body.workedMs, 5 * MIN)
})

test('duty time of a shift in progress runs to the last update', async () => {
  const { token, id } = await joined('Falcon')
  const s = shift(1, T0)
  now = T0 + 60 * MIN
  await api.sync(token, { shifts: [s], points: ride(100, 21, s.id, T0) })
  assert.equal((await api.journey(owner, id, '2026-12-20', 'Asia/Karachi')).body.workedMs, 5 * MIN)
})

test('journey: unknown rider is 404, bad date is 400', async () => {
  const { id } = await addRider('Falcon')
  assert.equal((await api.journey(owner, uuid(5), '2026-12-20', 'Asia/Karachi')).status, 404)
  assert.equal((await api.journey(owner, id, 'yesterday', 'Asia/Karachi')).status, 400)
  assert.equal((await api.journey(owner, id, '2026-12-20', 'Mars/Base')).status, 400)
})

test('everything about a team needs a sign-in', async () => {
  for (const s of [undefined, 'fake.session.x']) {
    const replies = [
      api.riders(s), api.journey(s, uuid(1), '2026-12-20', 'UTC'), api.teamView(s), api.renameTeam(s, 'X'),
      api.addRider(s, 'X'), api.newCode(s, uuid(1)), api.removeRider(s, uuid(1)), api.stopSharing(s, uuid(1)),
    ]
    for (const r of await Promise.all(replies)) assert.equal(r.status, 401)
  }
})

test('a Google account that is not valid cannot sign in', async () => {
  for (const c of ['nonsense', '', null]) assert.equal((await api.signIn(c)).status, 401)
})

test('a new person gets an empty team of their own, and the same one next time', async () => {
  const first = (await api.teamView(owner)).body
  assert.equal(first.teamName, "adeel's team")
  assert.equal(first.email, 'adeel@example.com')
  assert.deepEqual(first.riders, [])
  const again = (await api.teamView(await signIn('adeel'))).body
  assert.equal(again.teamCode, first.teamCode)
  const other = (await api.teamView(await signIn('taiwo'))).body
  assert.notEqual(other.teamCode, first.teamCode)
})

test('an owner can rename the team', async () => {
  assert.equal((await api.renameTeam(owner, '  City Riders ')).status, 200)
  assert.equal((await api.teamView(owner)).body.teamName, 'City Riders')
  for (const bad of ['', ' ', 'x'.repeat(41), 3]) assert.equal((await api.renameTeam(owner, bad)).status, 400)
})

test('owners cannot see or change each other\'s riders', async () => {
  const other = await signIn('taiwo')
  const { id, token } = await joined('Falcon')
  const s = shift(1, T0)
  now = T0 + MIN
  await api.sync(token, { shifts: [s], points: ride(100, 4, s.id, T0) })
  assert.deepEqual((await api.riders(other)).body.riders, [])
  assert.equal((await api.journey(other, id, '2026-12-20', 'Asia/Karachi')).status, 404)
  assert.equal((await api.newCode(other, id)).status, 404)
  await api.removeRider(other, id)
  assert.equal((await api.riders(owner)).body.riders.length, 1)
  assert.equal((await api.addRider(other, 'Falcon')).status, 200, 'another team may use the same name')
})

test('a rider code works only with its own team code', async () => {
  const other = await signIn('taiwo')
  const mine = await addRider('Falcon')
  const theirs = await addRider('Tango', other)
  assert.equal((await api.join({ teamCode: theirs.teamCode, riderCode: mine.riderCode }, 'ip')).status, 400)
  assert.equal((await api.join({ teamCode: mine.teamCode, riderCode: mine.riderCode }, 'ip')).status, 200)
})

test('the owner can always see a rider\'s code, also after it is used', async () => {
  const { id, riderCode, teamCode } = await addRider('Falcon')
  const code = async () => (await api.teamView(owner)).body.riders[0].riderCode
  assert.equal(await code(), riderCode)
  await api.join({ teamCode, riderCode }, 'ip')
  assert.equal(await code(), riderCode)
  const fresh = (await api.newCode(owner, id)).body.riderCode
  assert.equal(await code(), fresh)
  assert.equal((await api.join({ teamCode, riderCode }, 'ip')).status, 400, 'the old code stops')
})

test('a team has a limit on riders', async () => {
  for (let i = 0; i < 50; i++) await addRider(`R${i}`)
  assert.equal((await api.addRider(owner, 'One more')).status, 400)
})

test('rider names are trimmed, limited and unique', async () => {
  assert.equal((await api.addRider(owner, '  Falcon ')).body.name, 'Falcon')
  assert.equal((await api.addRider(owner, 'falcon')).status, 409)
  for (const bad of ['', '   ', 'x'.repeat(31), 7]) assert.equal((await api.addRider(owner, bad)).status, 400)
})

test('a new code replaces the phone only once the new phone joins', async () => {
  const { id, token } = await joined('Falcon')
  const fresh = (await api.newCode(owner, id)).body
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
  const fresh = (await api.newCode(owner, id)).body
  await api.join({ teamCode: fresh.teamCode, riderCode: fresh.riderCode }, 'ip')
  const r = (await api.riders(owner)).body.riders[0]
  assert.equal(r.status, 'off_duty')
  assert.equal(r.dutyEndedAt, T0 + 19 * 15_000)
})

test('removing a rider hides the journey and stops the phone', async () => {
  const { id, token } = await joined('Falcon')
  assert.equal((await api.removeRider(owner, id)).status, 200)
  assert.deepEqual((await api.riders(owner)).body.riders, [])
  assert.equal((await api.sync(token, { shifts: [], points: [] })).status, 401)
  assert.equal((await api.journey(owner, id, '2026-12-20', 'Asia/Karachi')).status, 404)
})

test('a removed rider cannot join with the old codes', async () => {
  const { id, riderCode, teamCode } = await joined('Falcon')
  await api.removeRider(owner, id)
  assert.equal((await api.join({ teamCode, riderCode }, 'ip')).status, 400)
})

test('one rider cannot change another rider\'s shift', async () => {
  const a = await joined('Falcon')
  const b = await joined('Markhor')
  const s = shift(1, T0)
  now = T0 + MIN
  await api.sync(a.token, { shifts: [s], points: ride(100, 4, s.id, T0) })
  await api.sync(b.token, { shifts: [{ ...s, endedAt: now }], points: [] })
  const falcon = (await api.riders(owner)).body.riders.find((r: { name: string }) => r.name === 'Falcon')
  assert.equal(falcon.status, 'on_duty')
})

const work = (n: number, from: number, to: number | null) => ({ ...shift(n, from, to), kind: 'work' })
const rest = (n: number, from: number, to: number | null) => ({ ...shift(n, from, to), kind: 'break' })

test('a break shows as on a break, and is not time worked', async () => {
  const { token, id } = await joined('Falcon')
  now = T0 + 90 * MIN
  await api.sync(token, { points: [], shifts: [work(1, T0, T0 + 60 * MIN), rest(2, T0 + 60 * MIN, null)] })
  const r = (await api.riders(owner, 'Asia/Karachi')).body.riders[0]
  assert.equal(r.status, 'on_break')
  assert.equal(r.since, T0 + 60 * MIN)
  assert.equal(r.workedTodayMs, 60 * MIN)
  const day = (await api.journey(owner, id, '2026-12-20', 'Asia/Karachi')).body
  assert.equal(day.workedMs, 60 * MIN)
  assert.equal(day.breakMs, 30 * MIN)
})

test('hours this week add up, without last week', async () => {
  const { token } = await joined('Falcon')
  const day = 24 * 60 * MIN
  await api.sync(token, { points: [], shifts: [work(1, T0 - day, T0 - day + 60 * MIN), work(2, T0 - 2 * day, T0 - 2 * day + 30 * MIN), work(3, T0 - 8 * day, T0 - 8 * day + 60 * MIN)] })
  const r = (await api.riders(owner, 'Asia/Karachi')).body.riders[0]
  assert.equal(r.workedTodayMs, 0)
  assert.equal(r.workedWeekMs, 90 * MIN)
})

test('a reinstalled app gets the past hours back, older apps get the same reply as before', async () => {
  const { token, riderCode, teamCode } = await joined('Falcon')
  now = T0 + 70 * MIN
  await api.sync(token, { points: [], shifts: [work(1, T0, T0 + 60 * MIN)] })
  const again = (await api.join({ teamCode, riderCode, history: true }, 'ip')).body
  assert.deepEqual(again.history, [{ id: uuid(1), kind: 'work', startedAt: T0, endedAt: T0 + 60 * MIN }])
  assert.equal('history' in (await api.join({ teamCode, riderCode }, 'ip')).body, false)
})

test('a shared link shows only that rider\'s live place, and ends after 4 hours', async () => {
  const { token, id } = await joined('Falcon')
  await joined('Markhor')
  const s = shift(1, T0)
  now = T0 + MIN
  await api.sync(token, { shifts: [s], points: ride(100, 4, s.id, T0) })
  const link = (await api.shareRider(owner, id)).body
  assert.equal(link.expiresAt, now + 4 * 60 * MIN)
  const seen = (await api.shared(link.token)).body
  assert.deepEqual(Object.keys(seen).sort(), ['expiresAt', 'lastSeenAt', 'name', 'position', 'status', 'teamName'])
  assert.equal(seen.name, 'Falcon')
  assert.ok(seen.position)
  assert.equal((await api.riders(owner)).body.riders.find((r: { name: string }) => r.name === 'Falcon').sharedUntil, link.expiresAt)
  now = link.expiresAt
  assert.equal((await api.shared(link.token)).status, 410)
  assert.equal((await api.shared('made-up')).status, 410)
})

test('a shared link shows nothing while the rider is off duty', async () => {
  const { id } = await joined('Falcon')
  const { token } = (await api.shareRider(owner, id)).body
  const seen = (await api.shared(token)).body
  assert.equal(seen.status, 'off_duty')
  assert.equal(seen.position, null)
})

test('the owner can stop sharing, and nobody else can share their riders', async () => {
  const { id } = await joined('Falcon')
  const { token } = (await api.shareRider(owner, id)).body
  const other = await signIn('taiwo')
  assert.equal((await api.shareRider(other, id)).status, 404)
  await api.stopSharing(other, id)
  assert.equal((await api.shared(token)).status, 200)
  await api.stopSharing(owner, id)
  assert.equal((await api.shared(token)).status, 410)
  assert.equal((await api.shareRider(undefined, id)).status, 401)
})

test('an owner can have several teams, kept apart', async () => {
  const first = (await api.teamView(owner)).body
  const made = await api.addTeam(owner, '  Lahore Riders ')
  assert.equal(made.status, 200)
  const view = (await api.teamView(owner)).body
  assert.equal(view.teamName, 'Lahore Riders', 'the new team opens')
  assert.notEqual(view.teamCode, first.teamCode)
  assert.deepEqual(view.teams.map((t: { name: string }) => t.name).sort(), ['Lahore Riders', "adeel's team"])

  await addRider('Falcon')
  const inFirst = { session: owner, team: first.teamId }
  assert.deepEqual((await api.riders(inFirst)).body.riders, [])
  assert.equal((await api.riders({ session: owner, team: made.body.teamId })).body.riders.length, 1)
  assert.equal((await api.addRider(inFirst, 'Falcon')).status, 200, 'each team has its own names')

  assert.equal((await api.openTeam(owner, first.teamId)).status, 200)
  assert.equal((await api.teamView(owner)).body.teamId, first.teamId)
  assert.equal((await api.teamView(await signIn('adeel'))).body.teamId, first.teamId, 'remembered at the next sign-in')
})

test('nobody can open or use another person\'s team', async () => {
  const mine = (await api.teamView(owner)).body.teamId
  const other = await signIn('taiwo')
  assert.equal((await api.openTeam(other, mine)).status, 404)
  const sneaky = { session: other, team: mine }
  for (const r of [await api.riders(sneaky), await api.teamView(sneaky), await api.addRider(sneaky, 'X'), await api.renameTeam(sneaky, 'X'), await api.summary(sneaky, 'week', 'UTC')])
    assert.equal(r.status, 404)
  assert.equal((await api.addTeam(undefined, 'X')).status, 401)
})

test('team names are checked, and there is a limit on teams', async () => {
  for (const bad of ['', '  ', 'x'.repeat(41), 5]) assert.equal((await api.addTeam(owner, bad)).status, 400)
  for (let i = 0; i < 9; i++) assert.equal((await api.addTeam(owner, `T${i}`)).status, 200)
  assert.equal((await api.addTeam(owner, 'One more')).status, 400)
})

test('the summary adds up each rider and the team', async () => {
  const a = await joined('Falcon')
  const b = await joined('Markhor')
  await joined('Ravi')
  const day = 24 * 60 * MIN
  now = T0 + 120 * MIN // a Sunday, so the week began six days before
  await api.sync(a.token, { shifts: [work(1, T0, T0 + 60 * MIN), rest(2, T0 + 60 * MIN, T0 + 70 * MIN)], points: ride(100, 41, uuid(1), T0) })
  await api.sync(a.token, { shifts: [work(3, T0 - day, T0 - day + 30 * MIN)], points: ride(200, 21, uuid(3), T0 - day) })
  await api.sync(b.token, { shifts: [work(4, T0, T0 + 30 * MIN), work(5, T0 - 10 * day, T0 - 10 * day + 60 * MIN)], points: [] })

  const s = (await api.summary(owner, 'week', 'Asia/Karachi')).body
  assert.equal(s.dates.length, 7)
  const falcon = s.riders.find((r: { name: string }) => r.name === 'Falcon')
  assert.equal(falcon.workedMs, 90 * MIN)
  assert.equal(falcon.breakMs, 10 * MIN)
  assert.equal(falcon.daysWorked, 2)
  assert.deepEqual(falcon.perDay.slice(-2), [30 * MIN, 60 * MIN])
  assert.ok(Math.abs(falcon.distanceM - 60 * 111.2) < 20, String(falcon.distanceM))
  assert.equal(falcon.ridingMs, 15 * MIN)
  const ravi = s.riders.find((r: { name: string }) => r.name === 'Ravi')
  assert.deepEqual([ravi.workedMs, ravi.daysWorked, ravi.distanceM], [0, 0, 0])
  assert.equal(s.totals.workedMs, 120 * MIN)
  assert.equal(s.totals.activeRiders, 2)
  assert.equal(s.totals.distanceM, falcon.distanceM)

  const today = (await api.summary(owner, 'today', 'Asia/Karachi')).body
  assert.equal(today.totals.workedMs, 90 * MIN)
  assert.equal((await api.summary(owner, 'month', 'Asia/Karachi')).body.totals.workedMs, 180 * MIN)
  assert.equal((await api.summary(owner, 'decade', 'Asia/Karachi')).status, 400)
  assert.equal((await api.summary(undefined, 'week', 'UTC')).status, 401)
})

test('points that arrive a day late are counted in the summary', async () => {
  const { token } = await joined('Falcon')
  now = T0 + 120 * MIN
  const distance = async () => (await api.summary(owner, 'month', 'Asia/Karachi')).body.totals.distanceM
  await api.sync(token, { shifts: [work(1, T0, T0 + 60 * MIN)], points: ride(100, 11, uuid(1), T0) })
  const early = await distance()
  now += 24 * 60 * MIN
  await api.sync(token, { shifts: [], points: ride(111, 10, uuid(1), T0 + 11 * 15_000).map((p, i) => ({ ...p, lat: 24.86 + (i + 11) * 0.001 })) })
  assert.ok((await distance()) > early * 1.8)
})

test('the summary matches the day page', async () => {
  const { token, id } = await joined('Falcon')
  now = T0 + 60 * MIN
  const still = Array.from({ length: 41 }, (_, i) => ({ ...ride(300 + i, 1, uuid(1), T0 + 600_000 + i * 15_000)[0], lat: 24.9 }))
  await api.sync(token, { shifts: [work(1, T0, T0 + 21 * MIN)], points: [...ride(100, 40, uuid(1), T0), ...still] })
  const day = (await api.journey(owner, id, '2026-12-20', 'Asia/Karachi')).body
  const r = (await api.summary(owner, 'today', 'Asia/Karachi')).body.riders[0]
  assert.equal(r.distanceM, day.journey.distanceM)
  assert.equal(r.ridingMs, day.journey.tripMs)
  assert.equal(r.stops, 1)
  assert.equal(r.workedMs, day.workedMs)
})

test('a team ID that is not a number never reaches the database', async () => {
  const store = memoryStore({ id: 1, name: 'Karachi Riders', code: 'K7MPQ4' })
  store.openTeam = async () => assert.fail('asked the database')
  const strict = createApi({ store, now: () => now, key: 'a-test-session-secret', verifyGoogle: async () => null })
  for (const id of [NaN, 1.5, Infinity]) assert.equal((await strict.openTeam(owner, id)).status, 404)
})

test('the spreadsheet says the same as the summary', async () => {
  const a = await joined('Falcon')
  const b = await joined('=Markhor')
  now = T0 + 60 * MIN
  await api.sync(a.token, { shifts: [shift(1, T0, T0 + 30 * MIN)], points: ride(100, 121, uuid(1), T0) })
  await api.sync(b.token, { shifts: [shift(2, T0, T0 + 60 * MIN)], points: ride(300, 41, uuid(2), T0) })
  const s = (await api.summary(owner, 'today', 'Asia/Karachi')).body
  const lines = summaryToCsv({ ...s, fuel: { pricePerLitre: 300, kmPerLitre: 30 } }).slice(1).split('\r\n').map((l) => l.split(','))
  const [head, ...rest] = lines
  const column = (name: string) => rest.map((r) => r[head.indexOf(name)])
  assert.deepEqual(column('Rider').sort(), ["'=Markhor", 'Falcon', 'Team Total'])
  assert.deepEqual(column('Hours Worked').sort(), ['0:30', '1:00', '1:30'])
  const km = column('Distance (km)').map(Number)
  const fuel = column('Est. Fuel').map(Number)
  assert.ok(km[2] > 15 && Math.abs(km[0] + km[1] - km[2]) < 0.11, `${km}`)
  assert.ok(Math.abs(fuel[2] - (s.totals.distanceM / 1000 / 30) * 300) < 0.01, `${fuel}`)
})

// 23 December 2026: uploads that took 48 to 72 seconds were saved again under later times
test('an upload that arrives late, and its retry, save each point once with its own time', async () => {
  const { id, token } = await joined('Falcon')
  const shiftId = uuid(1)
  const points = [0, 5, 10].map((s, i) => ({
    id: uuid(10 + i), shiftId, lat: 24.86 + i * 0.0005, lng: 67.01, accuracy: 5, speed: 10, recordedAt: T0 + s * 1000,
  }))
  const batch = { shifts: [{ id: shiftId, kind: 'work', startedAt: T0, endedAt: T0 + 10_000 }], points, sentAt: T0 + 11_000 }
  for (const delay of [1, 53, 72, 600]) {
    now = T0 + 11_000 + delay * 1000
    assert.equal((await api.sync(token, batch)).status, 200)
  }
  const day = (await api.journey(owner, id, '2026-12-20', 'Asia/Karachi')).body
  assert.deepEqual(day.shifts.map((s: { startedAt: number; endedAt: number }) => [s.startedAt, s.endedAt]), [[T0, T0 + 10_000]])
  assert.equal(day.journey.path.flat().length, 3)
  assert.equal((await api.riders(owner)).body.riders.find((r: { id: string }) => r.id === id).lastSeenAt, T0 + 10_000)
})

test('a phone whose clock is ahead keeps what the server cannot accept yet, and nothing is lost', async () => {
  const { id, token } = await joined('Falcon')
  const ahead = 11 * MIN // more than the server allows
  const shiftId = uuid(1)
  const points = [0, 5, 10].map((s, i) => ({
    id: uuid(10 + i), shiftId, lat: 24.86 + i * 0.0005, lng: 67.01, accuracy: 5, speed: 10, recordedAt: T0 + ahead + s * 1000,
  }))
  const batch = { shifts: [{ id: shiftId, kind: 'work', startedAt: T0 + ahead, endedAt: T0 + ahead + 10_000 }], points }
  // Neither saved nor rejected: the phone deletes only what is in one of these lists.
  const { savedIds, rejectedIds } = (await api.sync(token, batch)).body
  assert.deepEqual([savedIds, rejectedIds], [[], []])
  now = T0 + 5 * MIN
  assert.equal((await api.sync(token, batch)).body.savedIds.length, 4)
  assert.equal((await api.journey(owner, id, '2026-12-20', 'Asia/Karachi')).body.journey.path.flat().length, 3)
})

test('an owner can choose the base from the map, change it and take it off again', async () => {
  const r = await joined('Falcon')
  now = T0 + 60 * MIN
  const stay = (first: number, start: number, lat: number) => Array.from({ length: 11 }, (_, i) => ({
    id: uuid(first + i), shiftId: uuid(900), lat, lng: 67.01, accuracy: 10, speed: 0, recordedAt: start + i * MIN }))
  await api.sync(r.token, { shifts: [shift(900, T0, T0 + 40 * MIN)], points: [...stay(1, T0, 24.86), ...ride(20, 21, uuid(900), T0 + 11 * MIN), ...stay(50, T0 + 20 * MIN, 24.88)] })
  const day = async () => (await api.journey(owner, r.id, '2026-12-20', 'Asia/Karachi')).body
  const marked = async () => (await day()).journey.segments.filter((s: any) => s.type === 'stop').map((s: any) => s.atBase === true)
  assert.equal((await day()).base, null)
  assert.deepEqual(await marked(), [false, false], 'nothing is needed before a base is chosen')
  assert.equal((await api.setBase(owner, { lat: 24.86, lng: 67.01 })).status, 200)
  assert.deepEqual((await day()).base, { lat: 24.86, lng: 67.01 })
  assert.deepEqual(await marked(), [true, false])
  await api.setBase(owner, { lat: 24.88, lng: 67.01 })
  assert.deepEqual(await marked(), [false, true])
  await api.setBase(owner, null)
  assert.deepEqual([(await day()).base, await marked()], [null, [false, false]])
})

test('the base is checked, belongs to one team, and never shows on the public demo', async () => {
  for (const bad of [undefined, {}, 'here', { lat: 91, lng: 0 }, { lat: 1, lng: 181 }, { lat: '1', lng: 1 }, { lat: NaN, lng: 1 }])
    assert.equal((await api.setBase(owner, bad)).status, 400, JSON.stringify(bad))
  assert.equal((await api.setBase(undefined, null)).status, 401)
  await api.setBase(owner, { lat: 24.86, lng: 67.01 })
  const other = await signIn('bilal')
  const theirs = await joined('Tango', other)
  assert.equal((await api.journey(other, theirs.id, '2026-12-20', 'UTC')).body.base, null)
})

test('a sync tells the phone which app version is the newest', async () => {
  const r = await joined('Falcon')
  assert.match(LATEST_APP, /^\d+\.\d+\.\d+$/)
  assert.equal((await api.sync(r.token, { shifts: [], points: [] })).body.latestApp, LATEST_APP)
})

test('a phone with a test version is told about the newest test version, others only about the main one', async () => {
  const r = await joined('Falcon')
  const latest = async (app: unknown) => (await api.sync(r.token, { shifts: [], points: [], app })).body.latestApp
  for (const app of ['1.2.2', '1.2.10', '1.3.0']) assert.equal(await latest(app), LATEST_TEST_APP, app)
  // 1.2.1 can only open the main download, which would be an older kind of app for it
  for (const app of ['1.2.1', '1.2.0', '1.1.4', '1.0.0', undefined, 7, 'x']) assert.equal(await latest(app), LATEST_APP, String(app))
})

test('phones with 1.3.0 or older are told about 1.4.0, and phones with 1.4.0 are up to date', async () => {
  const r = await joined('Falcon')
  for (const app of ['1.4.0', '1.3.0', '1.2.4', '1.2.2', '1.2.1', '1.1.4', undefined]) {
    assert.equal((await api.sync(r.token, { shifts: [], points: [], app })).body.latestApp, '1.4.0', String(app))
  }
})

test('the owner sets duty hours and automatic start, and the phone gets them with its next sync', async () => {
  const r = await joined('Falcon')
  const settings = async () => (await api.sync(r.token, { shifts: [], points: [] })).body.settings
  assert.deepEqual(await settings(), { autoStart: false, dutyFrom: 420, dutyTo: 1320 })
  assert.equal((await api.setAutoStart(owner, true)).status, 200)
  assert.equal((await api.setHours(owner, r.id, { from: 1320, to: 360 })).status, 200)
  assert.deepEqual(await settings(), { autoStart: true, dutyFrom: 1320, dutyTo: 360 })
  const view = (await api.teamView(owner)).body
  assert.deepEqual([view.autoStart, view.riders[0].dutyFrom, view.riders[0].dutyTo], [true, 1320, 360])
})

test('duty hours and automatic start are checked, and only the owner may change them', async () => {
  const r = await joined('Falcon')
  for (const bad of [null, {}, { from: 420 }, { from: 420, to: 420 }, { from: -1, to: 60 }, { from: 0, to: 1440 }, { from: 1.5, to: 60 }, { from: '1', to: 60 }])
    assert.equal((await api.setHours(owner, r.id, bad)).status, 400, JSON.stringify(bad))
  assert.equal((await api.setHours(owner, r.id, { from: 0, to: 1439 })).status, 200)
  assert.equal((await api.setAutoStart(owner, 'yes')).status, 400)
  assert.equal((await api.setAutoStart(undefined, true)).status, 401)
  const other = await signIn('bilal')
  assert.equal((await api.setHours(other, r.id, { from: 0, to: 60 })).status, 404)
})

test('a phone is asked to send more often only while its owner has that rider open today', async () => {
  const r = await joined('Falcon')
  const watched = async () => (await api.sync(r.token, { shifts: [], points: [] })).body.watched
  assert.equal(await watched(), false)
  await api.journey(owner, r.id, '2026-12-19', 'Asia/Karachi')
  assert.equal(await watched(), false, 'an earlier day is not live')
  await api.journey(await signIn('bilal'), r.id, '2026-12-20', 'Asia/Karachi')
  assert.equal(await watched(), false, 'someone else')
  await api.journey(owner, r.id, '2026-12-20', 'Asia/Karachi')
  assert.equal(await watched(), true)
  now += 44_000
  assert.equal(await watched(), true)
  now += 2_000
  assert.equal(await watched(), false)
})

test('watching counts by the day of the owner, also after midnight in Pakistan', async () => {
  const r = await joined('Falcon')
  now = Date.parse('2026-12-20T20:00:00Z')
  await api.journey(owner, r.id, '2026-12-21', 'Asia/Karachi')
  assert.equal((await api.sync(r.token, { shifts: [], points: [] })).body.watched, true)
})

test('logs from the phone are saved, and bad ones are dropped so they do not block the rest', async () => {
  const r = await joined('Falcon')
  const good = { id: uuid(1), at: T0 - 5, kind: 'start', detail: { firstScreenMs: 900 } }
  const bad = [{ ...good, id: uuid(2), at: 'x' }, { ...good, id: uuid(3), kind: 'a'.repeat(31) }, { ...good, id: uuid(4), detail: { a: 'x'.repeat(600) } }]
  const reply = (await api.sync(r.token, { shifts: [], points: [], logs: [good, ...bad] })).body
  assert.deepEqual([reply.savedIds, reply.rejectedIds], [[uuid(1)], [uuid(2), uuid(3), uuid(4)]])
  assert.deepEqual(await store.logs(r.id), [{ ...good, detail: '{"firstScreenMs":900}' }])
  assert.equal((await api.sync(r.token, { shifts: [], points: [], logs: 'x' })).status, 200)
  now += 31 * 24 * 60 * MIN
  await api.sync(r.token, { shifts: [], points: [], logs: [{ ...good, id: uuid(9), at: now }] })
  assert.deepEqual((await store.logs(r.id)).map((l) => l.id), [uuid(9)])
})

const phoneOn = async (session: string, id: string, date = '2026-12-20') => (await api.journey(session, id, date, 'Asia/Karachi')).body.phone

test('every owner sees the problems of the phone with the day, but not what is only being learned from', async () => {
  const r = await joined('Falcon')
  const logs = [
    { id: uuid(1), at: T0 - 10 * MIN, kind: 'battery-low', detail: { percent: 10, charging: false } },
    { id: uuid(2), at: T0 - 10 * MIN, kind: 'brake', detail: { by: 'felt', before: 10, after: 0, peak: 6 } },
    { id: uuid(3), at: T0 - 24 * 60 * MIN, kind: 'battery-low', detail: { percent: 20, charging: false } },
    { id: uuid(4), at: T0 - 10 * MIN, kind: 'air', detail: { hPa: [1010, 1010, 1010] } },
  ]
  await api.sync(r.token, { shifts: [shift(5, T0 - 20 * MIN)], points: ride(50, 3, uuid(5), T0 - 10 * MIN), logs })
  const { status, body } = await api.journey(owner, r.id, '2026-12-20', 'Asia/Karachi')
  assert.equal(status, 200)
  assert.deepEqual(body.phone, {
    battery: { percent: 10, charging: false, at: T0 - 10 * MIN },
    low: [{ start: T0 - 10 * MIN, end: null, percent: 10, place: { lat: 24.86, lng: 67.01 } }], offline: [], off: [], weak: [],
  }, 'of that day only')
  assert.doesNotMatch(JSON.stringify(body), /brak|peak|hPa|floor/)
  const other = await signIn('other')
  assert.equal((await api.journey(other, r.id, '2026-12-20', 'Asia/Karachi')).status, 404)
})

test('problems of the phone: a break ends them, and midnight does not hide them', async () => {
  const r = await joined('Falcon')
  const midnight = Date.parse('2026-12-19T19:00:00Z')
  const net = (n: number, at: number, on: boolean) => ({ id: uuid(n), at, kind: 'internet', detail: { on } })
  await api.sync(r.token, { points: [], shifts: [shift(5, midnight - 60 * MIN)], logs: [net(1, midnight - 10 * MIN, false), net(2, midnight + 60 * MIN, true), net(3, T0 - 20 * MIN, false)] })
  const offline = async (date: string) => (await phoneOn(owner, r.id, date)).offline
  assert.deepEqual(await offline('2026-12-19'), [{ start: midnight - 10 * MIN, end: midnight, place: null }])
  assert.deepEqual(await offline('2026-12-20'), [{ start: midnight, end: midnight + 60 * MIN, place: null }, { start: T0 - 20 * MIN, end: null, place: null }])
  await api.sync(r.token, { points: [], logs: [{ id: uuid(4), at: T0 - 16 * MIN, kind: 'battery', detail: {} }], shifts: [shift(5, midnight - 60 * MIN, T0 - 15 * MIN), { ...shift(6, T0 - 15 * MIN), kind: 'break' }] })
  assert.deepEqual((await offline('2026-12-20')).at(-1), { start: T0 - 20 * MIN, end: T0 - 15 * MIN, place: null }, 'until the break')
})

test('problems of the phone: what was going on ends with End duty', async () => {
  const r = await joined('Falcon')
  const log = (n: number, at: number, kind: string, detail: object) => ({ id: uuid(n), at, kind, detail })
  await api.sync(r.token, { points: [], shifts: [shift(5, T0 - 60 * MIN, T0 - 10 * MIN)], logs: [log(1, T0 - 30 * MIN, 'internet', { on: false }), log(2, T0 - 12 * MIN, 'battery', { percent: 50 })] })
  assert.deepEqual((await phoneOn(owner, r.id)).offline, [{ start: T0 - 30 * MIN, end: T0 - 10 * MIN, place: null }])
})

test('location that stayed off until End duty is a problem, though the phone logged nothing after it', async () => {
  const r = await joined('Falcon')
  await api.sync(r.token, { points: [], shifts: [shift(5, T0 - 90 * MIN, T0 - 10 * MIN)], logs: [{ id: uuid(1), at: T0 - 70 * MIN, kind: 'location', detail: { on: false } }] })
  assert.deepEqual((await phoneOn(owner, r.id)).off, [{ start: T0 - 70 * MIN, end: T0 - 10 * MIN, place: null }])
})

test('problems of a phone with a wrong clock are shown at the real time and place', async () => {
  const r = await joined('Falcon')
  const slow = 120 * MIN
  const points = ride(50, 60, uuid(5), T0 - 40 * MIN).map((p) => ({ ...p, trueAt: p.recordedAt, recordedAt: p.recordedAt - slow, sense: null }))
  await store.save(r.id, [{ ...shift(5, T0 - 45 * MIN - slow), kind: 'work', trueStartedAt: T0 - 45 * MIN }], points)
  await store.saveLogs(r.id, [{ id: uuid(1), at: T0 - 35 * MIN - slow, kind: 'battery-low', detail: '{"percent":10}' }], T0)
  const [low] = (await phoneOn(owner, r.id)).low
  assert.equal(low.start, T0 - 35 * MIN)
  assert.deepEqual([low.place.lat.toFixed(3), low.place.lng], [(24.86 + 20 * 0.001).toFixed(3), 67.01])
})

test('a low battery shows in the list of riders while they are on duty, also after the signal is lost', async () => {
  const r = await joined('Falcon')
  const listed = async () => (await api.riders(owner, 'Asia/Karachi')).body.riders.find((x: { id: string }) => x.id === r.id).lowBattery
  const level = (n: number, at: number, percent: number) => ({ id: uuid(n), at, kind: 'battery', detail: { percent, charging: false } })
  const points = ride(50, 3, uuid(5), T0 - 10 * MIN)
  await api.sync(r.token, { points, shifts: [shift(5, T0 - 20 * MIN)], logs: [level(1, T0 - 18 * MIN, 5), level(2, T0 - 12 * MIN, 21)] })
  assert.equal(await listed(), null, 'only the latest counts, and 21% is not low')
  await api.sync(r.token, { points: [], shifts: [], logs: [level(3, T0 - 10 * MIN, 20)] })
  assert.equal(await listed(), 20)
  now = T0 + 300 * MIN
  assert.equal((await api.riders(owner, 'UTC')).body.riders[0].status, 'no_signal')
  assert.equal(await listed(), 20, 'hours later it may be why the signal is lost')
  await api.sync(r.token, { points: [], shifts: [shift(5, T0 - 20 * MIN, T0 - 5 * MIN)], logs: [] })
  assert.equal(await listed(), null, 'off duty the phone may be charged again')
})

test('with location off the hours count, and the owner sees since when', async () => {
  const r = await joined('Falcon')
  const listed = async () => (await api.riders(owner, 'Asia/Karachi')).body.riders[0]
  const log = (n: number, at: number, kind: string, detail: object) => ({ id: uuid(n), at, kind, detail })
  await api.sync(r.token, { points: [], shifts: [shift(5, T0 - 60 * MIN)], logs: [log(1, T0 - 60 * MIN, 'location', { on: false })] })
  now = T0 + 10 * MIN
  let seen = await listed()
  assert.deepEqual([seen.status, seen.warning, seen.workedTodayMs], ['on_duty', { kind: 'off', since: T0 - 60 * MIN }, 70 * MIN])
  assert.equal((await api.journey(owner, r.id, '2026-12-20', 'Asia/Karachi')).body.workedMs, 70 * MIN, 'the day of the rider says the same')
  const week = (await api.summary(owner, 'today', 'Asia/Karachi')).body
  assert.deepEqual([week.riders[0].workedMs, week.riders[0].status], [70 * MIN, 'on_duty'], 'and the summary')
  assert.deepEqual([seen.workedWeekMs, week.riders[0].perDay, week.riders[0].daysWorked], [70 * MIN, [70 * MIN], 1])
  now = T0 + 60 * MIN
  seen = await listed()
  assert.deepEqual([seen.status, seen.warning, seen.workedTodayMs], ['no_signal', { kind: 'offline', since: T0 }, 60 * MIN], 'counted up to the last contact')
  assert.equal((await api.journey(owner, r.id, '2026-12-20', 'Asia/Karachi')).body.workedMs, 60 * MIN)
  await api.sync(r.token, { points: ride(50, 1, uuid(5), now - MIN), shifts: [], logs: [log(2, now - 2 * MIN, 'location', { on: true })] })
  seen = await listed()
  assert.deepEqual([seen.status, seen.warning], ['on_duty', null])
})

test('with a wrong phone clock, location off still warns at the real time and the hours count', async () => {
  for (const wrong of [-120 * MIN, -5 * MIN, 8 * MIN, 120 * MIN]) {
    now = T0
    const r = await joined(`Rider ${wrong}`)
    const by = (ago: number) => ({ awakeMs: 500 * MIN - ago, boot: 1 })
    const clock = { ...by(0), at: T0 + wrong, boots: [{ boot: 1, bootedBy: T0 - 500 * MIN }] }
    const at = T0 - 60 * MIN + wrong
    const body = { points: [], clock, shifts: [{ ...shift(5, at), id: uuid(1000 + wrong / MIN), startedBy: by(60 * MIN) }], logs: [{ id: uuid(2000 + wrong / MIN), at, kind: 'location', detail: { on: false } }] }
    await api.sync(r.token, body)
    now = T0 + 10 * MIN
    const seen = (await api.riders(owner, 'Asia/Karachi')).body.riders.find((x: { id: string }) => x.id === r.id)
    assert.deepEqual([seen.status, seen.warning, seen.workedTodayMs], ['on_duty', { kind: 'off', since: T0 - 60 * MIN }, 70 * MIN], `${wrong / MIN} minutes wrong`)
  }
})

test('hours do not go back when location is on again but no position came yet', async () => {
  const r = await joined('Falcon')
  const log = (n: number, at: number, on: boolean) => ({ id: uuid(n), at, kind: 'location', detail: { on } })
  await api.sync(r.token, { points: [], shifts: [shift(5, T0 - 180 * MIN)], logs: [log(1, T0 - 180 * MIN, false), log(2, T0 - MIN, true)] })
  now = T0 + 5 * MIN
  const [seen] = (await api.riders(owner, 'Asia/Karachi')).body.riders
  assert.deepEqual([seen.warning, seen.workedTodayMs], [null, 179 * MIN])
  assert.equal((await api.journey(owner, r.id, '2026-12-20', 'Asia/Karachi')).body.workedMs, 179 * MIN)
})

test('a night with location off counts on both days', async () => {
  const midnight = Date.parse('2026-12-19T19:00:00Z')
  const r = await joined('Falcon')
  now = midnight + 120 * MIN
  await api.sync(r.token, { points: [], shifts: [shift(5, midnight - 120 * MIN)], logs: [{ id: uuid(1), at: midnight - 120 * MIN, kind: 'location', detail: { on: false } }] })
  const worked = async (date: string) => (await api.journey(owner, r.id, date, 'Asia/Karachi')).body.workedMs
  assert.deepEqual([await worked('2026-12-19'), await worked('2026-12-20')], [120 * MIN, 120 * MIN])
  assert.equal((await api.riders(owner, 'Asia/Karachi')).body.riders[0].workedTodayMs, 120 * MIN)
})

test('duty hours begin in the time zone of the owner', async () => {
  const r = await joined('Falcon')
  now = Date.parse('2026-12-20T02:15:00Z') // 7:15 AM in Karachi
  await api.sync(r.token, { points: [], shifts: [], logs: [] })
  assert.deepEqual((await api.riders(owner, 'Asia/Karachi')).body.riders[0].warning, { kind: 'late', since: now - 15 * MIN })
  assert.equal((await api.riders(owner, 'UTC')).body.riders[0].warning, null)
})

test('the newest news of an upload counts, whatever its order', async () => {
  const r = await joined('Falcon')
  const at = (n: number, t: number, on: unknown) => ({ id: uuid(n), at: t, kind: 'location', detail: { on } })
  await api.sync(r.token, { points: [], shifts: [shift(5, T0 - 60 * MIN)], logs: [at(1, T0 - 10 * MIN, false), at(2, T0 - 30 * MIN, true), at(3, T0 - 5 * MIN, 'x')] })
  assert.deepEqual((await api.riders(owner, 'UTC')).body.riders[0].warning, { kind: 'off', since: T0 - 10 * MIN })
  const setup = (n: number, t: number, battery: boolean) => ({ id: uuid(n), at: t, kind: 'setup', detail: { location: 'always', activity: true, battery, notifications: true, autostart: null, agreed: null } })
  await api.sync(r.token, { points: [], shifts: [], logs: [setup(6, T0 - 2 * MIN, false), setup(7, T0 - 3 * MIN, true)] })
  assert.equal((await api.riders(owner, 'UTC')).body.riders[0].setup.find((i: { key: string }) => i.key === 'battery').state, 'missing')
})

test('the settings of the phone reach only the owner of that rider', async () => {
  const r = await joined('Falcon')
  const detail = { location: 'always', activity: true, battery: false, notifications: true, autostart: null, agreed: null }
  await api.sync(r.token, { points: [], shifts: [], logs: [{ id: uuid(1), at: T0 - MIN, kind: 'setup', detail }] })
  now = T0 - 3 * 60 * MIN // before the duty hours
  const [rider] = (await api.riders(owner, 'Asia/Karachi')).body.riders
  assert.deepEqual(rider.warning, { kind: 'setup', missing: 1 }, 'the owner did not turn on automatic start')
  assert.deepEqual(rider.setup.map((i: { key: string }) => i.key), ['location', 'notifications', 'battery'])
  await api.setAutoStart(owner, true)
  assert.equal((await api.riders(owner, 'Asia/Karachi')).body.riders[0].warning.missing, 2)
  assert.deepEqual((await api.riders(await signIn('sara'), 'UTC')).body.riders, [])
  const link = (await api.shareRider(owner, r.id)).body
  const shown = await api.shared(link.token)
  assert.equal(shown.status, 200)
  assert.deepEqual(['setup', 'warning'].filter((k) => k in shown.body), [])
})

test('a battery level from an earlier duty is not shown', async () => {
  const r = await joined('Falcon')
  const old = { id: uuid(1), at: T0 - 5 * 60 * MIN, kind: 'battery', detail: { percent: 9, charging: false } }
  await api.sync(r.token, { points: ride(50, 3, uuid(5), T0 - 10 * MIN), shifts: [shift(5, T0 - 20 * MIN)], logs: [old] })
  assert.equal((await api.riders(owner, 'UTC')).body.riders[0].lowBattery, null)
})

test('a battery level from before this duty is not shown while the new duty has no position yet', async () => {
  const r = await joined('Falcon')
  const level = { id: uuid(1), at: T0 - 610 * MIN, kind: 'battery', detail: { percent: 9, charging: false } }
  await api.sync(r.token, { points: ride(50, 3, uuid(5), T0 - 610 * MIN), shifts: [shift(5, T0 - 700 * MIN, T0 - 600 * MIN), shift(6, T0 - 10 * MIN)], logs: [level] })
  const listed = async () => (await api.riders(owner, 'UTC')).body.riders[0].lowBattery
  assert.equal(await listed(), null)
  await api.sync(r.token, { points: ride(60, 1, uuid(6), T0 - 9 * MIN), shifts: [{ ...shift(6, T0 - 10 * MIN, T0 - 5 * MIN) }, { ...shift(7, T0 - 5 * MIN), kind: 'break' }], logs: [{ ...level, id: uuid(2), at: T0 - 8 * MIN }] })
  assert.equal(await listed(), 9, 'on a break the level before it still counts')
})

test('only the owners in the setting are testers', async () => {
  assert.deepEqual([(await api.teamView(await signIn('tester'))).body.tester, (await api.teamView(owner)).body.tester], [true, false])
})

test('without testers nobody is one', async () => {
  const plain = createApi({ store, now: () => now, key: 'a-test-session-secret', verifyGoogle: async () => null })
  assert.equal((await plain.teamView(owner)).body.tester, false)
})

test('a base can be anywhere on earth, and nowhere else', async () => {
  for (const good of [{ lat: 90, lng: 180 }, { lat: -90, lng: -180 }, { lat: 0, lng: 0 }]) assert.deepEqual((await api.setBase(owner, good)).body, { base: good })
  for (const bad of [{ lat: -90.1, lng: 0 }, { lat: 0, lng: -180.1 }]) assert.equal((await api.setBase(owner, bad)).status, 400)
})

test('the phone gets the names of its team and rider with every sync', async () => {
  const r = await joined('Falcon')
  const names = async () => { const { teamName, riderName } = (await api.sync(r.token, { shifts: [], points: [] })).body; return [teamName, riderName] }
  assert.equal((await names())[1], 'Falcon')
  assert.equal((await api.renameTeam(owner, 'Cohort-12')).status, 200)
  assert.deepEqual(await names(), ['Cohort-12', 'Falcon'])
})

test('somebody looking at a shared link counts as watching', async () => {
  const r = await joined('Falcon')
  const watched = async () => (await api.sync(r.token, { shifts: [], points: [] })).body.watched
  const { token } = (await api.shareRider(owner, r.id)).body
  assert.equal(await watched(), false)
  assert.equal((await api.shared(token)).status, 200)
  assert.equal(await watched(), true)
  now += MIN
  assert.equal(await watched(), false)
})

test('a ride of a real rider is never on the public demo', async () => {
  const r = await joined('Falcon')
  await api.sync(r.token, { shifts: [shift(1, T0, T0 + 5 * MIN)], points: ride(10, 21, uuid(1), T0) })
  now = T0 + 6 * MIN
  assert.equal((await api.journey(owner, r.id, '2026-12-20', 'UTC')).body.journey.path.length, 1)
  const reply = (await api.demoRides()).body
  assert.deepEqual(reply, demoRides(now), 'the made-up rides, and nothing else')
  const { rides, riders } = reply
  assert.ok(rides.length > 0 && riders.length > 0)
  assert.ok(!JSON.stringify([rides, riders]).includes(r.id))
  assert.equal((await api.demoRide(uuid(1))).status, 404)
  assert.equal((await api.demoRide(r.id)).status, 404)
  assert.deepEqual((await api.demoRide(rides[0].id)).body, demoRide(rides[0].id, now))
})

test('a phone with a wrong clock shows its duty, route and last place at the real time', async () => {
  const r = await joined('Falcon')
  const ahead = 25 * MIN
  now = T0 + 10 * MIN
  const by = (at: number) => ({ awakeMs: 3_600_000 + at - T0, boot: 4 })
  const reply = await api.sync(r.token, {
    clock: { ...by(now), boots: [{ boot: 4, bootedBy: T0 - 3_600_000 }] },
    shifts: [{ ...shift(1, T0 + ahead), startedBy: by(T0) }],
    points: ride(10, 41, uuid(1), T0).map((p) => ({ ...p, recordedAt: p.recordedAt + ahead, sense: by(p.recordedAt) })),
  })
  assert.equal(reply.body.savedIds.length, 42)
  const day = (await api.journey(owner, r.id, '2026-12-20', 'UTC')).body
  assert.equal(day.shifts[0].startedAt, T0)
  assert.equal(day.journey.segments[0].start, T0)
  assert.equal(day.journey.segments[0].end, now)
  const [row] = (await api.riders(owner)).body.riders
  assert.deepEqual([row.status, row.lastSeenAt, row.since], ['on_duty', now, T0])
})

test('a sync tells the server’s time, so the phone can check its own', async () => {
  const r = await joined('Falcon')
  assert.equal((await api.sync(r.token, { shifts: [], points: [] })).body.now, T0)
})

test('each rider has their own battery, and a level counts from an hour before the last position', async () => {
  const [a, b, c] = [await joined('Falcon'), await joined('Eagle'), await joined('Ravi')]
  const level = (n: number, before: number, percent: number) => [{ id: uuid(n), at: T0 - before * MIN, kind: 'battery', detail: { percent, charging: false } }]
  const send = (r: { token: string }, n: number, logs: object[]) => api.sync(r.token, { points: ride(100 * n, 1, uuid(n), T0 - 10 * MIN), shifts: [shift(n, T0 - 200 * MIN)], logs })
  await send(a, 1, level(11, 69, 0))
  await send(b, 2, level(12, 71, 5))
  await send(c, 3, level(13, 20, 80))
  const riders = (await api.riders(owner, 'UTC')).body.riders as { id: string; lowBattery: number | null }[]
  assert.deepEqual([a, b, c].map((r) => riders.find((x) => x.id === r.id)!.lowBattery), [0, null, null])
})

const DAY = 24 * 60 * MIN
const midnight = T0 - 9 * 60 * MIN // in Pakistan
const daysOf = (...starts: number[]) => ({ days: starts.map((start) => ({ start, end: start + DAY })) })

test('a rider sees the same numbers of their own days as the owner', async () => {
  const [r, other] = [await joined('Falcon'), await joined('Eagle')]
  const rests = [shift(5, T0 - 90 * MIN, T0 - 40 * MIN), { ...shift(6, T0 - 40 * MIN, T0 - 30 * MIN), kind: 'break' }, shift(7, T0 - 30 * MIN, T0)]
  await api.sync(r.token, { points: [...ride(50, 60, uuid(5), T0 - 80 * MIN), ...ride(200, 40, uuid(7), T0 - 25 * MIN)], shifts: rests })
  await api.sync(other.token, { points: ride(400, 60, uuid(8), T0 - 80 * MIN), shifts: [shift(8, T0 - 90 * MIN, T0)] })
  const { journey } = (await api.journey(owner, r.id, '2026-12-20', 'Asia/Karachi')).body
  const reply = await api.history(r.token, daysOf(midnight - DAY, midnight))
  assert.equal(reply.status, 200)
  assert.deepEqual(reply.body.days.map((d: { start: number }) => d.start), [midnight - DAY, midnight])
  const [none, day] = reply.body.days
  assert.deepEqual(none, { start: midnight - DAY, distanceM: 0, rideMs: 0, averageKmh: null, topKmh: null })
  assert.equal(day.distanceM, journey.distanceM)
  assert.equal(day.rideMs, journey.tripMs)
  assert.ok(Math.abs(day.averageKmh - (journey.distanceM / journey.tripMs) * 3600) < 0.01)
  assert.ok(Math.abs(day.topKmh - 8 * 3.6) < 0.01, String(day.topKmh))
})

test('a short stop and one wrong speed change the numbers of the rider as they do for the owner', async () => {
  const r = await joined('Falcon')
  const start = T0 - 60 * MIN
  const at = (s: number, metres: number, speed: number, i: number) =>
    ({ id: uuid(7000 + i), shiftId: uuid(9), lat: 24.86 + metres / 111_195, lng: 67, accuracy: 8, speed, recordedAt: start + s * 1000 })
  const points = Array.from({ length: 41 }, (_, i) => at(i * 15, i * 150, i === 20 ? 30 : 10, i))
  points.push(...[660, 720, 780].map((s, i) => at(s, 6000, 0, 50 + i)), ...Array.from({ length: 41 }, (_, i) => at(795 + i * 15, 6000 + i * 150, 10, 60 + i)))
  await api.sync(r.token, { points, shifts: [shift(9, start, T0 - 30 * MIN)] })
  const [day] = (await api.history(r.token, daysOf(midnight))).body.days
  assert.ok(Math.abs(day.topKmh - 36) < 0.01, String(day.topKmh))
  assert.ok(Math.abs(day.averageKmh - 36) < 1, String(day.averageKmh))
})

test('only a joined phone gets a history, and only for up to five days that make sense', async () => {
  const r = await joined('Falcon')
  assert.equal((await api.history(undefined, daysOf(midnight))).status, 401)
  assert.equal((await api.history('wrong', daysOf(midnight))).status, 401)
  const bad = [null, {}, { days: 'x' }, { days: [null] }, { days: [{ start: 'a', end: 2 }] }, { days: [{ start: midnight, end: midnight }] },
    { days: [{ start: midnight, end: midnight + 27 * 60 * MIN }] }, { days: [{ start: -DAY, end: 0 }] }, daysOf(1, 2, 3, 4, 5, 6)]
  for (const body of bad) assert.equal((await api.history(r.token, body)).status, 400, JSON.stringify(body))
  assert.deepEqual((await api.history(r.token, { days: [] })).body, { days: [] })
  assert.equal((await api.history(r.token, { days: [{ start: midnight, end: midnight + 25 * 60 * MIN }] })).status, 200, 'the day the clocks go back')
  assert.equal((await api.history(r.token, daysOf(...[0, 1, 2, 3, 4].map((d) => midnight - d * DAY)))).body.days.length, 5)
  await api.removeRider(owner, r.id)
  assert.equal((await api.history(r.token, daysOf(midnight))).status, 401)
})

test('hard braking, sharp turns and sudden speed-ups are shown to testers only', async () => {
  const tester = await signIn('tester')
  const drive = [{ id: uuid(900), at: T0 - 20 * MIN, kind: 'drive', detail: { what: 'brake', before: 14, after: 4, rate: 3.3, gpsAt: T0 - 20 * MIN } }]
  for (const [session, name, n] of [[tester, 'Falcon', 5], [owner, 'Eagle', 6]] as const) {
    const r = await joined(name, session)
    await api.sync(r.token, { points: ride(n * 100, 60, uuid(n), T0 - 30 * MIN), shifts: [shift(n, T0 - 30 * MIN)], logs: [{ ...drive[0], id: uuid(900 + n) }] })
    const { driving } = (await api.journey(session, r.id, '2026-12-20', 'Asia/Karachi')).body
    if (session === owner) assert.equal(driving, undefined)
    else assert.deepEqual(driving.brake.map((e: { start: number; place: { lat: number } }) => [e.start, e.place.lat.toFixed(3)]), [[T0 - 20 * MIN, (24.86 + 40 * 0.001).toFixed(3)]])
  }
})
