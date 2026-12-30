package pk.maloomat.ridesense

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ReminderTest {
  private val zone = 5 * 3_600_000L
  private fun pk(day: Int, h: Int, m: Int = 0) = day * 86_400_000L + (h * 60 + m) * 60_000L - zone
  private val day = DutyHours(420, 1320)
  private val night = DutyHours(1200, 300)
  private val off = DutyState(working = false, onBreak = false, ownerWants = false, agreed = null, hours = day, endedAt = null, selfStarted = false)
  private fun reminds(s: DutyState = off, joined: Boolean = true, at: Long = pk(3, 7)) = remindsNow(s, joined, at, zone)

  @Test fun `the next reminder is at the next beginning of the duty hours`() {
    assertEquals(pk(3, 7), day.next(pk(3, 6, 59), zone))
    assertEquals("not the same moment again", pk(4, 7), day.next(pk(3, 7), zone))
    assertEquals(pk(4, 7), day.next(pk(3, 23), zone))
    assertEquals(pk(3, 20), night.next(pk(3, 4), zone))
    assertEquals(pk(4, 20), night.next(pk(3, 20, 1), zone))
  }

  @Test fun `the rider is reminded when duty hours begin, also without automatic start`() {
    assertTrue(reminds())
    assertTrue("Android may be some minutes late", reminds(at = pk(3, 7, 59)))
    assertTrue("a night shift", reminds(off.copy(hours = night), at = pk(3, 20)))
    assertTrue("duty ended yesterday", reminds(off.copy(endedAt = pk(2, 21))))
  }

  @Test fun `planning again does not lose a reminder that Android has not given yet`() {
    assertEquals("the alarm of 7:00 is late", pk(3, 7), remindAt(day, pk(3, 7, 1), zone, planned = pk(3, 7)))
    assertEquals("it was given", pk(4, 7), remindAt(day, pk(3, 7, 1), zone, planned = null))
    assertEquals("much too late", pk(4, 7), remindAt(day, pk(3, 8), zone, planned = pk(3, 7)))
    assertEquals("the hours were changed", pk(3, 20), remindAt(night, pk(3, 7, 1), zone, planned = pk(3, 7)))
    assertEquals(pk(3, 7), remindAt(day, pk(3, 6), zone, planned = pk(3, 7)))
  }

  @Test fun `each single reason keeps it quiet`() {
    assertFalse("no team", reminds(joined = false))
    assertFalse("on duty already", reminds(off.copy(working = true)))
    assertFalse("on a break", reminds(off.copy(onBreak = true)))
    assertFalse("duty was ended in these hours", reminds(off.copy(endedAt = pk(3, 7, 1)), at = pk(3, 7, 5)))
    assertFalse("much too late", reminds(at = pk(3, 8)))
    assertFalse("the hours were changed", reminds(at = pk(3, 6, 59)))
  }
}
