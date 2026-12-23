package pk.maloomat.ridesense

import kotlin.math.roundToInt
import kotlin.math.sqrt

/**
 * Feels walking in the movement sensor. Every step shakes the phone in the same way, one to three times a second,
 * in a pocket or in the hand. Roads and engines shake it without that rhythm. Has no Android parts, so it can be tested alone.
 */
class StepRhythm {
  private val times = LongArray(SIZE)
  private val force = DoubleArray(SIZE)
  private var count = 0L

  /** One reading in m/s², with its time in milliseconds. Readings closer together than 50 a second are thinned out. */
  fun add(atMs: Long, x: Float, y: Float, z: Float) {
    if (count > 0 && atMs - times[index(count - 1)] < STEP_MS) return
    times[index(count)] = atMs
    force[index(count)] = sqrt((x * x + y * y + z * z).toDouble())
    count++
  }

  fun clear() {
    count = 0
  }

  /** Null when the last seconds before `nowMs` have too few readings, such as while the sensor sleeps. */
  fun read(nowMs: Long): Rhythm? {
    val kept = (maxOf(0L, count - SIZE) until count).map { index(it) }.filter { times[it] in (nowMs - WINDOW_MS)..nowMs }
    if (kept.size < MIN_READINGS) return null
    val span = times[kept.last()] - times[kept.first()]
    if (span < WINDOW_MS / 2) return null
    val mean = kept.sumOf { force[it] } / kept.size
    val raw = DoubleArray(kept.size) { force[kept[it]] - mean }
    val shake = strength(raw)
    val readingMs = span.toDouble() / (kept.size - 1)
    // Smoothed over a fifth of a second, which keeps steps and takes away most of an engine
    val reach = (100 / readingMs).roundToInt().coerceAtLeast(1)
    val wave = DoubleArray(raw.size) { i -> raw.slice(maxOf(0, i - reach)..minOf(raw.size - 1, i + reach)).average() }
    if (strength(wave) < MIN_SWING) return Rhythm(0.0, shake)

    // How much the shaking looks like itself a moment later. A step rhythm gives a clear peak at the time of one step.
    fun alike(lag: Int): Double {
      var both = 0.0
      var first = 0.0
      var second = 0.0
      for (i in 0 until wave.size - lag) {
        both += wave[i] * wave[i + lag]
        first += wave[i] * wave[i]
        second += wave[i + lag] * wave[i + lag]
      }
      return if (first == 0.0 || second == 0.0) 0.0 else both / sqrt(first * second)
    }
    val shortest = (1000 / (MAX_CADENCE * readingMs)).toInt().coerceAtLeast(2)
    val longest = kotlin.math.ceil(1000 / (MIN_CADENCE * readingMs)).toInt().coerceAtMost(wave.size / 2)
    val peaks = (2..longest).filter { alike(it) >= alike(it - 1) && alike(it) >= alike(it + 1) }
    val (faster, inRange) = peaks.partition { it < shortest }
    val top = inRange.maxOfOrNull { alike(it) } ?: 0.0
    if (top < ALIKE) return Rhythm(0.0, shake) // nothing repeats, as on a rough road
    val best = inRange.first { alike(it) >= SAME_PEAK * top } // one step, not two
    // The rhythm must go on: two steps later it still looks alike.
    if (alike(best) < ALIKE || alike(minOf(2 * best, wave.size / 2)) < ALIKE_LATER) return Rhythm(0.0, shake)
    // An engine looks alike after much shorter times too. Steps do not.
    if (faster.any { alike(it) >= FASTER_PEAK * alike(best) }) return Rhythm(0.0, shake)
    return Rhythm(1000 / (best * readingMs), shake)
  }

  private fun strength(wave: DoubleArray) = sqrt(wave.sumOf { it * it } / wave.size)

  private fun index(n: Long) = (n % SIZE).toInt()

  companion object {
    const val STEP_MS = 18L
    private const val SIZE = 512
    private const val WINDOW_MS = 6_000L
    private const val MIN_READINGS = 60
    private const val MIN_SWING = 0.3 // m/s². A phone lying still, or in a parked car, swings less
    private const val MIN_CADENCE = 1.3
    private const val MAX_CADENCE = 3.0
    private const val ALIKE = 0.5
    private const val SAME_PEAK = 0.85
    private const val FASTER_PEAK = 0.8
    private const val ALIKE_LATER = 0.35
  }
}

/** cadence: steps a second, 0 without a walking rhythm. shake: how strongly the phone moved, in m/s². */
data class Rhythm(val cadence: Double, val shake: Double)
