import { test } from 'node:test'
import assert from 'node:assert/strict'
import { duties } from './rides.ts'

const s = (id: string, startedAt: number, endedAt: number | null, kind: 'work' | 'break' = 'work') => ({ id, startedAt, endedAt, kind })

test('work and breaks that touch are one ride', () => {
  const d = duties([s('c', 80, 120), s('a', 0, 50), s('b', 50, 80, 'break'), s('d', 200, null)])
  assert.deepEqual(d.map((x) => x.map((y) => y.id)), [['a', 'b', 'c'], ['d']])
})

test('no shifts, no rides', () => assert.deepEqual(duties([]), []))
