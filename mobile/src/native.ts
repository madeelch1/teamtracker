// Our own Android code, in modules/ride-sense. Every call works without it, so versions 1.1.x can leave it out.
import { requireOptionalNativeModule } from 'expo'
import type { Fix } from '../core/recorder.ts'
import type { Reading } from '../core/sense.ts'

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
  selfStartedAt: number | null; endAsked: boolean
}
type RideSense = {
  addListener(name: 'ring', listener: () => void): unknown
  clock(): Pick<Reading, 'awakeMs' | 'boot'>
  sinceStart(): number
  isBatteryLimited(): boolean
  begin(): boolean
  end(onBreak: boolean, at: number | null): void
  take(fixesDone: number, logsDone: number): Taken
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
export const isBatteryLimited = () => attempt((n) => n.isBatteryLimited()) === true
export const onRing = (listener: () => void) => void attempt((n) => n.addListener('ring', listener))
export const begin = () => attempt((n) => n.begin()) === true
export const end = (onBreak: boolean, at: number | null) => void attempt((n) => n.end(onBreak, at))
export const take = (fixesDone: number, logsDone: number) => attempt((n) => n.take(fixesDone, logsDone))
export const rest = () => void attempt((n) => n.rest())
export const settings = () => attempt((n) => n.settings())
export const setHours = (s: { autoStart: boolean; dutyFrom: number; dutyTo: number }) => void attempt((n) => n.setHours(s.autoStart, s.dutyFrom, s.dutyTo))
export const agree = (yes: boolean | null) => void attempt((n) => n.agree(yes))
export const watch = () => void attempt((n) => n.watch())
/** Null when it cannot be packed. Then it is sent as it is. */
export const pack = (text: string) => attempt((n) => n.pack(text))
/** Downloads a new version. Android then asks the rider to install it. */
export const update = async (from: string) => (native ? native.update(from) : Promise.reject(new Error('Not in this version')))
