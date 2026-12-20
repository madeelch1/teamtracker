import { test } from 'node:test'
import assert from 'node:assert/strict'
import { timeline } from './timeline.ts'
import { buildJourney, type Segment } from './journey.ts'

const seg = (type: Segment['type'], start: number, end: number): Segment => ({ type, start, end, distanceM: 0 })
const kinds = (t: { kind: string }[]) => t.map((x) => x.kind)

test('a finished day starts and ends with duty', () => {
  const t = timeline([{ startedAt: 0, endedAt: 100 }], [seg('trip', 0, 40), seg('stop', 40, 100)])
  assert.deepEqual(kinds(t), ['start', 'trip', 'stop', 'end'])
  assert.equal(t[3].at, 100)
})

test('a shift in progress ends with the last update', () => {
  const t = timeline([{ startedAt: 0, endedAt: null }], [seg('trip', 0, 40)])
  assert.deepEqual(kinds(t), ['start', 'trip', 'latest'])
  assert.equal(t[2].at, 40)
})

test('two shifts in one day keep their own parts', () => {
  const t = timeline(
    [{ startedAt: 0, endedAt: 50 }, { startedAt: 80, endedAt: 120 }],
    [seg('trip', 0, 50), seg('trip', 80, 120)],
  )
  assert.deepEqual(kinds(t), ['start', 'trip', 'end', 'start', 'trip', 'end'])
})

test('duty with no points yet shows only the start', () => {
  assert.deepEqual(kinds(timeline([{ startedAt: 0, endedAt: null }], [])), ['start'])
})

test('the map gets a dashed line across missing data, but not across time off duty', () => {
  const p = (id: string, min: number, lat: number) => ({ id, lat, lng: 67, accuracy: 5, recordedAt: min * 60_000 })
  const points = [p('a', 0, 24.8), p('b', 1, 24.81), p('c', 10, 24.82), p('d', 11, 24.83), p('e', 60, 24.9), p('f', 61, 24.91)]
  const j = buildJourney(points, [{ startedAt: 0, endedAt: 11 * 60_000 }, { startedAt: 60 * 60_000, endedAt: 61 * 60_000 }])
  assert.deepEqual(j.gaps, [[[67, 24.81], [67, 24.82]]])
})

test('a break is inside one duty, not an end and a new start', () => {
  const t = timeline(
    [{ startedAt: 0, endedAt: 50 }, { startedAt: 50, endedAt: 80, kind: 'break' }, { startedAt: 80, endedAt: null }],
    [seg('trip', 0, 50), seg('break', 50, 80), seg('trip', 80, 120)],
  )
  assert.deepEqual(kinds(t), ['start', 'trip', 'break', 'resume', 'trip', 'latest'])
})

test('a break still going on is the last entry', () => {
  const t = timeline([{ startedAt: 0, endedAt: 50 }, { startedAt: 50, endedAt: null, kind: 'break' }], [seg('trip', 0, 50), seg('break', 50, 90)])
  assert.deepEqual(kinds(t), ['start', 'trip', 'break'])
})
