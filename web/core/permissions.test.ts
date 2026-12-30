import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ASKED, QUIET } from './permissions.ts'

const read = (file: string) => readFileSync(new URL(`../../mobile/${file}`, import.meta.url), 'utf8')
const short = (p: string) => p.split('.').at(-1)!

test('the page explains exactly the permissions the app has', () => {
  const module = [...read('modules/ride-sense/android/src/main/AndroidManifest.xml').matchAll(/<uses-permission android:name="([^"]+)"/g)].map((m) => short(m[1]))
  const config = [.../^\s*permissions: \[([^\]]*)\]/m.exec(read('app.config.js'))![1].matchAll(/'([^']+)'/g)].map((m) => short(m[1]))
  assert.ok(module.length > 5 && config.length > 0)
  const app = new Set([...module, ...config, 'INTERNET', 'USE_BIOMETRIC', 'USE_FINGERPRINT']) // from React Native and expo-secure-store, seen in the finished APK
  assert.deepEqual([...ASKED, ...QUIET].flatMap((p) => p.android).sort(), [...app].sort())
})

test('each one says why it is needed, and what to tap when Android asks', () => {
  assert.ok(ASKED.length > 0 && QUIET.length > 0)
  for (const p of ASKED) assert.ok(p.name && p.tap && p.why.length > 20, p.name)
  for (const p of QUIET) assert.ok(p.why.length > 10)
})
