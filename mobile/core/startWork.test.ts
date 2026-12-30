import { test } from 'node:test'
import assert from 'node:assert/strict'
import { startWork, type Problem } from './startWork.ts'

function phone(on: boolean, problem: Problem | null = null) {
  const did: string[] = []
  return {
    did, allowed: async () => problem,
    begin: async () => void did.push('begin'),
    locationIsOn: async () => on,
    askForLocation: async () => void did.push('ask'),
  }
}

test('duty starts with location off, and only then the rider is asked to turn it on', async () => {
  const p = phone(false)
  assert.equal(await startWork(p), null)
  assert.deepEqual(p.did, ['begin', 'ask'])
})

test('with location on nothing is asked', async () => {
  const p = phone(true)
  assert.equal(await startWork(p), null)
  assert.deepEqual(p.did, ['begin'])
})

test('duty counts at once, while the question is still open', async () => {
  const p = { ...phone(false), askForLocation: () => new Promise<void>(() => {}) }
  const done = await Promise.race([startWork(p), new Promise((r) => setTimeout(() => r('waits'), 50))])
  assert.equal(done, null)
  assert.deepEqual(p.did, ['begin'])
})

test('a question that cannot be shown does not stop the duty', async () => {
  const p = { ...phone(false), askForLocation: () => Promise.reject(new Error('no screen')) }
  assert.equal(await startWork(p), null)
  assert.deepEqual(p.did, ['begin'])
})

test('without the permission nothing starts', async () => {
  for (const problem of ['permission', 'precise'] as const) {
    const p = phone(true, problem)
    assert.equal(await startWork(p), problem)
    assert.deepEqual(p.did, [])
  }
})
