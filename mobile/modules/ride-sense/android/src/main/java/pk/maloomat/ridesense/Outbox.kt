package pk.maloomat.ridesense

/**
 * Positions and logs on their way to JavaScript, which may still be starting. Each stays here until JavaScript
 * says it has saved it, so a fault in between loses nothing.
 */
internal class Outbox<T>(private val limit: Int = 2_000) {
  private val waiting = ArrayDeque<Pair<Int, T>>()
  private var number = 0

  @Synchronized
  fun add(item: T) {
    waiting.addLast(++number to item)
    if (waiting.size > limit) waiting.removeFirst()
  }

  /** Forgets everything up to `done`, and returns the number of the last item with the items still waiting. */
  @Synchronized
  fun after(done: Int): Pair<Int, List<T>> {
    while (waiting.isNotEmpty() && waiting.first().first <= done) waiting.removeFirst()
    return number to waiting.map { it.second }
  }
}
