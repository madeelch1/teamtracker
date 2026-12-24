package pk.maloomat.ridesense

/** What the phone knows when it decides about duty by itself. */
internal data class DutyState(
  val working: Boolean, val onBreak: Boolean, val ownerWants: Boolean, val agreed: Boolean?,
  val hours: DutyHours, val endedAt: Long?, val selfStarted: Boolean,
)

/** Only driving starts duty, and only when both agreed, in the duty hours, and not after End duty or during a break. */
internal fun startsDuty(s: DutyState, driving: Boolean, now: Long, zoneMs: Long): Boolean =
  driving && !s.working && !s.onBreak && s.ownerWants && s.agreed == true && s.hours.mayStart(now, zoneMs, s.endedAt)

/** Duty that started by itself also ends by itself, so nobody is followed home. What the rider started, only they end. */
internal fun endsDuty(s: DutyState, parked: Boolean, now: Long, zoneMs: Long): Boolean =
  s.working && s.selfStarted && parked && s.hours.start(now, zoneMs) == null

/** Android may hand over old positions. What the phone feels now belongs only to the last 5 seconds. */
internal fun feelsNow(madeAt: Long, now: Long): Boolean = now - madeAt <= 5_000
