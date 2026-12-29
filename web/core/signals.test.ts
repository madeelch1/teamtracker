import { test } from 'node:test'
import assert from 'node:assert/strict'
import { batteryIn, drivingOf, phoneOf, placeAt, rightTimes, signalsOf } from './signals.ts'
import type { Log } from './store.ts'

const T0 = Date.parse('2026-12-20T04:00:00Z')
const S = 1000
const MIN = 60 * S
let n = 0
const log = (at: number, kind: string, detail: unknown): Log => ({ id: String(++n), at, kind, detail: JSON.stringify(detail) })
/** The pressure at a height, with the ground at 1010 hPa and weather that moves it by `drift` hPa an hour. */
const at = (metres: number, t = T0, drift = 0) => (1010 + (drift * (t - T0)) / (60 * MIN)) * (1 - metres / 44330) ** 5.255
/** Air logs for a whole time, one a minute with six values. */
function air(minutes: number, height: (minute: number) => number, drift = 0): Log[] {
  return Array.from({ length: minutes }, (_, m) => log(T0 + m * MIN, 'air', {
    hPa: Array.from({ length: 6 }, (_, i) => {
      const t = T0 + m * MIN + i * 10 * S
      return Math.round((at(height(m + i / 6), t, drift) + (i % 2 ? 0.02 : -0.02)) * 100) / 100
    }),
  }))
}
const stop = (from: number, to: number, leaves = true) => ({ number: 1, start: T0 + from * MIN, end: T0 + to * MIN, leaves })
const floors = (logs: Log[], s: ReturnType<typeof stop>) => signalsOf(logs, [s], true).floors[0].visits
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) <= 40 * S, `${(a - T0) / MIN} is not about ${(b - T0) / MIN}`)

test('a visit to the fourth floor is found, with its times', () => {
  const visits = floors(air(30, (m) => (m > 12 && m < 18 ? 4 * 3.2 : 0)), stop(10, 20))!
  assert.deepEqual(visits.map((v) => v.floor), [4])
  near(visits[0].start, T0 + 12 * MIN)
  near(visits[0].end, T0 + 18 * MIN)
})
test('a basement is below zero, and two visits stay apart', () => {
  const height = (m: number) => (m > 12 && m < 15 ? -3.2 : m > 17 && m < 21 ? 6.4 : 0)
  assert.deepEqual(floors(air(35, height), stop(10, 25))!.map((v) => v.floor), [-1, 2])
})
test('staying on the ground is no floor, also when the weather changes for hours', () => {
  for (const drift of [-0.8, 0.8]) assert.deepEqual(floors(air(200, () => 0, drift), stop(10, 190)), [], String(drift))
})
test('a floor is right while the weather changes', () => {
  assert.deepEqual(floors(air(130, (m) => (m > 60 && m < 80 ? 9.6 : 0), 0.8), stop(10, 120))!.map((v) => v.floor), [3])
})
test('floors passed on the way up are not visits', () => {
  const lift = (m: number) => Math.max(0, Math.min(32, (m - 12) * 32))
  assert.deepEqual(floors(air(30, (m) => (m < 18 ? lift(m) : lift(31 - m))), stop(10, 25))!.map((v) => v.floor), [10])
})
test('without a way back to the ground only the first half hour is judged', () => {
  assert.deepEqual(floors(air(200, () => 0, -0.3), stop(10, 200, false)), [])
  assert.deepEqual(floors(air(40, (m) => (m > 14 ? 6.4 : 0)), stop(10, 40, false))!.map((v) => v.floor), [2])
})
test('weather is no floor for a rider who has not driven on, but a clear height is', () => {
  for (const drift of [-0.8, 0.8]) assert.deepEqual(floors(air(100, () => 0, drift), stop(10, 100, false)), [], String(drift))
  assert.deepEqual(floors(air(17, (m) => (m > 12 ? 3.2 : 0)), stop(10, 17, false))!.map((v) => v.floor), [1], 'one floor counts in the first minutes')
})
test('unknown without enough readings at the start, or without a barometer', () => {
  assert.equal(floors(air(30, () => 0).slice(12), stop(10, 20)), null)
  const none = signalsOf([], [stop(10, 20)], true)
  assert.deepEqual([none.air, none.floors[0].visits], [null, null])
})
test('readings with a long gap between them are not one visit', () => {
  const logs = air(30, (m) => (m > 12 && m < 18 ? 6.4 : 0)).filter((l) => l.at !== T0 + 14 * MIN && l.at !== T0 + 15 * MIN)
  assert.deepEqual(floors(logs, stop(10, 20))!.map((v) => v.floor), [2, 2])
})

