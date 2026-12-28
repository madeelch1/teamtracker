// What the phone noticed on duty besides its place, from its logs. Only testers see it, until real rides show that it is right.
import type { LatLng, Point } from './journey.ts'
import type { Log } from './store.ts'

const S = 1000
/** Without a way back to the ground, the weather could look like one floor after the first time, and like two after the second. */
const ONE_SURE_MS = 10 * 60 * S
const TWO_SURE_MS = 30 * 60 * S
/** One value of an air log covers ten seconds. */
const PART_MS = 10 * S
const FLOOR_M = 3.2
/** Shorter than this is a network change, or a floor passed on the way. */
const BLINK_MS = 20 * S
const VISIT_MS = 40 * S
/** A moving phone saves a position every 2 to 4 seconds. */
const NEAR_MS = 10 * S
const GOOD_M = 50
const GAP_MS = 60 * S

/** end: null while it goes on. */
export type Span = { start: number; end: number | null }
/** floor: how many above (or below) the place where the rider stopped. An estimate. */
export type Visit = { floor: number; start: number; end: number }
/** leaves: the rider drove on afterwards, so they were back on the ground. */
export type StopTime = { number: number; start: number; end: number; leaves: boolean }
type Air = { at: number; hPa: number }
/** What may have been hard braking. Speeds in m/s, peak in m/s². place: null when no position is near in time. The phone also sends the time on the clock of its positions, since its own may be off. */
export type Braking = { at: number; before: number; after: number | null; peak: number; by: string; place: LatLng | null }
type Placed = Pick<Point, 'lat' | 'lng' | 'recordedAt' | 'accuracy'>
export type Signals = {
  battery: { percent: number; charging: boolean | null; at: number } | null
  lowBattery: { percent: number; at: number }[]
  offline: Span[]; locationOff: Span[]; weakGps: Span[]
  air: { hPa: number; at: number; lowest: number; highest: number } | null
  /** visits: null when there are not enough readings to tell. */
  floors: { number: number; start: number; visits: Visit[] | null }[]
  brakes: Braking[]
}
type Detail = Record<string, unknown>
type Note = { at: number; kind: string; detail: Detail }

const between = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && v >= min && v <= max
const median = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]

function read(l: Log): Note[] {
  try {
    const detail = JSON.parse(l.detail)
    return [{ at: l.at, kind: l.kind, detail: detail && typeof detail === 'object' ? detail : {} }]
  } catch {
    return []
  }
}

/** The times in which something was missing. Recording that starts anew closes them, because nothing was seen in between. */
function spans(notes: Note[], kind: string, isGood: (d: Detail) => unknown, onDuty: boolean): Span[] {
  const out: Span[] = []
  let start: number | null = null
  let before = 0
  const close = (end: number) => {
    if (start !== null && end - start >= BLINK_MS) out.push({ start, end })
    start = null
  }
  for (const n of notes) {
    if (n.kind === 'recording') close(before)
    const good = n.kind === kind ? isGood(n.detail) : null
    if (good === false) start ??= between(n.detail.since, 1, n.at) ? n.detail.since : n.at
    if (good === true) close(n.at)
    before = n.at
  }
  if (start !== null && onDuty) out.push({ start, end: null })
  else close(before)
  return out
}

const airOf = (n: Note): Air[] =>
  n.kind === 'air' && Array.isArray(n.detail.hPa)
    ? n.detail.hPa.slice(0, 12).flatMap((v, i) => (between(v, 300, 1100) ? [{ at: n.at + i * PART_MS, hPa: v }] : [])) : []

/**
 * Air gets thinner with height: about 0.4 hPa a floor. The weather changes it too, but slowly, so each stop is compared
 * with its own beginning, and with its end when the rider drove on.
 */
