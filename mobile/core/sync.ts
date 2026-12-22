// Sends saved points to the server. Nothing leaves the phone's storage until the server confirms it.

import type { Fix } from './recorder.ts'

type SavedPoint = Fix & { id: string; shiftId: string }
export type Kind = 'work' | 'break'
export type SavedShift = { id: string; kind: Kind; startedAt: number; endedAt: number | null }
/** sentAt: the phone's own time when sending, so the server can correct a wrong clock. */
export type Batch = { points: SavedPoint[]; shifts: SavedShift[]; sentAt?: number }
export type Reply = { status: number; savedIds: string[]; rejectedIds: string[] }
export type SyncResult = 'synced' | 'waiting' | 'join_again'

/** The phone's storage. nextBatch returns shifts with unsent changes and the oldest unsent points. */
export interface Outbox {
  nextBatch(limit: number): Promise<Batch>
  markDone(ids: string[]): Promise<void>
}

export function createSync(outbox: Outbox, send: (batch: Batch) => Promise<Reply>, batchSize = 200, clock = Date.now) {
  let running: Promise<SyncResult> | null = null

  async function run(): Promise<SyncResult> {
    for (;;) {
      const batch = await outbox.nextBatch(batchSize)
      if (batch.points.length + batch.shifts.length === 0) return 'synced'
      let reply: Reply
      try {
        reply = await send({ ...batch, sentAt: clock() })
      } catch {
        return 'waiting' // no internet
      }
      if (reply.status === 401) return 'join_again'
      if (reply.status !== 200) return 'waiting'
      const done = [...reply.savedIds, ...reply.rejectedIds]
      if (done.length === 0) return 'waiting' // no progress, so do not loop
      await outbox.markDone(done)
    }
  }

  return (): Promise<SyncResult> => (running ??= run().finally(() => (running = null)))
}
