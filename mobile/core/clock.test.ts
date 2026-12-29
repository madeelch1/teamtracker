import { test } from 'node:test'
import assert from 'node:assert/strict'
import { counterAt, knowSwitchOn, type Boot, hoursText, minuteOfDay, timeOnDuty, hourMinute, phoneTime } from './clock.ts'

test('time on duty', () => {
  assert.equal(timeOnDuty(0), '0:00')
  assert.equal(timeOnDuty(107 * 60_000), '1:47')
  assert.equal(timeOnDuty(-5), '0:00')
})

test('time of day, in the phone\'s own zone', () => {
  const at = (h: number, m: number) => hourMinute(new Date(2026, 11, 20, h, m).getTime())
  assert.deepEqual([at(8, 5), at(0, 0), at(12, 30), at(23, 59)], ['8:05 AM', '12:00 AM', '12:30 PM', '11:59 PM'])
})

test('duty hours in words', () => {
  assert.deepEqual([0, 420, 720, 1320, 1439].map(minuteOfDay), ['12 AM', '7 AM', '12 PM', '10 PM', '11:59 PM'])
  assert.equal(hoursText({ dutyFrom: 420, dutyTo: 1320 }), '7 AM and 10 PM')
})

test('the counter of a moment is the counter now less the time since, or nothing before the phone was switched on', () => {
  const now = { awakeMs: 100_000, boot: 4 }
  assert.deepEqual(counterAt(now, 1_000_000, 1_000_000), { awakeMs: 100_000, boot: 4 })
  assert.deepEqual(counterAt(now, 1_000_000, 970_000), { awakeMs: 70_000, boot: 4 })
  assert.equal(counterAt(now, 1_000_000, 899_999), null, 'the phone was restarted since')
  assert.equal(counterAt(now, 1_000_000, 1_000_001), null, 'the clock was set back since')
  assert.equal(counterAt(null, 1_000_000, 1_000_000), null)
  assert.equal(counterAt({ awakeMs: 5, boot: null }, 1, 1), null)
})

/** A phone switched on at `on` by the server's clock, whose request takes `slowMs` there and back. */
async function measured(slowMs: number, known: Boot[] = [], reply: 'time' | 'none' | 'fails' = 'time') {
  const on = 1_000_000_000
  let awake = 50 * 3_600_000
  const saved: Boot[] = []
  let asked = 0
  const done = knowSwitchOn(() => ({ awakeMs: awake, boot: 4 }), known, async () => {
    asked++
    if (reply === 'fails') throw new Error('no internet')
    awake += slowMs
    return reply === 'none' ? null : on + awake - slowMs / 2
  }, async (b) => void saved.push(b))
  const failed = await done.then(() => false, () => true)
  return { failed, asked, saved, error: saved[0] && saved[0].bootedBy - on }
}
test('the phone measures when it was switched on by the server’s clock, once', async () => {
  const first = await measured(4000)
  assert.deepEqual([first.failed, first.error, first.saved[0].boot], [false, 0, 4])
  const again = await measured(4000, [{ boot: 4, bootedBy: 1, measuredAt: 45 * 3_600_000 }])
  assert.equal(again.asked, 0)
})
test('it measures again after a restart, and after 12 hours because counters drift', async () => {
  assert.equal((await measured(100, [{ boot: 3, bootedBy: 1, measuredAt: 49 * 3_600_000 }])).saved.length, 1)
  assert.equal((await measured(100, [{ boot: 4, bootedBy: 1, measuredAt: 37 * 3_600_000 }])).saved.length, 1)
})
test('an answer that took too long is not trusted, so nothing is sent with it', async () => {
  const r = await measured(21_000)
  assert.deepEqual([r.failed, r.saved.length], [true, 0])
  const old = await measured(21_000, [{ boot: 4, bootedBy: 1, measuredAt: 0 }])
  assert.deepEqual([old.failed, old.saved.length], [false, 0], 'the older one is still good')
})
test('no internet waits, and a server that tells no time does not stop the upload', async () => {
  assert.equal((await measured(100, [], 'fails')).failed, true)
  assert.equal((await measured(100, [{ boot: 4, bootedBy: 1, measuredAt: 0 }], 'fails')).failed, false, 'an older one is still good')
  assert.deepEqual([(await measured(100, [], 'none')).failed, (await measured(100, [], 'none')).saved.length], [false, 0])
})
test('a phone without a counter asks nothing', async () => {
  for (const c of [null, { awakeMs: 5, boot: null }]) await knowSwitchOn(() => c, [], async () => assert.fail(), async () => assert.fail())
})

test('when a position was made, by the clock of the phone', () => {
  const now = 1_766_200_000_000
  assert.equal(phoneTime({ awakeMs: 100_000, boot: 3 }, now, { awakeMs: 70_000, boot: 3 }), now - 30_000)
  assert.equal(phoneTime({ awakeMs: 100_000, boot: 3 }, now, { awakeMs: 70_000, boot: 2 }), null, 'from before a restart')
  assert.equal(phoneTime({ awakeMs: 100_000, boot: null }, now, { awakeMs: 70_000, boot: null }), null)
  assert.equal(phoneTime({ awakeMs: 100_000, boot: 3 }, now, { awakeMs: 170_000, boot: 3 }), null, 'still to come')
  assert.equal(phoneTime(null, now, null), null)
})
