import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { googleVerifier } from './google.ts'

const NOW = Date.parse('2026-12-20T10:00:00Z')
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const other = generateKeyPairSync('rsa', { modulusLength: 2048 })
const keys = async () => [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }]
const verify = googleVerifier('my-client', keys, () => NOW)

const good = {
  iss: 'https://accounts.google.com', aud: 'my-client', sub: '1234', email: 'a@example.com', email_verified: true,
  name: 'Adeel Khan', exp: NOW / 1000 + 600, iat: NOW / 1000,
}
const part = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
function token(claims: object, { header = { alg: 'RS256', kid: 'k1' } as object, key = privateKey } = {}) {
  const body = `${part(header)}.${part(claims)}`
  return `${body}.${sign('sha256', Buffer.from(body), key).toString('base64url')}`
}

test('a real Google token gives the person', async () => {
  assert.deepEqual(await verify(token(good)), { sub: '1234', email: 'a@example.com', name: 'Adeel Khan' })
})

test('tokens for another site, expired, unverified or from elsewhere are refused', async () => {
  for (const change of [
    { aud: 'another-client' }, { exp: NOW / 1000 - 1 }, { iss: 'https://evil.example' }, { email_verified: false }, { sub: undefined }, { exp: undefined },
  ]) assert.equal(await verify(token({ ...good, ...change })), null, JSON.stringify(change))
})

test('wrong signature, changed content and unsigned tokens are refused', async () => {
  assert.equal(await verify(token(good, { key: other.privateKey })), null)
  const [h, , s] = token(good).split('.')
  assert.equal(await verify(`${h}.${part({ ...good, sub: '9999' })}.${s}`), null)
  assert.equal(await verify(`${part({ alg: 'none' })}.${part(good)}.`), null)
  assert.equal(await verify(token(good, { header: { alg: 'HS256', kid: 'k1' } })), null)
  assert.equal(await verify(token(good, { header: { alg: 'RS256', kid: 'unknown' } })), null)
  for (const bad of ['', 'a.b', 'a.b.c', undefined, 5]) assert.equal(await verify(bad), null)
})

test('without a client ID nobody can sign in', async () => {
  assert.equal(await googleVerifier('', keys, () => NOW)(token({ ...good, aud: '' })), null)
})
