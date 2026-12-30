import { test } from 'node:test'
import assert from 'node:assert/strict'
import { arrowsOn, frame, grow, roomFor, tilesIn, toPlace, toScreen, zoomAt, type View } from './flatMap.ts'

const view: View = { center: [67.1, 24.9], zoom: 12, width: 800, height: 600 }
const near = (a: number[], b: number[], by = 1e-6) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= by, `${a} is not ${b}`))

test('the middle of the view is the middle of the screen, north is up and east is right', () => {
  near(toScreen(view, [67.1, 24.9]), [400, 300])
  assert.ok(toScreen(view, [67.2, 24.9])[0] > 400)
  assert.ok(toScreen(view, [67.1, 25])[1] < 300)
})
test('the scale is that of the 3D map: 512 pixels for the whole world at zoom 0, doubled with each step', () => {
  const at = (zoom: number) => toScreen({ center: [0, 0], zoom, width: 0, height: 0 }, [180, 0])[0]
  near([at(0), at(1), at(3)], [256, 512, 2048])
  near([toScreen({ center: [0, 0], zoom: 0, width: 0, height: 0 }, [0, 85.0511287798])[1]], [-256], 1e-3)
})
test('a point on the screen is found back on the ground', () => {
  for (const p of [[0, 0], [799, 10], [123, 456]] as const) near(toScreen(view, toPlace(view, [p[0], p[1]])), [...p], 1e-6)
})
test('a route is framed inside the free part of the screen', () => {
  const room = { top: 110, bottom: 120, left: 350, right: 100 }
  const [west, south, east, north] = [67.0, 24.8, 67.2, 25.0]
  const framed = { ...view, ...frame(view, [west, south, east, north], room, 15) }
  const [x1, y1] = toScreen(framed, [west, north])
  const [x2, y2] = toScreen(framed, [east, south])
  assert.ok(x1 >= 350 - 1e-6 && x2 <= 700 + 1e-6 && y1 >= 110 - 1e-6 && y2 <= 480 + 1e-6, String([x1, y1, x2, y2]))
  assert.ok(Math.abs(x2 - x1 - 350) < 1e-6 || Math.abs(y2 - y1 - 370) < 1e-6, 'as large as there is room for')
  near([(x1 + x2) / 2, (y1 + y2) / 2], [525, 295])
})
test('a single place, or a panel wider than the screen, does not zoom without end', () => {
  const room = { top: 40, bottom: 40, left: 40, right: 40 }
  assert.equal(frame(view, [67.1, 24.9, 67.1, 24.9], room, 15).zoom, 15)
  const small = frame({ ...view, width: 60, height: 60 }, [67, 24.8, 67.2, 25], room, 15)
  assert.ok(small.zoom >= 0 && small.zoom <= 15 && small.center.every(Number.isFinite))
})
test('zooming keeps the place under the pointer where it is', () => {
  const under = toPlace(view, [100, 50])
  const next = { ...view, ...zoomAt(view, 1.5, [100, 50]) }
  assert.equal(next.zoom, 13.5)
  near(toScreen(next, under), [100, 50], 1e-6)
  assert.equal(zoomAt(view, 99, [1, 1]).zoom, 19)
  assert.equal(zoomAt(view, -99, [1, 1]).zoom, 0)
})
test('the tiles cover the whole screen and no more than needed', () => {
  const tiles: { z: number; x: number; y: number; left: number; top: number; size: number }[] = tilesIn(view)
  assert.ok(tiles.length <= 12, String(tiles.length))
  assert.ok(tiles.every((t) => t.z === 12 && t.size === 512))
  for (const [x, y] of [[0, 0], [799, 0], [0, 599], [799, 599], [400, 300]])
    assert.equal(tiles.filter((t) => x >= t.left && x < t.left + t.size && y >= t.top && y < t.top + t.size).length, 1, `${x},${y}`)
})
test('beyond zoom 14 the tiles of 14 are drawn larger, and none lie outside the world', () => {
  assert.ok(tilesIn({ ...view, zoom: 16 }).every((t: { z: number; size: number }) => t.z === 14 && t.size === 2048))
  assert.deepEqual(tilesIn({ center: [0, 0], zoom: 0, width: 2000, height: 2000 }).map((t: { z: number; x: number; y: number }) => [t.z, t.x, t.y]), [[0, 0, 0]])
})
test('arrows stand at even distances along the route and point the way it goes', () => {
  assert.deepEqual(arrowsOn([[0, 0], [300, 0]], 100), [{ x: 50, y: 0, angle: 0 }, { x: 150, y: 0, angle: 0 }, { x: 250, y: 0, angle: 0 }])
  const [, second] = arrowsOn([[0, 0], [100, 0], [100, 200]], 100)
  near([second.x, second.y, second.angle], [100, 50, Math.PI / 2])
  assert.deepEqual(arrowsOn([[0, 0], [20, 0]], 100), [], 'no room')
  assert.deepEqual(arrowsOn([[5, 5], [5, 5]], 100), [])
})
test('a name is written only where no other name is', () => {
  const taken: [number, number, number, number][] = []
  assert.equal(roomFor(taken, [0, 0, 50, 20]), true)
  assert.equal(roomFor(taken, [40, 10, 90, 30]), false)
  assert.equal(roomFor(taken, [51, 0, 90, 20]), true)
  assert.equal(taken.length, 2, 'only those that were written')
})
test('a line grows from one width to the other, evenly or ever faster', () => {
  const even = grow(1, 3, 1, 12, 2)
  assert.deepEqual([0, 3, 7.5, 12, 19].map(even), [1, 1, 1.5, 2, 2])
  const faster = grow(1.5, 10, 2, 20, 22)
  assert.ok(faster(15) > 2 && faster(15) < 12, String(faster(15)))
  for (const width of [even, faster]) for (let z = 0; z <= 19; z += 0.1) assert.ok(Number.isFinite(width(z)) && width(z) > 0, `zoom ${z}`)
})
