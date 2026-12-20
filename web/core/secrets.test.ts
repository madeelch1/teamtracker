import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newRiderCode, newTeamCode, newToken, cleanCode, hashSecret, safeEqual, signSession, readSession, seal, unseal } from './secrets.ts'

const NOW = 1_800_000_000_000
const KEY = 'test-session-secret-that-is-long-enough'

test('rider codes are 6 digits and vary', () => {
  const codes = Array.from({ length: 200 }, newRiderCode)
  for (const c of codes) assert.match(c, /^\d{6}$/)
  assert.ok(new Set(codes).size > 190)
})

test('team codes avoid letters and digits that look alike', () => {
  for (let i = 0; i < 200; i++) assert.match(newTeamCode(), /^[A-HJ-NP-Z2-9]{6}$/)
})

test('codes are accepted with spaces, dashes and small letters', () => {
  assert.equal(cleanCode(' ab-c d2 3 '), 'ABCD23')
})

test('tokens are long and unique', () => {
  assert.ok(newToken().length >= 43)
  assert.notEqual(newToken(), newToken())
})

test('hashing is repeatable, keyed and hides the value', () => {
  assert.equal(hashSecret('123456', KEY), hashSecret('123456', KEY))
  assert.notEqual(hashSecret('123456', KEY), hashSecret('123456', 'another-key'))
  assert.ok(!hashSecret('123456', KEY).includes('123456'))
})

test('safeEqual compares text of any length', () => {
  assert.equal(safeEqual('abc', 'abc'), true)
  assert.equal(safeEqual('abc', 'abcd'), false)
  assert.equal(safeEqual('', 'a'), false)
})

test('a session names its owner until it expires', () => {
  const s = signSession('owner-1', NOW + 1000, KEY)
  assert.equal(readSession(s, KEY, NOW), 'owner-1')
  assert.equal(readSession(s, KEY, NOW + 1001), null)
})

test('changed, foreign or empty sessions are refused', () => {
  const s = signSession('owner-1', NOW + 1000, KEY)
  assert.equal(readSession(s.replace('owner-1', 'owner-2'), KEY, NOW), null)
  assert.equal(readSession(s.replace(String(NOW + 1000), String(NOW + 9999)), KEY, NOW), null)
  assert.equal(readSession(s, 'another-key', NOW), null)
  for (const bad of ['', 'x', '..', undefined]) assert.equal(readSession(bad, KEY, NOW), null)
})

test('a sealed code can be read back only with the same key', () => {
  const sealed = seal('482913', KEY)
  assert.ok(!sealed.includes('482913'))
  assert.notEqual(sealed, seal('482913', KEY))
  assert.equal(unseal(sealed, KEY), '482913')
  assert.equal(unseal(sealed, 'another-key'), null)
  assert.equal(unseal('rubbish', KEY), null)
})
