// The simple map, for browsers without 3D graphics (WebGL2). It draws the same free map data on a plain canvas.
// It answers to the same calls as MapLibre, only those that RiderMap and Replay use.
import { VectorTile } from '@mapbox/vector-tile'
import { PbfReader } from 'pbf'
import type { Feature, FeatureCollection } from 'geojson'
import { arrowsOn, frame, roomFor, tilesIn, toScreen, zoomAt, toPlace, type View, type XY } from '../../core/flatMap.ts'

const TILES = 'https://tiles.openfreemap.org/planet'
const CREDIT = [['https://openfreemap.org', 'OpenFreeMap'], ['https://www.openmaptiles.org/', '© OpenMapTiles'], ['https://www.openstreetmap.org/copyright', 'Data from OpenStreetMap']]
/** The map is drawn this much wider than the screen, so that moving it a little only shifts the picture. */
const MARGIN = 256
/** After this wait for the data of a new view, what is there is shown. */
const PATIENCE_MS = 700
const RETRY_MS = 5000
const KEPT = 160

type Props = Record<string, number | string | boolean>
type Look = { layer: string; kinds?: string[]; from?: number; color: string; width?: (zoom: number) => number; fits?: (p: Props) => boolean }
const grow = (base: number, z1: number, w1: number, z2: number, w2: number) => (z: number) =>
  z <= z1 ? w1 : z >= z2 ? w2 : w1 + ((w2 - w1) * (base ** (z - z1) - 1)) / (base ** (z2 - z1) - 1)
const MAJOR = ['primary', 'secondary', 'tertiary', 'trunk']
/** From the bottom to the top. The colours and widths are those of the 3D map. */
const LOOKS: Look[] = [
  { layer: 'park', color: '#d5e8d0' },
  { layer: 'landuse', kinds: ['residential'], color: '#eaeae6' },
  { layer: 'landcover', kinds: ['wood'], from: 10, color: '#d5e8d0' },
  { layer: 'water', color: '#b5d3e7' },
  { layer: 'waterway', color: '#b5d3e7', width: grow(1.3, 8, 0.6, 20, 6) },
  { layer: 'building', from: 13, color: '#e6e6e1' },
  { layer: 'boundary', color: '#b3b3b3', width: grow(1, 3, 1, 12, 2), fits: (p) => p.admin_level === 2 && p.maritime !== 1 },
  { layer: 'transportation', kinds: ['rail'], from: 13, color: '#dddddd', width: grow(1.3, 16, 2, 20, 6) },
  { layer: 'transportation', kinds: ['path', 'track'], from: 14, color: '#e2e2e2', width: grow(1.2, 13, 1, 20, 10) },
  { layer: 'transportation', kinds: ['minor', 'service'], from: 8, color: '#dcdcdc', width: grow(1.55, 13, 1.8, 20, 20) },
  { layer: 'transportation', kinds: MAJOR, from: 11, color: '#c4c0b4', width: grow(1.3, 10, 3, 20, 23) },
  { layer: 'transportation', kinds: ['motorway'], from: 6, color: '#c4c0b4', width: grow(1.4, 6, 3, 20, 40) },
  { layer: 'transportation', kinds: MAJOR, from: 11, color: '#fff6dd', width: grow(1.3, 10, 2, 20, 20) },
  { layer: 'transportation', kinds: MAJOR, color: '#d9d9d9', width: (z) => (z < 11 ? 1.5 : 0) },
  { layer: 'transportation', kinds: ['motorway'], from: 6, color: '#fff6dd', width: grow(1.4, 6, 1.3, 20, 30) },
]
/** The zoom from which places are named, the size of the letters, and their order: the first get the room. */
const PLACES: Record<string, [from: number, size: number, order: number]> = {
  country: [0, 14, 0], city: [3, 15, 1], state: [5, 12, 4], town: [6, 13, 2], village: [9, 12, 3], suburb: [11, 12, 5], neighbourhood: [13, 11, 6], quarter: [12, 11, 6],
}
type Named = { text: string; line: XY[]; kind: string; rank: number }
type Tile = { paths: (Path2D | undefined)[]; places: Named[]; roads: Named[] }

const nameOf = (p: Props) => String(p['name:latin'] ?? p.name_en ?? p.name ?? '')

