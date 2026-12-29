package pk.maloomat.ridesense

import org.junit.Assert.assertEquals
import org.junit.Test

class GpsPaceTest {
  private val pace = GpsPace()
  private fun every(kmh: Double?, percent: Int? = 80, parked: Boolean = false, wakes: Boolean = true, second: Int = 0) =
    pace.every(parked, kmh?.let { (it / 3.6).toFloat() }, percent, wakes, second * 1_000L)

  @Test fun `every second above 20 km an hour, every two seconds below`() {
    assertEquals(2_000L, every(19.0))
    assertEquals(1_000L, every(21.0))
  }

  @Test fun `it does not change to and fro around 20`() {
    every(25.0)
    assertEquals(1_000L, every(16.0, second = 60))
    every(14.0, second = 61)
    assertEquals(2_000L, every(14.0, second = 67))
    assertEquals(2_000L, every(19.0, second = 68))
  }

  @Test fun `braking to a standstill is seen every second until the end`() {
    every(50.0, second = 0)
    for (s in 1..6) assertEquals("second $s", 1_000L, every(0.0, second = s))
    assertEquals(2_000L, every(0.0, second = 7))
    every(50.0, second = 10)
    every(10.0, second = 11)
    every(30.0, second = 14)
    assertEquals("riding on in between", 1_000L, every(10.0, second = 18))
  }

  @Test fun `with less than 20 percent of battery every two seconds is enough`() {
    assertEquals(1_000L, every(50.0, percent = 20))
    assertEquals(2_000L, every(50.0, percent = 19))
    assertEquals("a phone that cannot tell", 1_000L, every(50.0, percent = null))
  }

  @Test fun `a position without a speed changes nothing`() {
    assertEquals(2_000L, every(null))
    every(50.0)
    assertEquals(1_000L, every(null))
  }

  @Test fun `parked it rests, and starts slowly again`() {
    every(50.0)
    assertEquals(60_000L, every(0.0, parked = true))
    assertEquals("without a sensor that wakes it", 15_000L, every(0.0, parked = true, wakes = false))
    assertEquals(2_000L, every(null))
  }
}
