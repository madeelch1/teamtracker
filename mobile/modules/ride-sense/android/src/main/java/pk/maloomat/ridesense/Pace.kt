package pk.maloomat.ridesense

import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.hypot

/** One position. bearing: the direction of travel in degrees. */
internal data class Spot(val at: Long, val lat: Double, val lng: Double, val speed: Float?, val bearing: Float?, val accuracy: Float)

/**
 * Decides which positions are worth waking the app for, and when the GPS may rest.
 * The GPS gives one every second or two. On a straight road one in four seconds is kept, in a turn one in two,
 * so corners are drawn as they are, and around hard braking all of them.
 */
internal class Pace {
  var parked = false
    private set
  private var kept: Spot? = null
  /** The good ones of the last seconds. */
  private val recent = ArrayDeque<Spot>()
  private var allUntil = 0L
  /** Where the phone has been since `stillFrom`. */
  private var place: Spot? = null
  private var stillFrom = 0L
  private var woken = false

  fun add(spot: Spot): List<Spot> {
    val newest = recent.lastOrNull()
    if (newest != null && spot.at <= newest.at) return emptyList()
    if (spot.accuracy > GOOD_M) return emptyList()
    val last = kept
    // Compared over about two seconds: from one second to the next even a sharp corner turns little
    val before = recent.lastOrNull { spot.at - it.at >= TURN_MS } ?: newest
    recent.addLast(spot)
    while (spot.at - recent.first().at > RECENT_MS) recent.removeFirst()
    stay(spot)
    if (last == null) return keep(spot)
    val waited = spot.at - last.at
    if (waited >= STILL_MS) return keep(spot)
    if (metres(last, spot) < MOVED_M) return emptyList()
    if (spot.at <= allUntil) return keep(spot)
    if (before != null && waited >= TURN_MS && turned(before, spot)) return if (before.at > last.at) keep(before, spot) else keep(spot)
    return if (waited >= STRAIGHT_MS) keep(spot) else emptyList()
  }

  /** Something happened at this time, such as hard braking. Gives those since the last kept one, and keeps all for some seconds. */
  fun around(at: Long): List<Spot> {
    allUntil = at + AFTER_MS
    val from = kept ?: return emptyList()
    val held = recent.filter { it.at > from.at && metres(from, it) >= MOVED_M }
    return if (held.isEmpty()) held else keep(*held.toTypedArray())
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
    const val TURN_MS = 1_500L
    const val RECENT_MS = 10_000L
    const val AFTER_MS = 6_000L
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
