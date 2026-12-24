import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gzipSync } from 'node:zlib'
import { readBody } from './body.ts'

const text = JSON.stringify({ points: [{ lat: 24.86 }] })

test('a body is read whether the phone packed it or not', () => {
  assert.deepEqual(readBody(Buffer.from(text)), JSON.parse(text))
  assert.deepEqual(readBody(gzipSync(text)), JSON.parse(text))
})

test('nonsense, broken packing and a bomb give null', () => {
  assert.equal(readBody(Buffer.from('nope')), null)
  assert.equal(readBody(Buffer.alloc(0)), null)
  assert.equal(readBody(gzipSync(text).subarray(0, 15)), null)
  assert.equal(readBody(gzipSync(JSON.stringify('x'.repeat(6_000_000)))), null)
})
