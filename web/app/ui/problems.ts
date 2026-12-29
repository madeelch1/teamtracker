import { clock, duration } from '../../core/format.ts'
import type { Phone, Problem } from '../../core/signals.ts'

export type Kind = 'low' | 'offline' | 'off' | 'weak'
/** What can go wrong with a rider's phone, with its icon: SVG drawn with lines in a box of 24. */
export const KINDS: { kind: Kind; name: string; icon: string }[] = [
  { kind: 'low', name: 'Low battery', icon: '<rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 11v2M6 10v4"/>' },
  { kind: 'offline', name: 'No internet', icon: '<path d="M3 3l18 18M8.5 15.5a5 5 0 0 1 7 0M5 12a10 10 0 0 1 5-2.7M19 12a10 10 0 0 0-3-2.1M12 19h.01"/>' },
  { kind: 'off', name: 'Location off', icon: '<path d="M3 3l18 18M8 5.4A7 7 0 0 1 19 11c0 1.6-.6 3.2-1.5 4.7M15 19l-3 3c-3-3-7-7-7-11 0-.9.2-1.8.5-2.6"/>' },
  { kind: 'weak', name: 'Weak GPS', icon: '<path d="M5 20v-4M10 20v-8M15 20V8M20 20V4M3 4l6 6M9 4l-6 6"/>' },
]
export const svgOf = (kind: Kind, size: number) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${KINDS.find((k) => k.kind === kind)!.icon}</svg>`

export function wordsOf(kind: Kind, p: Problem): string {
  if (kind === 'low') return `Battery ${p.percent}%`
  const { name } = KINDS.find((k) => k.kind === kind)!
  return p.end === null ? name : `${name} ${duration(p.end - p.start)}`
}
export const timesOf = (kind: Kind, p: Problem) =>
  kind === 'low' ? clock(p.start) : p.end === null ? `since ${clock(p.start)}` : `${clock(p.start)} to ${clock(p.end)}`

/** A pin on the map for one problem. */
export type Alert = { kind: Kind; words: string; lng: number; lat: number }
/** The pins of one kind that began in one of these times and have a known place. */
export const alertsOf = (phone: Phone, kind: Kind, shifts: { startedAt: number; endedAt: number | null }[]): Alert[] =>
  phone[kind].flatMap((p) => (p.place && shifts.some((s) => p.start >= s.startedAt && p.start <= (s.endedAt ?? Infinity))
    ? [{ kind, words: `${wordsOf(kind, p)}, ${clock(p.start)}`, ...p.place }] : []))
