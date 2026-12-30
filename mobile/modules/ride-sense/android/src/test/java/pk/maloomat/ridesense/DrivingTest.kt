package pk.maloomat.ridesense

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class DrivingTest {
  /** One position a second, with these speeds in km/h. */
  private fun speeds(vararg kmh: Double, everyMs: Long = 1_000, accuracy: Float = 8f) = Driving().let { d ->
    kmh.withIndex().flatMap { (i, v) -> d.add(1_000 + i * everyMs, (v / 3.6).toFloat(), 0f, accuracy) }
  }
  private fun whats(vararg kmh: Double) = speeds(*kmh).map { it.what }

  @Test fun `hard braking is found, with its speeds and the moment it began`() {
    val b = speeds(50.0, 50.0, 38.0, 26.0, 14.0, 13.0).single()
    assertEquals("brake", b.what)
    assertEquals(2_000L, b.at)
    assertEquals(50 / 3.6, b.before, 0.02)
    assertEquals(14 / 3.6, b.after, 0.02)
    assertEquals(12 / 3.6, b.rate, 0.02)
    assertNull(b.degrees)
  }

  @Test fun `braking to a standstill is found`() = assertEquals(listOf("brake"), whats(40.0, 40.0, 25.0, 8.0, 0.0, 0.0))

  @Test fun `normal traffic is not hard braking`() =
    assertEquals(emptyList<String>(), whats(50.0, 50.0, 44.0, 38.0, 32.0, 26.0, 20.0, 14.0, 8.0, 2.0, 0.0, 0.0))

  @Test fun `ten km an hour each second is the limit`() {
    assertEquals(emptyList<String>(), whats(50.0, 50.0, 40.5, 31.0, 21.5, 21.5))
    assertEquals(listOf("brake"), whats(50.0, 50.0, 39.5, 29.0, 18.5, 18.5))
  }

  @Test fun `twenty km an hour in all is the limit`() {
    assertEquals(emptyList<String>(), whats(50.0, 50.0, 31.0, 31.0))
    assertEquals(listOf("brake"), whats(50.0, 50.0, 29.0, 29.0))
  }

  @Test fun `one wrong speed is neither braking nor speeding up`() {
    assertEquals(emptyList<String>(), whats(50.0, 50.0, 20.0, 50.0, 50.0, 50.0))
    assertEquals(emptyList<String>(), whats(40.0, 40.0, 70.0, 40.0, 40.0, 40.0))
  }

  @Test fun `a sudden speed-up is found`() {
    val b = speeds(10.0, 10.0, 22.0, 34.0, 35.0).single()
    assertEquals("speedup", b.what)
    assertEquals(10 / 3.6, b.before, 0.02)
    assertEquals(34 / 3.6, b.after, 0.02)
  }

  @Test fun `a speed-up that no normal vehicle can make is a wrong speed`() {
    assertEquals("6 to 28 km/h in one second", emptyList<String>(), whats(6.0, 6.0, 28.4, 28.0, 27.0))
    assertEquals("18 km/h each second is the limit", listOf("speedup"), whats(5.0, 5.0, 22.5, 40.0, 40.0))
    assertEquals("one step of it is enough", emptyList<String>(), whats(5.0, 5.0, 16.0, 35.0, 36.0))
  }

  @Test fun `a sudden speed-up needs good positions all the way`() {
    fun found(vararg accuracy: Float) = Driving().let { d ->
      listOf(10.0, 10.0, 22.0, 34.0, 35.0).withIndex().flatMap { (i, v) -> d.add(1_000L * (i + 1), (v / 3.6).toFloat(), 0f, accuracy[i]) }.map { it.what }
    }
    assertEquals(listOf("speedup"), found(15f, 15f, 15f, 15f, 15f))
    assertEquals("where it began", emptyList<String>(), found(8f, 16f, 8f, 8f, 8f))
    assertEquals("on the way", emptyList<String>(), found(8f, 8f, 16f, 8f, 8f))
    assertEquals("at its end", emptyList<String>(), found(8f, 8f, 8f, 16f, 8f))
  }

  @Test fun `hard braking keeps its own limits`() {
    assertEquals(listOf("brake"), speeds(50.0, 50.0, 28.0, 28.0, accuracy = 25f).map { it.what })
  }

  @Test fun `with a position every two seconds it is measured each second too`() {
    assertEquals(listOf("brake"), speeds(50.0, 50.0, 28.0, 28.0, everyMs = 2_000).map { it.what })
    assertEquals(emptyList<String>(), speeds(50.0, 50.0, 32.0, 14.0, 14.0, everyMs = 2_000).map { it.what })
  }

  @Test fun `what happened while there was no position is not judged`() {
    val d = Driving()
    val found = listOf(0L to 50f, 1_000L to 50f, 4_000L to 5f, 5_000L to 5f).flatMap { (at, v) -> d.add(at, v / 3.6f, 0f, 8f) }
    assertEquals(emptyList<Drive>(), found)
  }

  @Test fun `weak positions and positions without a speed are not judged`() {
    assertEquals(1, speeds(50.0, 50.0, 38.0, 26.0, 14.0, 13.0, accuracy = 30f).size)
    assertEquals(0, speeds(50.0, 50.0, 38.0, 26.0, 14.0, 13.0, accuracy = 31f).size)
    val d = Driving()
    val found = listOf(50f, 50f, null, 14f, 14f).withIndex().flatMap { (i, v) -> d.add(i * 1_000L, v?.div(3.6f), 0f, 8f) }
    assertEquals(emptyList<Drive>(), found)
  }

  @Test fun `positions out of order change nothing`() {
    val d = Driving()
    for (s in 0..1) d.add(s * 1_000L, 50 / 3.6f, 0f, 8f)
    assertEquals(emptyList<Drive>(), d.add(500, 0f, 0f, 8f))
    assertEquals(1, listOf(2 to 38f, 3 to 26f, 4 to 25f).flatMap { (s, v) -> d.add(s * 1_000L, v / 3.6f, 0f, 8f) }.size)
  }

  @Test fun `the same thing is told once in ten seconds`() {
    val twice = doubleArrayOf(50.0, 50.0, 25.0, 25.0, 30.0, 38.0, 45.0, 50.0, 50.0, 25.0, 25.0)
    assertEquals(1, speeds(*twice).size)
    val later = doubleArrayOf(50.0, 50.0, 25.0, 25.0, 30.0, 35.0, 40.0, 45.0, 50.0, 50.0, 50.0, 50.0, 25.0, 25.0)
    assertEquals(2, speeds(*later).size)
  }

  /** One position a second at this speed, turning to these directions. */
  private fun turns(kmh: Double, vararg bearings: Float) = Driving().let { d ->
    bearings.withIndex().flatMap { (i, b) -> d.add(i * 1_000L, (kmh / 3.6).toFloat(), b, 8f) }
  }

  @Test fun `a sharp turn at speed is found`() {
    val t = turns(40.0, 0f, 0f, 30f, 60f, 90f, 91f).single()
    assertEquals("turn", t.what)
    assertEquals(1_000L, t.at)
    assertEquals(90.0, t.degrees!!, 0.5)
    assertEquals(40 / 3.6, t.before, 0.02)
    assertEquals("the pull to the side", 40 / 3.6 * Math.toRadians(30.0), t.rate, 0.05)
  }

  @Test fun `turning left across north is found too`() = assertEquals(-90.0, turns(40.0, 40f, 40f, 10f, 340f, 310f, 310f).single().degrees!!, 0.5)

  @Test fun `a normal corner is not a sharp turn`() {
    assertEquals("slowly", emptyList<Drive>(), turns(19.0, 0f, 0f, 45f, 90f, 90f))
    assertEquals("widely", emptyList<Drive>(), turns(40.0, 0f, 0f, 15f, 30f, 45f, 60f, 75f, 90f, 90f))
  }

  @Test fun `thirty degrees in all is the limit`() {
    assertEquals(emptyList<Drive>(), turns(60.0, 0f, 0f, 25f, 26f, 27f))
    assertEquals(35.0, turns(60.0, 0f, 0f, 35f, 36f, 37f).single().degrees!!, 0.5)
  }

  @Test fun `a turn right after braking is told too`() {
    val d = Driving()
    val found = listOf(60 to 0f, 60 to 0f, 48 to 0f, 36 to 0f, 36 to 0f, 36 to 40f, 36 to 80f, 36 to 81f, 36 to 82f).withIndex()
      .flatMap { (s, now) -> d.add(s * 1_000L, now.first / 3.6f, now.second, 8f) }
    assertEquals(listOf("brake", "turn"), found.map { it.what })
  }

  @Test fun `changing lane is not a sharp turn`() = assertEquals(emptyList<Drive>(), turns(50.0, 0f, 0f, 25f, 0f, 0f))

  @Test fun `a direction that jumps is a GPS error`() {
    assertEquals(emptyList<Drive>(), turns(40.0, 0f, 0f, 170f, 170f, 170f))
    assertEquals("and back", emptyList<Drive>(), turns(40.0, 0f, 0f, 50f, 0f, 0f))
  }

  @Test fun `nothing goes on after recording stopped`() {
    val d = Driving()
    for ((s, v) in listOf(50f, 50f, 38f, 26f).withIndex()) d.add(s * 1_000L, v / 3.6f, 0f, 8f)
    d.clear()
    assertEquals(emptyList<Drive>(), d.add(4_000, 26 / 3.6f, 0f, 8f))
  }
}
