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
  assert.deepEqual(at(600_001), { points: [], shifts: [], logs: [], rejectedIds: [] })
})
test('a duty ending too far ahead waits on the phone, and one ending before it starts is rejected', () => {
  const ends = (endedAt: number) => parseSync({ shifts: [{ ...shift, endedAt }], points: [] }, NOW)!
  assert.deepEqual(ends(NOW + 600_001), { points: [], shifts: [], logs: [], rejectedIds: [] })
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
  assert.deepEqual(r?.points.map((p) => p.sense), [{ cadence: 1.8, shake: 2.4, charging: false, satellites: 14, awakeMs: 500_000, boot: 7, bootedBy: null }, null])
})

test('a wrong sensor value becomes null and never costs the position', () => {
  const r = parseSync({ shifts: [], points: [
    point(1, { sense: { cadence: 'x', shake: -1, charging: 1, satellites: 5000 } }), point(2, { sense: 'walk' }), point(3, { sense: { ...sense, shake: 1e9, satellites: 3.5 } }),
  ] }, NOW)
  assert.equal(r?.points.length, 3)
  assert.deepEqual(r?.points.map((p) => p.sense), [null, null, { cadence: 1.8, shake: null, charging: false, satellites: null, awakeMs: 500_000, boot: 7, bootedBy: null }])
})

test('the counter since the phone was switched on gives the real time, whatever its clock says', () => {
  const send = (late: number, c: unknown, recordedAt = NOW - 600_000) =>
    parseSync({ shifts: [], points: [point(1, { recordedAt, sense })], clock: c }, NOW + late)?.points[0].sense
  const clock = { awakeMs: sense.awakeMs + 600_000, boot: 7 }
  // Switched on 1,100 seconds before NOW, and recorded 500 seconds after that.
  assert.equal(send(0, clock)!.bootedBy! + sense.awakeMs, NOW - 600_000)
  assert.equal(send(0, clock, NOW - 7_800_000)!.bootedBy! + sense.awakeMs, NOW - 600_000, 'the clock is 2 hours behind')
})

test('a slow or repeated upload changes only the estimate, and only to a later time', () => {
  const send = (late: number) => parseSync({ shifts: [], points: [point(1, { sense })], clock: { awakeMs: 600_000, boot: 7 } }, NOW + late)?.points[0].sense
  const [first, slow] = [send(0)!, send(60_000)!]
  assert.deepEqual([slow.awakeMs, slow.boot], [first.awakeMs, first.boot])
  assert.equal(slow.bootedBy! - first.bootedBy!, 60_000)
})

test('no estimate without a counter that fits', () => {
  const by = (c: unknown) => parseSync({ shifts: [], points: [point(1, { sense })], clock: c }, NOW)?.points[0].sense?.bootedBy
  for (const c of [undefined, null, 'x', {}, { awakeMs: 600_000, boot: 8 }, { awakeMs: 499_999, boot: 7 }, { awakeMs: 1e13, boot: 7 }, { awakeMs: '600000', boot: 7 }]) assert.equal(by(c), null, JSON.stringify(c))
  assert.equal(by({ awakeMs: 500_000, boot: 7 }), NOW - 500_000)
  const odd = parseSync({ shifts: [], points: [point(1, { sense: { ...sense, awakeMs: 1e14, boot: 3e9 } })] }, NOW)?.points[0].sense
  assert.deepEqual([odd?.awakeMs, odd?.boot, odd?.cadence], [null, null, 1.8])
})

test('sensor values are kept up to their limits, zero and false included', () => {
  const kept = (extra: object) => parseSync({ shifts: [], points: [point(1, { sense: extra })] }, NOW)!.points[0].sense
  for (const [key, max] of [['cadence', 10], ['shake', 200], ['satellites', 200]] as const) {
    assert.equal(kept({ [key]: max })?.[key], max)
    assert.equal(kept({ [key]: 0 })?.[key], 0)
    assert.equal(kept({ [key]: max + 1 }), null)
  }
  assert.equal(kept({ charging: false })?.charging, false)
})

test('a phone that cannot count its restarts gets no estimate', () => {
  const r = parseSync({ shifts: [], points: [point(1, { sense: { ...sense, boot: null } })], clock: { awakeMs: 600_000, boot: null } }, NOW)
  assert.equal(r?.points[0].sense?.bootedBy, null)
})

test('the counter is kept for 5 years, whole, and boots up to a thousand million', () => {
  const kept = (extra: object) => parseSync({ shifts: [], points: [point(1, { sense: { ...sense, ...extra } })] }, NOW)!.points[0].sense!
  const years = 5 * 365 * 24 * 3_600_000
  assert.deepEqual([kept({ awakeMs: years }).awakeMs, kept({ awakeMs: years + 1 }).awakeMs, kept({ awakeMs: 1000.4 }).awakeMs], [years, null, 1000])
  assert.deepEqual([kept({ boot: 1e9 }).boot, kept({ boot: 1e9 + 1 }).boot], [1e9, null])
})

test('a log must have a real time and stay short, and one from a clock ahead waits like a point', () => {
  const log = (n: number, extra = {}) => ({ id: uuid(n), at: NOW, kind: 'start', detail: '', ...extra })
  const r = parseSync({ shifts: [], points: [], logs: [
    log(1, { detail: 'x'.repeat(498) }), log(2, { detail: 'x'.repeat(499) }), log(3, { at: 0 }), log(4, { at: NOW + 600_000 }), log(5, { at: NOW + 600_001 }),
  ] }, NOW)
  assert.deepEqual([r?.logs.map((l) => l.id), r?.rejectedIds], [[uuid(1), uuid(4)], [uuid(2), uuid(3)]])
})

