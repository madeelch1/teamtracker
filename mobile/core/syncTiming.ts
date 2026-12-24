// How often the phone sends its points: often while moving, so the owner's map is fresh, and rarely while parked.

const MOVING_SYNC_MS = 15_000
const PARKED_SYNC_MS = 55_000 // a little under the minute between two positions, so none waits for the next
const WATCHED_SYNC_MS = 5_000
const RECENT_MS = 30_000 // parked phones save about once a minute, moving ones every few seconds

/** savedTimes: when the latest positions were saved on the phone. watched: the owner has this rider open. */
export function syncEveryMs(savedTimes: number[], now: number, watched = false): number {
  const recent = savedTimes.filter((t) => now - t <= RECENT_MS).length
  if (recent < 2) return PARKED_SYNC_MS
  return watched ? WATCHED_SYNC_MS : MOVING_SYNC_MS
}
