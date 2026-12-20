// A ride is one duty: stretches of work and breaks that touch each other.
import type { LngLat, Shift } from './journey.ts'

export function duties<S extends Shift>(shifts: S[]): S[][] {
  const out: S[][] = []
  for (const s of [...shifts].sort((a, b) => a.startedAt - b.startedAt)) {
    const open = out.at(-1)
    if (open && open.at(-1)!.endedAt === s.startedAt) open.push(s)
    else out.push([s])
  }
  return out
}

/** Fewer points for an overview map, always with both ends. */
export function thin(line: LngLat[], most: number): LngLat[] {
  if (line.length <= most) return line
  const step = (line.length - 1) / (most - 1)
  return Array.from({ length: most }, (_, i) => line[Math.round(i * step)])
}
