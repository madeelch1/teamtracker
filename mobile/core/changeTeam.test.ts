import { beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { changeTeam, type Phone } from './changeTeam.ts'
import { phoneStore, type PhoneStore } from './phoneStore.ts'
import { createSync, type Batch, type SyncResult } from './sync.ts'

const T0 = 1_766_200_000_000
const fix = (seconds: number) => ({ lat: 24.86 + seconds * 0.0001, lng: 67.01, accuracy: 10, speed: 5, recordedAt: T0 + seconds * 1000 })
const mustNotJoin = () => assert.fail('must not join')

let store: PhoneStore
let team: 'OLD' | 'NEW'
/** What each team received: the IDs of duties, positions and logs. */
let received: Record<'OLD' | 'NEW', string[]>
let online: boolean
let held: boolean
let selfStart: boolean | null
let sync: (ask?: boolean) => Promise<SyncResult>
/** Runs while an upload is on its way. */
let onTheWay: () => Promise<void>

const phone = (over: Partial<Phone> = {}): Phone => ({
  duty: () => store.duty(),
  waiting: () => store.waiting(),
  sync: () => sync(true),
  hold: (on) => { held = on },
  selfStart: { get: () => selfStart, set: (yes) => { selfStart = yes } },
  join: async () => {
    await store.joinAs('NEW', 'Falcon')
    team = 'NEW'
    return null
  },
  ...over,
})

beforeEach(async () => {
  const db = new DatabaseSync(':memory:')
  let n = 0
  store = phoneStore({
    run: async (q, v = []) => void db.prepare(q).run(...v),
    all: async (q, v = []) => db.prepare(q).all(...v) as Record<string, unknown>[],
  }, () => `id${n++}`)
  await store.setUp()
  await store.joinAs('OLD', 'Falcon')
  team = 'OLD'
  received = { OLD: [], NEW: [] }
  online = true
  held = false
  selfStart = true
  onTheWay = async () => {}
  sync = createSync(store, async (b: Batch) => {
    if (!online) throw new Error('no internet')
    await onTheWay()
    const ids = [...b.shifts, ...b.points, ...b.logs].map((x) => x.id)
    received[team].push(...ids)
    return { status: 200, savedIds: ids, rejectedIds: [] }
  })
})

async function ride() {
  await store.startDuty(T0)
  for (let s = 0; s < 300; s += 30) await store.record(fix(s))
  await store.log(T0, 'battery', {})
  await store.endDuty(T0 + 300_000)
}
const aMoment = () => new Promise((r) => setTimeout(r, 20))

test('everything of the old team is sent to the old team first, and nothing to the new one', async () => {
  await ride()
  const before = await store.waiting()
  assert.ok(before > 5)
  assert.equal(await changeTeam(phone()), null)
  assert.equal(received.OLD.length, before + 1) // and the log
  assert.equal(await sync(true), 'synced')
  assert.deepEqual(received.NEW, [])
  assert.equal((await store.summary(T0 + 300_000)).workedTodayMs, 0)
})

test('after the change, new rides go only to the new team', async () => {
  await ride()
  await changeTeam(phone())
  const old = received.OLD.length
  await store.startDuty(T0 + 400_000)
  await store.record(fix(400))
  await sync()
  assert.equal(received.OLD.length, old)
  assert.equal(received.NEW.length, 2)
})

test('without internet the rider stays in the old team and no ride is lost', async () => {
  await ride()
  const before = await store.waiting()
  online = false
  assert.equal(await changeTeam(phone({ join: mustNotJoin })), 'unsent')
  assert.equal(team, 'OLD')
  assert.equal(await store.waiting(), before)
  assert.equal(held, false)
  assert.equal(selfStart, true)
})

test('rides the server did not take yet also keep the rider in the old team', async () => {
  await ride()
  assert.equal(await changeTeam(phone({ sync: async () => 'synced', join: mustNotJoin })), 'unsent')
})

test('even one update that is not sent keeps the rider in the old team', async () => {
  assert.equal(await changeTeam(phone({ sync: async () => 'synced', waiting: async () => 1, join: mustNotJoin })), 'unsent')
})

test('no change during duty or a break', async () => {
  await store.startDuty(T0)
  assert.equal(await changeTeam(phone({ join: mustNotJoin })), 'on_duty')
  await store.takeBreak(T0 + 1000)
  assert.equal(await changeTeam(phone({ join: mustNotJoin })), 'on_duty')
  assert.equal(held, false)
  assert.equal(selfStart, true)
})

test('wrong codes: the reason is shown, uploads and automatic start go on as before', async () => {
  for (const answer of [true, false, null]) {
    selfStart = answer
    assert.deepEqual(await changeTeam(phone({ join: async () => 'Check the codes.' })), { problem: 'Check the codes.' })
    assert.equal(held, false)
    assert.equal(selfStart, answer)
  }
})

test('an upload that is on its way ends before the phone joins the new team', async () => {
  await ride()
  let arrive = () => {}
  onTheWay = () => new Promise((done) => { arrive = done })
  const running = sync()
  await aMoment()
  const change = changeTeam(phone())
  await aMoment()
  assert.equal(team, 'OLD')
  onTheWay = async () => {}
  arrive()
  await running
  assert.equal(await change, null)
  assert.deepEqual(received.NEW, [])
})

test('while the team changes, no other upload starts and duty does not start by itself', async () => {
  const seen: unknown[] = []
  const look = () => seen.push([held, selfStart])
  await changeTeam(phone({ duty: () => { look(); return store.duty() }, sync: async () => { look(); return 'synced' }, join: async () => { look(); return null } }))
  assert.deepEqual(seen, [[true, null], [true, null], [true, null]])
  assert.equal(held, false)
})

test('the new team asks again about automatic start', async () => {
  await changeTeam(phone())
  assert.equal(selfStart, null)
})

test('when the old team takes nothing more, unsent rides are lost only if the rider says so', async () => {
  await ride()
  const refused = { sync: async (): Promise<SyncResult> => 'join_again' }
  assert.equal(await changeTeam(phone({ ...refused, join: mustNotJoin })), 'refused')
  assert.ok((await store.waiting()) > 0)
  assert.equal(held, false)
  assert.equal(selfStart, true)
  assert.equal(await changeTeam(phone(refused), true), null)
  assert.equal(team, 'NEW')
})

test('a rider the old team removed, with everything sent, joins without a question', async () => {
  assert.equal(await changeTeam(phone({ sync: async () => 'join_again' })), null)
  assert.equal(team, 'NEW')
})

test('agreeing to lose rides counts only when the old team refuses them', async () => {
  await ride()
  online = false
  assert.equal(await changeTeam(phone({ join: mustNotJoin }), true), 'unsent')
})

test('logs the server does not take, as with a wrong phone clock, do not keep the rider in the old team', async () => {
  await store.log(T0, 'battery', {})
  assert.equal(await changeTeam(phone({ sync: async () => 'waiting' })), null)
  assert.equal(team, 'NEW')
})

test('uploads go on when something breaks half way', async () => {
  const breaks = async () => { throw new Error('storage is full') }
  for (const step of ['duty', 'sync', 'waiting', 'join']) {
    await assert.rejects(changeTeam(phone({ [step]: breaks })))
    assert.equal(held, false, step)
    assert.equal(selfStart, true, step)
  }
})

test('going back to the old team brings back the hours the server remembers', async () => {
  await ride()
  await changeTeam(phone())
  await changeTeam(phone({ join: async () => {
    await store.joinAs('OLD', 'Falcon', [{ id: 'past', kind: 'work', startedAt: T0, endedAt: T0 + 300_000 }])
    return null
  } }))
  assert.equal((await store.summary(T0 + 300_000)).workedTodayMs, 300_000)
  assert.equal(await store.waiting(), 0)
})