function read(data: ArrayBuffer): Tile {
  const tile: Tile = { paths: [], places: [], roads: [] }
  const { layers } = new VectorTile(new PbfReader(new Uint8Array(data)))
  const each = (name: string, see: (p: Props, kind: string, lines: () => XY[][]) => void) => {
    const layer = layers[name]
    for (let i = 0; i < (layer?.length ?? 0); i++) {
      const f = layer.feature(i)
      see(f.properties, String(f.properties.class ?? ''), () => f.loadGeometry().map((ring) => ring.map((p): XY => [p.x / layer.extent, p.y / layer.extent])))
    }
  }
  for (const layer of new Set(LOOKS.map((l) => l.layer))) each(layer, (p, kind, lines) => {
    const looks = LOOKS.flatMap((l, i) => (l.layer === layer && (!l.kinds || l.kinds.includes(kind)) && (!l.fits || l.fits(p)) ? [i] : []))
    if (!looks.length) return
    const shape = lines()
    for (const i of looks) {
      const path = (tile.paths[i] ??= new Path2D())
      for (const ring of shape) {
        ring.forEach(([x, y], n) => (n ? path.lineTo(x, y) : path.moveTo(x, y)))
        if (!LOOKS[i].width) path.closePath()
      }
    }
  })
  each('place', (p, kind, lines) => { if (kind in PLACES) tile.places.push({ text: nameOf(p), kind, rank: Number(p.rank ?? 99), line: lines()[0] }) })
  each('transportation_name', (p, kind, lines) => { for (const line of lines()) if (nameOf(p)) tile.roads.push({ text: nameOf(p), kind, rank: 0, line }) })
  return tile
}

type Layer = { id: string; type: string; source: string; paint: Record<string, unknown>; layout: Record<string, unknown> }
type GeoData = Feature | FeatureCollection
type Handler = (e?: object) => void
type Bounds = { getWest(): number; getSouth(): number; getEast(): number; getNorth(): number }
type Place = XY | { lng: number; lat: number }
const xy = (p: Place): XY => (Array.isArray(p) ? p : [p.lng, p.lat])

/** A pin or a tag on the simple map. */
class FlatMarker {
  place: XY = [0, 0]
  private map: FlatMap | null = null
  constructor(private readonly o: { element: HTMLElement; anchor?: string; offset?: XY }) {
    o.element.classList.add('maplibregl-marker')
  }
  getElement() { return this.o.element }
  setLngLat(place: Place) {
    this.place = xy(place)
    this.show()
    return this
  }
  addTo(map: FlatMap) {
    if (this.map !== map) {
      this.map = map
      map.pins.add(this)
      map.floor.append(this.o.element)
    }
    this.show()
    return this
  }
  show() {
    if (!this.map) return
    const [x, y] = toScreen(this.map.view, this.place)
    const [dx, dy] = this.o.offset ?? [0, 0]
    this.o.element.style.transform = `translate(${this.o.anchor === 'left' ? 0 : -50}%, -50%) translate(${Math.round(x + dx)}px, ${Math.round(y + dy)}px)`
  }
  remove() {
    this.map?.pins.delete(this)
    this.map = null
    this.o.element.remove()
    return this
  }
}

export class FlatMap {
  view: View
  readonly pins = new Set<FlatMarker>()
  /** Holds the drawing and the pins, and feels the pointer. */
  readonly floor = document.createElement('div')
  private readonly canvas = document.createElement('canvas')
  private readonly controls = document.createElement('div')
  /** The streets, drawn for `base`. */
  private readonly streets = document.createElement('canvas')
  private base: View | null = null
  private stale = true
  private waitingSince = 0
  private readonly tiles = new Map<string, Tile | null>() // null: on its way
  private address: Promise<string> | null = null
  private readonly sources = new Map<string, GeoData>()
  private layers: Layer[] = []
  private readonly images = new Map<string, HTMLCanvasElement>()
  private readonly handlers = new Map<string, Set<Handler>>()
  private readonly stop = new AbortController()
  private readonly sized: ResizeObserver
  private frame = 0
  private settle: ReturnType<typeof setTimeout> | undefined
  private moving = false

  constructor(private readonly o: { container: HTMLElement; center: XY; zoom: number }) {
    this.view = { center: o.center, zoom: o.zoom, width: 1, height: 1 }
    o.container.classList.add('maplibregl-map')
    this.floor.className = 'flat-map'
    this.canvas.tabIndex = 0
    this.canvas.setAttribute('aria-label', 'Map')
    this.floor.append(this.canvas)
    o.container.append(this.floor, this.controls)
    this.addControls()
    this.listen()
    this.sized = new ResizeObserver(() => this.resize())
    this.sized.observe(o.container)
    this.resize()
    setTimeout(() => { if (!this.stop.signal.aborted) this.fire('load') })
  }

