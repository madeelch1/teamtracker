import { clock, drivingWords, duration } from '../../core/format.ts'
import type { Drive, Driving, Phone, Problem } from '../../core/signals.ts'

type PhoneKind = Exclude<keyof Phone, 'battery'>
export type Kind = PhoneKind | keyof Driving
/** What the owner hears of a day besides the route. driving: only for owners who test it. */
export type Noticed = { phone?: Phone; driving?: Driving }
type Row<K> = { kind: K; name: string; icon: string }
/** What can go wrong with a rider's phone, with its icon: SVG drawn with lines in a box of 24. */
export const PHONE: Row<PhoneKind>[] = [
  { kind: 'low', name: 'Low battery', icon: '<rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 11v2M6 10v4"/>' },
  { kind: 'offline', name: 'No internet', icon: '<path d="M3 3l18 18M8.5 15.5a5 5 0 0 1 7 0M5 12a10 10 0 0 1 5-2.7M19 12a10 10 0 0 0-3-2.1M12 19h.01"/>' },
  { kind: 'off', name: 'Location off', icon: '<path d="M3 3l18 18M8 5.4A7 7 0 0 1 19 11c0 1.6-.6 3.2-1.5 4.7M15 19l-3 3c-3-3-7-7-7-11 0-.9.2-1.8.5-2.6"/>' },
  { kind: 'weak', name: 'Weak GPS', icon: '<path d="M5 20v-4M10 20v-8M15 20V8M20 20V4M3 4l6 6M9 4l-6 6"/>' },
]
export const DRIVING: Row<keyof Driving>[] = [
  { kind: 'brake', name: 'Hard braking', icon: '<circle cx="12" cy="12" r="6"/><path d="M12 9v3.5M12 15h.01M3.5 7a10 10 0 0 0 0 10M20.5 7a10 10 0 0 1 0 10"/>' },
  { kind: 'turn', name: 'Sharp turn', icon: '<path d="M6 21v-9a5 5 0 0 1 5-5h8M15 3l4 4-4 4"/>' },
  { kind: 'speedup', name: 'Sudden speed-up', icon: '<path d="M4 17a8.5 8.5 0 1 1 16 0M12 15l4-5"/>' },
]
const KINDS: Row<Kind>[] = [...PHONE, ...DRIVING]
const isDriving = (kind: Kind): kind is keyof Driving => DRIVING.some((d) => d.kind === kind)
export const eventsOf = (day: Noticed, kind: Kind): Problem[] => (isDriving(kind) ? day.driving?.[kind] : day.phone?.[kind]) ?? []
export const svgOf = (kind: Kind, size: number) => svg(KINDS.find((k) => k.kind === kind)!.icon, size)
/** Lines in a box of 24. */
export const svg = (lines: string, size: number) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${lines}</svg>`

export function wordsOf(kind: Kind, p: Problem): string {
  if (isDriving(kind)) return drivingWords(kind, p as Drive)
  if (kind === 'low') return `Battery ${p.percent}%`
  const { name } = KINDS.find((k) => k.kind === kind)!
  return p.end === null ? name : `${name} ${duration(p.end - p.start)}`
}
export const timesOf = (kind: Kind, p: Problem) =>
  kind === 'low' || isDriving(kind) ? clock(p.start) : p.end === null ? `since ${clock(p.start)}` : `${clock(p.start)} to ${clock(p.end)}`

/** A pin on the map. */
export type Alert = { kind: Kind; words: string; lng: number; lat: number }
/** The pins of one kind that began in one of these times and have a known place. */
export const alertsOf = (day: Noticed, kind: Kind, shifts: { startedAt: number; endedAt: number | null }[]): Alert[] =>
  eventsOf(day, kind).flatMap((p) => (p.place && shifts.some((s) => p.start >= s.startedAt && p.start <= (s.endedAt ?? Infinity))
    ? [{ kind, words: `${wordsOf(kind, p)}, ${clock(p.start)}`, ...p.place }] : []))
