// The day as a list, in the order it happened.
import type { Segment, Shift } from './journey.ts'

export type Entry =
  | { kind: 'start' | 'resume' | 'end' | 'latest'; at: number }
  | { kind: Segment['type']; at: number; segment: Segment }

export function timeline(shifts: Shift[], segments: Segment[]): Entry[] {
  return shifts.flatMap((shift, i) => {
    const before = shifts[i - 1]
    const after = shifts[i + 1]
    const own = segments.filter((s) => s.start >= shift.startedAt && s.start < (after?.startedAt ?? Infinity))
    const entries: Entry[] = []
    if (before?.endedAt !== shift.startedAt) entries.push({ kind: 'start', at: shift.startedAt })
    else if (before.kind === 'break' && shift.kind !== 'break') entries.push({ kind: 'resume', at: shift.startedAt })
    entries.push(...own.map((segment): Entry => ({ kind: segment.type, at: segment.start, segment })))
    if (shift.endedAt !== null) {
      if (after?.startedAt !== shift.endedAt) entries.push({ kind: 'end', at: shift.endedAt })
    } else if (own.length && shift.kind !== 'break') entries.push({ kind: 'latest', at: own[own.length - 1].end })
    return entries
  })
}
