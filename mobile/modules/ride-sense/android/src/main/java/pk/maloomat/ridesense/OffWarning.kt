package pk.maloomat.ridesense

/** Decides when the rider hears that location is off: at once, after 2 and after 5 minutes. All times are the counter since the phone was switched on. */
internal class OffWarning {
  enum class Say { NOTHING, LOUD, BACK }
  private var offSince: Long? = null
  private var told = 0

  fun step(off: Boolean, now: Long): Say {
    val since = offSince
    if (!off) {
      forget()
      return if (since != null) Say.BACK else Say.NOTHING
    }
    val began = since ?: now.also { offSince = it }
    val due = SOUNDS_MS.count { now - began >= it }
    if (due <= told) return Say.NOTHING
    told = due // those missed while the phone slept count as told
    return Say.LOUD
  }

  /** How long until the next sound, or null when none comes. */
  fun wait(now: Long): Long? {
    val since = offSince ?: return null
    return SOUNDS_MS.getOrNull(told)?.let { maxOf(0, since + it - now) }
  }

  fun forget() {
    offSince = null
    told = 0
  }

  private companion object {
    val SOUNDS_MS = listOf(0L, 2 * 60_000L, 5 * 60_000L)
  }
}
