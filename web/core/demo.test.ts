import { test } from 'node:test'
import assert from 'node:assert/strict'
import { demoRide, demoRides } from './demo.ts'
import { distanceMetres } from './journey.ts'
import { replayAt, replayOf } from './replay.ts'
import { speedOf } from './speed.ts'

const [MIN, H] = [60_000, 3_600_000]
const NOW = Date.parse('2026-12-30T11:20:00+05:00')
const list = (now = NOW) => demoRides(now)
const all = (now = NOW) => list(now).rides.map((r) => demoRide(r.id, now)!)

test('two weeks of rides by several riders, the newest first', () => {
  const { rides, riders } = list()
  assert.ok(riders.length >= 5, String(riders.length))
  assert.equal(new Set(riders.map((r) => r.id)).size, riders.length)
  assert.ok(new Set(riders.map((r) => r.teamName)).size > 1)
  assert.ok(rides.length > 40 && rides.length < 100, String(rides.length))
  assert.ok(rides.every((r, i) => i === 0 || rides[i - 1].startedAt >= r.startedAt))
  assert.ok(rides[rides.length - 1].startedAt > NOW - 15 * 24 * H)
  for (const r of rides) assert.ok(riders.some((x) => x.id === r.riderId))
  assert.equal(new Set(rides.map((r) => r.id)).size, rides.length)
})

test('every ride agrees with the list, and can be replayed without telling a speed', () => {
  const { rides } = list()
  let playable = 0
  for (const r of rides) {
    const { journey, ended } = demoRide(r.id, NOW)!
    assert.equal(journey.distanceM, r.distanceM)
    assert.equal(journey.segments.filter((s) => s.type === 'stop').length, r.stops)
    assert.equal(ended, r.endedAt !== null)
    assert.equal(speedOf(journey), null)
    assert.ok(journey.pace!.flat().every(([, kmh]) => kmh === null))
    assert.ok(journey.rides.every((x) => x.pace!.flat().every(([, kmh]) => kmh === null)))
    const replay = replayOf(journey)
    if (replay) {
      playable++
      assert.equal(replayAt(replay, replay.total / 2).kmh, null)
    }
    if (ended) assert.ok(replay, r.id)
  }
  assert.ok(playable >= rides.length - 3)
})

test('nothing about the phone, a base or real riders', () => {
  const text = JSON.stringify([list(), all()[0]])
  for (const word of ['battery', 'phone', 'driving', 'atBase', 'speed', 'accuracy', 'code', 'Falcon', 'SRDR', 'Tango']) assert.ok(!text.includes(word), word)
})

test('the days look like real ones: several rides, stops, breaks, days off, and no wild speeds', () => {
  const { rides, riders } = list()
  const journeys = all()
  assert.ok(journeys.filter((j) => j.journey.rides.length > 1).length > journeys.length * 0.7)
  assert.ok(rides.some((r) => r.breakMs > 10 * MIN) && rides.some((r) => r.breakMs === 0))
  assert.ok(new Set(rides.map((r) => Math.round(r.distanceM / 1000))).size > 10, 'not the same day again and again')
  assert.ok(riders.some((x) => rides.filter((r) => r.riderId === x.id).length < 14), 'days off')
  for (const { journey } of journeys) journey.path.forEach((line, n) => line.forEach(([lng, lat], i) => {
    if (i === 0) return
    const [[wasLng, wasLat], hours] = [line[i - 1], (journey.pace![n][i][0] - journey.pace![n][i - 1][0]) / H]
    const kmh = distanceMetres({ lat, lng }, { lat: wasLat, lng: wasLng }) / 1000 / hours
    assert.ok(kmh < 75, String(kmh))
  }))
})

test('the same rides for every viewer, and past ones never change', () => {
  assert.deepEqual(list(), list())
  const ended = (now: number) => new Map(list(now).rides.filter((r) => r.endedAt !== null).map((r) => [r.id, r]))
  const [before, after] = [ended(NOW), ended(NOW + 5 * H)]
  let same = 0
  for (const [id, r] of before) if (after.has(id)) { same++; assert.deepEqual(after.get(id), r) }
  assert.ok(same > 35)
  assert.deepEqual(demoRide([...before.keys()][3], NOW), demoRide([...before.keys()][3], NOW + H))
})