test('the latest, lowest and highest air pressure', () => {
  const s = signalsOf([log(T0, 'air', { hPa: [1010, null, 1008.5] }), log(T0 + MIN, 'air', { hPa: [1009] })], [], true)
  assert.deepEqual(s.air, { hPa: 1009, at: T0 + MIN, lowest: 1008.5, highest: 1010 })
})

const online = (t: number, on: boolean) => log(T0 + t, 'internet', { on, by: on ? 'mobile' : null })
test('times without internet, but not the blink when the network changes', () => {
  const s = signalsOf([online(0, true), online(MIN, false), online(5 * MIN, true), online(9 * MIN, false), online(9 * MIN + 5 * S, true)], [], true)
  assert.deepEqual(s.offline, [{ start: T0 + MIN, end: T0 + 5 * MIN }])
})
test('repeated news of the same kind does not cut a time short', () => {
  assert.deepEqual(signalsOf([online(0, false), online(MIN, false), online(3 * MIN, true)], [], true).offline, [{ start: T0, end: T0 + 3 * MIN }])
})
test('what is still going on has no end on duty, and ends with the last log off duty', () => {
  const logs = [online(MIN, false), log(T0 + 8 * MIN, 'battery', { percent: 40, charging: false })]
  assert.deepEqual(signalsOf(logs, [], true).offline, [{ start: T0 + MIN, end: null }])
  assert.deepEqual(signalsOf(logs, [], false).offline, [{ start: T0 + MIN, end: T0 + 8 * MIN }])
})
test('a new start of recording ends what was open before it', () => {
  const logs = [online(MIN, false), log(T0 + 4 * MIN, 'battery', { percent: 40 }), log(T0 + 60 * MIN, 'recording', {}), online(60 * MIN + 1, true)]
  assert.deepEqual(signalsOf(logs, [], true).offline, [{ start: T0 + MIN, end: T0 + 4 * MIN }])
})
test('the start of recording comes first when the database returns another order for the same moment', () => {
  const logs = [log(T0, 'location', { on: false }), log(T0, 'recording', {}), log(T0 + 5 * MIN, 'location', { on: true })]
  assert.deepEqual(signalsOf(logs, [], true).locationOff, [{ start: T0, end: T0 + 5 * MIN }])
})
test('location switched off, and weak GPS from its last good position', () => {
  const s = signalsOf([
    log(T0, 'location', { on: false }), log(T0 + 2 * MIN, 'location', { on: true }),
    log(T0 + 10 * MIN, 'gps', { good: false, since: T0 + 7 * MIN }), log(T0 + 12 * MIN, 'gps', { good: true }),
  ], [], true)
  assert.deepEqual(s.locationOff, [{ start: T0, end: T0 + 2 * MIN }])
  assert.deepEqual(s.weakGps, [{ start: T0 + 7 * MIN, end: T0 + 12 * MIN }])
})
test('the latest battery level, and when it became low', () => {
  const s = signalsOf([log(T0, 'battery', { percent: 30, charging: false }), log(T0 + MIN, 'battery-low', { percent: 20, charging: false })], [], true)
  assert.deepEqual(s.battery, { percent: 20, charging: false, at: T0 + MIN })
  assert.deepEqual(s.lowBattery, [{ percent: 20, at: T0 + MIN }])
})
test('a time over midnight is in both days, cut at midnight', () => {
  const midnight = T0 + 10 * MIN
  const logs = [online(8 * MIN, false), log(T0 + 9 * MIN, 'battery-low', { percent: 20 }), log(T0 + 9 * MIN, 'air', { hPa: [1000] }), online(30 * MIN, true), log(T0 + 31 * MIN, 'air', { hPa: [1010] })]
  const first = signalsOf(logs, [], true, { start: T0, end: midnight })
  const second = signalsOf(logs, [], true, { start: midnight, end: T0 + 60 * MIN })
  assert.deepEqual([first.offline, second.offline], [[{ start: T0 + 8 * MIN, end: midnight }], [{ start: midnight, end: T0 + 30 * MIN }]])
  assert.deepEqual([first.lowBattery.length, second.lowBattery.length, first.air?.highest, second.air?.lowest], [1, 0, 1000, 1010])
  assert.deepEqual(signalsOf(logs, [], true, { start: T0 + 40 * MIN, end: T0 + 60 * MIN }).offline, [])
})
test('a time that still goes on ends with a day that is over', () => {
  const logs = [online(MIN, false)]
  assert.deepEqual(signalsOf(logs, [], true, { start: T0, end: T0 + 10 * MIN }, T0 + 50 * MIN).offline, [{ start: T0 + MIN, end: T0 + 10 * MIN }])
  assert.deepEqual(signalsOf(logs, [], true, { start: T0, end: T0 + 60 * MIN }, T0 + 50 * MIN).offline, [{ start: T0 + MIN, end: null }])
})
const spot = (s: number, lat: number, accuracy: number | null = 8) => ({ recordedAt: T0 + s * S, lat, lng: 67, accuracy })
test('a place between two positions, by the time', () => {
  const line = [spot(0, 24), spot(4, 25), spot(100, 30)]
  assert.deepEqual(placeAt(line, T0 + 1 * S), { lat: 24.25, lng: 67 })
  assert.deepEqual(placeAt(line, T0 + 4 * S), { lat: 25, lng: 67 })
})
test('in a gap the nearest position counts, but only for ten seconds', () => {
  const line = [spot(0, 24), spot(100, 30)]
  assert.deepEqual([9, 50, 91, 109, 111].map((s) => placeAt(line, T0 + s * S)?.lat ?? null), [24, null, 30, 30, null])
  assert.equal(placeAt([], T0), null)
})
test('a bad position gives no place', () => {
  assert.equal(placeAt([spot(0, 24, 80)], T0), null)
  assert.deepEqual(placeAt([spot(0, 24), spot(2, 99, 80), spot(4, 25)], T0 + 2 * S), { lat: 24.5, lng: 67 })
  assert.equal(placeAt([spot(0, 24, null)], T0)?.lat, 24, 'one that does not know its accuracy counts')
})
test('possible hard braking, with its speeds and its place', () => {
  const brake = (at: number, detail: object) => log(at, 'brake', { by: 'felt', before: 12, after: 1.5, peak: 5.1, jolt: 20, shape: [0, 5.1], ...detail })
  const logs = [brake(T0 + 1 * S, {}), brake(T0 + 50 * S, { after: null, by: 'speed' }), brake(T0 + 2 * MIN, { before: 'x' }), brake(T0 + 20 * MIN, {})]
  const { brakes } = signalsOf(logs, [], true, { start: T0, end: T0 + 10 * MIN }, 0, [spot(0, 24), spot(4, 25)])
  assert.deepEqual(brakes, [
    { at: T0 + 1 * S, before: 12, after: 1.5, peak: 5.1, by: 'felt', place: { lat: 24.25, lng: 67 } },
    { at: T0 + 50 * S, before: 12, after: null, peak: 5.1, by: 'speed', place: null },
  ])
})
test('braking is placed by the time of the positions, also when the clock of the phone is wrong', () => {
  const brake = (gpsAt: unknown) => log(T0 + 8 * S, 'brake', { by: 'felt', before: 12, after: 1, peak: 5, gpsAt })
  const places = (gpsAt: unknown) => signalsOf([brake(gpsAt)], [], true, undefined, 0, [spot(0, 24), spot(4, 25), spot(8, 26)]).brakes.map((b) => [b.at, b.place?.lat])
  assert.deepEqual(places(T0 + 1 * S), [[T0 + 8 * S, 24.25]])
  assert.deepEqual(places('x'), [[T0 + 8 * S, 26]], 'nonsense: the time of the log counts')
})
test('nonsense from a phone is left out', () => {
  const s = signalsOf([
    log(T0, 'air', { hPa: 'x' }), log(T0, 'air', null), log(T0, 'air', { hPa: [5, '1010', 9999, null] }), log(T0, 'battery', { percent: 'full' }),
    log(T0, 'internet', { on: 'no' }), log(T0, 'gps', { good: false, since: 'x' }), { ...log(T0, 'air', 1), detail: '{' },
  ], [], true)
  assert.deepEqual([s.air, s.battery, s.offline], [null, null, []])
  assert.deepEqual(s.weakGps, [{ start: T0, end: null }])
})

