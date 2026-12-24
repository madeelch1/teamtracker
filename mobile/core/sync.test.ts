import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createSync, type Outbox, type Batch, type Reply } from './sync.ts'

/** Stands in for the phone's SQLite database. */
function fakeOutbox(pointCount: number, shiftCount = 0) {
  let points = Array.from({ length: pointCount }, (_, i) => ({ id: `p${i}` }))
  let shifts = Array.from({ length: shiftCount }, (_, i) => ({ id: `s${i}` }))
  const outbox: Outbox = {
    nextBatch: async (limit) => ({ points: points.slice(0, limit), shifts: [...shifts], logs: [] }) as unknown as Batch,
    markDone: async (ids) => {
      const done = new Set(ids)
      points = points.filter((p) => !done.has(p.id))
      shifts = shifts.filter((s) => !done.has(s.id))
    },
  }
  return { outbox, left: () => points.length + shifts.length, add: (id: string) => points.push({ id }) }
}
const allSaved = (b: Batch): Reply => ({ status: 200, savedIds: [...b.points, ...b.shifts].map((x) => x.id), rejectedIds: [] })

test('everything waiting is sent in batches, then cleared', async () => {
  const box = fakeOutbox(450, 2)
  const sizes: number[] = []
  const sync = createSync(box.outbox, async (b) => (sizes.push(b.points.length), allSaved(b)), 200)
  assert.equal(await sync(), 'synced')
  assert.deepEqual(sizes, [200, 200, 50])
  assert.equal(box.left(), 0)
})

test('nothing waiting means no request', async () => {
  let calls = 0
  const sync = createSync(fakeOutbox(0).outbox, async (b) => (calls++, allSaved(b)))
  assert.equal(await sync(), 'synced')
  assert.equal(calls, 0)
})

test('asked for news, it sends one empty request, and tries again after a failure', async () => {
  let calls = 0
  let online = false
  const sync = createSync(fakeOutbox(0).outbox, async (b) => {
    calls++
    if (!online) throw new Error('offline')
    return allSaved(b)
  })
  assert.equal(await sync(true), 'waiting')
  online = true
  assert.equal(await sync(), 'synced')
  assert.equal(await sync(), 'synced')
  assert.equal(calls, 2)
})

test('news is also fetched when something was waiting, without another request', async () => {
  let calls = 0
  const sync = createSync(fakeOutbox(5).outbox, async (b) => (calls++, allSaved(b)))
  assert.equal(await sync(true), 'synced')
  assert.equal(calls, 1)
})

test('no internet keeps everything on the phone', async () => {
  const box = fakeOutbox(30)
  const sync = createSync(box.outbox, async () => { throw new Error('offline') })
  assert.equal(await sync(), 'waiting')
  assert.equal(box.left(), 30)
})

test('a server error keeps everything on the phone', async () => {
  const box = fakeOutbox(30)
  const sync = createSync(box.outbox, async () => ({ status: 500, savedIds: [], rejectedIds: [] }))
  assert.equal(await sync(), 'waiting')
  assert.equal(box.left(), 30)
})

test('losing internet part way keeps only the unsent part, and a later sync finishes it', async () => {
  const box = fakeOutbox(300)
  let online = true
  const sync = createSync(box.outbox, async (b) => {
    if (!online) throw new Error('offline')
    online = false
    return allSaved(b)
  }, 200)
  assert.equal(await sync(), 'waiting')
  assert.equal(box.left(), 100)
  online = true
  assert.equal(await sync(), 'synced')
  assert.equal(box.left(), 0)
})

test('only confirmed points are deleted', async () => {
  const box = fakeOutbox(3)
  const sync = createSync(box.outbox, async (b) => ({
    status: 200, savedIds: b.points.some((p) => p.id === 'p0') ? ['p0'] : [], rejectedIds: [],
  }))
  assert.equal(await sync(), 'waiting')
  assert.equal(box.left(), 2)
})

test('points the server can never accept are cleared, so they do not block the rest', async () => {
  const box = fakeOutbox(2)
  const sync = createSync(box.outbox, async () => ({ status: 200, savedIds: ['p0'], rejectedIds: ['p1'] }))
  assert.equal(await sync(), 'synced')
  assert.equal(box.left(), 0)
})

test('a removed or replaced phone is told to join again, and keeps its points', async () => {
  const box = fakeOutbox(5)
  const sync = createSync(box.outbox, async () => ({ status: 401, savedIds: [], rejectedIds: [] }))
  assert.equal(await sync(), 'join_again')
  assert.equal(box.left(), 5)
})

test('two syncs at once send the points only once', async () => {
  const box = fakeOutbox(10)
  let calls = 0
  const sync = createSync(box.outbox, async (b) => (calls++, await new Promise((r) => setTimeout(r, 5)), allSaved(b)))
  assert.deepEqual(await Promise.all([sync(), sync()]), ['synced', 'synced'])
  assert.equal(calls, 1)
})

test('points recorded while sending are not lost', async () => {
  const box = fakeOutbox(1)
  let first = true
  const sync = createSync(box.outbox, async (b) => {
    if (first) { first = false; box.add('new') }
    return allSaved(b)
  })
  assert.equal(await sync(), 'synced')
  assert.equal(box.left(), 0)
})

test('what the server neither saved nor rejected stays on the phone, and the sync stops asking for now', async () => {
  const box = fakeOutbox(3)
  let calls = 0
  const sync = createSync(box.outbox, async (b) => (calls++, { status: 200, savedIds: b.points.map((p) => p.id).filter((id) => id === 'p0'), rejectedIds: [] }))
  assert.equal(await sync(), 'waiting')
  assert.equal(box.left(), 2)
  assert.ok(calls <= 3, `asked ${calls} times`)
})
