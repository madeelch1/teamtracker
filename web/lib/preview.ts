// Made-up riders for working on the website without a database. Never used in production.
import { randomUUID } from 'node:crypto'
import { createApi, type Api } from '../core/api.ts'
import { distanceMetres } from '../core/journey.ts'
import { memoryStore } from '../core/memoryStore.ts'
import { ROADS } from './previewRoutes.ts'

const MIN = 60_000
type Place = [lng: number, lat: number]
type Leg = { road: string; minutes: number } | { wait: number } | { rest: number } | { silent: number; road: string }

/** Reads an encoded polyline. */
function decode(text: string): Place[] {
  const out: Place[] = []
  let [i, lat, lng] = [0, 0, 0]
  const next = () => {
    let [value, shift, part] = [0, 0, 0]
    do {
      part = text.charCodeAt(i++) - 63
      value |= (part & 31) << shift
      shift += 5
    } while (part >= 32)
    return value & 1 ? ~(value >> 1) : value >> 1
  }
  while (i < text.length) {
    lat += next()
    lng += next()
    out.push([lng / 1e5, lat / 1e5])
  }
  return out
}

/** The place after a share of the way, from 0 to 1. */
function along(path: Place[]): (share: number) => Place {
  const far = [0]
  for (let i = 1; i < path.length; i++)
    far.push(far[i - 1] + distanceMetres({ lng: path[i - 1][0], lat: path[i - 1][1] }, { lng: path[i][0], lat: path[i][1] }))
  return (share) => {
    const goal = share * far[far.length - 1]
    const i = Math.max(1, far.findIndex((d) => d >= goal))
    const f = far[i] === far[i - 1] ? 0 : (goal - far[i - 1]) / (far[i] - far[i - 1])
    return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * f, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * f]
  }
}
/** A few metres, as a phone's GPS is never exact. */
const drift = () => (Math.random() - 0.5) * 0.00005

export async function previewApi(): Promise<Api> {
  const api = createApi({
    store: memoryStore({ id: 1, name: 'Karachi Riders', code: 'K7MPQ4' }), now: Date.now, key: 'preview-only-not-a-secret', testers: ['you@example.com'],
    verifyGoogle: async (c) => (c === 'preview' ? { sub: 'preview', email: 'you@example.com', name: 'Adeel Preview' } : null),
  })
  const session = (await api.signIn('preview')).body.session
  await api.renameTeam(session, 'City Riders')
  await api.setPublic(session, true)

  async function rider(name: string, start: number, legs: Leg[], ended: boolean) {
    const { riderCode, teamCode } = (await api.addRider(session, name)).body
    const { token } = (await api.join({ teamCode, riderCode }, name)).body
    const shiftId = randomUUID()
    const points: object[] = []
    const shifts: { id: string; kind: string; startedAt: number; endedAt: number | null }[] = [{ id: shiftId, kind: 'work', startedAt: start, endedAt: null }]
    const turn = (kind: string) => {
      shifts[shifts.length - 1].endedAt = t
      shifts.push({ id: randomUUID(), kind, startedAt: t, endedAt: null })
    }
    let [lng, lat]: Place = [0, 0]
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
        ;[lng, lat] = along(decode(leg.road))(1)
        add(lng, lat)
        continue
      }
      const minutes = 'wait' in leg ? leg.wait : leg.minutes
      const here: Place = [lng, lat]
      const at = 'wait' in leg ? () => here : along(decode(leg.road))
      for (let i = 1; i <= minutes * 4; i++) {
        t += 15_000
        const share = i / (minutes * 4)
        ;[lng, lat] = at(share + Math.sin(share * Math.PI * 6) * 0.045) // faster and slower on the way
        add(lng + drift(), lat + drift())
      }
    }
    if (ended) shifts[shifts.length - 1].endedAt = t
    for (let i = 0; i < points.length; i += 400)
      await api.sync(token, { shifts, points: points.slice(i, i + 400) })
    return token as string
  }

  const now = Date.now()
  const [f1, f2, f3, f4, f5, f6] = ROADS.falcon
  const falcon = await rider('Falcon', now - 255 * MIN, [
    { road: f1, minutes: 12 }, { wait: 22 }, { road: f2, minutes: 26 }, { wait: 45 },
    { road: f3, minutes: 18 }, { silent: 4, road: f4 }, { rest: 20 }, { road: f5, minutes: 30 },
    { wait: 3 }, { road: f6, minutes: 28 },
  ], true)
  // What the phone noticed: a time without internet, weak GPS, and a battery that runs low
  const began = now - 255 * MIN
  const log = (minute: number, kind: string, detail: object) => ({ id: randomUUID(), at: began + minute * MIN, kind, detail })
  const logs = [
    log(0, 'internet', { on: true, by: 'mobile' }), log(50, 'internet', { on: false, by: null }), log(57, 'internet', { on: true, by: 'mobile' }),
    log(150, 'battery-low', { percent: 20, charging: false }), log(200, 'battery', { percent: 12, charging: true }),
    log(180, 'gps', { good: false }), log(9, 'drive', { what: 'brake', before: 13.2, after: 5, rate: 3.6 }), log(48, 'drive', { what: 'turn', before: 9.4, after: 8.8, rate: 5.1, degrees: 71 }), log(184, 'gps', { good: true }),
  ]
  for (let i = 0; i < logs.length; i += 100) await api.sync(falcon, { shifts: [], points: [], logs: logs.slice(i, i + 100) })
  const markhor = await rider('Markhor', now - 40 * MIN, [{ road: ROADS.markhor[0], minutes: 30 }, { road: ROADS.markhor[1], minutes: 10 }], false)
  await api.sync(markhor, { shifts: [], points: [], logs: [{ id: randomUUID(), at: now - 2 * MIN, kind: 'battery', detail: { percent: 14, charging: false } }] })
  await rider('Chinar', now - 76 * MIN, [{ road: ROADS.chinar[0], minutes: 45 }], false)
  await rider('Eagle', now - 62 * MIN, [{ road: ROADS.eagle[0], minutes: 20 }, { wait: 12 }, { road: ROADS.eagle[1], minutes: 30 }], false)
  await rider('Shaheen', now - 72 * MIN, [{ road: ROADS.shaheen[0], minutes: 25 }, { wait: 35 }, { rest: 12 }], false)
  await rider('Ravi', now - 30 * 60 * MIN, [{ road: ROADS.ravi[0], minutes: 25 }], true)
  // Earlier days, for the summary
  for (let back = 1; back <= 19; back++) {
    if (back % 7 === 5) continue
    for (const [token, hours] of [[falcon, 5 + (back % 4)], [markhor, 3 + (back % 5)]] as const) {
      const id = randomUUID()
      const startedAt = now - back * 24 * 60 * MIN - 8 * 60 * MIN
      const at = along(decode(ROADS.earlier[(back + hours) % ROADS.earlier.length]))
      const points = Array.from({ length: 240 }, (_, i) => {
        const [lng, lat] = at(Math.min(i / 160, 1))
        return { id: randomUUID(), shiftId: id, lng: lng + drift(), lat: lat + drift(), accuracy: 8, speed: null, recordedAt: startedAt + i * 30_000 }
      })
      await api.sync(token, { shifts: [{ id, kind: 'work', startedAt, endedAt: startedAt + hours * 60 * MIN }], points })
    }
  }
  await api.addRider(session, 'Tango')
  const { teamId } = (await api.teamView(session)).body
  await api.addTeam(session, 'Lahore Riders')
  await api.openTeam(session, teamId)
  return api
}
