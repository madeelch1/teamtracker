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
  assert.deepEqual(batch.shifts[0], { id: batch.shifts[0].id, startedAt: T0, endedAt: T0 + 10_000 })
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
  assert.deepEqual(await reopened.duty(), { startedAt: T0, endedAt: null })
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
  await store.joinAs('Falcon')
  await store.startDuty(T0)
  await store.record(fix(0))
  await store.joinAs('Falcon')
  assert.equal(await store.waiting(), 2)
  await store.joinAs('Markhor')
  assert.equal(await store.waiting(), 0)
  assert.equal((await store.duty()).startedAt, null)
})
