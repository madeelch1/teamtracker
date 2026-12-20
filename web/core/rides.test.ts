import { test } from 'node:test'
import assert from 'node:assert/strict'
import { duties, thin } from './rides.ts'

const s = (id: string, startedAt: number, endedAt: number | null, kind: 'work' | 'break' = 'work') => ({ id, startedAt, endedAt, kind })

test('work and breaks that touch are one ride', () => {
  const d = duties([s('c', 80, 120), s('a', 0, 50), s('b', 50, 80, 'break'), s('d', 200, null)])
  assert.deepEqual(d.map((x) => x.map((y) => y.id)), [['a', 'b', 'c'], ['d']])
})

test('no shifts, no rides', () => assert.deepEqual(duties([]), []))

test('a long line is thinned but keeps its ends', () => {
  const line = Array.from({ length: 1000 }, (_, i): [number, number] => [i, 0])
  const t = thin(line, 100)
  assert.ok(t.length <= 100)
  assert.deepEqual([t[0], t.at(-1)], [[0, 0], [999, 0]])
  assert.equal(thin(line.slice(0, 50), 100).length, 50)
})
