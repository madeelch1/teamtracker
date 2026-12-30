package pk.maloomat.ridesense

private const val DAY_MS = 86_400_000L
private const val MINUTE_MS = 60_000L

/** When duty may start by itself, in minutes of the day. A night shift has `to` before `from`. */
internal data class DutyHours(val from: Int, val to: Int) {
  /** When the duty hours that are going on now began, or null outside them. */
  fun start(now: Long, zoneMs: Long): Long? {
    val midnight = Math.floorDiv(now + zoneMs, DAY_MS) * DAY_MS - zoneMs
    val minute = (now - midnight) / MINUTE_MS
    val begin = midnight + from * MINUTE_MS
    return when {
      from < to -> begin.takeIf { minute >= from && minute < to }
      minute >= from -> begin
      minute < to -> begin - DAY_MS
      else -> null
    }
  }

  /** When they begin the next time. */
  fun next(now: Long, zoneMs: Long): Long {
    val today = Math.floorDiv(now + zoneMs, DAY_MS) * DAY_MS - zoneMs + from * MINUTE_MS
    return if (today > now) today else today + DAY_MS
  }

  /** Not again after the rider ended duty in these same hours. */
  fun mayStart(now: Long, zoneMs: Long, endedAt: Long?): Boolean {
    val start = start(now, zoneMs) ?: return false
    return endedAt == null || endedAt < start
  }
}
