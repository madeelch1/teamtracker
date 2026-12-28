package pk.maloomat.ridesense

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.math.sqrt

/**
 * What may have been hard braking. Only collected, to learn from real rides which of them were.
 * by: "felt" or "speed", whichever noticed it. before and after: the speed in m/s. peak: the strongest push along the ground
 * in m/s². jolt: the strongest single reading in m/s², about 9.8 at rest. turn: the fastest turn of the phone in rad/s.
 * shape: the push every half second, from 4 seconds before to 6 seconds after.
 */
internal data class Brake(
  val at: Long, val by: String, val before: Double, val after: Double?,
  val peak: Double, val jolt: Double, val turn: Double?, val shape: List<Double?>,
)

/** Notices hard braking in the movement sensor or in the speed. All times are the counter since the phone was switched on. */
internal class Brakes {
  private class Part(val at: Long) {
    var push = 0.0
    var jolt = 0.0
    var turn: Double? = null
  }
  private class Pace(val at: Long, val speed: Double)
  private class Found(val at: Long, val by: String)

  private val parts = ArrayDeque<Part>()
  private val speeds = ArrayDeque<Pace>()
  /** Which way is down: what the phone feels over many seconds. */
  private val down = DoubleArray(3)
  /** Without the shaking of the road and the engine. */
  private val calm = DoubleArray(3)
  private var firstAt = 0L
  private var lastAt: Long? = null
  private var pushedFrom: Long? = null
  private var found: Found? = null
  private var foundAt: Long? = null

  /** One reading of the movement sensor in m/s². */
  @Synchronized
  fun feel(at: Long, x: Float, y: Float, z: Float) {
    val now = doubleArrayOf(x.toDouble(), y.toDouble(), z.toDouble())
    val before = lastAt
    if (before != null && at <= before) return
    lastAt = at
    if (before == null || at - before > SLEPT_MS) { // the phone may lie differently by now
      now.copyInto(down)
      now.copyInto(calm)
      firstAt = at
      pushedFrom = null
      return
    }
    val passed = (at - before).toDouble()
    for (i in 0..2) {
      down[i] += (now[i] - down[i]) * passed / (DOWN_MS + passed)
      calm[i] += (now[i] - calm[i]) * passed / (CALM_MS + passed)
    }
    val length = size(down)
    if (length == 0.0) return
    val extra = DoubleArray(3) { calm[it] - down[it] }
    val upright = (0..2).sumOf { extra[it] * down[it] } / length
    val push = size(DoubleArray(3) { extra[it] - upright * down[it] / length })
    part(at)?.let {
      it.push = max(it.push, push)
      it.jolt = max(it.jolt, size(now))
    }
    if (push < HARD || at - firstAt < SETTLE_MS) {
      pushedFrom = null
      return
    }
    val from = pushedFrom ?: at.also { pushedFrom = it }
    if (at - from >= HOLD_MS) note(from, "felt")
  }

  /** One reading of the gyroscope in rad/s. */
  @Synchronized
  fun turn(at: Long, speed: Float) {
    part(at)?.let { it.turn = max(it.turn ?: 0.0, abs(speed.toDouble())) }
  }

  /** The speed of one position in m/s. */
  @Synchronized
  fun speed(at: Long, speed: Float) {
    val last = speeds.lastOrNull()
    if (last != null && at <= last.at) return
    speeds.addLast(Pace(at, speed.toDouble()))
    while (at - speeds.first().at > KEPT_MS) speeds.removeFirst()
    if (last != null && at - last.at <= NEAR_MS && (last.speed - speed) * 1000 / (at - last.at) >= HARD_SPEED) note(last.at, "speed")
  }

  /** What was found, once the seconds after it are known. */
  @Synchronized
  fun take(now: Long): Brake? {
    val it = found ?: return null
    if (now - it.at < READY_MS) return null
    found = null
    val before = speedBefore(it.at)
    if (before == null || before < RIDING) {
      foundAt = null // it was none, so it hides nothing
      return null
    }
    val near = parts.filter { p -> p.at >= it.at - BEFORE_MS - PART_MS && p.at <= it.at + AFTER_MS }
    val first = (it.at - BEFORE_MS) / PART_MS
    return Brake(
      at = it.at, by = it.by, before = round(before),
      after = speeds.filter { s -> s.at > it.at && s.at <= it.at + AFTER_MS }.minOfOrNull { s -> s.speed }?.let(this::round),
      peak = round(near.maxOfOrNull { p -> p.push } ?: 0.0), jolt = round(near.maxOfOrNull { p -> p.jolt } ?: 0.0),
      turn = near.mapNotNull { p -> p.turn }.maxOrNull()?.let(this::round),
      shape = (first..first + (BEFORE_MS + AFTER_MS) / PART_MS).map { n -> near.find { p -> p.at == n * PART_MS }?.push?.let(this::round) },
    )
  }

  @Synchronized
  fun clear() {
    parts.clear()
    speeds.clear()
    lastAt = null
    pushedFrom = null
    found = null
    foundAt = null
  }

  private fun speedBefore(at: Long) = speeds.lastOrNull { it.at <= at && at - it.at <= NEAR_MS }?.speed

  private fun note(at: Long, by: String) {
    if ((speedBefore(at) ?: RIDING) < RIDING) return // a phone picked up while standing
    if (at - (foundAt ?: -REST_MS) < REST_MS) return
    foundAt = at
    found = Found(at, by)
  }

  /** The half second this belongs to. Both sensors hand theirs over a little late, so it may not be the last one. */
  private fun part(at: Long): Part? {
    val from = at / PART_MS * PART_MS
    parts.lastOrNull { it.at <= from }?.let { if (it.at == from) return it }
    val part = Part(from)
    val i = parts.indexOfLast { it.at < from } + 1
    parts.add(i, part)
    while (parts.last().at - parts.first().at > KEPT_MS) parts.removeFirst()
    return part.takeIf { it.at >= parts.first().at }
  }

  private fun size(v: DoubleArray) = sqrt(v.sumOf { it * it })
  private fun round(v: Double) = (v * 100).roundToInt() / 100.0

  private companion object {
    const val DOWN_MS = 8_000.0
    const val CALM_MS = 300.0
    const val SLEPT_MS = 2_000L
    const val SETTLE_MS = 5_000L
    const val HARD = 2.5 // m/s². Low on purpose: too many can be sorted out later, missed ones cannot
    const val HOLD_MS = 400L
    const val HARD_SPEED = 3.0 // m/s²
    const val NEAR_MS = 5_000L
    const val RIDING = 3.0 // m/s
    const val PART_MS = 500L
    const val BEFORE_MS = 4_000L
    const val AFTER_MS = 6_000L
    const val READY_MS = 9_000L // the sensors and the GPS hand over up to 2 seconds late
    const val KEPT_MS = 25_000L
    const val REST_MS = 30_000L // at most two logs a minute
  }
}
