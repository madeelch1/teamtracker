package pk.maloomat.ridesense

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class RulesTest {
  private val zone = 5 * 3_600_000L
  private fun pk(h: Int, m: Int = 0) = 3 * 86_400_000L + (h * 60 + m) * 60_000L - zone
  private val off = DutyState(working = false, onBreak = false, ownerWants = true, agreed = true, hours = DutyHours(420, 1320), endedAt = null, selfStarted = false)
  private fun starts(s: DutyState, driving: Boolean = true, at: Long = pk(9)) = startsDuty(s, driving, at, zone)

  @Test fun `driving in duty hours starts duty when both agreed`() = assertTrue(starts(off))

  @Test fun `each single reason keeps duty off`() {
    assertFalse("walking", starts(off, driving = false))
    assertFalse("already on duty", starts(off.copy(working = true)))
    assertFalse("on a break", starts(off.copy(onBreak = true)))
    assertFalse("the owner did not turn it on", starts(off.copy(ownerWants = false)))
    assertFalse("the rider said no", starts(off.copy(agreed = false)))
    assertFalse("the rider was not asked yet", starts(off.copy(agreed = null)))
    assertFalse("before the duty hours", starts(off, at = pk(6, 59)))
    assertFalse("after End duty today", starts(off.copy(endedAt = pk(8))))
  }

  private val auto = off.copy(working = true, selfStarted = true)

  @Test fun `duty that started by itself ends after the duty hours, once parked`() {
    assertTrue(endsDuty(auto, parked = true, now = pk(22), zoneMs = zone))
    assertFalse("still driving", endsDuty(auto, parked = false, now = pk(22), zoneMs = zone))
    assertFalse("still duty hours", endsDuty(auto, parked = true, now = pk(21, 59), zoneMs = zone))
    assertFalse("the rider started it", endsDuty(auto.copy(selfStarted = false), parked = true, now = pk(23), zoneMs = zone))
    assertFalse("already over", endsDuty(auto.copy(working = false), parked = true, now = pk(23), zoneMs = zone))
  }

  @Test fun `only positions of the last five seconds get what the phone feels now`() {
    assertEquals(listOf(true, true, false), listOf(100_000L, 95_000L, 94_999L).map { feelsNow(it, 100_000L) })
  }
}
