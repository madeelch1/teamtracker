// Made-up riders for working on the website without a database. Never used in production.
import { randomUUID } from 'node:crypto'
import { createApi, type Api } from '../core/api.ts'
import { memoryStore } from '../core/memoryStore.ts'

const MIN = 60_000
type Leg = { to: [number, number]; minutes: number } | { wait: number } | { rest: number } | { silent: number; to: [number, number] }

export async function previewApi(): Promise<Api> {
  const api = createApi({
    store: memoryStore({ id: 1, name: 'Karachi Riders', code: 'K7MPQ4' }), now: Date.now, key: 'preview-only-not-a-secret',
    verifyGoogle: async (c) => (c === 'preview' ? { sub: 'preview', email: 'you@example.com', name: 'Adeel Preview' } : null),
  })
  const session = (await api.signIn('preview')).body.session
  await api.renameTeam(session, 'City Riders')
  await api.setPublic(session, true)

  async function rider(name: string, start: number, from: [number, number], legs: Leg[], ended: boolean) {
    const { riderCode, teamCode } = (await api.addRider(session, name)).body
    const { token } = (await api.join({ teamCode, riderCode }, name)).body
    const shiftId = randomUUID()
    const points: object[] = []
    const shifts: { id: string; kind: string; startedAt: number; endedAt: number | null }[] = [{ id: shiftId, kind: 'work', startedAt: start, endedAt: null }]
    const turn = (kind: string) => {
      shifts[shifts.length - 1].endedAt = t
      shifts.push({ id: randomUUID(), kind, startedAt: t, endedAt: null })
    }
    let [lng, lat] = from
    let t = start
    const add = (x: number, y: number) =>
      points.push({ id: randomUUID(), shiftId, lng: x, lat: y, accuracy: 8, speed: null, recordedAt: t })
    for (const leg of legs) {
      if ('rest' in leg) {
        turn('break')
        t += leg.rest * MIN
        if (leg !== legs[legs.length - 1]) turn('work')
        continue
      }
      if ('silent' in leg) {
        t += leg.silent * MIN
        ;[lng, lat] = leg.to
        add(lng, lat)
        continue
      }
      const minutes = 'wait' in leg ? leg.wait : leg.minutes
      const to: [number, number] = 'wait' in leg ? [lng, lat] : leg.to
      for (let i = 1; i <= minutes * 4; i++) {
        t += 15_000
        const f = i / (minutes * 4)
        add(lng + (to[0] - lng) * f + Math.random() * 0.00005, lat + (to[1] - lat) * f + Math.random() * 0.00005)
      }
      ;[lng, lat] = to
    }
    if (ended) shifts[shifts.length - 1].endedAt = t
    for (let i = 0; i < points.length; i += 400)
      await api.sync(token, { shifts, points: points.slice(i, i + 400) })
    return token as string
  }

  const now = Date.now()
  const falcon = await rider('Falcon', now - 255 * MIN, [67.0099, 24.8615], [
    { to: [67.0282, 24.8607], minutes: 12 }, { wait: 22 }, { to: [67.0305, 24.8138], minutes: 26 }, { wait: 45 },
    { to: [67.0644, 24.8326], minutes: 18 }, { silent: 9, to: [67.0797, 24.8607] }, { rest: 20 }, { to: [67.0971, 24.9204], minutes: 25 },
    { wait: 30 }, { to: [67.0365, 24.9425], minutes: 28 },
  ], true)
  const markhor = await rider('Markhor', now - 40 * MIN, [67.1308, 24.8303], [{ to: [67.0797, 24.8607], minutes: 30 }, { to: [67.0644, 24.8726], minutes: 10 }], false)
  await rider('Chinar', now - 76 * MIN, [67.0822, 24.9056], [{ to: [67.0297, 24.9008], minutes: 45 }], false)
  await rider('Eagle', now - 50 * MIN, [-73.9857, 40.7484], [{ to: [-73.9680, 40.7851], minutes: 20 }, { wait: 12 }, { to: [-73.9442, 40.6782], minutes: 18 }], false)
  await rider('Shaheen', now - 72 * MIN, [67.0644, 24.8326], [{ to: [67.0305, 24.8138], minutes: 60 }, { rest: 12 }], false)
  await rider('Ravi', now - 30 * 60 * MIN, [67.0282, 24.8607], [{ to: [67.0305, 24.8138], minutes: 25 }], true)
  // Earlier days, for the summary
  for (let back = 1; back <= 19; back++) {
    if (back % 7 === 5) continue
    for (const [token, hours] of [[falcon, 5 + (back % 4)], [markhor, 3 + (back % 5)]] as const) {
      const id = randomUUID()
      const startedAt = now - back * 24 * 60 * MIN - 8 * 60 * MIN
      const points = Array.from({ length: 240 }, (_, i) => ({
        id: randomUUID(), shiftId: id, lng: 67.01 + Math.min(i, 160) * 0.001, lat: 24.86, accuracy: 8, speed: null, recordedAt: startedAt + i * 30_000,
      }))
      await api.sync(token, { shifts: [{ id, kind: 'work', startedAt, endedAt: startedAt + hours * 60 * MIN }], points })
    }
  }
  await api.addRider(session, 'Tango')
  const { teamId } = (await api.teamView(session)).body
  await api.addTeam(session, 'Lahore Riders')
  await api.openTeam(session, teamId)
  return api
}
