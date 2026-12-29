import { test } from 'node:test'
import assert from 'node:assert/strict'
import { barOf, dayName, daysUntil, detailOf, pages, pick, shiftDays, spanName, withServer } from './history.ts'
import type { DayTotals } from './phoneStore.ts'

const H = 3_600_000
const at = (day: number, month = 11) => new Date(2026, month, day).getTime()
const day = (n: number, more: Partial<DayTotals> = {}): DayTotals =>
  ({ start: at(n), end: at(n + 1), workedMs: 0, breakMs: 0, distanceM: null, rideMs: null, averageKmh: null, topKmh: null, ...more })

test('five days end with the newest, also over the end of a month', () => {
  assert.deepEqual(daysUntil(at(16)), [12, 13, 14, 15, 16].map((d) => at(d)))
  assert.deepEqual(daysUntil(at(2)), [at(28, 10), at(29, 10), at(30, 10), at(1), at(2)])
  assert.equal(shiftDays(at(2), -5), at(27, 10))
})
test('the arrows go back as far as the rider worked, and not into the future', () => {
  assert.deepEqual(pages(at(16), at(16), at(1)), { older: true, newer: false })
  assert.deepEqual(pages(at(11), at(16), at(1)), { older: true, newer: true })
  assert.deepEqual(pages(at(6), at(16), at(2)), { older: false, newer: true })
  assert.deepEqual(pages(at(6), at(16), at(1)), { older: true, newer: true })
  assert.deepEqual(pages(at(16), at(16), null), { older: false, newer: false })
})
test('the chosen day stays, else the last day with work, else the newest', () => {
  const days = [day(12), day(13, { workedMs: H }), day(14, { workedMs: H }), day(15), day(16)]
  assert.equal(pick(days, at(15)).start, at(15))
  assert.equal(pick(days, at(30)).start, at(14))
  assert.equal(pick(days, null).start, at(14))
  assert.equal(pick([day(12), day(13)], null).start, at(13))
})
test('a bar shows riding, not moving and break beside the longest day', () => {
  const full = day(12, { workedMs: 8 * H, breakMs: 2 * H, rideMs: 5 * H })
  assert.deepEqual(barOf(full, [full, day(13)]), { ride: 0.5, still: 0.3, rest: 0.2, unknown: 0 })
  assert.deepEqual(barOf(day(13, { workedMs: 5 * H, rideMs: null }), [full]), { ride: 0, still: 0, rest: 0, unknown: 0.5 }, 'not said to stand still')
  assert.deepEqual(barOf(day(13), [day(13)]), { ride: 0, still: 0, rest: 0, unknown: 0 }, 'no work at all')
  assert.deepEqual(barOf(day(13, { workedMs: 1 * H, rideMs: 2 * H }), [full]), { ride: 0.1, still: 0, rest: 0, unknown: 0 }, 'never more riding than work')
})
test('the lines under the graph', () => {
  assert.deepEqual(detailOf(day(12, { workedMs: 8 * H + 30 * 60_000, breakMs: H, rideMs: 5 * H, distanceM: 74_830, averageKmh: 18.6, topKmh: 61.2 })), {
    work: '8:30', riding: '5:00', still: '3:30', rest: '1:00', distance: '74.8 km', average: '19 km/h', top: '61 km/h' })
  assert.deepEqual(detailOf(day(12, { workedMs: H })), {
    work: '1:00', riding: '\u2013', still: '\u2013', rest: '0:00', distance: '\u2013', average: '\u2013', top: '\u2013' })
})
test('never more riding than work', () => {
  const d = detailOf(day(12, { workedMs: H, rideMs: 2 * H }))
  assert.deepEqual([d.riding, d.still], ['1:00', '0:00'])
})
test('the days on screen have a short name', () => {
  assert.deepEqual([13, 14, 16].map((d) => dayName(at(d))), ['Sunday, 13 December', 'Monday, 14 December', 'Wednesday, 16 December'])
  assert.equal(spanName(daysUntil(at(16))), '12 to 16 Dec')
  assert.equal(spanName(daysUntil(at(2))), '28 Nov to 2 Dec')
})

const server = (n: number, distanceM = 9000) => ({ start: at(n), distanceM, rideMs: 2 * H, averageKmh: 20, topKmh: 50 })
test('the numbers of the server count for past days, so rider and owner see the same', () => {
  const days = [day(14, { workedMs: 5 * H, distanceM: 8800, rideMs: H }), day(15, { workedMs: 4 * H }), day(16, { workedMs: H, distanceM: 100, rideMs: 60_000 })]
  const [a, b, today] = withServer(days, [server(14), server(15), server(16)], at(16), null)
  assert.deepEqual([a.distanceM, a.rideMs, a.averageKmh, a.topKmh, a.workedMs], [9000, 2 * H, 20, 50, 5 * H])
  assert.equal(b.distanceM, 9000)
  assert.equal(today.distanceM, 100, 'today is counted on the phone')
})
test('a day the server does not have in full is taken from the phone', () => {
  const days = [day(13, { distanceM: 1 }), day(14, { distanceM: 8800 }), day(15, { distanceM: 7000 })]
  const merged = withServer(days, [server(13), server(14), server(15)], at(16), at(14) + 10 * H)
  assert.deepEqual(merged.map((d) => d.distanceM), [9000, 8800, 7000])
  assert.deepEqual(withServer(days, [], at(16), null), days, 'without internet')
  assert.deepEqual(withServer(days, [server(13)], at(16), null).map((d) => d.distanceM), [9000, 8800, 7000])
})
test('a day the server knows nothing of keeps what the phone counted, such as after a wrong clock', () => {
  const days = [day(14, { workedMs: 5 * H, distanceM: 8800, rideMs: H })]
  assert.deepEqual(withServer(days, [{ ...server(14, 0), rideMs: 0 }], at(16), null), days)
})
