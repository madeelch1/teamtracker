package pk.maloomat.ridesense

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class AirLogTest {
  private val log = AirLog()

  @Test fun `one log a minute, with the average of every ten seconds`() {
    val done = (0L..60L).mapNotNull { log.add(5_000 + it * 1_000, if (it % 2 == 0L) 1009f else 1010f) }
    assertEquals(listOf(Air(5_000, List(6) { 1009.5 })), done)
  }

  @Test fun `ten seconds without a reading stay empty, so the others keep their time`() {
    log.add(0, 1010f)
    log.add(25_000, 1008f)
    assertEquals(Air(0, listOf(1010.0, null, 1008.0)), log.take())
  }

  @Test fun `after a long sleep the next log begins at the next reading`() {
    log.add(0, 1010f)
    assertEquals(Air(0, listOf(1010.0)), log.add(500_000, 1000f))
    assertEquals(Air(500_000, listOf(1000.0)), log.take())
  }

  @Test fun `nothing twice, and nothing from nonsense`() {
    log.add(0, 1010f)
    log.take()
    assertNull(log.take())
    for (bad in listOf(0f, Float.NaN, 5_000f)) log.add(1_000, bad)
    assertNull(log.take())
  }

  @Test fun `kept to a hundredth, which is about eight centimetres`() {
    log.add(0, 1010.1267f)
    assertEquals(listOf(1010.13), log.take()!!.hPa)
  }
}
