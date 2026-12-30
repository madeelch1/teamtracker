// Starts or resumes duty. Hours count from the tap, also with location off: recording begins when it is on.

/** What the rider must allow first. Without it Android lets nothing be recorded. */
export type Problem = 'permission' | 'precise'
export type StartPhone = {
  allowed(): Promise<Problem | null>
  begin(): Promise<void>
  locationIsOn(): Promise<boolean>
  /** Shows Android's own question. */
  askForLocation(): Promise<unknown>
}

export async function startWork(phone: StartPhone): Promise<Problem | null> {
  const problem = await phone.allowed()
  if (problem) return problem
  await phone.begin()
  if (!(await phone.locationIsOn().catch(() => true))) phone.askForLocation().catch(() => {}) // not waited for, the rider may leave it open
  return null
}
