import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hidePrivateParts } from './analytics.ts'

test('a share link is counted without its secret', () => {
  assert.equal(hidePrivateParts('https://teamtracker-eosin.vercel.app/share/Xy9_secret-token'), 'https://teamtracker-eosin.vercel.app/share/link')
})

test('the part after ? and # is never counted', () => {
  assert.equal(hidePrivateParts('https://teamtracker-eosin.vercel.app/demo?ride=abc#map'), 'https://teamtracker-eosin.vercel.app/demo')
})

test('other pages are counted as they are', () => {
  assert.equal(hidePrivateParts('https://teamtracker-eosin.vercel.app/riders'), 'https://teamtracker-eosin.vercel.app/riders')
  assert.equal(hidePrivateParts('https://teamtracker-eosin.vercel.app/'), 'https://teamtracker-eosin.vercel.app/')
})
