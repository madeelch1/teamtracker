import { test } from 'node:test'
import assert from 'node:assert/strict'
import { missingSteps, newsOf, setupReport, type PhoneSetup, type SelfStart } from './setup.ts'

const ready: PhoneSetup = { location: 'always', activity: true, battery: true, notifications: true, autostart: null }
const agreed: SelfStart = { ownerWants: true, agreed: true }
const missing = (phone: Partial<PhoneSetup>, self: Partial<SelfStart> = {}) => missingSteps({ ...ready, ...phone }, { ...agreed, ...self })

test('a phone that is ready has nothing to do', () => {
  assert.deepEqual(missing({}), [])
  assert.deepEqual(missing({ autostart: true }), [], 'the rider said that Autostart is on')
})

test('every setting that is missing is one step, always in the same order', () => {
  assert.deepEqual(missing({ location: 'using' }), ['location'])
  assert.deepEqual(missing({ location: 'none' }), ['location'])
  assert.deepEqual(missing({ battery: false }), ['battery'])
  assert.deepEqual(missing({ autostart: false }), ['autostart'])
  assert.deepEqual(missing({ notifications: false }), ['notifications'])
  assert.deepEqual(missing({ location: 'none', activity: false, battery: false, notifications: false, autostart: false }, { agreed: null }),
    ['notifications', 'location', 'automatic', 'battery', 'autostart'])
})

test('automatic start is asked only when the owner wants it and the rider has not answered', () => {
  assert.deepEqual(missing({}, { agreed: null }), ['automatic'])
  assert.deepEqual(missing({ activity: false }, { agreed: null, ownerWants: false }), [])
  assert.deepEqual(missing({ activity: false }, { agreed: false }), [], 'no is an answer too')
  assert.deepEqual(missing({ activity: false }), ['automatic'], 'agreed, but Android does not allow it')
})

test('the owner hears of the settings, never of a place', () => {
  assert.deepEqual(setupReport({ ...ready, autostart: false }, { ownerWants: true, agreed: null }),
    { location: 'always', activity: true, battery: true, notifications: true, autostart: false, agreed: null })
})

test('the settings are told once, and again when one changes', () => {
  const first = newsOf(null, { battery: false })
  assert.equal(typeof first, 'string')
  assert.equal(newsOf(first, { battery: false }), null)
  assert.notEqual(newsOf(first, { battery: true }), null)
})
