// Moves the phone from one team to another. Every ride goes to the team it was made for.
import type { Duty } from './phoneStore.ts'
import type { SyncResult } from './sync.ts'

export type Phone = {
  /** Duty as it is now, with everything the recorder still holds. */
  duty(): Promise<Duty>
  /** Duties and positions not sent yet. */
  waiting(): Promise<number>
  /** Sends everything. Waits for an upload that is already on its way. */
  sync(): Promise<SyncResult>
  /** While true, nothing else may start an upload. */
  hold(on: boolean): void
  /** The rider's answer about automatic start. Null: not asked yet. */
  selfStart: { get(): boolean | null; set(answer: boolean | null): void }
  /** Returns what went wrong. The phone is then still in the old team. */
  join(): Promise<string | null>
}
/** unsent: try again later. refused: the old team's server takes nothing more from this phone. */
export type ChangeProblem = 'on_duty' | 'unsent' | 'refused' | { problem: string }

/** Null when the phone is in the new team. Otherwise it is still in the old one, and works as before. */
export async function changeTeam(phone: Phone, loseRefused = false): Promise<ChangeProblem | null> {
  const answer = phone.selfStart.get()
  let changed = false
  phone.hold(true)
  phone.selfStart.set(null) // no duty may start by itself now, and the new team must ask again
  try {
    if ((await phone.duty()).state !== 'off') return 'on_duty'
    const sent = await phone.sync()
    if ((await phone.waiting()) > 0) {
      if (sent !== 'join_again') return 'unsent'
      if (!loseRefused) return 'refused'
    }
    const problem = await phone.join()
    if (problem) return { problem }
    changed = true
    return null
  } finally {
    if (!changed) phone.selfStart.set(answer)
    phone.hold(false)
  }
}
