// Sends saved points to the server. Nothing leaves the phone's storage until the server confirms it.

import type { Counter } from './clock.ts'
import type { Fix } from './recorder.ts'

type SavedPoint = Fix & { id: string; shiftId: string }
export type Kind = 'work' | 'break'
export type SavedShift = { id: string; kind: Kind; startedAt: number; endedAt: number | null }
export type SavedLog = { id: string; at: number; kind: string; detail: Record<string, unknown> }
/** startedBy and endedBy: the phone's counter at that moment, so the server can correct a wrong clock. */
export type SentShift = SavedShift & { startedBy: Counter | null; endedBy: Counter | null }
export type Batch = { points: SavedPoint[]; shifts: SentShift[]; logs: SavedLog[] }
export type Reply = { status: number; savedIds: string[]; rejectedIds: string[] }
export type SyncResult = 'synced' | 'waiting' | 'join_again'

/** The phone's storage. nextBatch returns shifts with unsent changes and the oldest unsent points. */
export interface Outbox {
  nextBatch(limit: number): Promise<Batch>
  markDone(ids: string[]): Promise<void>
}

export function createSync(outbox: Outbox, send: (batch: Batch) => Promise<Reply>, batchSize = 200) {
  let running: Promise<SyncResult> | null = null
  let asking = false

  async function run(): Promise<SyncResult> {
    for (;;) {
      const batch = await outbox.nextBatch(batchSize)
      const empty = batch.points.length + batch.shifts.length + batch.logs.length === 0
      if (empty && !asking) return 'synced'
      let reply: Reply
      try {
        reply = await send(batch)
      } catch {
        return 'waiting' // no internet
      }
      if (reply.status === 401) return 'join_again'
      if (reply.status !== 200) return 'waiting'
      asking = false
      if (empty) return 'synced'
      const done = [...reply.savedIds, ...reply.rejectedIds]
      if (done.length === 0) return 'waiting' // no progress, so do not loop
      await outbox.markDone(done)
    }
  }

  /** ask: also when nothing is waiting, for news from the server such as the duty hours. */
  return (ask = false): Promise<SyncResult> => (asking ||= ask, running ??= run().finally(() => (running = null)))
}
