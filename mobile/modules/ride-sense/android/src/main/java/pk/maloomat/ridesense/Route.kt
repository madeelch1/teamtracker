package pk.maloomat.ridesense

/** Every position goes through here: which ones are kept, and what the driving was like. */
internal class Route {
  /** spots: in order of time. gpsAt: when a drive began, by the clock of the positions, which may differ from the phone's. */
  class Kept(val spots: List<Spot>, val drives: List<Drive>, private val ahead: Long) {
    fun gpsAt(d: Drive) = d.at + ahead
  }

  private val pace = Pace()
  private val driving = Driving()
  val parked get() = pace.parked

  fun wake() = pace.wake()
  /** Recording stopped, so what comes next does not go on from here. */
  fun stopped() = driving.clear()

  /** madeAt: the counter of the phone since it was switched on, when the position was made. */
  fun add(spot: Spot, madeAt: Long, hasAccuracy: Boolean = true): Kept {
    val drives = driving.add(madeAt, spot.speed, spot.bearing, if (hasAccuracy) spot.accuracy else Float.MAX_VALUE)
    // Before this one is kept, or the ones just before it could no longer be sent in order
    val before = if (driving.busy || drives.isNotEmpty()) pace.around(spot.at) else emptyList()
    return Kept(before + pace.add(spot), drives, spot.at - madeAt)
  }
}
