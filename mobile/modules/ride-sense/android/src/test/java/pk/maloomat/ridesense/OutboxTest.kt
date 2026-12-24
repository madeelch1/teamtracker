package pk.maloomat.ridesense

import org.junit.Assert.assertEquals
import org.junit.Test

class OutboxTest {
  @Test fun `items stay until they are confirmed`() {
    val box = Outbox<String>()
    box.add("a"); box.add("b")
    assertEquals(2 to listOf("a", "b"), box.all())
    assertEquals("asking again gives them again", 2 to listOf("a", "b"), box.all())
    box.add("c")
    box.saved(2)
    assertEquals(3 to listOf("c"), box.all())
    box.saved(3)
    assertEquals(3 to emptyList<String>(), box.all())
  }

  @Test fun `the oldest go first when it is full`() {
    val box = Outbox<Int>(limit = 2)
    (1..3).forEach(box::add)
    assertEquals(3 to listOf(2, 3), box.all())
  }
}
