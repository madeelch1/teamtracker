package pk.maloomat.ridesense

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.PI
import kotlin.math.sin

class BrakesTest {
  /** Rides for 40 seconds with 50 readings a second and a speed every 2 seconds. push: what the phone feels to the front. */
  private fun ride(speed: (Double) -> Double, push: (Double) -> Double = { 0.0 }, up: (Double) -> Double = { 0.0 }, turn: Float = 0.1f): List<Brake> {
    val brakes = Brakes()
    val found = mutableListOf<Brake>()
    for (ms in 0L..40_000L step 20) {
      val t = ms / 1000.0
      brakes.feel(ms, push(t).toFloat(), 0f, (9.81 + up(t)).toFloat())
      brakes.turn(ms, turn)
      if (ms % 2_000 == 0L) {
        brakes.speed(ms, speed(t).toFloat())
        brakes.take(ms)?.let(found::add)
      }
    }
    return found
  }
  /** From 14 m/s to a stop in two and a half seconds. */
  private val stopping = { t: Double -> (14 - 5.6 * (t - 20)).coerceIn(0.0, 14.0) }
  private val pushed = { t: Double -> if (t in 20.0..22.5) 5.6 else 0.0 }

  @Test fun `hard braking is found once, with the speeds around it`() {
    val b = ride(stopping, pushed).single()
    assertEquals(20_000.0, b.at.toDouble(), 700.0)
    assertEquals("felt", b.by)
    assertEquals(14.0, b.before, 0.1)
    assertEquals(0.0, b.after!!, 0.1)
    assertTrue("${b.peak}", b.peak in 3.5..6.0)
    assertTrue("the shape shows calm before it: ${b.shape}", b.shape.first()!! < 0.5 && b.shape.filterNotNull().max() == b.peak)
  }

  @Test fun `the phone may lie in any direction`() {
    val brakes = Brakes()
    for (ms in 0L..30_000L step 20) {
      val t = ms / 1000.0
      brakes.feel(ms, 9.81f, pushed(t).toFloat(), 0f) // standing in a pocket
      if (ms % 2_000 == 0L) brakes.speed(ms, stopping(t).toFloat())
    }
    assertNotNull(brakes.take(30_000))
  }

  @Test fun `soft braking is none`() {
    assertEquals(emptyList<Brake>(), ride({ t -> (14 - 1.5 * (t - 20)).coerceIn(0.0, 14.0) }, { t -> if (t in 20.0..29.0) 1.5 else 0.0 }))
  }

  @Test fun `bumps and an engine are none`() {
    val road = { t: Double -> 5 * sin(2 * PI * 9 * t) + 3 * sin(2 * PI * 23 * t) }
    assertEquals(emptyList<Brake>(), ride({ 12.0 }, up = road))
    assertEquals(emptyList<Brake>(), ride({ 12.0 }, push = road))
  }

  @Test fun `a phone picked up while standing is none`() {
    assertEquals(emptyList<Brake>(), ride({ 0.5 }, pushed))
  }

  @Test fun `a phone handled at a red light does not hide the braking after it`() {
    val b = ride({ t -> if (t < 14) 0.0 else stopping(t) }, { t -> if (t in 8.0..9.5) 6.0 else pushed(t) }).single()
    assertEquals(20_000.0, b.at.toDouble(), 700.0)
  }

  @Test fun `found by the speed alone when the phone felt nothing`() {
    assertEquals("speed", ride(stopping).single().by)
  }

  @Test fun `how hard it shook and turned is kept`() {
    val b = ride(stopping, pushed, up = { t -> if (t in 21.0..21.05) 30.0 else 0.0 }, turn = 2.5f).single()
    assertTrue("${b.jolt}", b.jolt > 35)
    assertEquals(2.5, b.turn!!, 0.01)
  }

  @Test fun `nothing before the speeds after it are known, and nothing twice`() {
    val brakes = Brakes()
    for (ms in 0L..24_000L step 20) {
      brakes.feel(ms, pushed(ms / 1000.0).toFloat(), 0f, 9.81f)
      if (ms % 2_000 == 0L) brakes.speed(ms, stopping(ms / 1000.0).toFloat())
    }
    assertNull(brakes.take(24_000))
    assertNotNull(brakes.take(30_000))
    assertNull(brakes.take(32_000))
  }

  @Test fun `shaking all the time gives at most one in half a minute`() {
    val brakes = Brakes()
    var found = 0
    for (ms in 0L..120_000L step 20) {
      brakes.feel(ms, if (ms / 3_000 % 2 == 0L) 6f else -6f, 0f, 9.81f)
      if (ms % 2_000 == 0L) {
        brakes.speed(ms, 12f)
        if (brakes.take(ms) != null) found++
      }
    }
    assertTrue("$found", found in 2..4)
  }

  @Test fun `after a sleep of the sensor it learns anew which way is down`() {
    val brakes = Brakes()
    for (ms in 0L..10_000L step 20) brakes.feel(ms, 0f, 0f, 9.81f)
    for (ms in 60_000L..75_000L step 20) brakes.feel(ms, 9.81f, 0f, 0f)
    for (ms in 58_000L..76_000L step 2_000) brakes.speed(ms, 10f)
    assertNull(brakes.take(80_000))
  }

  @Test fun `also after a short sleep, when the phone lies differently`() {
    val brakes = Brakes()
    for (ms in 0L..10_000L step 20) brakes.feel(ms, 0f, 0f, 9.81f)
    for (ms in 13_000L..25_000L step 20) brakes.feel(ms, 9.81f, 0f, 0f)
    for (ms in 8_000L..30_000L step 2_000) brakes.speed(ms, 10f)
    assertNull(brakes.take(30_000))
  }

  @Test fun `the gyroscope may hand over its readings two seconds late`() {
    val brakes = Brakes()
    for (ms in 0L..30_000L step 20) {
      val t = ms / 1000.0
      brakes.feel(ms, pushed(t).toFloat(), 0f, 9.81f)
      val late = ms - 2_000
      if (late >= 0) brakes.turn(late, if (late in 20_400L..20_600L) 2.5f else 0.1f)
      if (ms % 2_000 == 0L) brakes.speed(ms, stopping(t).toFloat())
    }
    assertEquals(2.5, brakes.take(30_000)!!.turn!!, 0.01)
  }
}
