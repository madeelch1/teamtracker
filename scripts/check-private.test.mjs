import { test } from 'node:test'
import assert from 'node:assert/strict'
import { problems } from './check-private.mjs'

// Built from parts, so this file does not trip the check itself.
const at = (name, host) => `${name}@${host}`
const team = new Set([at('lead', 'team.pk')])

test('team and example addresses are fine', () =>
  assert.deepEqual(problems(`${at('lead', 'team.pk')} ${at('Lead', 'Team.pk')} ${at('you', 'example.com')}`, team), []))
test('any other address is reported, without repeating it', () => {
  const found = problems(`${at('rider', 'gmail.com')} and ${at('owner', 'mail.co.uk')}`, team)
  assert.deepEqual(found, ['2 email addresses outside the team'])
})
test('keys and database passwords are reported', () => {
  assert.equal(problems(['-----BEGIN', 'PRIVATE KEY-----'].join(' '), team).length, 1)
  assert.equal(problems('ghp' + '_' + 'a'.repeat(36), team).length, 1)
  assert.ok(problems('mysql' + '://user:secret123' + '@db.host.com/x', team).includes('a database address with a password'))
})
test('a local test database is fine', () => assert.deepEqual(problems('mysql://root@127.0.0.1:4000/', team), []))
test('code with an @ in it is not an address', () => assert.deepEqual(problems('@types/node @vercel/analytics actions/checkout@v4', team), []))
test('a placeholder in a guide is not a password', () => {
  for (const p of ['PASSWORD', '<password>', '$password', '${password}'])
    assert.deepEqual(problems('mysql' + `://USER:${p}@HOST:4000/x`, team), [], p)
})
test('every kind of GitHub token and a Google key are reported', () => {
  for (const kind of ['ghp', 'gho', 'ghs']) assert.equal(problems(kind + '_' + 'a'.repeat(36), team).length, 1, kind)
  assert.equal(problems('AI' + 'za' + 'b'.repeat(35), team).length, 1)
})
test('a password for a database on this computer is fine', () => assert.deepEqual(problems('mysql' + '://root:secret123' + '@127.0.0.1:4000/', team), []))
