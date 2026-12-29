package pk.maloomat.ridesense

import org.junit.Assert.assertEquals
import org.junit.Test

class RouteTest {
  private val route = Route()
  private var metres = 0.0
  /** One position a second at this speed in km/h. */
  private fun add(second: Int, kmh: Double): Route.Kept {
    metres += kmh / 3.6
    return route.add(Spot(second * 1_000L, 24.86 + metres / 111_195, 67.01, (kmh / 3.6).toFloat(), 0f, 8f), 500_000L + second * 1_000L)
  }

  /** Braking may be found on a position that is kept anyway, or on one that is not. */
  @Test fun `every position of a hard braking is kept, in order, whenever it is found`() {
    for (offset in 0..3) {
      val route = RouteTest()
      val from = 12 + offset
      val speeds = (0..from).map { it to 60.0 } + listOf(from + 1 to 49.0, from + 2 to 38.0) + (from + 3..from + 12).map { it to 38.0 }
      val kept = speeds.map { (s, v) -> route.add(s, v) }
      val seconds = kept.flatMap { it.spots }.map { (it.at / 1_000).toInt() }
      assertEquals(seconds.sorted().distinct(), seconds)
      val drive = kept.flatMap { it.drives }.single()
      assertEquals("brake", drive.what)
      assertEquals("by the counter of the phone", 500_000L + from * 1_000L, drive.at)
      assertEquals("by the clock of the positions", from * 1_000L, kept.single { it.drives.isNotEmpty() }.gpsAt(drive))
      assertEquals("offset $offset", (from + 1..from + 8).toList(), seconds.filter { it in from + 1..from + 8 })
    }
  }

  @Test fun `without hard braking one in four seconds is kept`() {
    val kept = (0..12).flatMap { add(it, 60.0).spots }
    assertEquals(listOf(0L, 4L, 8L, 12L), kept.map { it.at / 1_000 })
  }

  @Test fun `a position of unknown accuracy is kept, but not used to judge the driving`() {
    val drives = listOf(50f, 50f, 38f, 26f, 14f, 13f).withIndex().flatMap { (s, v) ->
      route.add(Spot(s * 1_000L, 24.86 + s * 0.0001, 67.01, v / 3.6f, 0f, 0f), s * 1_000L, hasAccuracy = false).drives
    }
    assertEquals(emptyList<Drive>(), drives)
  }
}
