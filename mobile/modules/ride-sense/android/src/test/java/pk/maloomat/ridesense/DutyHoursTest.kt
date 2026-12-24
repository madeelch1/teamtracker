package pk.maloomat.ridesense

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class DutyHoursTest {
  private val zone = 5 * 3_600_000L
  private val day = 86_400_000L
  /** A time in Pakistan on day d. */
  private fun pk(d: Int, h: Int, m: Int = 0) = d * day + (h * 60 + m) * 60_000L - zone
  private val shift = DutyHours(420, 1320)
  private val night = DutyHours(1320, 360)

  @Test fun `the day shift runs from 7 AM until 10 PM`() {
    assertNull(shift.start(pk(3, 6, 59), zone))
    assertEquals(pk(3, 7), shift.start(pk(3, 7), zone))
    assertEquals(pk(3, 7), shift.start(pk(3, 21, 59), zone))
    assertNull(shift.start(pk(3, 22), zone))
  }

  @Test fun `a night shift belongs to the evening it began`() {
    assertEquals(pk(3, 22), night.start(pk(3, 23), zone))
    assertEquals(pk(3, 22), night.start(pk(4, 5, 59), zone))
    assertNull(night.start(pk(4, 6), zone))
    assertNull(night.start(pk(4, 21, 59), zone))
  }

  @Test fun `duty starts by itself only in duty hours`() {
    assertTrue(shift.mayStart(pk(3, 8), zone, null))
    assertFalse(shift.mayStart(pk(3, 23), zone, null))
  }

  @Test fun `after End duty it waits for the next duty hours`() {
    assertFalse(shift.mayStart(pk(3, 18), zone, pk(3, 15)))
    assertFalse(shift.mayStart(pk(3, 18), zone, pk(3, 7)))
    assertTrue(shift.mayStart(pk(4, 8), zone, pk(3, 15)))
    assertFalse(night.mayStart(pk(4, 2), zone, pk(3, 23)))
    assertTrue(night.mayStart(pk(4, 23), zone, pk(4, 2)))
  }
}
