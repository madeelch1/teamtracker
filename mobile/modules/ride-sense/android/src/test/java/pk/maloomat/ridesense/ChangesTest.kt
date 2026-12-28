package pk.maloomat.ridesense

import org.junit.Assert.assertEquals
import org.junit.Test

class ChangesTest {
  @Test fun `only news is told`() {
    val c = Change<String>()
    assertEquals(listOf(true, false, true, false, true), listOf("wifi", "wifi", "off", "off", "wifi").map(c::to))
    c.forget()
    assertEquals(true, c.to("wifi"))
  }

  @Test fun `a low battery is told at 20, 10 and 5 percent`() {
    val low = LowBattery()
    assertEquals(listOf(null, 20, null, 10, null, 5, null), listOf(21, 20, 15, 9, 8, 3, 1).map(low::step))
  }

  @Test fun `a phone that skips levels tells the lowest one`() = assertEquals(5, LowBattery().step(4))

  @Test fun `told again only after it was charged, not when it goes up and down a little`() {
    val low = LowBattery()
    assertEquals(listOf(20, null, null, null, 20), listOf(20, 21, 20, 40, 19).map(low::step))
  }

  @Test fun `a phone that cannot tell its level is not low`() =
    assertEquals(listOf(null, null), listOf(Int.MIN_VALUE, -1).map(LowBattery()::step))

  @Test fun `GPS is weak after three minutes without a good position`() =
    assertEquals(listOf(false, true), listOf(179_999L, 180_000L).map { isWeak(1_000, 1_000 + it) })
}
