// The public demo: made-up riders on public roads. Their days follow the pattern of real ones, never a real place or time.
// Everything is worked out from the date alone, so every viewer sees the same rides and nothing is stored.
import { BETA_ENDS } from './beta.ts'
import { buildJourney, distanceMetres, type Journey, type Pace, type Point, type Shift } from './journey.ts'
import { along, decode, ROADS, type Place } from './roads.ts'
import type { Status } from './rules.ts'

const [MIN, HOUR, DAY] = [60_000, 3_600_000, 86_400_000]
const DAYS = 14
const KARACHI = 5 * HOUR
const { falcon: city, earlier: far, markhor: east, chinar: north, eagle: island } = ROADS
/** Ways that begin where the one before ends. */
const LONG_WAY = [city[0], city[1], city[2], city[3], city[4], city[5]]
const ROUND = [city[2], city[3], city[4], far[1], far[2]]
const CROSS = [far[0], far[1], east[0], east[1]]
const COAST = [far[0], far[1], far[2], far[3]]
type Who = { id: string; name: string; teamName: string; from: number; ways: string[][] }
/** from: when duty starts, in hours of the day in Karachi. The last two ride in New York. */
const RIDERS: Who[] = [
  { id: 'markhor', name: 'Markhor', teamName: 'City Riders', from: 9, ways: [LONG_WAY, CROSS] },
  { id: 'chinar', name: 'Chinar', teamName: 'City Riders', from: 7.5, ways: [ROUND, [north[0]], COAST] },
  { id: 'shaheen', name: 'Shaheen', teamName: 'City Riders', from: 14, ways: [COAST, ROUND] },
  { id: 'ravi', name: 'Ravi', teamName: 'Quick Parcels', from: 10.5, ways: [CROSS, LONG_WAY, ROUND] },
  { id: 'koel', name: 'Koel', teamName: 'Quick Parcels', from: 18, ways: [LONG_WAY, COAST] },
  { id: 'robin', name: 'Robin', teamName: 'Island Couriers', from: 19, ways: [island] },
  { id: 'cedar', name: 'Cedar', teamName: 'Island Couriers', from: 23, ways: [island] },
]

