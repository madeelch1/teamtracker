// The rules every Store must follow. Run against memory everywhere, and against TiDB on GitHub.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import type { Store } from '../core/store.ts'

const T0 = 1_766_200_000_000
const hash = () => randomUUID().replaceAll('-', '').padEnd(64, '0')
const point = (shiftId: string, recordedAt: number, lat = 24.86) =>
  ({ id: randomUUID(), shiftId, lat, lng: 67.01, accuracy: 10, speed: null, recordedAt })

export function storeContract(label: string, store: Store) {
  async function rider(name = randomUUID().slice(0, 20)) {
    const id = randomUUID()
    const code = hash()
    const token = hash()
    assert.equal(await store.addRider(id, name, code), true)
    assert.deepEqual(await store.claimCode(code, token), { id, name })
    return { id, name, code, token }
  }
  const row = async (id: string) => (await store.riders()).find((r) => r.id === id)!

  test(`${label}: team has a name and code`, async () => {
    const t = await store.team()
    assert.ok(t.name && t.code)
  })

  test(`${label}: names are unique whatever the capitals`, async () => {
    const { name } = await rider()
    assert.equal(await store.addRider(randomUUID(), name.toUpperCase(), hash()), false)
  })

  test(`${label}: a code is used up, even by two phones at once`, async () => {
    const code = hash()
    await store.addRider(randomUUID(), randomUUID().slice(0, 20), code)
    const results = await Promise.all([store.claimCode(code, hash()), store.claimCode(code, hash())])
    assert.equal(results.filter(Boolean).length, 1)
  })

  test(`${label}: token finds its rider, unknown token finds nobody`, async () => {
    const r = await rider()
    assert.equal(await store.riderByToken(r.token), r.id)
    assert.equal(await store.riderByToken(hash()), null)
  })

  test(`${label}: setCode needs a real rider`, async () => {
    const r = await rider()
    assert.equal(await store.setCode(r.id, hash()), true)
    assert.equal(await store.setCode(randomUUID(), hash()), false)
  })

  test(`${label}: saving twice changes nothing, and late points do not move the marker back`, async () => {
    const r = await rider()
    const s = { id: randomUUID(), startedAt: T0, endedAt: null }
    const points = [point(s.id, T0 + 60_000, 24.9), point(s.id, T0)]
    await store.save(r.id, [s], points)
    await store.save(r.id, [s], points)
    await store.save(r.id, [], [point(s.id, T0 + 1000)])
    const day = await store.day(r.id, T0 - 1, T0 + 100_000)
    assert.deepEqual(day?.points.map((p) => p.recordedAt), [T0, T0 + 1000, T0 + 60_000])
    assert.deepEqual(day?.shifts.map(({ startedAt, endedAt }) => ({ startedAt, endedAt })), [{ startedAt: T0, endedAt: null }])
    const now = await row(r.id)
    assert.equal(now.lastSeenAt, T0 + 60_000)
    assert.equal(now.lat, 24.9)
    assert.equal(now.onDuty, true)
    assert.equal(now.joined, true)
  })

  test(`${label}: a finished shift stays finished, and only its owner can end it`, async () => {
    const a = await rider()
    const b = await rider()
    const s = { id: randomUUID(), startedAt: T0, endedAt: null }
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
    const s = { id: randomUUID(), startedAt: T0, endedAt: null }
    await store.save(r.id, [s], [point(s.id, T0 + 30_000)])
    const code = hash()
    await store.setCode(r.id, code)
    await store.claimCode(code, hash())
    assert.equal((await row(r.id)).dutyEndedAt, T0 + 30_000)
    assert.equal(await store.riderByToken(r.token), null)
  })

  test(`${label}: a day includes only its own points and the shifts that touch it`, async () => {
    const r = await rider()
    const day = 86_400_000
    const old = { id: randomUUID(), startedAt: T0 - day, endedAt: T0 - day + 1000 }
    const across = { id: randomUUID(), startedAt: T0 - 1000, endedAt: T0 + 1000 }
    await store.save(r.id, [old, across], [point(across.id, T0 - 1), point(across.id, T0), point(across.id, T0 + day)])
    const got = await store.day(r.id, T0, T0 + day)
    assert.equal(got?.name, r.name)
    assert.deepEqual(got?.points.map((p) => p.recordedAt), [T0])
    assert.deepEqual(got?.shifts.map((x) => x.startedAt), [T0 - 1000])
    assert.equal(await store.day(randomUUID(), T0, T0 + day), null)
  })

  test(`${label}: a full batch of 500 points is saved`, async () => {
    const r = await rider()
    const s = { id: randomUUID(), startedAt: T0, endedAt: null }
    await store.save(r.id, [s], Array.from({ length: 500 }, (_, i) => point(s.id, T0 + i)))
    assert.equal((await store.day(r.id, T0, T0 + 500))?.points.length, 500)
  })

  test(`${label}: removing a rider removes everything about them`, async () => {
    const r = await rider()
    const s = { id: randomUUID(), startedAt: T0, endedAt: null }
    await store.save(r.id, [s], [point(s.id, T0)])
    await store.removeRider(r.id)
    assert.equal(await row(r.id), undefined)
    assert.equal(await store.day(r.id, T0 - 1, T0 + 1), null)
    assert.equal(await store.riderByToken(r.token), null)
  })

  test(`${label}: failed attempts are counted per person and since a time`, async () => {
    const who = hash()
    await store.addFailure(who, T0)
    await store.addFailure(who, T0 + 10)
    await store.addFailure(hash(), T0 + 10)
    assert.deepEqual(await store.failures(who, T0 + 5), [T0 + 10])
  })
}