function visitsOf(air: Air[], stop: StopTime): Visit[] | null {
  const level = (from: number, to: number) => {
    const near = air.filter((a) => a.at >= from && a.at <= to).map((a) => a.hPa)
    return near.length >= 3 ? median(near) : null
  }
  const ground = level(stop.start - 60 * S, stop.start + 30 * S)
  if (ground === null) return null
  const back = stop.leaves ? level(stop.end - 30 * S, stop.end + 60 * S) : null
  const until = back === null ? Math.min(stop.end, stop.start + TWO_SURE_MS) : stop.end
  const inside = air.filter((a) => a.at >= stop.start && a.at <= until)
  const floors = inside.map((a, i) => {
    const hPa = median(inside.slice(Math.max(0, i - 1), i + 2).map((x) => x.hPa))
    const below = back === null ? ground : ground + ((back - ground) * (a.at - stop.start)) / (stop.end - stop.start || 1)
    const floor = Math.round((44_330 * (1 - (hPa / below) ** (1 / 5.255))) / FLOOR_M)
    const isWeather = back === null && Math.abs(floor) === 1 && a.at - stop.start > ONE_SURE_MS
    return { at: a.at, floor: isWeather ? 0 : floor }
  })
  const out: Visit[] = []
  for (const f of floors) {
    const last = out.at(-1)
    if (last && last.floor === f.floor && f.at - last.end <= GAP_MS) last.end = f.at + PART_MS
    else out.push({ floor: f.floor, start: f.at, end: f.at + PART_MS })
  }
  return out.filter((v) => v.floor !== 0 && v.end - v.start >= VISIT_MS)
}

/** Where the rider was at a time, from the positions around it, in order of time. The logs themselves hold no place. */
export function placeAt(points: Placed[], at: number): LatLng | null {
  const good = points.filter((p) => (p.accuracy ?? 0) <= GOOD_M && Math.abs(p.recordedAt - at) <= NEAR_MS)
  const before = good.findLast((p) => p.recordedAt <= at)
  const after = good.find((p) => p.recordedAt >= at)
  const one = before ?? after
  if (!one) return null
  if (!before || !after || before.recordedAt === after.recordedAt) return { lat: one.lat, lng: one.lng }
  const share = (at - before.recordedAt) / (after.recordedAt - before.recordedAt)
  return { lat: before.lat + (after.lat - before.lat) * share, lng: before.lng + (after.lng - before.lng) * share }
}

/**
 * logs: in order of time. They may begin before the day and go on after it, so that a time over midnight is known.
 * onDuty: whether the rider is still recording. points: the rider's positions of the day, in order of time.
 */
export function signalsOf(logs: Log[], stops: StopTime[], onDuty: boolean, day = { start: 0, end: Infinity }, now = 0, points: Placed[] = []): Signals {
  const today = (x: { at: number }) => x.at >= day.start && x.at < day.end
  /** The part of these times that is in the day. */
  const cut = (list: Span[]) => list.flatMap((s) => {
    const end = s.end ?? (day.end <= now ? day.end : null)
    return s.start < day.end && (end ?? Infinity) > day.start ? [{ start: Math.max(s.start, day.start), end: end && Math.min(end, day.end) }] : []
  })
  // The database gives logs of the same millisecond in any order, and recording starts before anything else is noticed
  const notes = logs.flatMap(read).sort((a, b) => a.at - b.at || Number(b.kind === 'recording') - Number(a.kind === 'recording'))
  const levels = notes.filter((n) => (n.kind === 'battery' || n.kind === 'battery-low') && between(n.detail.percent, 0, 100) && today(n))
    .map((n) => ({ low: n.kind === 'battery-low', percent: n.detail.percent as number, charging: typeof n.detail.charging === 'boolean' ? n.detail.charging : null, at: n.at }))
  const latest = levels.at(-1)
  const air = notes.flatMap(airOf)
  const own = air.filter(today)
  const last = own.at(-1)
  const isOn = (d: Detail) => d.on
  return {
    battery: latest ? { percent: latest.percent, charging: latest.charging, at: latest.at } : null,
    lowBattery: levels.filter((l) => l.low).map(({ percent, at }) => ({ percent, at })),
    offline: cut(spans(notes, 'internet', isOn, onDuty)),
    locationOff: cut(spans(notes, 'location', isOn, onDuty)),
    weakGps: cut(spans(notes, 'gps', (d) => d.good, onDuty)),
    air: last ? { hPa: last.hPa, at: last.at, lowest: own.reduce((a, b) => Math.min(a, b.hPa), 1100), highest: own.reduce((a, b) => Math.max(a, b.hPa), 0) } : null,
    floors: stops.map((s) => ({ number: s.number, start: s.start, visits: visitsOf(air, s) })),
    brakes: notes.flatMap(({ at, kind, detail: d }) => (kind === 'brake' && today({ at }) && between(d.before, 0, 100) && between(d.peak, 0, 200)
      ? [{ at, before: d.before, after: between(d.after, 0, 100) ? d.after : null, peak: d.peak, by: d.by === 'felt' ? 'felt' : 'speed', place: placeAt(points, between(d.gpsAt, 0, Number.MAX_SAFE_INTEGER) ? d.gpsAt : at) }] : [])),
  }
}