/** Numbers from 0 to 1 that look random, but are always the same for one text. */
function chance(text: string): () => number {
  let h = 2166136261
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Part = Shift & { kind: 'work' | 'break' }
type Duty = { id: string; who: Who; parts: Part[]; points: Point[]; ended: boolean }
type Plan = { id: string; who: Who; start: number }

/** Every duty that has begun, without its route. */
function plans(now: number): Plan[] {
  const today = Math.floor((now + KARACHI) / DAY)
  return Array.from({ length: DAYS }, (_, back) => today - back).flatMap((day) => RIDERS.flatMap((who) => {
    const id = `${who.id}-${day}`
    const luck = chance(id)
    if (luck() < 0.15) return [] // a day off
    const start = day * DAY - KARACHI + who.from * HOUR + Math.round(luck() * 40) * MIN
    return start <= now ? [{ id, who, start }] : []
  }))
}

/** What the phone would have recorded until now. */
function ride({ id, who, start }: Plan, now: number): Duty {
  const luck = chance(`${id} route`)
  const between = (low: number, high: number) => low + luck() * (high - low)
  const drift = () => (luck() - 0.5) * 0.00004
  const whole = who.ways[Math.floor(luck() * who.ways.length)]
  const [late, early] = [luck() < 0.35, luck() < 0.35]
  const way = whole.length > 3 ? whole.slice(late ? 1 : 0, early ? -1 : undefined) : whole // no two days are the same
  const restAfter = luck() < 0.65 ? Math.floor((way.length - 1) / 2) : -1
  const points: Point[] = []
  const parts: Part[] = [{ kind: 'work', startedAt: start, endedAt: null }]
  let t = start
  const add = ([lng, lat]: Place) => points.push({ id: `${points.length}`, lng: +(lng + drift()).toFixed(5), lat: +(lat + drift()).toFixed(5), accuracy: 8, speed: null, recordedAt: t })
  const turn = (kind: Part['kind']) => {
    parts[parts.length - 1].endedAt = t
    parts.push({ kind, startedAt: t, endedAt: null })
  }
  way.forEach((road, n) => {
    const path = decode(road)
    const at = along(path)
    const metres = path.reduce((sum, [lng, lat], i) => sum + (i ? distanceMetres({ lng, lat }, { lng: path[i - 1][0], lat: path[i - 1][1] }) : 0), 0)
    const steps = Math.round(metres / (between(20, 30) / 3.6) / 10)
    const uneven = between(0.01, 0.035)
    add(at(0))
    for (let i = 1; i <= steps; i++) {
      t += 10_000
      const share = i / steps
      add(at(share + Math.sin(share * Math.PI * 6) * uneven)) // faster and slower on the way
    }
    if (n === way.length - 1) return
    if (n === restAfter) {
      turn('break')
      t += Math.round(between(18, 45)) * MIN
      turn('work')
      return
    }
    for (let m = Math.round(between(7, 60)); m > 0; m--) {
      t += MIN
      add(at(1))
    }
  })
  t += 30_000
  parts[parts.length - 1].endedAt = t
  return {
    id, who, ended: t <= now, points: points.filter((p) => p.recordedAt <= now),
    parts: parts.filter((p) => p.startedAt <= now).map((p) => ({ ...p, endedAt: p.endedAt! <= now ? p.endedAt : null })),
  }
}

/** Times without speeds, which is all that a replay needs. */
const timesOnly = (pace: Pace[][] = []) => pace.map((line) => line.map(([at]): Pace => [at, null]))
function journeyOf({ parts, points }: Duty, now: number): Journey {
  const drawn = parts.map((p) => (p.kind === 'break' ? { ...p, endedAt: p.endedAt ?? now } : p))
  const j = buildJourney(points, drawn, null, true)
  return { ...j, pace: timesOnly(j.pace), rides: j.rides.map((r) => ({ ...r, pace: timesOnly(r.pace) })) }
}

type Shown = { duty: Duty; journey: Journey }
/** Past rides never change, so they are worked out once. */
const past = new Map<string, Shown>()
function shown(plan: Plan, now: number): Shown {
  const known = past.get(plan.id)
  if (known && known.duty.parts.at(-1)!.endedAt! <= now) return known
  const duty = ride(plan, now)
  const one = { duty, journey: journeyOf(duty, now) }
  if (duty.ended) {
    if (past.size > 2 * DAYS * RIDERS.length) past.clear()
    past.set(plan.id, one)
  }
  return one
}

const timeOf = (parts: Part[], kind: Part['kind'], now: number) =>
  parts.filter((p) => p.kind === kind).reduce((sum, p) => sum + (p.endedAt ?? now) - p.startedAt, 0)

/** Every ride without its route, so the list stays small, and where each rider was last. */
export function demoRides(now: number) {
  const all = now < BETA_ENDS ? plans(now).map((plan) => shown(plan, now)).sort((a, b) => b.duty.parts[0].startedAt - a.duty.parts[0].startedAt) : []
  return {
    rides: all.map(({ duty: { id, who, parts }, journey }) => ({
      id, riderId: who.id, startedAt: parts[0].startedAt, endedAt: parts.at(-1)!.endedAt,
      workedMs: timeOf(parts, 'work', now), breakMs: timeOf(parts, 'break', now),
      distanceM: journey.distanceM, stops: journey.segments.filter((s) => s.type === 'stop').length,
    })),
    riders: RIDERS.flatMap((who) => {
      const newest = all.find((x) => x.duty.who === who)
      if (!newest) return []
      const { parts, points, ended } = newest.duty
      const { lat, lng, recordedAt } = points[points.length - 1]
      const status: Status = ended ? 'off_duty' : parts.at(-1)!.kind === 'break' ? 'on_break' : 'on_duty'
      return [{ id: who.id, name: who.name, teamName: who.teamName, status, lastSeenAt: recordedAt, position: { lat, lng } }]
    }),
  }
}

/** One ride with its route. */
export function demoRide(id: string, now: number): { id: string; ended: boolean; journey: Journey } | null {
  const plan = now < BETA_ENDS ? plans(now).find((p) => p.id === id) : undefined
  if (!plan) return null
  const { duty, journey } = shown(plan, now)
  return { id, ended: duty.ended, journey }
}
