// How often the phone sends its points: often while moving, so the owner's map is fresh, and rarely while parked.

const MOVING_SYNC_MS = 15_000
const PARKED_SYNC_MS = 60_000
const RECENT_MS = 30_000 // parked phones save about once a minute, moving ones every few seconds

/** savedTimes: when the latest positions were saved on the phone. */
export function syncEveryMs(savedTimes: number[], now: number): number {
  const recent = savedTimes.filter((t) => now - t <= RECENT_MS).length
  return recent >= 2 ? MOVING_SYNC_MS : PARKED_SYNC_MS
}
