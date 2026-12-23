package pk.maloomat.ridesense

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Random
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin

class StepRhythmTest {
  private val noise = Random(7)

  /** Feeds `seconds` of a made-up movement, added to gravity, and reads the result at the end. */
  private fun feel(seconds: Int = 10, everyMs: Long = 20, rough: Double = 0.2, push: (Double) -> Double): Rhythm? {
    val r = StepRhythm()
    for (t in 0L..seconds * 1000L step everyMs)
      r.add(t, 0.3f, 0.2f, (9.81 + push(t / 1000.0) + rough * noise.nextGaussian()).toFloat())
    return r.read(seconds * 1000L)
  }
  /** A heel strike and its echo, at this many steps a second. */
  private fun steps(perSecond: Double, strength: Double = 4.0): (Double) -> Double = { t ->
    val since = (t * perSecond % 1.0) / perSecond
    strength * exp(-since * 12) * sin(2 * PI * 5 * since) + strength / 3 * sin(2 * PI * perSecond * t)
  }

  @Test fun `walking is felt at its own pace`() {
    for (pace in listOf(1.5, 1.8, 2.1, 2.5)) assertEquals("at $pace", pace, feel(push = steps(pace))!!.cadence, 0.15)
  }

  @Test fun `walking is felt when the phone gives more or fewer readings`() {
    assertEquals(1.9, feel(everyMs = 5, push = steps(1.9))!!.cadence, 0.15)
    assertEquals(1.9, feel(everyMs = 60, push = steps(1.9))!!.cadence, 0.2)
  }

  @Test fun `a phone lying still has no rhythm and hardly shakes`() {
    val r = feel(rough = 0.05) { 0.0 }!!
    assertEquals(0.0, r.cadence, 0.0)
    assertTrue("${r.shake}", r.shake < 0.2)
  }

  @Test fun `a rough road shakes the phone without a rhythm`() {
    var last = 0.0
    var wrong = 0
    repeat(40) {
      // Bumps that fade, at random moments
      val r = feel(rough = 0.8) { last = last * 0.7 + noise.nextGaussian() * 1.5; last }!!
      assertTrue(r.shake > 1)
      if (r.cadence > 0) wrong++
    }
    assertTrue("$wrong of 40 rough roads felt like walking", wrong <= 2)
  }

  @Test fun `an engine shakes too fast to be steps`() {
    for (hz in listOf(4.0, 6.0, 8.0, 11.0, 15.0, 20.0, 27.0, 45.0)) assertEquals("at $hz", 0.0, feel { t -> 3 * sin(2 * PI * hz * t) }!!.cadence, 0.0)
  }

  @Test fun `a light step in the hand is felt too`() {
    assertEquals(1.8, feel(push = steps(1.8, strength = 2.0))!!.cadence, 0.15)
  }

  @Test fun `steps are 1,3 to 3 a second, slower swaying and faster shaking are not`() {
    for (pace in listOf(1.35, 2.9)) assertEquals("at $pace", pace, feel(push = steps(pace))!!.cadence, 0.15)
    for (hz in listOf(1.0, 3.3)) assertEquals("at $hz", 0.0, feel { t -> 3 * sin(2 * PI * hz * t) }!!.cadence, 0.0)
  }

  @Test fun `a tiny rhythm, such as in a parked car, is not steps`() {
    assertEquals(0.0, feel(rough = 0.05) { t -> 0.2 * sin(2 * PI * 1.8 * t) }!!.cadence, 0.0)
  }

  @Test fun `two seconds, or seven readings a second, are too few to tell`() {
    assertNull(feel(seconds = 2, push = steps(1.8)))
    assertNull(feel(everyMs = 150, push = steps(1.8)))
  }

  @Test fun `one bump is not walking`() {
    assertEquals(0.0, feel { t -> if (t in 6.0..6.3) 12.0 else 0.0 }!!.cadence, 0.0)
  }

  @Test fun `after the walk ends the rhythm goes`() {
    assertEquals(0.0, feel(seconds = 20) { t -> if (t < 13) steps(1.9)(t) else 0.0 }!!.cadence, 0.0)
  }

  @Test fun `old or few readings give nothing, instead of a guess`() {
    val r = StepRhythm()
    assertNull(r.read(1000))
    for (t in 0L..10_000L step 40) r.add(t, 0f, 0f, 9.8f)
    assertNotNull(r.read(10_000))
    assertNull("the sensor slept for 8 seconds", r.read(18_000))
    r.clear()
    assertNull(r.read(10_000))
  }
}
