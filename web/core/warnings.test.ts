import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hoursBegan, offSince, setupItems, statusOf, warningOf, workedUntil } from './warnings.ts'

const MIN = 60_000
const H = 60 * MIN
const ZONE = 'Asia/Karachi'
const pk = (time: string) => Date.parse(`2026-12-30T${time}:00+05:00`)
const now = pk('10:00')
/** On duty since 9:00, last position and contact a moment ago. */
const riding = {
  joined: true, onDuty: true, onBreak: false, since: pk('09:00'), dutyEndedAt: null as number | null, dutyFrom: 420, dutyTo: 1320,
  lastSeenAt: now - MIN as number | null, contactAt: now - MIN as number | null, locationOffAt: null as number | null, locationOnAt: null as number | null, setup: null as string | null,
}
const off = { ...riding, lastSeenAt: pk('09:13') as number | null, locationOffAt: pk('09:13') }
const home = { ...riding, onDuty: false, since: pk('09:00') - 24 * H, dutyEndedAt: now - 14 * H, lastSeenAt: now - 14 * H, contactAt: now - 14 * H }

test('location off is known from the phone, only for this duty and until positions come again', () => {
  assert.equal(offSince(riding), null)
  assert.equal(offSince(off), pk('09:13'))
  assert.equal(offSince({ ...off, lastSeenAt: null }), pk('09:13'), 'never had a position')
  assert.equal(offSince({ ...off, onBreak: true }), null, 'on a break location may be off')
  assert.equal(offSince({ ...off, onDuty: false }), null)
  assert.equal(offSince({ ...off, lastSeenAt: pk('09:20') }), null, 'a later position proves that it is on')
  const at = off.locationOffAt
  assert.equal(offSince({ ...off, lastSeenAt: at + MIN }), at, 'a last position may come a little later')
  assert.equal(offSince({ ...off, lastSeenAt: at + MIN + 1 }), null)
  assert.equal(offSince({ ...off, lastSeenAt: null, locationOffAt: riding.since - MIN }), riding.since)
  assert.equal(offSince({ ...off, lastSeenAt: null, locationOffAt: riding.since - MIN - 1 }), null)
  assert.equal(offSince({ ...off, locationOffAt: pk('08:30') }), null, 'from an earlier duty')
  assert.equal(offSince({ ...off, lastSeenAt: null, locationOffAt: riding.since - 2_000 }), riding.since, 'the phone notes it a moment before the duty is saved')
})

test('a rider with location off is on duty while the phone keeps in touch', () => {
  assert.equal(statusOf(riding, now), 'on_duty')
  assert.equal(statusOf(off, now), 'on_duty')
  assert.equal(statusOf({ ...off, contactAt: now - 34 * MIN }, now), 'on_duty', 'the phone reports every 15 minutes')
  assert.equal(statusOf({ ...off, contactAt: now - 35 * MIN }, now), 'no_signal')
  assert.equal(statusOf({ ...riding, lastSeenAt: now - 10 * MIN }, now), 'no_signal', 'location is on, so as before')
  assert.equal(statusOf({ ...off, onBreak: true }, now), 'on_break')
  assert.equal(statusOf(home, now), 'off_duty')
})

test('hours count without a route, up to the last contact when that is lost', () => {
  assert.equal(workedUntil(riding, now), now)
  assert.equal(workedUntil(off, now), now)
  assert.equal(workedUntil({ ...off, contactAt: now - 40 * MIN }, now), now - 40 * MIN)
  assert.equal(workedUntil({ ...riding, lastSeenAt: now - 10 * MIN }, now), now - 10 * MIN, 'location is on, so as before')
  assert.equal(workedUntil({ ...riding, lastSeenAt: pk('09:05'), locationOnAt: now - 5 * MIN }, now), now - 5 * MIN, 'it was off until then')
  assert.equal(workedUntil({ ...riding, lastSeenAt: null, contactAt: null }, now), riding.since)
})

test('duty hours began this morning, or last evening for a night shift', () => {
  assert.equal(hoursBegan(420, 1320, now, ZONE), pk('07:00'))
  assert.equal(hoursBegan(420, 1320, pk('06:59'), ZONE), null)
  assert.equal(hoursBegan(420, 1320, pk('22:00'), ZONE), null)
  assert.equal(hoursBegan(1200, 300, pk('04:59'), ZONE), pk('20:00') - 24 * H)
  assert.equal(hoursBegan(1200, 300, pk('05:00'), ZONE), null)
  assert.equal(hoursBegan(1200, 300, pk('20:00'), ZONE), pk('20:00'))
})

const warned = (r: object, at = now, autoStart = true) => warningOf({ ...riding, ...r }, autoStart, at, ZONE)