const near2 = (minute: number, lat: number, accuracy = 10) => ({ lat, lng: 67, accuracy, recordedAt: T0 + minute * MIN })
test('problems of the phone come with the place where they began', () => {
  const logs = [
    log(T0 + 1 * MIN, 'battery-low', { percent: 20, charging: false }), log(T0 + 2 * MIN, 'internet', { on: false }),
    log(T0 + 3 * MIN, 'internet', { on: true }), log(T0 + 20 * MIN, 'location', { on: false }), log(T0 + 30 * MIN, 'location', { on: true }),
  ]
  const phone = phoneOf(logs, true, { start: T0, end: T0 + 60 * MIN }, T0 + 40 * MIN, [near2(1, 24.1), near2(2, 24.2), near2(19, 24.3), near2(30, 24.4)])
  assert.deepEqual(phone.battery, { percent: 20, charging: false, at: T0 + MIN })
  assert.deepEqual(phone.low, [{ start: T0 + MIN, end: null, percent: 20, place: { lat: 24.1, lng: 67 } }])
  assert.deepEqual(phone.offline, [{ start: T0 + 2 * MIN, end: T0 + 3 * MIN, place: { lat: 24.2, lng: 67 } }])
  assert.deepEqual(phone.off, [{ start: T0 + 20 * MIN, end: T0 + 30 * MIN, place: { lat: 24.3, lng: 67 } }], 'the last place before location went off')
  assert.deepEqual(phone.weak, [])
})
test('a problem with no position within 2 minutes has no place', () => {
  const place = (minute: number) => phoneOf([log(T0 + 10 * MIN, 'battery-low', { percent: 10 })], true, undefined, T0, [near2(minute, 24.1)]).low[0].place
  assert.deepEqual([place(7.9), place(12.1)], [null, null])
  assert.deepEqual([place(8), place(12)], [{ lat: 24.1, lng: 67 }, { lat: 24.1, lng: 67 }])
})
test('the battery level of one log, and nothing when it is broken', () => {
  assert.deepEqual(batteryIn(log(T0, 'battery', { percent: 14, charging: true })), { percent: 14, charging: true, at: T0 })
  assert.deepEqual(batteryIn(log(T0, 'battery-low', { percent: 20 })), { percent: 20, charging: null, at: T0 })
  for (const bad of [log(T0, 'battery', {}), log(T0, 'battery', { percent: -1 }), log(T0, 'air', { percent: 14 }), { ...log(T0, 'battery', {}), detail: 'x' }]) assert.equal(batteryIn(bad), null)
})
test('weak GPS has a place too', () => {
  const logs = [log(T0 + 5 * MIN, 'gps', { good: false }), log(T0 + 9 * MIN, 'gps', { good: true })]
  assert.deepEqual(phoneOf(logs, true, undefined, T0, [near2(5, 24.1)]).weak, [{ start: T0 + 5 * MIN, end: T0 + 9 * MIN, place: { lat: 24.1, lng: 67 } }])
})
const duty = (from: number, to: number) => [{ startedAt: T0 + from * MIN, endedAt: T0 + to * MIN }]
const off = (logs: Log[], shifts: ReturnType<typeof duty>, day?: { start: number; end: number }, now = T0) =>
  phoneOf(logs, false, day, now, [], shifts).offline.map((s) => [(s.start - T0) / MIN, s.end === null ? null : (s.end - T0) / MIN])
