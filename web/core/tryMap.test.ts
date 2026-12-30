import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tryMap } from './tryMap.ts'

test('a browser that cannot draw the map does not take the page down', () => {
  assert.equal(tryMap(() => { throw new Error('WebGL2 is required to display this map') }), null)
  const map = {}
  assert.equal(tryMap(() => map), map)
})
