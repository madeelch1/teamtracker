/** The map needs WebGL2, which a browser can lack or lose for a while. Null then, so the rest of the page goes on. */
export function tryMap<T>(make: () => T): T | null {
  try {
    return make()
  } catch (e) {
    console.warn('No map:', e)
    return null
  }
}
