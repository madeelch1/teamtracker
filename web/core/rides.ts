// A ride is one duty: stretches of work and breaks that touch each other.
import type { Shift } from './journey.ts'

export function duties<S extends Shift>(shifts: S[]): S[][] {
  const out: S[][] = []
  for (const s of [...shifts].sort((a, b) => a.startedAt - b.startedAt)) {
    const open = out.at(-1)
    if (open && open.at(-1)!.endedAt === s.startedAt) open.push(s)
    else out.push([s])
  }
  return out
}
