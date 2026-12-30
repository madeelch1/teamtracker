// The rules every Store must follow. Run against memory everywhere, and against TiDB on GitHub.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomInt, randomUUID } from 'node:crypto'
import type { Store } from '../core/store.ts'

const T0 = 1_766_200_000_000
const hash = () => randomUUID().replaceAll('-', '').padEnd(64, '0')
const point = (shiftId: string, recordedAt: number, lat = 24.86) =>
  ({ id: randomUUID(), shiftId, lat, lng: 67.01, accuracy: 10, speed: null, recordedAt, sense: null })

export function storeContract(label: string, store: Store) {
  const teamCode = () => randomUUID().slice(0, 8)
  async function owner(sub: string = randomUUID()) {
    const fresh = { ownerId: randomUUID(), team: { id: randomInt(2, 2 ** 31 - 1), name: 'New team', code: teamCode() } }
    const id = await store.signIn({ sub, email: `${sub}@example.com` }, fresh)
    return { id, sub, team: (await store.ownerTeam(id, null))! }
  }
  const home = owner()
  async function rider(name = randomUUID().slice(0, 20)) {
    const { team } = await home
    const id = randomUUID()
    const code = hash()
    const token = hash()
    assert.equal(await store.addRider(team.id, id, name, code, 'sealed'), true)
    const joined = await store.claimCode(team.code, code, 'sealed', token)
    assert.equal(joined?.id, id)
    assert.equal(joined?.name, name)
    assert.deepEqual(joined?.team, { id: team.id, name: team.name, code: team.code })
    return { id, name, code, token, team }
  }
  const row = async (id: string) => (await store.riders((await home).team.id)).find((r) => r.id === id)!

  test(`${label}: the first sign-in makes a team, the next finds it, even two at once`, async () => {
    const sub = randomUUID()
    const [a, b] = await Promise.all([owner(sub), owner(sub)])
    assert.equal(a.id, b.id)
    assert.equal(a.team.id, b.team.id)
    assert.equal((await owner(sub)).team.id, a.team.id)
    assert.equal(a.team.email, `${sub}@example.com`)
    assert.equal(await store.ownerTeam(randomUUID(), null), null)
  })

  test(`${label}: an owner can add teams and choose which one opens`, async () => {
    const o = await owner()
    const second = { id: randomInt(2, 2 ** 31 - 1), name: 'Second', code: teamCode() }
    await store.addTeam(o.id, second)
    assert.deepEqual((await store.teams(o.id)).map((t) => t.id).sort(), [o.team.id, second.id].sort())
    assert.equal((await store.ownerTeam(o.id, second.id))?.name, 'Second')
    assert.equal(await store.openTeam(o.id, second.id), true)
    assert.equal(await store.openTeam(o.id, second.id), true, 'again')
    assert.equal((await store.ownerTeam(o.id, null))?.id, second.id)
    const other = await owner()
    assert.equal(await store.openTeam(other.id, second.id), false)
    assert.equal(await store.ownerTeam(other.id, second.id), null)
    assert.equal((await store.ownerTeam(other.id, null))?.id, other.team.id)
  })

  test(`${label}: a corrected time is used everywhere, and the time the phone gave stays`, async () => {
    const r = await rider()
    const [id, H] = [randomUUID(), 3_600_000]
    const first = { id, kind: 'work' as const, startedAt: T0 + 5 * H, endedAt: null, trueStartedAt: T0 }
    const p = { ...point(id, T0 + 5 * H + 60_000), trueAt: T0 + 60_000 }
    await store.save(r.id, [first], [p])
    await store.save(r.id, [first], [p])
    const day = async (from: number, to: number) => (await store.day(r.team.id, r.id, from, to))!
    const times = (shifts: { startedAt: number; endedAt: number | null }[]) => shifts.map((s) => [s.startedAt, s.endedAt])
    const real = await day(T0, T0 + H)
    assert.deepEqual(times(real.shifts), [[T0, null]])
    assert.deepEqual(real.points.map((x) => [x.id, x.recordedAt, x.givenAt]), [[p.id, T0 + 60_000, T0 + 5 * H + 60_000]])
    const right = point(id, T0 + 120_000)
    await store.save(r.id, [], [right])
    assert.equal((await store.points(r.id, T0 + 120_000, T0 + 120_001))[0].givenAt, undefined, 'only when the clock was wrong')
    assert.deepEqual((await day(T0 + 5 * H, T0 + 6 * H)).points, [], 'not at the wrong time too')
    assert.deepEqual([(await row(r.id)).since, (await row(r.id)).lastSeenAt], [T0, T0 + 120_000])
    // The end, sent twice with a slightly other estimate: the first one stays, so a break still touches it.
    const ended = { ...first, endedAt: T0 + 5 * H + 120_000 }
    await store.save(r.id, [{ ...ended, trueEndedAt: T0 + 120_000 }], [])
    await store.save(r.id, [{ ...ended, trueStartedAt: T0 - 500, trueEndedAt: T0 + 119_000 }], [])
    assert.deepEqual(times((await day(T0, T0 + H)).shifts), [[T0, T0 + 120_000]])
    assert.deepEqual(await store.history(r.id), [{ id, kind: 'work', startedAt: T0, endedAt: T0 + 120_000 }])
    const found = async (from: number, to: number) => (await store.teamShifts(r.team.id, from, to)).filter((s) => s.riderId === r.id).length
    assert.equal(await found(T0 + 60_000, T0 + H), 1)
    assert.equal(await found(T0 + 4 * H, T0 + 9 * H), 0)
  })

  test(`${label}: the newest duty is the newest by its real time, and never ends before it starts`, async () => {
    const r = await rider()
    const H = 3_600_000
    const s = (startedAt: number, endedAt: number | null, trueStartedAt: number | null = null) => ({ id: randomUUID(), kind: 'work' as const, startedAt, endedAt, trueStartedAt })
    await store.save(r.id, [s(T0 + 9 * H, T0 + 10 * H, T0 - 2 * H), s(T0, null)], [])
    assert.deepEqual([(await row(r.id)).onDuty, (await row(r.id)).since], [true, T0])
    const odd = await rider()
    await store.save(odd.id, [s(T0 - 5 * H, T0 - 4 * H, T0)], [])
    assert.equal((await row(odd.id)).dutyEndedAt, T0)
  })

  test(`${label}: joining again ends an open duty of a phone with a wrong clock at its last real place`, async () => {
    const r = await rider()
    const id = randomUUID()
    await store.save(r.id, [{ id, kind: 'work', startedAt: T0 + 9_000_000, endedAt: null, trueStartedAt: T0 }], [{ ...point(id, T0 + 9_060_000), trueAt: T0 + 60_000 }])
    await store.claimCode(r.team.code, r.code, 'sealed', hash())
    assert.equal((await row(r.id)).dutyEndedAt, T0 + 60_000)
  })

  test(`${label}: a duty that a new sign-in cut short gets its real end later, also with a wrong clock`, async () => {
    const r = await rider()
    const H = 3_600_000
    const s = { id: randomUUID(), kind: 'work' as const, startedAt: T0 + 5 * H, endedAt: null, trueStartedAt: T0 }
    await store.save(r.id, [s], [{ ...point(s.id, T0 + 5 * H + 60_000), trueAt: T0 + 60_000 }])
    await store.claimCode(r.team.code, r.code, 'sealed', hash())
    assert.equal((await store.history(r.id))[0].endedAt, T0 + 60_000)
    await store.save(r.id, [{ ...s, endedAt: T0 + 8 * H, trueEndedAt: T0 + 3 * H }], [])
    assert.equal((await store.history(r.id))[0].endedAt, T0 + 3 * H)
  })

  test(`${label}: a start that could be corrected only later is corrected then`, async () => {
    const r = await rider()
    const s = { id: randomUUID(), kind: 'work' as const, startedAt: T0 + 3_600_000, endedAt: null }
    await store.save(r.id, [s], [])
    await store.save(r.id, [{ ...s, trueStartedAt: T0 }], [])
    assert.equal((await store.history(r.id))[0].startedAt, T0)
  })

  test(`${label}: corrected and right positions come in their real order`, async () => {
    const r = await rider()
    const [id, H, MIN] = [randomUUID(), 3_600_000, 60_000]
    const p = [{ ...point(id, T0 + 5 * H), trueAt: T0 }, point(id, T0 + MIN), { ...point(id, T0 - 5 * H), trueAt: T0 + 2 * MIN }]
    await store.save(r.id, [{ id, kind: 'work', startedAt: T0, endedAt: null }], p)
    assert.deepEqual((await store.points(r.id, T0, T0 + H)).map((x) => x.id), p.map((x) => x.id))
    assert.equal((await row(r.id)).lastSeenAt, T0 + 2 * MIN)
  })

  test(`${label}: gives the names of a phone's rider and team`, async () => {
    const r = await rider()
    const phone = (await store.phone(r.token))!
    assert.deepEqual([phone.name, phone.teamName], [r.name, r.team.name])
  })

  test(`${label}: shift stats are kept until new points arrive for that shift`, async () => {
    const r = await rider()
    const s = { id: randomUUID(), kind: 'work' as const, startedAt: T0, endedAt: T0 + 1000 }
    const later = { ...s, id: randomUUID(), startedAt: T0 + 5000, endedAt: T0 + 6000 }
    const stats = { distanceM: 1234.5, ridingMs: 600, stopMs: 300, stops: 2 }
    await store.save(r.id, [s, later], [point(s.id, T0)])
    const read = async () => Object.fromEntries((await store.teamShifts(r.team.id, T0, T0 + 9000)).filter((x) => x.riderId === r.id).map((x) => [x.id, x.stats]))
    assert.deepEqual(await read(), { [s.id]: null, [later.id]: null })
    await store.saveStats(s.id, stats)
    await store.saveStats(later.id, stats)
    assert.deepEqual((await read())[s.id], stats)
    await store.save(r.id, [], [point(s.id, T0 + 10)])
    assert.deepEqual(await read(), { [s.id]: null, [later.id]: stats })
    assert.equal((await store.teamShifts(r.team.id, T0, T0 + 4000)).filter((x) => x.riderId === r.id).length, 1)
    assert.deepEqual((await store.points(r.id, T0, T0 + 10)).map((p) => p.recordedAt), [T0])
  })

  test(`${label}: a team can be renamed`, async () => {
    const { id, team } = await owner()
    await store.renameTeam(team.id, 'City Riders')
    assert.equal((await store.ownerTeam(id, null))?.name, 'City Riders')
  })

  test(`${label}: names are unique in a team whatever the capitals, not between teams`, async () => {
    const { name, team } = await rider()
    assert.equal(await store.addRider(team.id, randomUUID(), name.toUpperCase(), hash(), 'x'), false)
    assert.equal(await store.addRider((await owner()).team.id, randomUUID(), name, hash(), 'x'), true)
  })

  test(`${label}: a code works again, and only with its own team code`, async () => {
    const r = await rider()
    const next = hash()
    assert.equal((await store.claimCode(r.team.code, r.code, 'sealed', next))?.id, r.id)
    assert.equal((await store.phone(next))?.id, r.id)
    assert.equal(await store.phone(r.token), null)
    assert.equal(await store.claimCode((await owner()).team.code, r.code, 'sealed', hash()), null)
  })

  test(`${label}: another team cannot change or read a rider`, async () => {
    const r = await rider()
    const other = (await owner()).team.id
    assert.equal(await store.setCode(other, r.id, hash(), 'x'), false)
    assert.equal(await store.day(other, r.id, 0, T0), null)
    assert.equal(await store.addShare(hash(), other, r.id, T0), false)
    await store.removeRider(other, r.id, T0)
    assert.ok(await row(r.id))
  })

  test(`${label}: shares last until they expire or are stopped`, async () => {
    const r = await rider()
    const [a, b] = [hash(), hash()]
    assert.equal(await store.addShare(a, r.team.id, r.id, T0 + 100), true)
    assert.equal(await store.addShare(b, r.team.id, r.id, T0 + 200), true)
    assert.equal((await row(r.id)).sharedUntil, T0 + 200)
    const seen = await store.sharedRider(a, T0)
    assert.equal(seen?.rider.id, r.id)
    assert.equal(seen?.teamName, r.team.name)
    assert.equal(seen?.teamId, r.team.id)
    assert.equal(seen?.expiresAt, T0 + 100)
    assert.equal(await store.sharedRider(a, T0 + 100), null)
    await store.stopShares(r.team.id, r.id)
    assert.equal(await store.sharedRider(b, T0), null)
  })

  test(`${label}: a rider with no shifts or shares is off duty, and an open shift beats one that began with it`, async () => {
    const r = await rider()
    const before = await row(r.id)
    assert.deepEqual([before.onDuty, before.since, before.dutyEndedAt, before.sharedUntil], [false, null, null, null])
    const at = { startedAt: T0, kind: 'work' as const }
    await store.save(r.id, [{ ...at, id: randomUUID(), endedAt: T0 }, { ...at, id: randomUUID(), kind: 'break', endedAt: null }], [])
    const after = await row(r.id)
    assert.deepEqual([after.onDuty, after.onBreak], [true, true])
  })

  test(`${label}: breaks, team hours and history`, async () => {
    const r = await rider()
    const w = { id: randomUUID(), kind: 'work' as const, startedAt: T0, endedAt: T0 + 10 }
    const b = { id: randomUUID(), kind: 'break' as const, startedAt: T0 + 10, endedAt: null }
    await store.save(r.id, [w, b], [])
    const now = await row(r.id)
    assert.deepEqual([now.onDuty, now.onBreak, now.since], [true, true, T0 + 10])
    const rows = (await store.teamShifts(r.team.id, T0 + 5, T0 + 100)).filter((x) => x.riderId === r.id)
    assert.deepEqual(rows.map((x) => x.kind).sort(), ['break', 'work'])
    assert.equal((await store.teamShifts(r.team.id, T0 + 10, T0 + 100)).filter((x) => x.riderId === r.id).length, 1)
    assert.deepEqual(await store.history(r.id), [w, b])
  })

  test(`${label}: token finds its rider, unknown token finds nobody`, async () => {
    const r = await rider()
    assert.equal((await store.phone(r.token))?.id, r.id)
    assert.equal(await store.phone(hash()), null)
  })

  test(`${label}: setCode needs a real rider`, async () => {
    const r = await rider()
    assert.equal(await store.setCode(r.team.id, r.id, hash(), 'new'), true)
    assert.equal((await row(r.id)).codeSealed, 'new')
    assert.equal(await store.setCode(r.team.id, randomUUID(), hash(), 'new'), false)
  })

  test(`${label}: saving twice changes nothing, and late points do not move the marker back`, async () => {
    const r = await rider()
    const s = { id: randomUUID(), kind: 'work' as const, startedAt: T0, endedAt: null }
    const points = [point(s.id, T0 + 60_000, 24.9), point(s.id, T0)]
    await store.save(r.id, [s], points)
    await store.save(r.id, [s], points)
    await store.save(r.id, [], [point(s.id, T0 + 1000)])
    const day = await store.day(r.team.id, r.id, T0 - 1, T0 + 100_000)
    assert.deepEqual(day?.points.map((p) => p.recordedAt), [T0, T0 + 1000, T0 + 60_000])
    assert.deepEqual(day?.shifts.map(({ startedAt, endedAt }) => ({ startedAt, endedAt })), [{ startedAt: T0, endedAt: null }])
    const now = await row(r.id)
    assert.equal(now.lastSeenAt, T0 + 60_000)
    assert.equal(now.lat, 24.9)
    assert.equal(now.onDuty, true)
    assert.equal(now.joined, true)
  })

  // The id alone does not stop a second copy, so nothing before the store may change a point's time.
  test(`${label}: the same point under another time counts as another point`, async () => {
    const r = await rider()
    const s = { id: randomUUID(), kind: 'work' as const, startedAt: T0, endedAt: null }
    const p = point(s.id, T0)
    await store.save(r.id, [s], [p])
    await store.save(r.id, [s], [{ ...p, recordedAt: T0 + 53_000 }])
    const day = await store.day(r.team.id, r.id, T0 - 1, T0 + 100_000)
    assert.deepEqual(day?.points.map((x) => x.recordedAt), [T0, T0 + 53_000])
  })

  test(`${label}: points are told apart by rider, time and id, and the first copy stays`, async () => {
    const [a, b] = [await rider(), await rider()]
    const p = point(randomUUID(), T0, 24.86)
    const sameTime = point(p.shiftId, T0, 24.87)
    await store.save(a.id, [], [p, sameTime])
    await store.save(a.id, [], [{ ...p, lat: 25 }])
    await store.save(b.id, [], [{ ...p, lat: 24.9 }])
    const lats = async (id: string) => (await store.points(id, T0, T0 + 1)).map((x) => x.lat).sort()
    assert.deepEqual(await lats(a.id), [24.86, 24.87])
    assert.deepEqual(await lats(b.id), [24.9])
  })

  test(`${label}: points come back with the phone's speed and accuracy, or null`, async () => {
    const r = await rider()
    const s = { id: randomUUID(), kind: 'work' as const, startedAt: T0, endedAt: null }
    await store.save(r.id, [s], [{ ...point(s.id, T0), speed: 5.5, accuracy: 2.5 }, { ...point(s.id, T0 + 1000), speed: null, accuracy: null }])
    for (const found of [await store.points(r.id, T0, T0 + 5000), (await store.day(r.team.id, r.id, T0, T0 + 5000))!.points])
      assert.deepEqual(found.map((p) => [p.speed, p.accuracy]), [[5.5, 2.5], [null, null]])
  })

  test(`${label}: what the phone sensed comes back as it was sent, or null`, async () => {
    const r = await rider()
    const s = { id: randomUUID(), kind: 'work' as const, startedAt: T0, endedAt: null }
    const full = { cadence: 1.8, shake: 2.4, charging: false, satellites: 14, awakeMs: 5_000_000_123, boot: 7, bootedBy: T0 - 5_000_000_123 }
    const part = { cadence: 0, shake: null, charging: true, satellites: null, awakeMs: null, boot: null, bootedBy: null }
    await store.save(r.id, [s], [full, part, null].map((sense, i) => ({ ...point(s.id, T0 + i), sense })))
    for (const found of [await store.points(r.id, T0, T0 + 5), (await store.day(r.team.id, r.id, T0, T0 + 5))!.points])
      assert.deepEqual(found.map((p) => p.sense), [full, part, null])
  })

  test(`${label}: a team has no base until its owner chooses one, and can lose it again`, async () => {
    const [a, b] = [await owner(), await owner()]
    const base = async (o: typeof a) => (await store.ownerTeam(o.id, null))?.base
    assert.equal(await base(a), null)
    await store.setBase(a.team.id, { lat: 24.8612345, lng: -67.0112345 })
    assert.deepEqual(await base(a), { lat: 24.8612345, lng: -67.0112345 })
    assert.equal(await base(b), null)
    await store.setBase(a.team.id, null)
    assert.equal(await base(a), null)
  })

  test(`${label}: each team of one owner has its own base, also at zero`, async () => {
    const o = await owner()
    const second = { id: randomInt(2, 2 ** 31 - 1), name: 'Second', code: teamCode() }
    await store.addTeam(o.id, second)
    await store.setBase(second.id, { lat: 0, lng: 0 })
    assert.equal((await store.ownerTeam(o.id, o.team.id))?.base, null)
    assert.deepEqual((await store.ownerTeam(o.id, second.id))?.base, { lat: 0, lng: 0 })
  })

  test(`${label}: a finished shift stays finished, and only its owner can end it`, async () => {
    const a = await rider()
    const b = await rider()
    const s = { id: randomUUID(), kind: 'work' as const, startedAt: T0, endedAt: null }
    await store.save(a.id, [s], [])
    await store.save(b.id, [{ ...s, endedAt: T0 + 5 }], [])
    assert.equal((await row(a.id)).onDuty, true)
    await store.save(a.id, [{ ...s, endedAt: T0 + 10 }], [])
    await store.save(a.id, [s], [])
    const r = await row(a.id)
    assert.equal(r.onDuty, false)
    assert.equal(r.dutyEndedAt, T0 + 10)
  })

  test(`${label}: a new phone ends the open shift at the last point`, async () => {
    const r = await rider()
    const s = { id: randomUUID(), kind: 'work' as const, startedAt: T0, endedAt: null }
    await store.save(r.id, [s], [point(s.id, T0 + 30_000)])
    await store.claimCode(r.team.code, r.code, 'sealed', hash())
    assert.equal((await row(r.id)).dutyEndedAt, T0 + 30_000)
    assert.equal(await store.phone(r.token), null)
  })

  test(`${label}: a day includes only its own points and the shifts that touch it`, async () => {
    const r = await rider()
    const day = 86_400_000
    const old = { id: randomUUID(), kind: 'work' as const, startedAt: T0 - day, endedAt: T0 - day + 1000 }
    const across = { id: randomUUID(), kind: 'work' as const, startedAt: T0 - 1000, endedAt: T0 + 1000 }
    await store.save(r.id, [old, across], [point(across.id, T0 - 1), point(across.id, T0), point(across.id, T0 + day)])
    const got = await store.day(r.team.id, r.id, T0, T0 + day)
    assert.equal(got?.name, r.name)
    assert.deepEqual(got?.points.map((p) => p.recordedAt), [T0])
    assert.deepEqual(got?.shifts.map((x) => x.startedAt), [T0 - 1000])
    assert.equal(await store.day(r.team.id, randomUUID(), T0, T0 + day), null)
  })

  test(`${label}: a full batch of 500 points is saved`, async () => {
    const r = await rider()
    const s = { id: randomUUID(), kind: 'work' as const, startedAt: T0, endedAt: null }
    await store.save(r.id, [s], Array.from({ length: 500 }, (_, i) => point(s.id, T0 + i)))
    assert.equal((await store.day(r.team.id, r.id, T0, T0 + 500))?.points.length, 500)
  })

  test(`${label}: removing a rider hides them and stops their phone, but deletes nothing`, async () => {
    const [r, stays] = [await rider(), await rider()]
    const s = { id: randomUUID(), kind: 'work' as const, startedAt: T0, endedAt: T0 + 5 }
    await store.save(r.id, [s], [point(s.id, T0)])
    await store.saveLogs(r.id, [{ id: randomUUID(), at: T0, kind: 'battery', detail: '{}' }], T0)
    const link = hash()
    assert.equal(await store.addShare(link, r.team.id, r.id, T0 + 100), true)
    await store.removeRider(r.team.id, r.id, T0 + 10)

    assert.equal(await row(r.id), undefined)
    assert.equal(await store.day(r.team.id, r.id, T0 - 1, T0 + 1), null)
    assert.ok(!(await store.teamShifts(r.team.id, T0 - 1, T0 + 10)).some((x) => x.riderId === r.id))
    assert.equal(await store.phone(r.token), null)
    assert.equal(await store.claimCode(r.team.code, r.code, 'sealed', hash()), null, 'the old codes stop working')
    assert.equal(await store.sharedRider(link, T0), null)
    assert.equal(await store.setCode(r.team.id, r.id, hash(), 'x'), false)
    assert.equal(await store.setHours(r.team.id, r.id, 0, 60), false)
    assert.equal(await store.addShare(hash(), r.team.id, r.id, T0 + 100), false)

    assert.deepEqual(await store.history(r.id), [s])
    assert.equal((await store.points(r.id, T0, T0 + 1)).length, 1)
    assert.equal((await store.logs(r.id)).length, 1)
    assert.ok(await row(stays.id))
    assert.ok(await store.phone(stays.token))
  })

  test(`${label}: the name of a removed rider can be used again, for someone who starts with nothing`, async () => {
    const first = await rider()
    await store.save(first.id, [{ id: randomUUID(), kind: 'work', startedAt: T0, endedAt: T0 + 5 }], [])
    await store.removeRider(first.team.id, first.id, T0 + 10)
    const second = await rider(first.name)
    assert.deepEqual(await store.history(second.id), [])
    assert.equal(await store.addRider(first.team.id, randomUUID(), first.name, hash(), 'x'), false, 'taken again')
    await store.removeRider(second.team.id, second.id, T0 + 20)
    assert.equal((await store.history(first.id)).length, 1)
    await rider(first.name)
  })

  test(`${label}: duty hours start at 7 to 22, and change for one rider of the team only`, async () => {
    const [a, b] = [await rider(), await rider()]
    assert.deepEqual([(await row(a.id)).dutyFrom, (await row(a.id)).dutyTo], [420, 1320])
    assert.equal(await store.setHours(a.team.id, a.id, 1200, 300), true)
    assert.equal(await store.setHours(a.team.id, a.id, 1200, 300), true, 'saving the same again')
    const phone = await store.phone(a.token)
    assert.deepEqual([phone?.dutyFrom, phone?.dutyTo], [1200, 300])
    assert.equal((await row(b.id)).dutyFrom, 420)
    const other = await owner()
    assert.equal(await store.setHours(other.team.id, a.id, 0, 60), false)
    assert.equal((await row(a.id)).dutyFrom, 1200)
  })

  test(`${label}: automatic start is off until the owner turns it on for that team`, async () => {
    const o = await owner()
    const id = randomUUID()
    const [code, token] = [hash(), hash()]
    await store.addRider(o.team.id, id, 'Auto', code, 'sealed')
    await store.claimCode(o.team.code, code, 'sealed', token)
    assert.deepEqual([(await store.phone(token))?.autoStart, o.team.autoStart], [false, false])
    await store.setAutoStart(o.team.id, true)
    assert.equal((await store.phone(token))?.autoStart, true)
    assert.equal((await store.ownerTeam(o.id, null))?.autoStart, true)
    assert.equal((await store.phone((await rider()).token))?.autoStart, false)
  })

  test(`${label}: a phone learns when its owner last watched it, and only its own owner counts`, async () => {
    const r = await rider()
    assert.equal((await store.phone(r.token))?.watchedAt, null)
    await store.watch(r.team.id, r.id, T0)
    assert.equal((await store.phone(r.token))?.watchedAt, T0)
    await store.watch((await owner()).team.id, r.id, T0 + 5)
    assert.equal((await store.phone(r.token))?.watchedAt, T0)
  })

  test(`${label}: phone logs are kept once, for 30 days, and go with the rider`, async () => {
    const r = await rider()
    const day = 86_400_000
    const log = (at: number) => ({ id: randomUUID(), at, kind: 'start', detail: '{"ms":900}' })
    const [old, one] = [log(T0 - 31 * day), log(T0)]
    await store.saveLogs(r.id, [old, one], T0 - 31 * day)
    await store.saveLogs(r.id, [one], T0)
    assert.deepEqual(await store.logs(r.id), [one])
    const other = await rider()
    await store.saveLogs(other.id, [one, log(T0 - 20 * day)], T0)
    assert.equal((await store.logs(other.id)).length, 2, 'another phone may use the same id')
    const [later, kept] = [{ ...one, at: T0 + 5 }, log(T0 - 29 * day)]
    await store.saveLogs(r.id, [later, kept, { ...one, kind: 'changed' }], T0)
    assert.deepEqual(await store.logs(r.id), [kept, one, later], 'in order of time, the first copy stays')
    await store.saveLogs(r.id, [], T0 + 90 * day)
    assert.equal((await store.logs(r.id)).length, 3, 'nothing new, nothing changes')
    await store.saveLogs(r.id, [log(T0 + 40 * day)], T0 + 40 * day)
    assert.equal((await store.logs(r.id)).length, 1)
    assert.equal((await store.logs(other.id)).length, 2, 'old logs of others stay')
  })

  test(`${label}: the last contact, location and settings of a phone are kept, the newest of each`, async () => {
    const [r, other] = [await rider(), await rider()]
    const news = async (id = r.id) => { const { contactAt, locationOffAt, setup } = await row(id); return [contactAt, locationOffAt, setup] }
    const on = async () => (await row(r.id)).locationOnAt
    assert.deepEqual(await news(), [null, null, null])
    await store.heard(r.id, { at: T0 })
    assert.deepEqual(await news(), [T0, null, null])
    await store.heard(r.id, { at: T0 + 9, location: { at: T0 + 5, on: false }, setup: { at: T0 + 5, detail: '{"battery":false}' } })
    assert.deepEqual(await news(), [T0 + 9, T0 + 5, '{"battery":false}'])
    await store.heard(r.id, { at: T0 + 3, location: { at: T0 + 4, on: true }, setup: { at: T0 + 4, detail: '{}' } })
    assert.deepEqual(await news(), [T0 + 9, T0 + 5, '{"battery":false}'], 'a late upload changes nothing')
    assert.equal(await on(), null)
    await store.heard(r.id, { at: T0 + 20, location: { at: T0 + 15, on: true } })
    assert.deepEqual(await news(), [T0 + 20, null, '{"battery":false}'])
    assert.equal(await on(), T0 + 15)
    assert.deepEqual(await news(other.id), [null, null, null])
  })

  test(`${label}: a day also tells the last contact and location`, async () => {
    const r = await rider()
    await store.heard(r.id, { at: T0 + 9, location: { at: T0 + 5, on: false } })
    const day = (await store.day(r.team.id, r.id, T0, T0 + 1))!
    assert.deepEqual([day.contactAt, day.locationOffAt, day.locationOnAt], [T0 + 9, T0 + 5, null])
  })

  test(`${label}: another phone of the same rider begins without the news of the old one`, async () => {
    const r = await rider()
    await store.heard(r.id, { at: T0, location: { at: T0, on: false }, setup: { at: T0, detail: '{"battery":false}' } })
    await store.claimCode(r.team.code, r.code, 'sealed', hash())
    const { contactAt, locationOffAt, setup } = await row(r.id)
    assert.deepEqual([contactAt, locationOffAt, setup], [T0, null, null])
    await store.heard(r.id, { at: T0 + 1, setup: { at: T0 - 5, detail: '{"battery":true}' } })
    assert.equal((await row(r.id)).setup, '{"battery":true}', 'its clock may be behind that of the old one')
  })

  test(`${label}: logs of a part of the time, with its start and without its end`, async () => {
    const r = await rider()
    const logs = [0, 1, 2, 3].map((i) => ({ id: randomUUID(), at: T0 + i, kind: 'start', detail: '{}' }))
    await store.saveLogs(r.id, logs, T0)
    assert.deepEqual(await store.logs(r.id, T0 + 1, T0 + 3), logs.slice(1, 3))
  })

  test(`${label}: the latest battery log of each rider, from a time on`, async () => {
    const [a, b, c] = [await rider(), await rider(), await rider()]
    const log = (at: number, kind = 'battery') => ({ id: randomUUID(), at, kind, detail: `{"percent":${at - T0}}` })
    await store.saveLogs(a.id, [log(T0 + 9, 'battery-low'), log(T0 + 5), log(T0 + 20, 'air')], T0)
    await store.saveLogs(b.id, [log(T0 + 5), log(T0 + 4)], T0)
    await store.saveLogs(c.id, [log(T0 + 5)], T0)
    const found = await store.batteries([{ riderId: a.id, since: T0 }, { riderId: b.id, since: T0 + 5 }, { riderId: c.id, since: T0 + 6 }])
    assert.deepEqual(new Map(found.map((l) => [l.riderId, [l.at, l.kind, l.detail]])), new Map([
      [a.id, [T0 + 9, 'battery-low', '{"percent":9}']], [b.id, [T0 + 5, 'battery', '{"percent":5}']],
    ]))
    assert.deepEqual(await store.batteries([]), [])
  })

  test(`${label}: failed attempts are counted per person and since a time`, async () => {
    const who = hash()
    await store.addFailure(who, T0)
    await store.addFailure(who, T0 + 10)
    await store.addFailure(hash(), T0 + 10)
    assert.deepEqual(await store.failures(who, T0 + 5), [T0 + 10])
  })
}
