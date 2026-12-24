package pk.maloomat.ridesense

import org.junit.Assert.assertEquals
import org.junit.Test

class OutboxTest {
  @Test fun `items stay until they are confirmed`() {
    val box = Outbox<String>()
    box.add("a"); box.add("b")
    assertEquals(2 to listOf("a", "b"), box.after(0))
    assertEquals("asking again gives them again", 2 to listOf("a", "b"), box.after(0))
    box.add("c")
    assertEquals(3 to listOf("c"), box.after(2))
    assertEquals(3 to emptyList<String>(), box.after(3))
  }

  @Test fun `the oldest go first when it is full`() {
    val box = Outbox<Int>(limit = 2)
    (1..3).forEach(box::add)
    assertEquals(3 to listOf(2, 3), box.after(0))
  }
}
