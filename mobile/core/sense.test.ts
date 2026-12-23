import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isOlder, senseFor, weakGps } from './sense.ts'

const T = 1_766_200_000_000
const reading = { cadence: 1.8, shake: 2.4, charging: false, satellites: 14, awakeMs: 500_000, boot: 7 }

test('positions that arrive together each get the counter of their own moment', () => {
  assert.deepEqual([T, T + 5000, T + 10_000].map((at) => senseFor(reading, at, T + 10_000, T + 10_800)?.awakeMs), [490_000, 495_000, 500_000])
})

test('only the newest positions get what the phone feels now', () => {
  assert.deepEqual(senseFor(reading, T, T, T + 900), reading)
  assert.deepEqual(senseFor(reading, T - 30_000, T, T), { cadence: null, shake: null, charging: null, satellites: null, awakeMs: 470_000, boot: 7 })
})

test('a position handled late, after Android froze the app, says nothing about now', () => {
  assert.equal(senseFor(reading, T, T, T + 600_000), null)
  assert.equal(senseFor(reading, T, T, T + 10_001), null)
  assert.notEqual(senseFor(reading, T, T, T + 10_000), null)
  assert.equal(senseFor(reading, T, T, T - 10_001), null, 'the two clocks disagree')
})

test('a phone without the sensors still records', () => {
  assert.equal(senseFor(null, T, T, T), null)
})

test('a newer version is noticed, an equal, older or odd one is not', () => {
  for (const [mine, latest, older] of [['1.2.1', '1.2.2', true], ['1.2.1', '1.10.0', true], ['1.2.1', '2.0.0', true], ['1.2.1', '1.2.1', false], ['1.2.2', '1.2.1', false], ['1.10.0', '1.9.9', false],
    ['1.2.1', undefined, false], ['1.2.1', '', false], ['1.2.1', 'new', false], ['', '1.2.1', false]] as const)
    assert.equal(isOlder(mine, latest), older, `${mine} and ${latest}`)
})

test('weak GPS is said after 2 minutes on duty without a good position, not at once', () => {
  const MIN = 60_000
  assert.equal(weakGps({ since: T, goodAt: null }, T + 2 * MIN - 1), false)
  assert.equal(weakGps({ since: T, goodAt: null }, T + 2 * MIN), true)
  assert.equal(weakGps({ since: T, goodAt: T + 5 * MIN }, T + 6 * MIN), false)
  assert.equal(weakGps({ since: T, goodAt: T + 5 * MIN }, T + 7 * MIN), true)
  assert.equal(weakGps({ since: T + 10 * MIN, goodAt: T }, T + 11 * MIN), false, 'just back from a break')
  assert.equal(weakGps({ since: null, goodAt: null }, T), false)
})

test('what the phone feels belongs to the last 5 seconds', () => {
  assert.equal(senseFor(reading, T - 4999, T, T)?.cadence, 1.8)
  assert.equal(senseFor(reading, T - 5000, T, T)?.cadence, null)
})

test('half a version number is not a version', () => assert.equal(isOlder('1.2.1', '2.0'), false))
