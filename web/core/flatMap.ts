// The arithmetic of the simple map, for browsers without 3D graphics. The scale is that of the 3D map, so both show the same.
export type XY = [number, number]
/** The part of the world on the screen. `center` is [longitude, latitude]. */
export type View = { center: XY; zoom: number; width: number; height: number }
type Room = { top: number; bottom: number; left: number; right: number }

export const TILE = 512
/** The most detailed map data there is. Closer views draw it larger. */
export const MAX_TILE_ZOOM = 14
const MAX_ZOOM = 19
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/** A place on a square world of 1 by 1, from the top left. */
export const toWorld = ([lng, lat]: XY): XY => [
  lng / 360 + 0.5,
  0.5 - Math.log(Math.tan(Math.PI / 4 + (clamp(lat, -85.0511287798, 85.0511287798) * Math.PI) / 360)) / (2 * Math.PI),
]
const fromWorld = ([x, y]: XY): XY => [(x - 0.5) * 360, (Math.atan(Math.exp((0.5 - y) * 2 * Math.PI)) * 360) / Math.PI - 90]
export const worldSize = (zoom: number) => TILE * 2 ** zoom

export function toScreen({ center, zoom, width, height }: View, place: XY): XY {
  const [[cx, cy], [x, y], size] = [toWorld(center), toWorld(place), worldSize(zoom)]
  return [(x - cx) * size + width / 2, (y - cy) * size + height / 2]
}
export function toPlace({ center, zoom, width, height }: View, [x, y]: XY): XY {
  const [[cx, cy], size] = [toWorld(center), worldSize(zoom)]
  return fromWorld([cx + (x - width / 2) / size, cy + (y - height / 2) / size])
}

/** The view that shows all of [west, south, east, north] inside the free part of the screen. */
export function frame({ width, height }: View, [west, south, east, north]: [number, number, number, number], room: Room, maxZoom = MAX_ZOOM): Pick<View, 'center' | 'zoom'> {
  const [[x1, y1], [x2, y2]] = [toWorld([west, north]), toWorld([east, south])]
  const [w, h] = [Math.max(20, width - room.left - room.right), Math.max(20, height - room.top - room.bottom)]
  const zoom = clamp(Math.log2(Math.min(w / (x2 - x1), h / (y2 - y1)) / TILE), 0, maxZoom)
  const size = worldSize(zoom)
  return { zoom, center: fromWorld([(x1 + x2) / 2 - (room.left - room.right) / 2 / size, (y1 + y2) / 2 - (room.top - room.bottom) / 2 / size]) }
}

/** Zooms in by `by` steps and keeps the place under `at` where it is. */
export function zoomAt(view: View, by: number, at: XY): Pick<View, 'center' | 'zoom'> {
  const zoom = clamp(view.zoom + by, 0, MAX_ZOOM)
  const [[x, y], size] = [toWorld(toPlace(view, at)), worldSize(zoom)]
  return { zoom, center: fromWorld([x - (at[0] - view.width / 2) / size, y - (at[1] - view.height / 2) / size]) }
}

/** The squares of map data that cover the screen, and where each goes. */
export function tilesIn(view: View): { z: number; x: number; y: number; left: number; top: number; size: number }[] {
  const z = Math.min(MAX_TILE_ZOOM, Math.max(0, Math.floor(view.zoom + 1e-9)))
  const [n, [cx, cy]] = [2 ** z, toWorld(view.center)]
  const size = worldSize(view.zoom) / n
  const [left, top] = [view.width / 2 - cx * n * size, view.height / 2 - cy * n * size]
  const tiles = []
  for (let y = Math.max(0, Math.floor(-top / size)); y < n && top + y * size < view.height; y++)
    for (let x = Math.max(0, Math.floor(-left / size)); x < n && left + x * size < view.width; x++) tiles.push({ z, x, y, left: left + x * size, top: top + y * size, size })
  return tiles
}

/** Where to draw an arrow along a line on the screen, one every `gap` pixels, and which way it points. */
export function arrowsOn(line: XY[], gap: number): { x: number; y: number; angle: number }[] {
  const arrows = []
  let next = gap / 2
  for (let i = 1; i < line.length; i++) {
    const [[ax, ay], [bx, by]] = [line[i - 1], line[i]]
    const long = Math.hypot(bx - ax, by - ay)
    for (; next < long; next += gap) arrows.push({ x: ax + ((bx - ax) * next) / long, y: ay + ((by - ay) * next) / long, angle: Math.atan2(by - ay, bx - ax) })
    next -= long
  }
  return arrows
}

/** Whether a name fits without covering another. If so, its place [left, top, right, bottom] is taken. */
export function roomFor(taken: [number, number, number, number][], box: [number, number, number, number]): boolean {
  if (taken.some((b) => box[0] < b[2] && b[0] < box[2] && box[1] < b[3] && b[1] < box[3])) return false
  taken.push(box)
  return true
}

/** The width of a line at each zoom: `w1` until `z1`, `w2` from `z2`. A base of 1 grows evenly, a larger one faster and faster. */
export const grow = (base: number, z1: number, w1: number, z2: number, w2: number) => (z: number) =>
  z <= z1 ? w1 : z >= z2 ? w2 : w1 + (w2 - w1) * (base === 1 ? (z - z1) / (z2 - z1) : (base ** (z - z1) - 1) / (base ** (z2 - z1) - 1))
