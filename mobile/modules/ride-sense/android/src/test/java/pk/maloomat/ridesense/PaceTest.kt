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
    assertEquals(listOf(0L), keep(at(0.0, 0.0, bearing = 0f, speed = 0.3f), at(2.0, 12.0, bearing = 90f, speed = 0.3f)))
    assertEquals("the same at walking speed is a turn", listOf(20L, 22L), Pace().let { p ->
      listOf(at(20.0, 0.0, bearing = 0f, speed = 3f), at(22.0, 12.0, bearing = 90f, speed = 3f)).flatMap(p::add).map { it.at / 1000 }
    })
  }

  private fun kept(vararg spots: Spot) = Pace().let { p -> spots.flatMap(p::add).map { it.at } }

  @Test fun `a GPS that is a little early still gives one position in four seconds`() {
    assertEquals(listOf(0L, 3_900L, 7_800L), kept(*listOf(0.0, 2.0, 3.9, 5.9, 7.8).map { at(it, it * 11, bearing = 0f) }.toTypedArray()))
  }

  @Test fun `the limits of a turn and of a move`() {
    fun turn(degrees: Float) = kept(at(0.0, 0.0, bearing = 0f), at(2.0, 22.0, bearing = degrees)).size
    assertEquals(listOf(1, 2), listOf(turn(11f), turn(13f)))
    fun move(metres: Double) = kept(at(0.0, 0.0), at(4.0, metres)).size
    assertEquals(listOf(1, 2), listOf(move(9.0), move(11.0)))
  }

  @Test fun `the limits of a place and of a good position`() {
    fun parks(metres: Double) = Pace().let { p ->
      for (i in 0..60) p.add(at(i * 2.0, if (i % 2 == 0) 0.0 else metres, speed = 0f))
      p.parked
    }
    assertEquals(listOf(true, false), listOf(parks(34.0), parks(36.0)))
    assertEquals(listOf(2, 1), listOf(100f, 101f).map { kept(at(0.0, 0.0), at(4.0, 300.0, accuracy = it)).size })
  }

  @Test fun `standing still wakes the app about once a minute`() {
    assertEquals(listOf(0L, 56L, 112L), keep(*(0..80).map { at(it * 2.0, 0.0, speed = 0f) }.toTypedArray()))
  }

  @Test fun `a bad position does not count as movement`() {
    assertEquals(listOf(0L), keep(at(0.0, 0.0), at(4.0, 300.0, accuracy = 250f), at(8.0, 0.0)))
  }

  @Test fun `a weak first position does not delay the first good one`() {
    assertEquals(listOf(2L), keep(at(0.0, 0.0, accuracy = 400f), at(2.0, 0.0, speed = 0f), at(4.0, 0.0, speed = 0f)))
    assertEquals("nor a weak one after a minute", listOf(62L), keep(at(60.0, 0.0, accuracy = 400f), at(62.0, 0.0, speed = 0f)))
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

  @Test fun `with a position every second, a straight road still gives one in four seconds`() {
    assertEquals(listOf(0L, 4L, 8L, 12L), keep(*(0..12).map { at(it * 1.0, it * 11.0, bearing = 0f) }.toTypedArray()))
  }

  @Test fun `with a position every second, a turn is seen over two seconds and gives no more than one in two seconds`() {
    val road = (0..4).map { at(it * 1.0, it * 11.0, bearing = 0f) } + (1..6).map { at(4.0 + it, 44.0 + it * 8.0, it * 8.0, bearing = it * 8f) }
    assertEquals(listOf(0L, 4L, 6L, 8L, 10L), keep(*road.toTypedArray()))
  }

  @Test fun `around hard braking every position is kept, from the last kept one until six seconds after`() {
    assertEquals(listOf(0L, 4L), keep(*(0..6).map { at(it * 1.0, it * 11.0, bearing = 0f) }.toTypedArray()))
    assertEquals(listOf(5L, 6L), pace.around(6_000).map { it.at / 1000 })
    assertEquals("nothing twice", emptyList<Spot>(), pace.around(6_000))
    assertEquals(listOf(7L, 8L, 9L, 10L, 11L, 12L, 16L), keep(*(7..16).map { at(it * 1.0, it * 11.0, bearing = 0f) }.toTypedArray()))
  }

  @Test fun `around hard braking, standing still and bad positions are left out as ever`() {
    keep(at(0.0, 0.0), at(1.0, 11.0, accuracy = 200f))
    assertEquals(emptyList<Spot>(), pace.around(1_000))
    assertEquals(emptyList<Long>(), keep(at(2.0, 3.0), at(3.0, 4.0)))
  }
}
