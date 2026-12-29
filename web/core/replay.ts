// A ride played again: every position in order of time, with the rests taken out.
import { distanceMetres, type Journey } from './journey.ts'
import { bandOf } from './speed.ts'

type LngLat = [number, number]
/**
 * One position. t: riding time since the start, at: the real time, gone: metres travelled so far.
 * band and slow describe the line that leads here from the position before.
 */
export type Frame = { t: number; at: number; part: number; kmh: number | null; place: LngLat; gone: number; band: number; slow: boolean }
/** A time that is skipped, at riding time t. known: false when there was no data. */
export type Rest = { t: number; ms: number; known: boolean }
export type Replay = { frames: Frame[]; rests: Rest[]; total: number }

/** Riding shorter than this between two stops is not shown, such as looking for a place to park, unless there is nothing else. */
const MIN_TRIP_M = 300

/** Null when there is nothing to replay, or the speeds are not known. */
export function replayOf(j: Journey): Replay | null {
  const { path, pace } = j
  if (!pace || !j.rides.length) return null
  const places = path.flatMap((line, i) => line.map((place, k) => ({ at: pace[i][k][0], kmh: pace[i][k][1], place })))
  const trips = j.segments.filter((s) => s.type === 'trip')
  const long = trips.filter((s) => s.distanceM >= MIN_TRIP_M)
  const parts = (long.length ? long : trips).flatMap((s) => {
    const stops = j.shortStops.filter((x) => x.start >= s.start && x.end <= s.end)
    const starts = [s.start, ...stops.map((x) => x.end)]
    const ends = [...stops.map((x) => x.start), s.end]
    return starts.map((from, i) => places.filter((p) => p.at >= from && p.at <= ends[i])).filter((part) => part.length > 1)
  })
  if (!parts.length) return null

  const frames: Frame[] = []
  const rests: Rest[] = []
  let [total, gone] = [0, 0]
  parts.forEach((part, n) => {
    const began = part[0].at
    part.forEach((p, i) => {
      const before = part[i - 1]
      if (before) gone += distanceMetres({ lng: before.place[0], lat: before.place[1] }, { lng: p.place[0], lat: p.place[1] })
      frames.push({
        ...p, t: total + p.at - began, part: n, gone, band: before ? bandOf(before.kmh, p.kmh) : -1,
        slow: before !== undefined && j.slow.some((s) => p.at > s.start && p.at <= s.end),
      })
    })
    const end = part[part.length - 1].at
    total += end - began
    const next = parts[n + 1]?.[0].at
    if (next !== undefined) rests.push({ t: total, ms: next - end, known: !j.segments.some((s) => s.type === 'no_data' && s.start < next && s.end > end) })
  })
  // The short ways between stops that are not shown still count, so the end agrees with the distance of the ride
  const share = gone > 0 ? j.distanceM / gone : 0
  for (const f of frames) f.gone *= share
  return { frames, rests, total }
}

/** Where the rider was after some riding time. moving: on the way from frame `index` to the next. */
export function replayAt({ frames }: Replay, t: number): Pick<Frame, 'at' | 'kmh' | 'place' | 'gone'> & { index: number; moving: boolean } {
  let [index, high] = [0, frames.length - 1]
  while (index < high) {
    const middle = (index + high + 1) >> 1
    if (frames[middle].t <= t) index = middle
    else high = middle - 1
  }
  const [a, b] = [frames[index], frames[index + 1]]
  if (!b || b.part !== a.part || b.t <= a.t || t <= a.t) return { at: a.at, kmh: a.kmh, place: a.place, gone: a.gone, index, moving: false }
  const mix = (x: number, y: number) => x + ((y - x) * (t - a.t)) / (b.t - a.t)
  return { at: mix(a.at, b.at), kmh: a.kmh, place: [mix(a.place[0], b.place[0]), mix(a.place[1], b.place[1])], gone: mix(a.gone, b.gone), index, moving: true }
}
