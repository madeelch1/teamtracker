import { test } from 'node:test'
import assert from 'node:assert/strict'
import { follow, shouldRecord, type Fix, type Trail } from './recorder.ts'

const M = 1 / 111_195
const fix = (seconds: number, north = 0, accuracy: number | null = 10): Fix => ({
  lat: 31.5 + north * M, lng: 74.3, accuracy, speed: null, recordedAt: 1_000_000 + seconds * 1000,
})

test('the first fix is recorded', () => assert.equal(shouldRecord(null, fix(0)), true))
test('a parked phone is recorded about once a minute, also when the minute is a little short', () => {
  assert.equal(shouldRecord(fix(0), fix(54)), false)
  assert.equal(shouldRecord(fix(0), fix(55)), true)
})
test('movement is recorded', () => assert.equal(shouldRecord(fix(0), fix(15, 60)), true))
test('standing still is not recorded every time', () => assert.equal(shouldRecord(fix(0), fix(15, 3)), false))
test('standing still is recorded once a minute, so the dashboard keeps its signal', () =>
  assert.equal(shouldRecord(fix(0), fix(60, 3)), true))
test('very poor fixes are skipped', () => assert.equal(shouldRecord(fix(0), fix(60, 500, 300)), false))
test('repeated or older fixes are skipped', () => {
  assert.equal(shouldRecord(fix(60), fix(60, 100)), false)
  assert.equal(shouldRecord(fix(60), fix(30, 100)), false)
})

// Rules learned from a real 13-hour ride (22 December 2026)
test('a position from a fake-GPS app is skipped', () =>
  assert.equal(shouldRecord(fix(0), { ...fix(15, 100), mocked: true }), false))
test('a jump that would need more than 120 km/h is skipped, whatever accuracy the phone claims', () =>
  assert.equal(shouldRecord(fix(0), fix(37, 10_000, 17)), false))
test('fast but possible riding, 100 km/h, is recorded', () =>
  assert.equal(shouldRecord(fix(0), fix(5, 139)), true))
test('after 5 minutes without a saved position, a far one is trusted again', () => {
  assert.equal(shouldRecord(fix(0), fix(299, 20_000)), false)
  assert.equal(shouldRecord(fix(0), fix(300, 20_000)), true)
})

// Each limit, one step either side
test('the speed limit is 120 km/h', () => {
  assert.equal(shouldRecord(fix(0), fix(10, 325)), true) // 117 km/h
  assert.equal(shouldRecord(fix(0), fix(10, 342)), false) // 123 km/h
})
test('a fake position is skipped even as the first one', () =>
  assert.equal(shouldRecord(null, { ...fix(0), mocked: true }), false))
test('positions up to 100 m off are kept, and an unknown accuracy too', () => {
  assert.equal(shouldRecord(null, fix(0, 0, 100)), true)
  assert.equal(shouldRecord(null, fix(0, 0, 101)), false)
  assert.equal(shouldRecord(null, fix(0, 0, null)), true)
})
test('a move counts from 10 m, and standing still from 55 seconds', () => {
  assert.equal(shouldRecord(fix(0), fix(5, 9)), false)
  assert.equal(shouldRecord(fix(0), fix(5, 11)), true)
  assert.equal(shouldRecord(fix(0), fix(54, 3)), false)
})

const ridden = (fixes: Fix[]) => fixes.reduce<{ trail: Trail | null; m: number }>(({ trail, m }, f) => {
  const next = follow(trail, f)
  return { trail: next.trail, m: m + next.movedM }
}, { trail: null, m: 0 }).m
test('GPS drift while standing still adds no distance on the phone either', () => {
  const standing = Array.from({ length: 20 }, (_, i) => ({ ...fix(i * 5, i % 2 ? 30 : 0), speed: 0 }))
  assert.equal(ridden(standing), 0)
  assert.ok(Math.abs(ridden([...standing, { ...fix(105, 100), speed: 10 }]) - 100) < 1)
})
test('a phone that always claims to stand still is still measured', () => {
  const m = ridden(Array.from({ length: 101 }, (_, i) => ({ ...fix(i * 5, i * 20), speed: 0 })))
  assert.ok(Math.abs(m - 2000) <= 60, String(m))
})
test('only drift is left out: under the standing speed and within 50 m', () => {
  const wander = (speed: number | null, d: number) => ridden(Array.from({ length: 20 }, (_, i) => ({ ...fix(i * 5, i % 2 ? d : 0), speed })))
  assert.equal(wander(0.3, 30), 0)
  assert.equal(wander(0, 45), 0)
  assert.ok(wander(2, 30) > 500)
  assert.ok(wander(null, 30) > 500)
})
test('a clock that is set back during duty does not stop the recording', () => {
  const felt = (awakeMs: number, boot = 3) => ({ cadence: null, shake: null, charging: null, satellites: null, awakeMs, boot })
  const last = { ...fix(3600), sense: felt(100_000) }
  assert.equal(shouldRecord(last, { ...fix(0, 60), sense: felt(115_000) }), true)
  assert.equal(shouldRecord(last, { ...fix(0, 60), sense: felt(100_000) }), false, 'the same moment')
  assert.equal(shouldRecord(last, { ...fix(0, 60), sense: felt(500, 4) }), true, 'restarted, and its clock is right now')
})