  // The calls of MapLibre
  getContainer() { return this.o.container }
  on(name: string, handler: Handler) {
    if (!this.handlers.has(name)) this.handlers.set(name, new Set())
    this.handlers.get(name)!.add(handler)
    return this
  }
  off(name: string, handler: Handler) {
    this.handlers.get(name)?.delete(handler)
    return this
  }
  newMarker(o: ConstructorParameters<typeof FlatMarker>[0]) { return new FlatMarker(o) }
  addSource(id: string, { data }: { data: GeoData }) { this.sources.set(id, data) }
  getSource(id: string) {
    return this.sources.has(id) ? { setData: (data: GeoData) => { this.sources.set(id, data); this.ask() } } : undefined
  }
  removeSource(id: string) { this.sources.delete(id) }
  addLayer(l: Pick<Layer, 'id' | 'type' | 'source'> & Partial<Layer>, before?: string) {
    const at = this.layers.findIndex((x) => x.id === before)
    this.layers.splice(at < 0 ? this.layers.length : at, 0, { ...l, paint: { ...l.paint }, layout: { ...l.layout } })
    this.ask()
  }
  getLayer(id: string) { return this.layers.find((l) => l.id === id) }
  removeLayer(id: string) {
    this.layers = this.layers.filter((l) => l.id !== id)
    this.ask()
  }
  setPaintProperty(id: string, what: string, value: unknown) {
    this.getLayer(id)!.paint[what] = value
    this.ask()
  }
  setLayoutProperty(id: string, what: string, value: unknown) {
    this.getLayer(id)!.layout[what] = value
    this.ask()
  }
  addImage(id: string, image: ImageData) {
    const c = document.createElement('canvas')
    ;[c.width, c.height] = [image.width, image.height]
    c.getContext('2d')!.putImageData(image, 0, 0)
    this.images.set(id, c)
  }
  resize() {
    const { clientWidth: width, clientHeight: height } = this.o.container
    if (width === this.view.width && height === this.view.height) return
    this.move({ width: Math.max(1, width), height: Math.max(1, height) })
    this.fire('moveend')
  }
  setCenter(center: Place, data?: object) { this.jumpTo({ center }, data) }
  jumpTo({ center, zoom }: { center: Place; zoom?: number }, data?: object) {
    this.move({ center: xy(center), zoom: zoom ?? this.view.zoom })
    this.fire('moveend', data)
  }
  fitBounds(b: Bounds, { padding, maxZoom }: { padding: Parameters<typeof frame>[2]; maxZoom?: number }) {
    this.move(frame(this.view, [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], padding, maxZoom))
    this.fire('moveend')
  }
  remove() {
    this.stop.abort()
    this.sized.disconnect()
    cancelAnimationFrame(this.frame)
    clearTimeout(this.settle)
    this.floor.remove()
    this.controls.remove()
  }

  private fire(name: string, data?: object) { for (const h of [...(this.handlers.get(name) ?? [])]) h(data ?? {}) }
  private ask() { this.frame ||= requestAnimationFrame(() => { this.frame = 0; this.draw() }) }
  private move(to: Partial<View>) {
    this.view = { ...this.view, ...to }
    for (const pin of this.pins) pin.show()
    this.draw()
  }
  /** Moves by hand come in many small steps, and count as done after a moment. */
  private byHand(to: Partial<View>) {
    this.moving = true
    this.move(to)
    clearTimeout(this.settle)
    this.settle = setTimeout(() => {
      this.moving = false
      this.ask()
      this.fire('moveend')
    }, 150)
  }
  private middle(): XY { return [this.view.width / 2, this.view.height / 2] }

  private addControls() {
    this.controls.className = 'maplibregl-control-container'
    const corner = document.createElement('div')
    corner.className = 'maplibregl-ctrl-bottom-left'
    const group = document.createElement('div')
    group.className = 'maplibregl-ctrl maplibregl-ctrl-group'
    for (const [cls, label, by] of [['in', 'Zoom in', 1], ['out', 'Zoom out', -1]] as const) {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = `maplibregl-ctrl-zoom-${cls}`
      b.title = b.ariaLabel = label
      const icon = document.createElement('span')
      icon.className = 'maplibregl-ctrl-icon'
      b.append(icon)
      b.addEventListener('click', () => this.byHand(zoomAt(this.view, by, this.middle())))
      group.append(b)
    }
    const credit = document.createElement('div')
    credit.className = 'maplibregl-ctrl maplibregl-ctrl-attrib'
    CREDIT.forEach(([href, text], i) => {
      const a = document.createElement('a')
      ;[a.href, a.textContent, a.target, a.rel] = [href, text, '_blank', 'noopener']
      credit.append(i ? ' ' : '', a)
    })
    corner.append(group, credit)
    this.controls.append(corner)
  }

