// How fast a rider went, for the owner's Speed view.
import { distanceMetres, type Journey, type Pace } from './journey.ts'

type LngLat = [number, number]
/** Below `below` km/h. */
export const BANDS = [
  { below: 15, color: '#B45309', label: 'Under 15' },
  { below: 60, color: '#1D4ED8', label: '15 to 59' },
  { below: Infinity, color: '#9D174D', label: '60 km/h and over' },
]
export type Speed = {
  /** The line cut into parts of one colour. */
  parts: { band: number; path: LngLat[] }[]
  fastest: { kmh: number; at: number; place: LngLat } | null
  lines: Pace[][]
}

const TOGETHER_MS = 60_000

/** The colour of the line between two places, or -1 when a speed is not known. */
export const bandOf = (a: number | null, b: number | null) => (a === null || b === null ? -1 : BANDS.findIndex((x) => (a + b) / 2 < x.below))

/** The distance over the time spent riding, in km/h. Short stops do not count, nor GPS that wanders during them. Null without riding. */
export function averageKmh({ distanceM, tripMs, shortStops, path = [], pace }: Pick<Journey, 'distanceM' | 'tripMs' | 'shortStops' | 'pace'> & { path?: LngLat[][] }): number | null {
  const ms = tripMs - shortStops.reduce((sum, s) => sum + s.end - s.start, 0)
  let wandered = 0
  pace?.forEach((line, n) => {
    for (let i = 1; i < line.length; i++) {
      if (!shortStops.some((s) => line[i - 1][0] >= s.start && line[i][0] <= s.end)) continue
      const [[aLng, aLat], [bLng, bLat]] = [path[n][i - 1], path[n][i]]
      wandered += distanceMetres({ lng: aLng, lat: aLat }, { lng: bLng, lat: bLat })
    }
  })
  return ms > 0 ? (Math.max(0, distanceM - wandered) / ms) * 3600 : null
}

/** Null when no speed is known. */
export function speedOf({ path, pace }: Pick<Journey, 'path' | 'pace'>): Speed | null {
  if (!pace?.some((line) => line.some(([, kmh]) => kmh !== null))) return null
  const parts: Speed['parts'] = []
  let fastest: Speed['fastest'] = null
  pace.forEach((line, n) => {
    let band = -1
    for (let i = 1; i < line.length; i++) {
      const now = bandOf(line[i - 1][1], line[i][1])
      if (now >= 0 && now === band) parts[parts.length - 1].path.push(path[n][i])
      else if (now >= 0) parts.push({ band: now, path: [path[n][i - 1], path[n][i]] })
      band = now
    }
    // The slowest of three in a row, so one wrong position cannot make a rider look fast
    for (let i = 1; i < line.length - 1; i++) {
      const three = [line[i - 1], line[i], line[i + 1]]
      if (three[2][0] - three[0][0] >= TOGETHER_MS || three.some(([, kmh]) => kmh === null)) continue
      const kmh = Math.min(...three.map(([, v]) => v!))
      if (kmh > (fastest?.kmh ?? 0)) fastest = { kmh, at: line[i][0], place: path[n][i] }
    }
  })
  return { parts, fastest, lines: pace }
}
