import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { WEB_VERSION } from './webVersion.ts'

test('the footer shows the same version as the newest entry of the list of website versions', () => {
  assert.match(WEB_VERSION, /^\d+\.\d+\.\d+$/)
  const list = readFileSync(new URL('../../docs/WEBSITE-VERSIONS.md', import.meta.url), 'utf8')
  assert.equal(/^## (\S+)/m.exec(list)?.[1], WEB_VERSION)
})
