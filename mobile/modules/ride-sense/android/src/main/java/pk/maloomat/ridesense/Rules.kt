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

/** The rider is reminded once, when the duty hours begin. A very late alarm says nothing. */
internal fun remindsNow(s: DutyState, joined: Boolean, now: Long, zoneMs: Long): Boolean {
  val began = s.hours.start(now, zoneMs) ?: return false
  return joined && !s.working && !s.onBreak && now - began < REMIND_WITHIN_MS && s.hours.mayStart(now, zoneMs, s.endedAt)
}
/** When to remind next. planned: an alarm that was set and not given yet. Android may be late with it. */
internal fun remindAt(hours: DutyHours, now: Long, zoneMs: Long, planned: Long?): Long =
  hours.start(now, zoneMs)?.takeIf { it == planned && now - it < REMIND_WITHIN_MS } ?: hours.next(now, zoneMs)
private const val REMIND_WITHIN_MS = 3_600_000L

/** Android may hand over old positions. What the phone feels now belongs only to the last 5 seconds. */
internal fun feelsNow(madeAt: Long, now: Long): Boolean = now - madeAt <= 5_000