test('today is going on: nothing from the future, and riders who are on duty move', () => {
  const live = new Set<number>()
  for (let h = 0; h < 24; h++) {
    const now = NOW + h * H
    const { rides, riders } = list(now)
    for (const r of rides) {
      assert.ok(r.startedAt <= now && (r.endedAt ?? now) <= now)
      const rider = riders.find((x) => x.id === r.riderId)!
      if (r.endedAt !== null) continue
      live.add(h)
      assert.ok(['on_duty', 'on_break'].includes(rider.status), rider.status)
      assert.ok(rider.position && rider.lastSeenAt! <= now && now - rider.lastSeenAt! < (rider.status === 'on_break' ? 2 * H : 2 * MIN))
      const { journey, ended } = demoRide(r.id, now)!
      assert.equal(ended, false)
      assert.ok(journey.pace!.flat().every(([at]) => at <= now))
    }
    for (const x of riders) assert.equal(x.status === 'off_duty', !rides.some((r) => r.riderId === x.id && r.endedAt === null), x.name)
  }
  assert.ok(live.size >= 14, `someone is on duty most of the day: ${live.size} hours`)
})

test('the list covers exactly two weeks, today included', () => {
  const day = (at: number) => Math.floor((at + 5 * H) / (24 * H))
  assert.equal(day(NOW) - Math.min(...list().rides.map((r) => day(r.startedAt))), 13)
})

test('duty hours are those of Karachi, whatever the time zone of the server', async () => {
  const was = process.env.TZ
  try {
    for (const zone of ['UTC', 'America/New_York', 'Asia/Karachi']) {
      process.env.TZ = zone
      const file = `./demo.ts?zone=${zone}` // a fresh copy, as on a new server
      const there: typeof import('./demo.ts') = await import(file)
      const { rides } = there.demoRides(NOW)
      assert.deepEqual(rides, list().rides, zone)
      const starts = rides.filter((r) => r.riderId === 'ravi').map((r) => ((r.startedAt + 5 * H) % (24 * H)) / H)
      assert.ok(starts.length > 5 && starts.every((h) => h >= 10.5 && h <= 10.5 + 40 / 60), `${zone}: ${starts}`)
    }
  } finally {
    if (was === undefined) delete process.env.TZ
    else process.env.TZ = was
  }
})

test('a duty is over at its very end, not a moment before', async () => {
  const file = './demo.ts?new' // a fresh copy, which has not worked out these duties yet
  const fresh: typeof import('./demo.ts') = await import(file)
  for (const { id, riderId, endedAt } of list().rides.filter((r) => r.endedAt !== null).slice(0, 10)) {
    const at = (now: number) => ({ ended: fresh.demoRide(id, now)!.ended, off: fresh.demoRides(now).riders.find((x) => x.id === riderId)!.status === 'off_duty' })
    assert.deepEqual(at(endedAt! - 1), { ended: false, off: false }, id)
    const inList = (now: number) => fresh.demoRides(now).rides.find((x) => x.id === id)!.endedAt
    assert.deepEqual([inList(endedAt! - 1), inList(endedAt!)], [null, endedAt], id)
    assert.deepEqual(at(endedAt!), { ended: true, off: true }, id)
  }
})

test('a break that goes on is drawn until now', () => {
  let seen = 0
  for (let now = NOW; now < NOW + 24 * H; now += 7 * MIN) {
    const { rides, riders } = list(now)
    for (const x of riders.filter((r) => r.status === 'on_break')) {
      seen++
      const { journey } = demoRide(rides.find((r) => r.riderId === x.id)!.id, now)!
      const last = journey.segments[journey.segments.length - 1]
      assert.equal(last.type, 'break')
      assert.equal(last.end, now)
    }
  }
  assert.ok(seen > 3, String(seen))
})

test('the demo goes on after the beta, and an unknown ride is not there', () => {
  for (const later of ['2027-01-19T12:00:00+05:00', '2028-06-01T12:00:00+05:00'].map((d) => Date.parse(d))) {
    const { rides, riders } = list(later)
    assert.ok(rides.length > 40 && riders.length >= 5, String(rides.length))
    assert.equal(demoRide(rides[5].id, later)!.id, rides[5].id)
  }
  for (const id of ['', 'x', '../..', `${list().rides[0].id}x`]) assert.equal(demoRide(id, NOW), null, id)
})
