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
  // Not 5: a time still to come is kept by the phone and sent again later.
  assert.deepEqual(r?.rejectedIds, [2, 3, 4, 6].map(uuid))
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

test('times are kept exactly as the phone recorded them, however late the upload arrives', () => {
  const recordedAt = NOW - 3_600_000
  for (const sentAt of [undefined, NOW, NOW - 53_000, NOW - 3_000_000, NOW - 25_000_000, NOW + 300_000]) {
    const b = parseSync({ sentAt, shifts: [{ ...shift, endedAt: recordedAt }], points: [point(1, { recordedAt })] }, NOW)!
    assert.equal(b.points[0].recordedAt, recordedAt)
    assert.deepEqual([b.shifts[0].startedAt, b.shifts[0].endedAt], [shift.startedAt, recordedAt])
  }
})

test('the phone may be up to 10 minutes ahead', () => {
  const at = (ms: number) => parseSync({ shifts: [], points: [point(1, { recordedAt: NOW + ms })] }, NOW)!
  assert.equal(at(600_000).points.length, 1)
  assert.deepEqual(at(600_001), { points: [], shifts: [], rejectedIds: [] })
})
test('a duty ending too far ahead waits on the phone, and one ending before it starts is rejected', () => {
  const ends = (endedAt: number) => parseSync({ shifts: [{ ...shift, endedAt }], points: [] }, NOW)!
  assert.deepEqual(ends(NOW + 600_001), { points: [], shifts: [], rejectedIds: [] })
  assert.deepEqual(ends(shift.startedAt - 1).rejectedIds, [shift.id])
})
test('a batch of more than 100 duties is refused', () => {
  const many = (n: number) => parseSync({ shifts: Array.from({ length: n }, (_, i) => ({ ...shift, id: uuid(i) })), points: [] }, NOW)
  assert.equal(many(100)?.shifts.length, 100)
  assert.equal(many(101), null)
})

const sense = { cadence: 1.8, shake: 2.4, charging: false, satellites: 14, awakeMs: 500_000, boot: 7 }

test('what the phone sensed is kept, and older apps that send nothing give null', () => {
  const r = parseSync({ shifts: [], points: [point(1, { sense }), point(2)] }, NOW)
  assert.deepEqual(r?.points.map((p) => p.sense), [{ cadence: 1.8, shake: 2.4, charging: false, satellites: 14, clockAheadS: null }, null])
})

test('a wrong sensor value becomes null and never costs the position', () => {
  const r = parseSync({ shifts: [], points: [
    point(1, { sense: { cadence: 'x', shake: -1, charging: 1, satellites: 5000 } }), point(2, { sense: 'walk' }), point(3, { sense: { ...sense, shake: 1e9, satellites: 3.5 } }),
  ] }, NOW)
  assert.equal(r?.points.length, 3)
  assert.deepEqual(r?.points.map((p) => p.sense), [null, null, { cadence: 1.8, shake: null, charging: false, satellites: null, clockAheadS: null }])
})

test('the counter since the phone was switched on shows how far its clock is ahead or behind', () => {
  // Recorded 10 minutes before the upload by the counter, whatever the clock says.
  const clock = { awakeMs: sense.awakeMs + 600_000, boot: 7 }
  const send = (recordedAt: number, body: object) => parseSync({ shifts: [], points: [point(1, { recordedAt, sense })], ...body }, NOW)?.points[0]
  const ahead = (recordedAt: number, c: unknown = clock) => send(recordedAt, { clock: c })
  assert.equal(ahead(NOW - 600_000)?.sense?.clockAheadS, 0)
  assert.equal(ahead(NOW - 600_000 - 7_200_000)?.sense?.clockAheadS, -7200)
  assert.equal(ahead(NOW - 300_000)?.sense?.clockAheadS, 300)
  assert.equal(ahead(NOW - 300_000)?.recordedAt, NOW - 300_000, 'the time itself is never changed')
  assert.equal(ahead(NOW - 600_000, { ...clock, boot: 8 })?.sense?.clockAheadS, null, 'the phone was restarted in between')
  assert.equal(ahead(NOW - 600_000, { ...clock, awakeMs: 1 })?.sense?.clockAheadS, null, 'the counter cannot run backwards')
  assert.equal(send(NOW - 600_000, {})?.sense?.clockAheadS, null)
  for (const c of [null, 'x', {}]) assert.equal(ahead(NOW - 600_000, c)?.sense?.clockAheadS, null)
})