test('internet that came back is not missing until End duty', () => {
  assert.deepEqual(off([log(T0 + 5 * MIN, 'internet', { on: false }), log(T0 + 9 * MIN, 'internet', { on: true })], duty(0, 60)), [[5, 9]])
})
test('when recording starts anew during a duty, only the time until the last log is known', () => {
  const logs = [log(T0 + 5 * MIN, 'internet', { on: false }), log(T0 + 8 * MIN, 'battery', { percent: 50 }), log(T0 + 40 * MIN, 'recording', {}), log(T0 + 41 * MIN, 'internet', { on: true })]
  assert.deepEqual(off(logs, duty(0, 60)), [[5, 8]])
  assert.deepEqual(off(logs, duty(0, 30)), [[5, 30]], 'the duty was over before that')
})
test('a problem that goes on after the day ends at midnight', () => {
  const day = { start: T0, end: T0 + 60 * MIN }
  const phone = (now: number) => phoneOf([log(T0 + 50 * MIN, 'internet', { on: false })], true, day, now, []).offline[0].end
  assert.equal(phone(T0 + 90 * MIN), T0 + 60 * MIN)
  assert.equal(phone(T0 + 55 * MIN), null)
})
test('only logs near a corrected position are corrected, each by its own clock', () => {
  const H = 60 * MIN
  const points = [{ recordedAt: T0 }, { recordedAt: T0 + 3 * H, givenAt: T0 + 5 * H }, { recordedAt: T0 + 4 * H, givenAt: T0 + 9 * H }]
  const at = (minute: number) => (rightTimes([log(T0 + minute * MIN, 'start', {})], points)[0].at - T0) / MIN
  assert.deepEqual([at(10), at(290), at(310), at(550)], [10, 170, 190, 250])
  assert.deepEqual([at(150), at(361)], [150, 361], 'more than an hour from any position')
})
test('driving: what happened, how fast, and where', () => {
  const day = { start: T0, end: T0 + 60 * MIN }
  const points = [near2(5, 24.1), near2(9, 24.2)]
  const logs = [
    log(T0 - MIN, 'drive', { what: 'brake', before: 14, after: 4, rate: 3.4 }),
    log(T0 + 5 * MIN, 'drive', { what: 'brake', before: 13.89, after: 3.89, rate: 3.33 }),
    log(T0 + 9 * MIN, 'drive', { what: 'turn', before: 11.1, after: 10, rate: 5.8, degrees: -88 }),
    log(T0 + 20 * MIN, 'drive', { what: 'speedup', before: 3, after: 12, rate: 3.1 }),
    log(T0 + 21 * MIN, 'drive', { what: 'flying', before: 3, after: 12, rate: 3.1 }),
    log(T0 + 22 * MIN, 'drive', { what: 'brake', before: 'fast', after: 1 }),
    log(T0 + 23 * MIN, 'brake', { by: 'felt', before: 14, after: 4, peak: 9 }),
  ]
  assert.deepEqual(drivingOf(logs, day, points), {
    brake: [{ start: T0 + 5 * MIN, end: null, from: 50, to: 14, place: { lat: 24.1, lng: 67 } }],
    turn: [{ start: T0 + 9 * MIN, end: null, from: 40, to: 36, place: { lat: 24.2, lng: 67 } }],
    speedup: [{ start: T0 + 20 * MIN, end: null, from: 11, to: 43, place: null }],
  })
})
test('driving is placed by the clock of the positions, also when the clock of the phone is wrong', () => {
  const day = { start: T0, end: T0 + 60 * MIN }
  const at = T0 + 5 * MIN
  const brake = (detail: object, when = at) => drivingOf([log(when, 'drive', { what: 'brake', before: 14, after: 4, rate: 3, ...detail })], day, [{ ...near2(5, 24.1), givenAt: at + 90 * MIN }, near2(9, 24.2)]).brake
  assert.deepEqual(brake({ gpsAt: at + 90 * MIN }, at + 40 * MIN).map((e) => [e.start, e.place?.lat]), [[at, 24.1]])
})

test('driving at midnight belongs to the new day only', () => {
  const midnight = T0 + 60 * MIN
  const [day, next] = [{ start: midnight - 60 * MIN, end: midnight }, { start: midnight, end: midnight + 60 * MIN }]
  const logs = [log(midnight, 'drive', { what: 'brake', before: 14, after: 4, rate: 3, gpsAt: midnight })]
  assert.equal(drivingOf(logs, day, []).brake.length, 0)
  assert.equal(drivingOf(logs, next, []).brake.length, 1)
})
