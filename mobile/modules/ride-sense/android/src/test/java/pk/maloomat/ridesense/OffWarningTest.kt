package pk.maloomat.ridesense

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import pk.maloomat.ridesense.OffWarning.Say.BACK
import pk.maloomat.ridesense.OffWarning.Say.LOUD
import pk.maloomat.ridesense.OffWarning.Say.NOTHING

class OffWarningTest {
  private val min = 60_000L
  private val t0 = 5_000L

  @Test fun `sounds at once, after two and after five minutes, then never again`() {
    val w = OffWarning()
    val loud = (0L..60 * min step 10_000L).filter { w.step(true, t0 + it) == LOUD }
    assertEquals(listOf(0L, 2 * min, 5 * min), loud)
  }

  @Test fun `looking again a moment later makes no second sound`() {
    val w = OffWarning()
    assertEquals(listOf(LOUD, NOTHING, NOTHING), listOf(0L, 1L, 2 * min - 1).map { w.step(true, t0 + it) })
  }

  @Test fun `after a long sleep one sound makes up for those that were missed`() {
    val w = OffWarning()
    w.step(true, t0)
    assertEquals(listOf(LOUD, NOTHING, NOTHING), listOf(9 * min, 9 * min + 1, 30 * min).map { w.step(true, t0 + it) })
  }

  @Test fun `location on again is told once, and only after a warning`() {
    val w = OffWarning()
    assertEquals(NOTHING, w.step(false, t0))
    w.step(true, t0 + min)
    assertEquals(listOf(BACK, NOTHING), listOf(2L, 3L).map { w.step(false, t0 + it * min) })
  }

  @Test fun `switched off again it warns from the beginning`() {
    val w = OffWarning()
    w.step(true, t0)
    w.step(false, t0 + min)
    assertEquals(listOf(LOUD, NOTHING, LOUD), listOf(2L, 3L, 4L).map { w.step(true, t0 + it * min) })
  }

  @Test fun `it says how long to wait for the next sound`() {
    val w = OffWarning()
    assertNull(w.wait(t0))
    w.step(true, t0)
    assertEquals(2 * min, w.wait(t0))
    w.step(true, t0 + 2 * min)
    assertEquals(2 * min, w.wait(t0 + 3 * min))
    w.step(true, t0 + 5 * min)
    assertNull(w.wait(t0 + 5 * min))
  }

  @Test fun `a break ends the warning without telling that location is back`() {
    val w = OffWarning()
    w.step(true, t0)
    w.forget()
    assertNull(w.wait(t0 + min))
    assertEquals(NOTHING, w.step(false, t0 + min))
  }
}