// A phone whose clock is wrong, from app 1.2.3. It measured itself when it was switched on, by the server's clock.
const HOUR = 3_600_000
const ON = NOW - HOUR
const counted = (awakeMs: number, boot = 3) => ({ awakeMs, boot })
const wrong = (aheadMs: number, extra = {}, boots: unknown = [{ boot: 3, bootedBy: ON }]) => ({
  clock: { ...counted(HOUR), boots },
  shifts: [{ ...shift, startedAt: NOW - 30 * 60_000 + aheadMs, startedBy: counted(HOUR - 30 * 60_000) }],
  points: [point(1, { recordedAt: NOW - 60_000 + aheadMs, sense: counted(HOUR - 60_000) })], ...extra,
})

test('a phone clock that is ahead or behind is corrected beside the time it gave, and nothing waits', () => {
  for (const off of [31_000, 20 * 60_000, -45 * 60_000, 400 * 24 * HOUR]) {
    const r = parseSync(wrong(off), NOW)!
    assert.deepEqual(r.rejectedIds, [])
    assert.equal(r.points[0].recordedAt, NOW - 60_000 + off, 'as the phone gave it')
    assert.equal(r.points[0].trueAt, NOW - 60_000)
    assert.equal(r.shifts[0].startedAt, NOW - 30 * 60_000 + off)
    assert.equal(r.shifts[0].trueStartedAt, NOW - 30 * 60_000)
  }
})
test('the end of a duty is corrected too', () => {
  for (const off of [20 * 60_000, -45 * 60_000]) {
    const s = { ...shift, startedAt: NOW - 30 * 60_000 + off, startedBy: counted(HOUR - 30 * 60_000), endedAt: NOW - 60_000 + off, endedBy: counted(HOUR - 60_000) }
    const r = parseSync(wrong(off, { shifts: [s] }), NOW)!
    assert.deepEqual([r.shifts[0].endedAt, r.shifts[0].trueEndedAt], [NOW - 60_000 + off, NOW - 60_000])
  }
})
test('a right clock is left alone, however late the upload arrives', () => {
  const r = parseSync(wrong(0), NOW + 10 * 60_000)!
  assert.deepEqual([r.points[0].trueAt, r.shifts[0].trueStartedAt], [null, null])
  assert.equal(parseSync(wrong(29_000), NOW)!.points[0].trueAt, null, 'small differences too')
})
test('a late upload of a wrong clock gives the same times', () => {
  assert.equal(parseSync(wrong(HOUR), NOW + 10 * 60_000)!.points[0].trueAt, NOW - 60_000)
})
test('positions from before a restart are corrected by their own switch-on', () => {
  const boots = [{ boot: 3, bootedBy: ON }, { boot: 4, bootedBy: NOW - 1000 }]
  const r = parseSync({ ...wrong(-HOUR, {}, boots), clock: { ...counted(1000, 4), boots } }, NOW)!
  assert.equal(r.points[0].trueAt, NOW - 60_000)
})
test('without the counter, its switch-on, or from an older app, nothing is corrected', () => {
  const at = (sense: object | null, boots?: unknown) => parseSync(wrong(-HOUR, { points: [point(1, { recordedAt: NOW - HOUR, sense })] }, boots), NOW)!.points[0].trueAt
  const good = counted(HOUR - 60_000)
  assert.equal(at(good), NOW - 60_000)
  assert.equal(at(null), null)
  assert.equal(at(counted(HOUR - 60_000, 2)), null)
  assert.equal(at(counted(HOUR + 120_000)), null, 'still to come')
  assert.equal(at(counted(-1)), null)
  for (const boots of [null, 'x', [], [null], [{ boot: 3 }], [{ boot: 3, bootedBy: 'x' }], [{ boot: 3, bootedBy: -5 }]]) assert.equal(at(good, boots), null, JSON.stringify(boots))
})
test('a duty whose start cannot be checked gets the correction of its end, and is never lost', () => {
  const [start, end] = [NOW - 30 * 60_000, NOW]
  for (const off of [HOUR, -HOUR]) {
    const s = { ...shift, startedAt: start + off, startedBy: counted(5000, 2), endedAt: end + off, endedBy: counted(HOUR) }
    for (const startedBy of [counted(5000, 2), null]) {
      const r = parseSync(wrong(off, { shifts: [{ ...s, startedBy }] }), NOW)!
      assert.deepEqual([r.shifts[0].trueStartedAt, r.shifts[0].trueEndedAt], [start, end])
    }
  }
})
test('a clock that changes during duty does not lose the end', () => {
  // Set right during duty
  const s = { ...shift, startedAt: NOW + 10 * 60_000, startedBy: counted(HOUR - 10 * 60_000), endedAt: NOW, endedBy: counted(HOUR) }
  const r = parseSync(wrong(0, { shifts: [s] }), NOW)!
  assert.deepEqual([r.shifts[0].trueStartedAt, r.shifts[0].trueEndedAt], [NOW - 10 * 60_000, null])
  // Restarted with a right clock: the phone keeps the later start as the end
  const boots = [{ boot: 3, bootedBy: ON }, { boot: 4, bootedBy: NOW - 1000 }]
  const t = { ...s, startedAt: NOW + 5 * HOUR, endedAt: NOW + 5 * HOUR, endedBy: counted(1000, 4) }
  const q = parseSync(wrong(0, { shifts: [t] }, boots), NOW)!
  assert.deepEqual([q.shifts[0].trueStartedAt, q.shifts[0].trueEndedAt], [NOW - 10 * 60_000, NOW])
})
