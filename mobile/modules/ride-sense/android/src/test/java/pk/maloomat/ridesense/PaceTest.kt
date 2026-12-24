package pk.maloomat.ridesense

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PaceTest {
  private val pace = Pace()
  /** metres north and east of a corner, at a time in seconds */
  private fun at(s: Double, north: Double, east: Double = 0.0, bearing: Float? = null, accuracy: Float = 8f, speed: Float? = 10f) =
    Spot((s * 1000).toLong(), 24.86 + north / 111_195, 67.01 + east / (111_195 * 0.9073), speed, bearing, accuracy)
  private fun keep(vararg spots: Spot) = spots.flatMap { pace.add(it) }.map { it.at / 1000 }

  @Test fun `on a straight road one position in four seconds is kept`() {
    assertEquals(listOf(0L, 4L, 8L, 12L), keep(*(0..6).map { at(it * 2.0, it * 22.0, bearing = 0f) }.toTypedArray()))
  }

  @Test fun `in a turn every position is kept, with the one just before it`() {
    val road = arrayOf(
      at(0.0, 0.0, bearing = 0f), at(2.0, 22.0, bearing = 0f), at(4.0, 44.0, bearing = 0f), at(6.0, 66.0, bearing = 0f),
      at(8.0, 80.0, 10.0, bearing = 45f), at(10.0, 85.0, 30.0, bearing = 85f), at(12.0, 85.0, 52.0, bearing = 88f), at(14.0, 85.0, 74.0, bearing = 88f),
    )
    assertEquals(listOf(0L, 4L, 6L, 8L, 10L, 14L), keep(*road))
  }

  @Test fun `turning across north is a small turn`() {
    assertEquals(listOf(0L, 4L), keep(at(0.0, 0.0, bearing = 358f), at(2.0, 22.0, bearing = 3f), at(4.0, 44.0, bearing = 358f)))
  }

  @Test fun `the direction of a phone that hardly moves means nothing`() {
    assertEquals(listOf(0L), keep(at(0.0, 0.0, bearing = 0f, speed = 0.3f), at(2.0, 1.0, bearing = 90f, speed = 0.3f), at(4.0, 2.0, bearing = 200f, speed = 0.3f)))
  }

  @Test fun `standing still wakes the app about once a minute`() {
    assertEquals(listOf(0L, 56L, 112L), keep(*(0..80).map { at(it * 2.0, 0.0, speed = 0f) }.toTypedArray()))
  }

  @Test fun `a bad position does not count as movement`() {
    assertEquals(listOf(0L), keep(at(0.0, 0.0), at(4.0, 300.0, accuracy = 250f), at(8.0, 0.0)))
  }

  @Test fun `two minutes in one place is parked, and driving off ends it`() {
    for (i in 0..59) pace.add(at(i * 2.0, (i % 2) * 10.0, speed = 0f))
    assertFalse(pace.parked)
    pace.add(at(120.0, 0.0, speed = 0f))
    assertTrue(pace.parked)
    assertEquals(listOf(180L), keep(at(180.0, 0.0, speed = 0f)))
    assertTrue(pace.parked)
    pace.add(at(240.0, 200.0))
    assertFalse(pace.parked)
  }

  @Test fun `while parked, one bad position does not wake the GPS`() {
    for (i in 0..60) pace.add(at(i * 2.0, 0.0, speed = 0f))
    pace.add(at(180.0, 90.0, accuracy = 95f, speed = 0f))
    assertTrue(pace.parked)
  }

  @Test fun `movement wakes the GPS at once, and a false alarm parks again after 45 seconds`() {
    for (i in 0..60) pace.add(at(i * 2.0, 0.0, speed = 0f))
    pace.wake()
    assertFalse(pace.parked)
    pace.add(at(200.0, 0.0, speed = 0f))
    pace.add(at(244.0, 0.0, speed = 0f))
    assertFalse(pace.parked)
    pace.add(at(246.0, 0.0, speed = 0f))
    assertTrue(pace.parked)
  }

  @Test fun `slow walking is not parked`() {
    for (i in 0..90) pace.add(at(i * 2.0, i * 2.0, speed = 1f))
    assertFalse(pace.parked)
  }

  @Test fun `positions out of order are left out`() {
    assertEquals(listOf(10L), keep(at(10.0, 0.0), at(5.0, 100.0), at(10.0, 100.0)))
  }
}
