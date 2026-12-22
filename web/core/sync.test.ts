import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseSync, MAX_POINTS } from './sync.ts'

const NOW = Date.parse('2026-12-20T10:00:00Z')
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const shift = { id: uuid(900), startedAt: NOW - 3_600_000, endedAt: null }
const point = (n: number, extra = {}) => ({
  id: uuid(n), shiftId: shift.id, lat: 31.5, lng: 74.3, accuracy: 12, speed: 5, recordedAt: NOW - 1000, ...extra,
})

test('a good batch is accepted', () => {
  const r = parseSync({ shifts: [shift], points: [point(1), point(2)] }, NOW)
  assert.ok(r)
  assert.equal(r.points.length, 2)
  assert.equal(r.shifts.length, 1)
  assert.deepEqual(r.rejectedIds, [])
})

test('yesterday\'s offline points are accepted', () => {
  const r = parseSync({ shifts: [], points: [point(1, { recordedAt: NOW - 26 * 3_600_000 })] }, NOW)
  assert.equal(r?.points.length, 1)
})

test('bad points are rejected by id, and good ones still get through', () => {
  const r = parseSync({ shifts: [], points: [
    point(1), point(2, { lat: 91 }), point(3, { lng: 'x' }), point(4, { lat: NaN }),
    point(5, { recordedAt: NOW + 3_600_000 }), point(6, { shiftId: 'nope' }),
  ] }, NOW)
  assert.deepEqual(r?.points.map((p) => p.id), [uuid(1)])
  assert.deepEqual(r?.rejectedIds, [2, 3, 4, 5, 6].map(uuid))
})

test('missing accuracy and speed become null', () => {
  const r = parseSync({ shifts: [], points: [point(1, { accuracy: undefined, speed: -1 })] }, NOW)
  assert.equal(r?.points[0].accuracy, null)
  assert.equal(r?.points[0].speed, null)
})

test('unknown fields are dropped', () => {
  const r = parseSync({ shifts: [], points: [point(1, { riderId: 'someone-else' })] }, NOW)
  assert.ok(!('riderId' in r!.points[0]))
})

test('a shift that ends before it starts is rejected', () => {
  const r = parseSync({ shifts: [{ ...shift, endedAt: shift.startedAt - 1 }], points: [] }, NOW)
  assert.deepEqual(r?.shifts, [])
  assert.deepEqual(r?.rejectedIds, [shift.id])
})

test('a body that is not a batch, or is too big, is refused', () => {
  for (const bad of [null, 'x', [], {}, { points: 'x', shifts: [] }]) assert.equal(parseSync(bad, NOW), null)
  const many = Array.from({ length: MAX_POINTS + 1 }, (_, i) => point(i))
  assert.equal(parseSync({ shifts: [], points: many }, NOW), null)
})

test('breaks are accepted, and older apps that send no kind mean work', () => {
  const r = parseSync({ points: [], shifts: [{ ...shift, kind: 'break' }, { ...shift, id: uuid(901) }, { ...shift, id: uuid(902), kind: 'nap' }] }, NOW)
  assert.deepEqual(r?.shifts.map((s) => s.kind), ['break', 'work'])
  assert.deepEqual(r?.rejectedIds, [uuid(902)])
})

test('a phone whose clock is 7 minutes slow has its times corrected', () => {
  const slow = 7 * 60_000
  const b = parseSync({ sentAt: NOW - slow, shifts: [{ ...shift, startedAt: shift.startedAt - slow }], points: [point(1, { recordedAt: NOW - 60_000 - slow })] }, NOW)!
  assert.equal(b.points[0].recordedAt, NOW - 60_000)
  assert.equal(b.shifts[0].startedAt, shift.startedAt)
})

test('a clock within 30 seconds is left alone', () => {
  const b = parseSync({ sentAt: NOW - 20_000, shifts: [], points: [point(1, { recordedAt: NOW - 60_000 })] }, NOW)!
  assert.equal(b.points[0].recordedAt, NOW - 60_000)
})

test('older apps that send no clock time are left alone', () => {
  const b = parseSync({ shifts: [], points: [point(1, { recordedAt: NOW - 60_000 })] }, NOW)!
  assert.equal(b.points[0].recordedAt, NOW - 60_000)
})
