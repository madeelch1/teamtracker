package pk.maloomat.ridesense

import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.hypot

/** One position. bearing: the direction of travel in degrees. */
internal data class Spot(val at: Long, val lat: Double, val lng: Double, val speed: Float?, val bearing: Float?, val accuracy: Float)

/**
 * Decides which positions are worth waking the app for, and when the GPS may rest.
 * The GPS gives one every 2 seconds. On a straight road every second one is dropped, in a turn none,
 * so corners are drawn as they are.
 */
internal class Pace {
  var parked = false
    private set
  private var kept: Spot? = null
  private var seen: Spot? = null
  /** Where the phone has been since `stillFrom`. */
  private var place: Spot? = null
  private var stillFrom = 0L
  private var woken = false

  fun add(spot: Spot): List<Spot> {
    val before = seen
    if (before != null && spot.at <= before.at) return emptyList()
    val last = kept
    val good = spot.accuracy <= GOOD_M
    if (good) {
      seen = spot
      stay(spot)
    }
    if (last == null) return keep(spot)
    val waited = spot.at - last.at
    if (waited >= STILL_MS) return keep(spot)
    if (!good || metres(last, spot) < MOVED_M) return emptyList()
    if (before != null && turned(before, spot)) return if (before.at > last.at) keep(before, spot) else keep(spot)
    return if (waited >= STRAIGHT_MS) keep(spot) else emptyList()
  }

  /** The movement sensor felt something, so look again for a while. */
  fun wake() {
    if (!parked) return
    parked = false
    woken = true // counted from the next position, by its own clock
  }

  private fun keep(vararg spots: Spot): List<Spot> {
    kept = spots.last()
    return spots.asList()
  }

  private fun stay(spot: Spot) {
    if (woken) stillFrom = spot.at - PARKED_AFTER_MS + LOOK_MS
    woken = false
    val here = place
    if (here == null || metres(here, spot) > maxOf(PLACE_M, spot.accuracy * 1.5)) {
      place = spot
      stillFrom = spot.at
      parked = false
    } else if (spot.at - stillFrom >= PARKED_AFTER_MS) {
      parked = true
    }
  }

  private fun turned(a: Spot, b: Spot): Boolean {
    if (a.bearing == null || b.bearing == null || (b.speed ?: 0f) < MOVING_SPEED) return false
    val turn = abs(a.bearing - b.bearing) % 360
    return minOf(turn, 360 - turn) >= TURN_DEGREES
  }

  private fun metres(a: Spot, b: Spot) =
    hypot((b.lat - a.lat) * 111_195, (b.lng - a.lng) * 111_195 * cos(Math.toRadians(a.lat)))

  private companion object {
    const val STRAIGHT_MS = 3_500L // four seconds, with room for a GPS that is a little early
    const val STILL_MS = 55_000L
    const val PARKED_AFTER_MS = 120_000L
    const val LOOK_MS = 45_000L
    const val MOVED_M = 10.0
    const val PLACE_M = 35.0
    const val GOOD_M = 100f
    const val MOVING_SPEED = 2f
    const val TURN_DEGREES = 12f
  }
}