test('location off and a lost connection are told with their time', () => {
  assert.equal(warned({}), null)
  assert.deepEqual(warned(off), { kind: 'off', since: pk('09:13') })
  assert.deepEqual(warned({ lastSeenAt: now - 29 * MIN, contactAt: now - 29 * MIN }), { kind: 'offline', since: now - 29 * MIN })
  assert.equal(warned({ lastSeenAt: now - 19 * MIN, contactAt: now - 19 * MIN }), null, 'a short time without internet is normal')
  assert.deepEqual(warned({ lastSeenAt: now - 20 * MIN, contactAt: now - 20 * MIN }), { kind: 'offline', since: now - 20 * MIN })
  assert.deepEqual(warned({ lastSeenAt: null, contactAt: riding.since - 5 * H }), { kind: 'offline', since: riding.since }, 'not from before this duty')
  assert.equal(warned({ lastSeenAt: now - 29 * MIN, contactAt: now - 5 * MIN }), null, 'weak GPS, but the phone is in touch')
  assert.deepEqual(warned({ ...off, contactAt: now - 40 * MIN }), { kind: 'offline', since: now - 40 * MIN }, 'nobody knows whether location is still off')
  assert.deepEqual(warned({ lastSeenAt: now - 29 * MIN, contactAt: null }), { kind: 'offline', since: now - 29 * MIN }, 'from before contact was kept')
  assert.equal(warned({ onBreak: true, lastSeenAt: now - 2 * H, contactAt: now - 2 * H }), null)
  assert.equal(warned({ lastSeenAt: null, contactAt: null }), null, 'nothing is known yet')
})

test('a rider who has not started is told a quarter of an hour after their hours began', () => {
  const late = (r: object, at = now) => warned({ ...home, ...r }, at)
  assert.deepEqual(late({}), { kind: 'late', since: pk('07:00') })
  assert.equal(late({}, pk('07:14')), null)
  assert.deepEqual(late({}, pk('07:15')), { kind: 'late', since: pk('07:00') })
  assert.equal(late({}, pk('22:00')), null, 'the hours are over')
  assert.equal(late({ dutyEndedAt: pk('09:30') }), null, 'they worked already')
  assert.equal(late({ joined: false }), null)
  assert.deepEqual(late({ dutyEndedAt: null, since: null, lastSeenAt: null }), { kind: 'late', since: pk('07:00') }, 'joined, but never on duty')
  assert.deepEqual(late({ lastSeenAt: null, contactAt: now - 7 * 24 * H + 1 }), { kind: 'late', since: pk('07:00') })
  assert.equal(late({ lastSeenAt: null, contactAt: now - 7 * 24 * H }), null)
  assert.equal(late({ lastSeenAt: now - 8 * 24 * H, contactAt: now - 8 * 24 * H }), null, 'not in use any more')
  assert.equal(late({ lastSeenAt: null, contactAt: null }), null, 'never in use')
})

const setup = (o: object = {}) => JSON.stringify({ location: 'always', activity: true, battery: true, notifications: true, autostart: null, agreed: true, ...o })
const states = (o: object, autoStart = true) => Object.fromEntries((setupItems(setup(o), autoStart) ?? []).map((i: { key: string; state: string }) => [i.key, i.state]))

test('the checklist says what the phone reported', () => {
  assert.deepEqual(states({}), { location: 'ok', notifications: 'ok', battery: 'ok', automatic: 'ok' })
  assert.deepEqual(states({ location: 'using', notifications: false, battery: false, autostart: false, agreed: null }),
    { location: 'missing', notifications: 'missing', battery: 'missing', automatic: 'missing', autostart: 'missing' })
  assert.equal(states({ autostart: true }).autostart, 'said', 'the phone does not let us check it')
  assert.equal(states({ agreed: false }).automatic, 'no', 'the rider may say no')
  assert.equal(states({ activity: false }).automatic, 'missing')
  assert.equal('automatic' in states({ agreed: null }, false), false, 'the owner did not ask for it')
})

test('a report that is not one is left out', () => {
  for (const bad of [null, '', 'x', 'null', '[]', '{}', '{"location":5}']) assert.equal(setupItems(bad, true), null, String(bad))
})

test('missing settings are told last, with their number', () => {
  const missing = { setup: setup({ battery: false, agreed: null }) }
  assert.deepEqual(warned(missing), { kind: 'setup', missing: 2 })
  assert.deepEqual(warned(missing, now, false), { kind: 'setup', missing: 1 })
  assert.equal(warned({ setup: setup({ agreed: false }) }), null, 'no is an answer')
  assert.deepEqual(warned({ ...off, ...missing }), { kind: 'off', since: pk('09:13') })
  assert.deepEqual(warned({ ...home, ...missing }), { kind: 'late', since: pk('07:00') })
  assert.deepEqual(warned({ ...home, ...missing }, pk('06:00')), { kind: 'setup', missing: 2 })
})
