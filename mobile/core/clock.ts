/** The phone's counter since it was switched on, which nobody can set, and which switch-on this was. */
export type Counter = { awakeMs: number; boot: number }

/** The counter at a moment a little ago, by the phone's clock. Null when the clock or the phone started anew in between. */
export function counterAt(counter: { awakeMs: number; boot: number | null } | null, now: number, at: number): Counter | null {
  if (!counter || counter.boot === null || at > now) return null
  const awakeMs = counter.awakeMs - (now - at)
  return awakeMs >= 0 ? { awakeMs, boot: counter.boot } : null
}

const two = (n: number) => String(n).padStart(2, '0')

export function timeOnDuty(ms: number): string {
  const minutes = Math.max(0, Math.floor(ms / 60_000))
  return `${Math.floor(minutes / 60)}:${two(minutes % 60)}`
}

/** 420 is 7 AM. */
export const minuteOfDay = (m: number) => `${Math.floor(m / 60) % 12 || 12}${m % 60 ? `:${two(m % 60)}` : ''} ${m < 720 ? 'AM' : 'PM'}`
export const hoursText = (h: { dutyFrom: number; dutyTo: number }) => `${minuteOfDay(h.dutyFrom)} and ${minuteOfDay(h.dutyTo)}`

export function hourMinute(time: number): string {
  const d = new Date(time)
  return `${d.getHours() % 12 || 12}:${two(d.getMinutes())} ${d.getHours() < 12 ? 'AM' : 'PM'}`
}
