// Our own Android code, in modules/ride-sense. Every call works without it, so versions 1.1.x can leave it out.
import { requireOptionalNativeModule } from 'expo'
import type { Fix } from '../core/recorder.ts'
import type { Reading } from '../core/sense.ts'
import { missingSteps, type PhoneSetup, type Step } from '../core/setup.ts'

export type Settings = {
  /** The owner's choice, and the rider's answer (null: not asked yet). Duty starts by itself only when both say yes. */
  ownerWants: boolean; agreed: boolean | null
  dutyFrom: number; dutyTo: number
  /** Whether Android allows location all the time, and noticing that the rider drives. */
  always: boolean; activity: boolean
}
type Taken = {
  fixes: Fix[]; lastFix: number
  logs: { at: number; kind: string; detail: Record<string, unknown> }[]; lastLog: number
  selfStartedAt: number | null
  /** Duty is over since then, by End duty in the notice or by itself. */
  endAskedAt: number | null
}
type RideSense = {
  clock(): Pick<Reading, 'awakeMs' | 'boot'>
  sinceStart(): number
  phoneSetup(): PhoneSetup
  askBattery(): boolean
  openAutostart(): boolean
  saidAutostart(on: boolean): void
  joined(yes: boolean): void
  begin(): boolean
  pause(): void
  end(at: number): void
  ended(at: number | null, selfStartSeen: number | null): void
  take(): Taken
  savedFixes(last: number): void
  savedLogs(last: number): void
  rest(): void
  settings(): Settings
  setHours(ownerWants: boolean, from: number, to: number): void
  agree(yes: boolean | null): void
  watch(): void
  pack(text: string): Uint8Array
  update(from: string): Promise<'asked' | 'permission'>
}
const native = requireOptionalNativeModule<RideSense>('RideSense')
/** False in versions without our own Android code. They record with Expo's. */
export const records = native !== null

function attempt<T>(work: (n: RideSense) => T): T | null {
  try {
    return native ? work(native) : null
  } catch {
    return null
  }
}
export const clock = () => attempt((n) => n.clock())
export const sinceStart = () => attempt((n) => n.sinceStart())
export const phoneSetup = () => attempt((n) => n.phoneSetup())
/** Android's own question. False when neither it nor the settings could be opened. */
export const askBattery = () => attempt((n) => n.askBattery()) === true
export const openAutostart = () => attempt((n) => n.openAutostart()) === true
export const saidAutostart = (on: boolean) => void attempt((n) => n.saidAutostart(on))
/** Whether this phone belongs to a rider, who is reminded when their duty hours begin. */
export const joined = (yes: boolean) => void attempt((n) => n.joined(yes))
/** What the rider still has to set on this phone. */
export function missingNow(): Step[] {
  const [phone, self] = [phoneSetup(), settings()]
  return phone && self ? missingSteps(phone, self) : []
}
export const begin = () => attempt((n) => n.begin()) === true
export const pause = () => void attempt((n) => n.pause())
export const end = (at: number) => void attempt((n) => n.end(at))
export const ended = (at: number | null, selfStartSeen: number | null) => void attempt((n) => n.ended(at, selfStartSeen))
export const take = () => attempt((n) => n.take())
export const savedFixes = (last: number) => void attempt((n) => n.savedFixes(last))
export const savedLogs = (last: number) => void attempt((n) => n.savedLogs(last))
export const rest = () => void attempt((n) => n.rest())
export const settings = () => attempt((n) => n.settings())
export const setHours = (s: { autoStart: boolean; dutyFrom: number; dutyTo: number }) => void attempt((n) => n.setHours(s.autoStart, s.dutyFrom, s.dutyTo))
export const agree = (yes: boolean | null) => void attempt((n) => n.agree(yes))
export const watch = () => void attempt((n) => n.watch())
/** Null when it cannot be packed. Then it is sent as it is. */
export const pack = (text: string) => attempt((n) => n.pack(text))
/** Downloads a new version. Android then asks the rider to install it. */
export const update = async (from: string) => (native ? native.update(from) : Promise.reject(new Error('Not in this version')))
