// How fast a rider went, for the owner's Speed view.
import type { Journey, Pace } from './journey.ts'

type LngLat = [number, number]
/** Below `below` km/h. */
export const BANDS = [
  { below: 15, color: '#B45309', label: 'Under 15' },
  { below: 35, color: '#60A5FA', label: '15 to 35' },
  { below: 50, color: '#1D4ED8', label: '35 to 50' },
  { below: Infinity, color: '#9D174D', label: 'Over 50 km/h' },
]
export type Speed = {
  /** The line cut into parts of one colour. */
  parts: { band: number; path: LngLat[] }[]
  fastest: { kmh: number; at: number; place: LngLat } | null
  /** While moving. */
  averageKmh: number | null
  lines: Pace[][]
}

const MOVING_KMH = 5
const TOGETHER_MS = 60_000

/** Null when no speed is known. */
export function speedOf({ path, pace }: Pick<Journey, 'path' | 'pace'>): Speed | null {
  if (!pace?.some((line) => line.some(([, kmh]) => kmh !== null))) return null
  const parts: Speed['parts'] = []
  let fastest: Speed['fastest'] = null
  pace.forEach((line, n) => {
    let band = -1
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1][1], line[i][1]]
      const now = a === null || b === null ? -1 : BANDS.findIndex((x) => (a + b) / 2 < x.below)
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
  const moving = pace.flat().flatMap(([, kmh]) => (kmh !== null && kmh >= MOVING_KMH ? [kmh] : []))
  return { parts, fastest, averageKmh: moving.length ? moving.reduce((a, b) => a + b, 0) / moving.length : null, lines: pace }
}
