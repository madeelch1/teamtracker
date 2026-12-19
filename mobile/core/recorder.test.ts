import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shouldRecord, type Fix } from './recorder.ts'

const M = 1 / 111_195
const fix = (seconds: number, north = 0, accuracy: number | null = 10): Fix => ({
  lat: 31.5 + north * M, lng: 74.3, accuracy, speed: null, recordedAt: 1_000_000 + seconds * 1000,
})

test('the first fix is recorded', () => assert.equal(shouldRecord(null, fix(0)), true))
test('movement is recorded', () => assert.equal(shouldRecord(fix(0), fix(15, 60)), true))
test('standing still is not recorded every time', () => assert.equal(shouldRecord(fix(0), fix(15, 3)), false))
test('standing still is recorded once a minute, so the dashboard keeps its signal', () =>
  assert.equal(shouldRecord(fix(0), fix(60, 3)), true))
test('very poor fixes are skipped', () => assert.equal(shouldRecord(fix(0), fix(60, 500, 300)), false))
test('repeated or older fixes are skipped', () => {
  assert.equal(shouldRecord(fix(60), fix(60, 100)), false)
  assert.equal(shouldRecord(fix(60), fix(30, 100)), false)
})
