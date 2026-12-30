package pk.maloomat.ridesense

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.math.sign

/**
 * Hard braking, a sharp turn or a sudden speed-up. at: when it began. before and after: the speed in m/s.
 * rate: how much the speed changed each second, or in a turn the pull to the side, in m/s².
 * degrees: how far it turned, to the left below 0. Null without a turn.
 */
internal data class Drive(val at: Long, val what: String, val before: Double, val after: Double, val rate: Double, val degrees: Double?)

/**
 * Finds them in the speed and direction of the positions only, never in how the phone tilts or shakes.
 * The limits are a beginning, to be set with real rides. All times are the counter since the phone was switched on.
 */
internal class Driving {
  private class Sample(val at: Long, val speed: Double, val bearing: Double?, val accuracy: Float)
  /** Steps in a row that all change hard in the same direction. before: the change in the step before them, null if there was none. weakest: its least exact position. */
  private class Run(val from: Sample, var to: Sample, val before: Double?, var change: Double, var most: Double, var weakest: Float)

  /** Joins hard steps into runs. A change that is undone at once, or that undoes the one before, is a wrong position. */
  private class Runs {
    private var run: Run? = null
    private var last: Double? = null
    val on get() = run != null

    fun step(a: Sample, b: Sample, change: Double, rate: Double, hard: Boolean): Run? {
      val r = run
      var done: Run? = null
      if (r != null && hard && sign(change) == sign(r.change)) {
        r.to = b
        r.change += change
        r.most = max(r.most, rate)
        r.weakest = max(r.weakest, b.accuracy)
      } else {
        if (r?.before != null && !undoes(change, r.change) && !undoes(r.before, r.change)) done = r
        run = if (hard) Run(a, b, last, change, rate, max(a.accuracy, b.accuracy)) else null
      }
      last = change
      return done
    }

    fun clear() {
      run = null
      last = null
    }

    private fun undoes(small: Double, all: Double) = sign(small) != sign(all) && abs(small) >= abs(all) / 2
  }

  private var last: Sample? = null
  private val speeds = Runs()
  private val turns = Runs()
  private val toldAt = HashMap<String, Long>()

  /** Something may be going on. It is sure only when it is over. */
  val busy @Synchronized get() = speeds.on || turns.on

  /** One position. What is found is known one position later. */
  @Synchronized
  fun add(at: Long, speed: Float?, bearing: Float?, accuracy: Float): List<Drive> {
    val before = last
    if (before != null && at <= before.at) return emptyList()
    if (speed == null || accuracy > GOOD_M) {
      clear()
      return emptyList()
    }
    val now = Sample(at, speed.toDouble(), bearing?.toDouble(), accuracy)
    last = now
    if (before == null) return emptyList()
    if (at - before.at > NEAR_MS) {
      speeds.clear()
      turns.clear()
      return emptyList()
    }
    return listOfNotNull(speedOf(before, now), turnOf(before, now)).filter { new(it) }
  }

  @Synchronized
  fun clear() {
    last = null
    speeds.clear()
    turns.clear()
  }

  private fun speedOf(a: Sample, b: Sample): Drive? {
    val change = b.speed - a.speed
    val rate = abs(change) / seconds(a, b)
    val r = speeds.step(a, b, change, rate, rate >= HARD) ?: return null
    if (abs(r.change) < IN_ALL) return null
    // Pulling away with weak GPS looks like a sudden speed-up
    if (r.change > 0 && (r.most > TOO_FAST || r.weakest > EXACT_M)) return null
    return Drive(r.from.at, if (r.change < 0) "brake" else "speedup", round(r.from.speed), round(r.to.speed), round(abs(r.change) / seconds(r.from, r.to)), null)
  }

  private fun turnOf(a: Sample, b: Sample): Drive? {
    if (a.bearing == null || b.bearing == null) {
      turns.clear()
      return null
    }
    val change = (b.bearing - a.bearing + 540) % 360 - 180
    val pull = (a.speed + b.speed) / 2 * abs(change) * PI / 180 / seconds(a, b)
    if (pull > IMPOSSIBLE) {
      turns.clear()
      return null
    }
    val r = turns.step(a, b, change, pull, pull >= SIDEWAYS && minOf(a.speed, b.speed) >= RIDING) ?: return null
    if (abs(r.change) < SHARP_DEGREES) return null
    return Drive(r.from.at, "turn", round(r.from.speed), round(r.to.speed), round(r.most), round(r.change))
  }

  private fun new(d: Drive): Boolean {
    val told = toldAt[d.what]
    if (told != null && d.at - told < REST_MS) return false
    toldAt[d.what] = d.at
    return true
  }

  private fun seconds(a: Sample, b: Sample) = (b.at - a.at) / 1000.0
  private fun round(v: Double) = (v * 100).roundToInt() / 100.0

  private companion object {
    const val HARD = 10 / 3.6 // 10 km/h each second
    const val IN_ALL = 20 / 3.6
    const val TOO_FAST = 18 / 3.6 // 0 to 100 km/h in under 6 seconds
    const val EXACT_M = 15f
    const val RIDING = 20 / 3.6
    const val SIDEWAYS = 4.0 // m/s². A calm corner in the city stays under 3
    const val IMPOSSIBLE = 12.0 // more than tyres can hold
    const val SHARP_DEGREES = 30.0
    const val GOOD_M = 30f
    const val NEAR_MS = 2_500L // positions come every second, or every two with a low battery
    const val REST_MS = 10_000L
  }
}
