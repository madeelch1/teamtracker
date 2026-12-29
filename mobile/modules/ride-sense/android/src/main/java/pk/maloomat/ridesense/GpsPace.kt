package pk.maloomat.ridesense

/** How often to ask for a position. Often enough to see hard braking, without draining a battery that is low. */
internal class GpsPace {
  private var fast = false
  private var fastAt = 0L

  /** speed in m/s. percent: of the battery, null when this phone cannot tell. wakes: a sensor tells when a parked phone moves. now: any clock that only goes forward. */
  fun every(parked: Boolean, speed: Float?, percent: Int?, wakes: Boolean, now: Long): Long {
    if (parked) {
      fast = false
      return if (wakes) PARKED_MS else PARKED_BLIND_MS
    }
    if (speed != null) {
      if (speed >= if (fast) SLOW else FAST) {
        fast = true
        fastAt = now
      } else if (now - fastAt > GO_ON_MS) fast = false
    }
    return if (fast && (percent == null || percent >= LOW_PERCENT)) EVERY_SECOND_MS else MOVING_MS
  }

  companion object {
    const val EVERY_SECOND_MS = 1_000L
    const val MOVING_MS = 2_000L
    private const val PARKED_MS = 60_000L
    private const val PARKED_BLIND_MS = 15_000L // no sensor to wake the GPS, so it must look more often
    private const val FAST = 20 / 3.6f
    private const val SLOW = 15 / 3.6f // lower, so it does not change to and fro
    private const val GO_ON_MS = 6_000L // so that braking to a standstill is seen until its end
    private const val LOW_PERCENT = 20
  }
}
