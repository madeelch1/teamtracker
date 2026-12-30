package pk.maloomat.ridesense

/** Not built yet. */
internal class OffWarning {
  enum class Say { NOTHING, LOUD, BACK }
  fun step(off: Boolean, now: Long) = Say.NOTHING
  fun wait(now: Long): Long? = null
  fun forget() {}
}
internal fun remindsNow(s: DutyState, joined: Boolean, now: Long, zoneMs: Long) = false
internal fun DutyHours.next(now: Long, zoneMs: Long) = 0L
