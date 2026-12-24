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
