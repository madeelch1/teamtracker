/** The phone's counter since it was switched on, which nobody can set, and which switch-on this was. */
export type Counter = { awakeMs: number; boot: number }

/** The counter at a moment a little ago, by the phone's clock. Null when the clock or the phone started anew in between. */
export function counterAt(counter: { awakeMs: number; boot: number | null } | null, now: number, at: number): Counter | null {
  if (!counter || counter.boot === null || at > now) return null
  const awakeMs = counter.awakeMs - (now - at)
  return awakeMs >= 0 ? { awakeMs, boot: counter.boot } : null
}

/** When a position was made, by the phone's clock, which may differ from that of the GPS. made: its counter then. Null: not known. */
export function phoneTime(counter: { awakeMs: number; boot: number | null } | null, now: number, made: { awakeMs: number; boot: number | null } | null): number | null {
  if (!counter || !made || counter.boot === null || counter.boot !== made.boot || made.awakeMs > counter.awakeMs) return null
  return now - (counter.awakeMs - made.awakeMs)
}

/** When the phone was switched on, by the server's clock, and what its counter was when it found out. */
export type Boot = { boot: number; bootedBy: number; measuredAt: number }
const TOO_SLOW_MS = 20_000
const MEASURE_AGAIN_MS = 12 * 3_600_000 // counters drift a second or so a day

/**
 * Asks the server's time once per switch-on, before anything is sent. The answer is halfway between asking and
 * getting it, so it is at most 10 seconds off. Fails, to try again later, when that is not possible.
 */
export async function knowSwitchOn(
  counter: () => { awakeMs: number; boot: number | null } | null, known: Boot[],
  askTime: () => Promise<number | null>, save: (b: Boot) => Promise<void>,
): Promise<void> {
  const asked = counter()
  if (!asked || asked.boot === null) return
  const old = known.find((b) => b.boot === asked.boot)
  if (old && asked.awakeMs - old.measuredAt < MEASURE_AGAIN_MS) return
  const time = await askTime().catch((problem) => {
    if (!old) throw problem
    return null
  })
  const got = counter()
  if (time === null || !got) return
  if (got.awakeMs - asked.awakeMs <= TOO_SLOW_MS)
    return save({ boot: asked.boot, bootedBy: Math.round(time - (asked.awakeMs + got.awakeMs) / 2), measuredAt: got.awakeMs })
  if (!old) throw new Error('too slow')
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
