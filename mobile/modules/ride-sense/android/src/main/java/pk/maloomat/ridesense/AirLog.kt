package pk.maloomat.ridesense

import kotlin.math.roundToInt

/** at: when it began. hPa: the average of every ten seconds since then, null without a reading. */
internal data class Air(val at: Long, val hPa: List<Double?>)

/** Turns the air pressure into one small log a minute. The website works out floors from it. Not safe for several threads. */
internal class AirLog {
  private var from: Long? = null
  private val sums = DoubleArray(PARTS)
  private val counts = IntArray(PARTS)

  /** One reading. Returns the finished log when this reading begins the next one. */
  fun add(at: Long, hPa: Float): Air? {
    if (!(hPa >= 300f && hPa <= 1100f)) return null
    val done = from?.let { if (at < it || at - it >= PARTS * PART_MS) take() else null }
    val began = from ?: at.also { from = it }
    val i = ((at - began) / PART_MS).toInt()
    sums[i] += hPa.toDouble()
    counts[i]++
    return done
  }

  /** What there is so far. */
  fun take(): Air? {
    val at = from ?: return null
    val last = counts.indexOfLast { it > 0 }
    val air = Air(at, (0..last).map { i -> if (counts[i] == 0) null else (sums[i] / counts[i] * 100).roundToInt() / 100.0 })
    from = null
    sums.fill(0.0)
    counts.fill(0)
    return air
  }

  private companion object {
    const val PARTS = 6
    const val PART_MS = 10_000L
  }
}
