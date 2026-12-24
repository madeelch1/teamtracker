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
