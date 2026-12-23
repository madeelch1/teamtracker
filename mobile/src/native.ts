// Our own Android code, in modules/ride-sense. Every call works without it, so a fault there never stops a recording.
import { requireOptionalNativeModule } from 'expo'
import type { Reading } from '../core/sense.ts'

type RideSense = {
  read(): Reading
  clock(): Pick<Reading, 'awakeMs' | 'boot'>
  stop(): void
  isBatteryLimited(): boolean
}
const native = requireOptionalNativeModule<RideSense>('RideSense')

function attempt<T>(work: (n: RideSense) => T): T | null {
  try {
    return native ? work(native) : null
  } catch {
    return null
  }
}
/** What the phone feels now. Starts the sensors when needed, so call stop() after duty. */
export const read = () => attempt((n) => n.read())
export const stop = () => void attempt((n) => n.stop())
export const clock = () => attempt((n) => n.clock())
export const isBatteryLimited = () => attempt((n) => n.isBatteryLimited()) === true