  private listen() {
    const { signal } = this.stop
    const down = new Map<number, XY>()
    let dragging = false
    const at = (e: MouseEvent): XY => {
      const box = this.floor.getBoundingClientRect()
      return [e.clientX - box.left, e.clientY - box.top]
    }
    const middleOf = (p: XY[]): XY => [p.reduce((s, [x]) => s + x, 0) / p.length, p.reduce((s, [, y]) => s + y, 0) / p.length]
    this.floor.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return
      if (!down.size) dragging = false
      down.set(e.pointerId, at(e))
    }, { signal })
    addEventListener('pointermove', (e) => {
      const was = down.get(e.pointerId)
      if (!was) return
      const now = at(e)
      if (!dragging && Math.hypot(now[0] - was[0], now[1] - was[1]) < 4) return // a click, perhaps on a pin
      dragging = true
      const before = [...down.values()]
      down.set(e.pointerId, now)
      const after = [...down.values()]
      const [a, b] = [middleOf(before), middleOf(after)]
      let view: View = { ...this.view, center: toPlace(this.view, [this.view.width / 2 + a[0] - b[0], this.view.height / 2 + a[1] - b[1]]) }
      if (after.length === 2) {
        const apart = ([p, q]: XY[]) => Math.max(1, Math.hypot(p[0] - q[0], p[1] - q[1]))
        view = { ...view, ...zoomAt(view, Math.log2(apart(after) / apart(before)), b) }
      }
      this.byHand(view)
    }, { signal })
    for (const end of ['pointerup', 'pointercancel']) addEventListener(end, (e) => { down.delete((e as PointerEvent).pointerId) }, { signal })
    // Letting go after a drag that began on a pin must not choose that rider
    this.floor.addEventListener('click', (e) => { if (dragging) { e.stopPropagation(); e.preventDefault() } dragging = false }, { signal, capture: true })
    this.floor.addEventListener('wheel', (e) => {
      e.preventDefault()
      const pixels = e.deltaY * (e.deltaMode === 1 ? 40 : 1)
      this.byHand(zoomAt(this.view, Math.max(-1, Math.min(1, -pixels / (e.ctrlKey ? 60 : 250))), at(e)))
    }, { signal, passive: false })
    this.floor.addEventListener('dblclick', (e) => this.byHand(zoomAt(this.view, 1, at(e))), { signal })
    this.canvas.addEventListener('keydown', (e) => {
      const way = { ArrowLeft: [-100, 0], ArrowRight: [100, 0], ArrowUp: [0, -100], ArrowDown: [0, 100] }[e.key]
      if (way) this.byHand({ center: toPlace(this.view, [this.view.width / 2 + way[0], this.view.height / 2 + way[1]]) })
      else if (e.key === '+' || e.key === '=') this.byHand(zoomAt(this.view, 1, this.middle()))
      else if (e.key === '-') this.byHand(zoomAt(this.view, -1, this.middle()))
      else return
      e.preventDefault()
    }, { signal })
  }

  /** The data of one square, asked for once. Undefined until it is there. */
  private tile(z: number, x: number, y: number): Tile | undefined {
    const key = `${z}/${x}/${y}`
    const known = this.tiles.get(key)
    if (known) {
      this.tiles.delete(key) // to the end: the one unused for longest goes first
      this.tiles.set(key, known)
    }
    if (known !== undefined) return known ?? undefined
    this.tiles.set(key, null)
    const { signal } = this.stop
    const get = async (url: string) => {
      const res = await fetch(url, { signal })
      if (!res.ok) throw new Error(`${res.status}`)
      return res
    }
    this.address ??= get(TILES).then((r) => r.json()).then((j: { tiles: string[] }) => j.tiles[0])
    this.address.then((url) => get(url.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y))))
      .then((r) => r.arrayBuffer()).then((data) => {
        this.tiles.set(key, read(data))
        for (const old of this.tiles.keys()) if (this.tiles.size > KEPT) this.tiles.delete(old)
        this.stale = true
        this.ask()
      }).catch(() => {
        if (signal.aborted) return
        setTimeout(() => {
          this.address = null
          this.tiles.delete(key)
          this.stale = true
          if (!signal.aborted) this.ask()
        }, RETRY_MS)
      })
    return undefined
  }

  /** Draws the streets again when the view left what was drawn, or when new data came. */
  private drawStreets(dpr: number) {
    const { view, base } = this
    if (base && this.moving && base.zoom !== view.zoom) return // the old picture is stretched until the zooming ends: drawing is slow on some computers
    if (base && !this.stale && base.zoom === view.zoom && base.width === view.width + 2 * MARGIN && base.height === view.height + 2 * MARGIN) {
      const [x, y] = toScreen(view, base.center)
      if (Math.abs(x - view.width / 2) <= MARGIN && Math.abs(y - view.height / 2) <= MARGIN) return
    }
    const wide: View = { ...view, width: view.width + 2 * MARGIN, height: view.height + 2 * MARGIN }
    const squares = tilesIn(wide).map((t) => ({ ...t, tile: this.tile(t.z, t.x, t.y) }))
    if (squares.some((s) => !s.tile)) {
      this.waitingSince ||= performance.now()
      const waited = performance.now() - this.waitingSince
      if (base && waited < PATIENCE_MS) {
        setTimeout(() => { this.stale = true; if (!this.stop.signal.aborted) this.ask() }, PATIENCE_MS - waited + 10)
        return
      }
    } else this.waitingSince = 0
    this.base = wide
    this.stale = false
    const [w, h] = [Math.round(wide.width * dpr), Math.round(wide.height * dpr)]
    if (this.streets.width !== w || this.streets.height !== h) [this.streets.width, this.streets.height] = [w, h]
    const c = this.streets.getContext('2d')!
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.fillStyle = '#f2f3f0'
    c.fillRect(0, 0, w, h)
    LOOKS.forEach((look, i) => {
      const width = look.width?.(view.zoom)
      if (view.zoom < (look.from ?? 0) || width === 0) return
      c.fillStyle = c.strokeStyle = look.color
      for (const { tile, left, top, size } of squares) {
        const path = tile?.paths[i]
        if (!path) continue
        c.setTransform(size * dpr, 0, 0, size * dpr, left * dpr, top * dpr)
        if (width === undefined) c.fill(path)
        else {
          c.lineWidth = width / size
          ;[c.lineCap, c.lineJoin] = width > 4 ? ['round', 'round'] : ['butt', 'bevel'] // thin lines look the same and draw faster
          c.stroke(path)
        }
      }
    })
    this.drawNames(c, dpr, view.zoom, squares)
  }

  private drawNames(c: CanvasRenderingContext2D, dpr: number, zoom: number, squares: { tile?: Tile; left: number; top: number; size: number }[]) {
    const font = getComputedStyle(this.o.container).fontFamily
    const taken: [number, number, number, number][] = []
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.strokeStyle = 'rgb(255 255 255 / .9)'
    c.lineWidth = 3
    const write = (text: string, x: number, y: number, angle: number) => {
      c.setTransform(dpr, 0, 0, dpr, x * dpr, y * dpr)
      c.rotate(angle)
      c.strokeText(text, 0, 0)
      c.fillText(text, 0, 0)
    }
    const onScreen = ({ left, top, size }: { left: number; top: number; size: number }, [x, y]: XY): XY => [left + x * size, top + y * size]
    const places = squares.flatMap((s) => (s.tile?.places ?? []).filter((p) => p.text && zoom >= PLACES[p.kind][0]).map((p) => ({ ...p, at: onScreen(s, p.line[0]) })))
    c.fillStyle = '#444'
    for (const p of places.sort((a, b) => PLACES[a.kind][2] - PLACES[b.kind][2] || a.rank - b.rank)) {
      const size = PLACES[p.kind][1]
      c.font = `${PLACES[p.kind][2] < 2 ? 600 : 500} ${size}px ${font}`
      const half = c.measureText(p.text).width / 2 + 6
      const [x, y] = p.at
      if (roomFor(taken, [x - half, y - size, x + half, y + size])) write(p.text, x, y, 0)
    }
    if (zoom < 12.2) return
    c.fillStyle = '#333'
    c.font = `500 12px ${font}`
    const written = new Map<string, XY[]>()
    const order = (kind: string) => (kind === 'motorway' ? 0 : MAJOR.includes(kind) ? 1 : 2)
    const roads = squares.flatMap((s) => (s.tile?.roads ?? []).filter((r) => order(r.kind) < 2 || zoom >= 15).map((r) => ({ ...r, s })))
    for (const road of roads.sort((a, b) => order(a.kind) - order(b.kind))) {
      const line = road.line.map((p) => onScreen(road.s, p))
      const long = c.measureText(road.text).width + 8
      // The straightest stretch that is long enough for the name
      let best: { a: XY; b: XY; bend: number } | null = null
      for (let i = 0; i < line.length; i++) {
        let along = 0
        let j = i
        while (j + 1 < line.length && along < long) along += Math.hypot(line[j + 1][0] - line[j][0], line[j + 1][1] - line[j][1]), j++
        if (along < long) break
        const bend = along / Math.max(1, Math.hypot(line[j][0] - line[i][0], line[j][1] - line[i][1]))
        if (bend < 1.03 && (!best || bend < best.bend)) best = { a: line[i], b: line[j], bend }
      }
      if (!best) continue
      const { a, b } = best
      const [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      const near = written.get(road.text) ?? []
      if (near.some(([nx, ny]) => Math.hypot(nx - x, ny - y) < 300)) continue
      let angle = Math.atan2(b[1] - a[1], b[0] - a[0])
      if (Math.abs(angle) > Math.PI / 2) angle += Math.PI // never upside down
      const [hw, hh] = [(Math.abs(Math.cos(angle)) * long) / 2 + 6, (Math.abs(Math.sin(angle)) * long) / 2 + 7]
      if (!roomFor(taken, [x - hw, y - hh, x + hw, y + hh])) continue
      written.set(road.text, [...near, [x, y]])
      write(road.text, x, y, angle)
    }
  }

  private draw() {
    const dpr = Math.min(2, devicePixelRatio || 1)
    const { view, canvas } = this
    const [w, h] = [Math.round(view.width * dpr), Math.round(view.height * dpr)]
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h]
    this.drawStreets(dpr)
    const c = canvas.getContext('2d')!
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.fillStyle = '#f2f3f0'
    c.fillRect(0, 0, w, h)
    if (this.base) {
      const { base } = this
      const scale = 2 ** (view.zoom - base.zoom)
      const [x, y] = toScreen(view, base.center)
      const [bw, bh] = [base.width * scale, base.height * scale]
      const round = (v: number) => (scale === 1 ? Math.round(v * dpr) : v * dpr) // whole pixels keep the letters sharp
      c.drawImage(this.streets, round(x - bw / 2), round(y - bh / 2), bw * dpr, bh * dpr)
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    for (const layer of this.layers) if (layer.layout.visibility !== 'none') this.drawLayer(c, layer)
  }

  private drawLayer(c: CanvasRenderingContext2D, { type, source, paint, layout }: Layer) {
    const data = this.sources.get(source)
    const features = !data ? [] : data.type === 'FeatureCollection' ? data.features : [data]
    for (const { geometry: g, properties } of features) {
      const lines = (g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' || g.type === 'Polygon' ? g.coordinates : []).map((l) => l.map((p) => toScreen(this.view, p as XY)))
      if (type === 'symbol') {
        const image = this.images.get(String(layout['icon-image']))
        if (!image) continue
        for (const line of lines) for (const { x, y, angle } of arrowsOn(line, Number(layout['symbol-spacing']))) {
          if (x < -20 || y < -20 || x > this.view.width + 20 || y > this.view.height + 20) continue
          c.save()
          c.translate(x, y)
          c.rotate(angle)
          c.drawImage(image, -10, -10, 20, 20)
          c.restore()
        }
        continue
      }
      const color = paint[`${type}-color`]
      c.fillStyle = c.strokeStyle = String(Array.isArray(color) ? properties?.[color[1]] : color)
      c.beginPath()
      for (const line of lines) line.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
      if (type === 'fill') {
        c.globalAlpha = Number(paint['fill-opacity'] ?? 1)
        c.fill()
        c.globalAlpha = 1
      } else {
        const width = Number(paint['line-width'] ?? 1)
        c.lineWidth = width
        c.lineCap = c.lineJoin = 'round'
        c.setLineDash(((paint['line-dasharray'] as number[] | undefined) ?? []).map((d) => d * width))
        c.stroke()
        c.setLineDash([])
      }
    }
  }
}
