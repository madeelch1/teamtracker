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

test('the fullest batch a phone may send fits, and so does anything up to 5 MB', () => {
  const sense = { cadence: 1.123456789012345, shake: 12.123456789012345, charging: false, satellites: 24, awakeMs: 123456789, boot: 1234 }
  const id = '00000000-0000-4000-8000-000000000001'
  const batch = {
    points: Array(500).fill({ id, shiftId: id, lat: 24.123456789012345, lng: 67.123456789012345, accuracy: 12.123456789012345, speed: 12.123456789012345, recordedAt: 1766200000000, sense }),
    shifts: Array(100).fill({ id, kind: 'work', startedAt: 1766200000000, endedAt: 1766200000000 }), logs: Array(100).fill({ id, at: 1766200000000, kind: 'start', detail: 'x'.repeat(498) }),
  }
  assert.deepEqual(readBody(gzipSync(JSON.stringify(batch))), batch)
  assert.equal((readBody(gzipSync(JSON.stringify('x'.repeat(4_999_998)))) as string).length, 4_999_998)
  assert.equal(readBody(gzipSync(JSON.stringify('x'.repeat(4_999_999)))), null)
})