/** Goes through these fixes: time riding, time moving and the top speed. */
const measured = (fixes: Fix[], trail: Trail | null = null) => {
  const out = { rideMs: 0, movingMs: 0, topKmh: 0, trail }
  for (const f of fixes) {
    const next = follow(out.trail, f)
    out.trail = next.trail
    out.rideMs += next.rideMs
    out.movingMs += next.movingMs
    out.topKmh = Math.max(out.topKmh, next.kmh ?? 0)
  }
  return out
}
const MIN = 60
/** 10 minutes at 8 m/s, a wait, and 10 minutes more. A position every 5 seconds. */
const withWait = (wait: number) => Array.from({ length: (20 * MIN + wait) / 5 + 1 }, (_, i) => i * 5)
  .map((s) => ({ ...fix(s, 8 * Math.min(s, Math.max(10 * MIN, s - wait))), speed: 8 }))
const nearly = (ms: number, minutes: number) => assert.ok(Math.abs(ms / 60_000 - minutes) <= 0.5, `${ms / 60_000} is not ${minutes} minutes`)

test('time riding holds a wait of less than 5 minutes, and the average does not count one of 2 minutes or more', () => {
  const [light, wait, stop] = [100, 3 * MIN, 8 * MIN].map((w) => measured(withWait(w)))
  nearly(light.rideMs, 21.7)
  nearly(light.movingMs, 21.7)
  nearly(wait.rideMs, 23)
  nearly(wait.movingMs, 20)
  nearly(stop.rideMs, 20)
  nearly(stop.movingMs, 20)
})
test('standing still and time without positions is not riding', () => {
  assert.equal(measured(Array.from({ length: 60 }, (_, i) => ({ ...fix(i * 60, i % 2 ? 20 : 0), speed: 0 }))).rideMs, 0)
  const [before, after] = [withWait(0).slice(0, 61), withWait(0).slice(61).map((f) => ({ ...f, recordedAt: f.recordedAt + 10 * 60_000 }))]
  nearly(measured([...before, ...after]).rideMs, 20)
})
const speeds = (list: (number | null)[], every = 5, accuracy = 10) => measured(list.map((v, i) => ({ ...fix(i * every, i * 60, accuracy), speed: v === null ? null : v / 3.6 }))).topKmh
test('the top speed is one that three positions in a row reached, as on the website', () => {
  assert.ok(Math.abs(speeds([30, 50, 55, 52, 30]) - 50) < 0.01)
  assert.equal(speeds([30, 30, 110, 30, 30]).toFixed(0), '30', 'one wrong position')
  assert.equal(speeds([50, 50]), 0, 'too few')
  assert.equal(speeds([50, null, 50, 50]), 0, 'one without a speed')
  assert.equal(speeds([50, 50, 50], 30), 0, 'a minute apart')
  assert.equal(speeds([50, 50, 50], 5, 40), 0, 'weak positions')
})
test('a duty that goes on after the update from an older version is measured from there', () => {
  const { trail } = measured(withWait(0).slice(0, 10))
  const old = JSON.parse(JSON.stringify({ fix: trail!.fix, measuredFrom: trail!.measuredFrom, stay: trail!.stay }))
  const next = measured(withWait(0).slice(10, 40), old)
  assert.ok(next.rideMs > 2 * 60_000)
  assert.ok(next.topKmh > 28)
})
