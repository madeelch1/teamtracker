// The day as a list, in the order it happened.
import type { Segment, Shift } from './journey.ts'

export type Entry =
  | { kind: 'start' | 'end' | 'latest'; at: number }
  | { kind: Segment['type']; at: number; segment: Segment }

export function timeline(shifts: Shift[], segments: Segment[]): Entry[] {
  return shifts.flatMap(({ startedAt, endedAt }, i) => {
    const until = shifts[i + 1]?.startedAt ?? Infinity
    const own = segments.filter((s) => s.start >= startedAt && s.start < until)
    const entries: Entry[] = [{ kind: 'start', at: startedAt }]
    entries.push(...own.map((segment): Entry => ({ kind: segment.type, at: segment.start, segment })))
    if (endedAt !== null) entries.push({ kind: 'end', at: endedAt })
    else if (own.length) entries.push({ kind: 'latest', at: own[own.length - 1].end })
    return entries
  })
}
