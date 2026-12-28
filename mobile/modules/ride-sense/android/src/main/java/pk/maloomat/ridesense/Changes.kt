package pk.maloomat.ridesense

/** Remembers the last value, so only news is logged. Android calls from several threads. */
internal class Change<T : Any> {
  private var last: T? = null

  @Synchronized
  fun to(value: T): Boolean = (value != last).also { last = value }

  @Synchronized
  fun forget() {
    last = null
  }
}

/** Tells once when the battery reaches 20, 10 and 5 percent. */
internal class LowBattery {
  private var told: Int? = null

  /** The level that was just reached, or null. */
  @Synchronized
  fun step(percent: Int): Int? {
    if (percent !in 0..100) return null // this phone cannot tell
    if (percent > CHARGED) told = null
    val level = LEVELS.lastOrNull { percent <= it } ?: return null
    if (level >= (told ?: 101)) return null
    told = level
    return level
  }

  private companion object {
    val LEVELS = listOf(20, 10, 5)
    const val CHARGED = 25
  }
}

/** Both by the counter since the phone was switched on. A parked phone gives a position only once a minute. */
internal fun isWeak(goodAt: Long, now: Long) = now - goodAt >= 180_000
