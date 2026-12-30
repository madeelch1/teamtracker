// How often the phone sends its points: every few seconds while somebody watches a moving rider, otherwise about once
// a minute, because every upload wakes the phone's radio. Positions are saved on the phone just as often either way.

const CALM_SYNC_MS = 55_000 // a little under the minute between two positions, so none waits for the next
const WATCHED_SYNC_MS = 5_000
const RECENT_MS = 30_000 // parked phones save about once a minute, moving ones every few seconds

/** Also due when the clock was set back since the last try. */
export const isDue = (lastTry: number, now: number, every: number) => now < lastTry || now - lastTry >= every

/** savedTimes: when the latest positions were saved on the phone. watched: the owner has this rider open, or somebody a shared link. */
export function syncEveryMs(savedTimes: number[], now: number, watched = false): number {
  const recent = savedTimes.filter((t) => now - t <= RECENT_MS).length
  return watched && recent >= 2 ? WATCHED_SYNC_MS : CALM_SYNC_MS
}

/** News that does not wait for the next upload. */
export const isUrgent = (logs: { kind: string }[]) => logs.some((l) => l.kind === 'location')
