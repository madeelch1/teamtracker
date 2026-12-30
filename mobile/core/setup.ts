// The settings a phone needs so that Android lets the app record. The rider does each of them once.

/** location: when the app may use it. autostart: what the rider said, because Android does not tell. Null when this phone has no such page. */
export type PhoneSetup = { location: 'always' | 'using' | 'none'; activity: boolean; battery: boolean; notifications: boolean; autostart: boolean | null }
/** The owner's choice, and the rider's answer (null: not asked yet). */
export type SelfStart = { ownerWants: boolean; agreed: boolean | null }
export type Step = 'notifications' | 'location' | 'automatic' | 'battery' | 'autostart'

/** What the rider still has to do, in the order it is asked. */
export function missingSteps(phone: PhoneSetup, self: SelfStart): Step[] {
  const missing: Record<Step, boolean> = {
    notifications: !phone.notifications, // first, because the warnings need it
    location: phone.location !== 'always',
    automatic: self.ownerWants && (self.agreed === null || (self.agreed && !phone.activity)),
    battery: !phone.battery,
    autostart: phone.autostart === false,
  }
  return (Object.keys(missing) as Step[]).filter((step) => missing[step])
}

/** What the owner's website is told. */
export const setupReport = ({ location, activity, battery, notifications, autostart }: PhoneSetup, { agreed }: SelfStart) =>
  ({ location, activity, battery, notifications, autostart, agreed })

/** The report as text when it differs from the last one that was told, or null. */
export function newsOf(last: string | null, report: object): string | null {
  const text = JSON.stringify(report)
  return text === last ? null : text
}
