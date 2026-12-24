import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isOlder, weakGps } from './sense.ts'

const T = 1_766_200_000_000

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

test('half a version number is not a version', () => assert.equal(isOlder('1.2.1', '2.0'), false))
