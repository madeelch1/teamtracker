'use client'
import { tryMap } from '../../core/tryMap.ts'
import { useEffect, useRef, useState } from 'react'
import { AttributionControl, LngLatBounds, Map, Marker, NavigationControl, setWorkerUrl, type GeoJSONSource, type MarkerOptions } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { clock, count, duration, stopWords } from '../../core/format.ts'
import { rideEnds } from '../../core/journey.ts'
import { BANDS, type Speed } from '../../core/speed.ts'
import { svgOf, type Alert } from './problems.ts'
import { rideOfDay, type Day, type Rider } from './types.ts'

const WORLD: [number, number] = [20, 25] // until we know where the riders are
const STYLE = process.env.NEXT_PUBLIC_MAP_STYLE ?? 'https://tiles.openfreemap.org/styles/positron'
/** Soft colours for the plain map style. A style without one of these layers keeps its own. */
const COLOURS: [layers: string[], what: 'fill-color' | 'line-color' | 'text-color', color: string][] = [
  [['park', 'landcover_wood'], 'fill-color', '#d5e8d0'],
  [['water'], 'fill-color', '#b5d3e7'],
  [['waterway'], 'line-color', '#b5d3e7'],
  [['highway_major_casing', 'highway_motorway_casing', 'highway_motorway_bridge_casing'], 'line-color', '#c4c0b4'],
  [['highway_major_inner', 'highway_motorway_inner', 'highway_motorway_bridge_inner'], 'line-color', '#fff6dd'],
  [['highway-name-major', 'highway-name-minor'], 'text-color', '#333'],
]
const lines = (coordinates: [number, number][][]) =>
  ({ type: 'Feature' as const, properties: {}, geometry: { type: 'MultiLineString' as const, coordinates } })

/** A circle on the ground around the middle of a stop. */
const circle = (lng: number, lat: number, metres: number, color: string) => {
  const north = metres / 111_195
  const east = north / Math.cos((lat * Math.PI) / 180)
  const ring = Array.from({ length: 49 }, (_, i) => [lng + east * Math.cos((i * Math.PI) / 24), lat + north * Math.sin((i * Math.PI) / 24)])
  return { type: 'Feature' as const, properties: { color }, geometry: { type: 'Polygon' as const, coordinates: [ring] } }
}

export const [ROUTE, SLOW] = ['#1D4ED8', '#B45309']
/** AHEAD: the part of the route that a replay has not reached yet. */
const [FOOT, BASE, HERE, AHEAD] = ['#0B7A43', '#6D28D9', '#5A6861', '#8B9992']
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** The arrow that shows which way the rider went. Drawn at twice its size, so it is sharp on phones. */
function arrow(): ImageData {
  const c = document.createElement('canvas').getContext('2d')!
  c.canvas.width = c.canvas.height = 40
  c.lineWidth = 5
  c.lineJoin = 'round'
  c.strokeStyle = '#fff'
  c.fillStyle = '#12307F'
  c.beginPath()
  c.moveTo(36, 20)
  c.lineTo(8, 5)
  c.lineTo(8, 35)
  c.closePath()
  c.stroke()
  c.fill()
  return c.getImageData(0, 0, 40, 40)
}

const SIDES = ['', 'left', 'above', 'below'] // to the right of its pin first

/** Moves a tag to another side of its pin if it would cover a tag, a pin or a panel, and hides it if there is no room. The dots stay. Start and end may cover a dot, so that they show. */
function tidy(tags: HTMLElement[], pins: HTMLElement[] = []) {
  const boxes = (list: Iterable<Element>) => [...list].map((p) => p.getBoundingClientRect())
  const dots = boxes(pins)
  const taken = boxes(document.querySelectorAll('.float, .view, .options, .player'))
  for (const tag of tags) {
    const fits = (around: DOMRect[]) => SIDES.some((side) => {
      tag.className = side
      const a = tag.getBoundingClientRect()
      return !around.some((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)
    })
    if (fits([...taken, ...dots]) || (tag.parentElement!.matches('.start, .end') && fits(taken))) taken.push(tag.getBoundingClientRect())
    else tag.className = 'quiet'
  }
}

/** A replay moves the map with the rider, which keeps the tags where they are on the ground. */
const isFollowing = (e?: object) => e !== undefined && 'following' in e

/** Keeps the route clear of the panels that float over the map on wide screens. */
const padding = (map: Map, replaying = false) =>
  map.getContainer().clientWidth > 900 && document.querySelector('.float')
    ? { top: 110, bottom: replaying ? 215 : 120, left: 350, right: 510 }
    : { top: document.querySelector('.options') ? 110 : 40, bottom: replaying ? 250 : 80, left: 40, right: 40 }

type Props = {
  riders: Pick<Rider, 'id' | 'name' | 'status' | 'position'>[]
  selectedId: string | null
  day: Day | null
  /** Only for the owner. Marks the fastest place. */
  speed?: Speed | null
  /** Colours the route by speed. */
  bySpeed?: boolean
  /** Problems of the phone. */
  alerts?: Alert[]
  arrows?: boolean
  /** Whether to mark the start and end of a ride. With several rides they are never marked. */
  ends?: boolean
  /** The route is grey, because the replay draws over it. */
  replaying?: boolean
  /** Set to frame every rider. The map moves again only when this text changes. */
  overview?: string
  /** Changes on every click, so clicking the same rider again brings them back into view. */
  clicks: number
  onSelect: (id: string) => void
  /** Hands out the map when it is ready, and null when it is gone. */
  onMap?: (map: Map | null) => void
}
const NONE: Alert[] = []
const LOST_MS = 3000

/** A pin on either map. */
export const newMarker = (map: Map, options: MarkerOptions): Marker =>
  'newMarker' in map ? (map.newMarker as (o: MarkerOptions) => Marker)(options) : new Marker(options)

export function RiderMap({ riders, selectedId, day, speed = null, bySpeed = false, alerts = NONE, arrows = true, ends = true, replaying = false, overview, clicks, onSelect, onMap }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<Map | null>(null)
  /** Without 3D graphics the simple map is shown. */
  const [simple, setSimple] = useState(false)
  /** Counts up to start the map again after its graphics came back. */
  const [round, setRound] = useState(0)
  const [failed, setFailed] = useState(false)
  const shownFor = useRef('')

  useEffect(() => {
    setWorkerUrl('/maplibre-gl-worker.mjs')
    const view = { container: box.current!, center: WORLD, zoom: 1.5 }
    let gone = false
    let lost: ReturnType<typeof setTimeout> | undefined
    let m = simple ? null : tryMap(() => new Map({ ...view, style: STYLE, attributionControl: false }))
    if (m) {
      m.addControl(new AttributionControl({ compact: false }), 'bottom-left') // must stay visible
      m.addControl(new NavigationControl({ showCompass: false }), 'bottom-left')
      // A computer short of memory can take the graphics away while the page is open
      const giveUp = () => {
        if (document.hidden) lost = setTimeout(giveUp, LOST_MS) // a phone gives them back when the page is seen again
        else setSimple(true)
      }
      m.on('webglcontextlost', () => {
        setMap(null) // it fails when asked for anything now
        lost = setTimeout(giveUp, LOST_MS)
      })
      m.on('webglcontextrestored', () => setRound((n) => n + 1))
      start(m)
    } else {
      import('./FlatMap.ts').then(({ FlatMap }) => {
        if (gone) return
        m = new FlatMap(view) as unknown as Map // it answers to the calls used here
        start(m)
      }).catch(() => { if (!gone) setFailed(true) })
    }
    function start(m: Map) { m.on('load', () => {
      for (const [layers, what, color] of COLOURS) for (const l of layers) if (m.getLayer(l)) m.setPaintProperty(l, what, color)
      m.addSource('path', { type: 'geojson', data: lines([]) })
      m.addSource('gaps', { type: 'geojson', data: lines([]) })
      m.addSource('speed', { type: 'geojson', data: lines([]) })
      m.addSource('slow', { type: 'geojson', data: lines([]) })
      m.addSource('stops', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
      m.addLayer({ id: 'stops', type: 'fill', source: 'stops', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.16 } })
      m.addLayer({ id: 'stops-edge', type: 'line', source: 'stops', paint: { 'line-color': ['get', 'color'], 'line-width': 1.5 } })
      const layout = { 'line-cap': 'round', 'line-join': 'round' } as const
      m.addLayer({ id: 'path-edge', type: 'line', source: 'path', layout, paint: { 'line-color': '#fff', 'line-width': 9 } })
      m.addLayer({ id: 'path', type: 'line', source: 'path', layout, paint: { 'line-color': ROUTE, 'line-width': 4 } })
      m.addLayer({ id: 'speed', type: 'line', source: 'speed', layout, paint: { 'line-color': ['get', 'color'], 'line-width': 5 } })
      m.addLayer({ id: 'slow', type: 'line', source: 'slow', layout, paint: { 'line-color': SLOW, 'line-width': 5 } })
      m.addLayer({ id: 'gaps', type: 'line', source: 'gaps', layout, paint: { 'line-color': '#55635B', 'line-width': 3, 'line-dasharray': [0.1, 2.5] } })
      m.addImage('ride-arrow', arrow(), { pixelRatio: 2 })
      m.addLayer({
        id: 'arrows', type: 'symbol', source: 'path',
        layout: { 'symbol-placement': 'line', 'symbol-spacing': 100, 'icon-image': 'ride-arrow', 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true },
      })
      setMap(m)
    }) }
    return () => {
      gone = true
      shownFor.current = '' // a new map finds the rider again
      clearTimeout(lost)
      setMap(null)
      m?.remove()
    }
  }, [simple, round])

  useEffect(() => {
    onMap?.(map)
    return () => onMap?.(null)
  }, [map, onMap])

  useEffect(() => {
    map?.setLayoutProperty('arrows', 'visibility', arrows ? 'visible' : 'none')
  }, [map, arrows])
  useEffect(() => {
    map?.setPaintProperty('path', 'line-color', replaying ? AHEAD : ROUTE)
    for (const id of ['speed', 'slow']) map?.setLayoutProperty(id, 'visibility', replaying ? 'none' : 'visible')
  }, [map, replaying])

  // One marker for each rider with a place to show
  useEffect(() => {
    if (!map) return
    const markers = riders.flatMap((r) => {
      if (!r.position) return []
      const el = document.createElement('button')
      el.type = 'button'
      el.className = `marker ${r.status}${r.id === selectedId ? ' selected' : ''}`
      const name = document.createElement('span')
      name.textContent = r.name
      el.append(document.createElement('i'), name)
      el.setAttribute('aria-label', `Show ${r.name}${r.status === 'on_duty' ? '' : ', last known position'}`)
      el.addEventListener('click', () => onSelect(r.id))
      return [newMarker(map, { element: el, anchor: 'left', offset: [-10, 0] }).setLngLat(r.position).addTo(map)]
    })
    // The chosen rider's tag comes first, then those on duty, and those off duty last.
    const inOrder = ['.selected', '.on_duty', '.on_break, .no_signal', '*']
      .flatMap((kind) => markers.map((m) => m.getElement()).filter((el) => el.matches(kind)))
    const tags = [...new Set(inOrder)].map((el) => el.querySelector('span')!) // each once, or a tag would cover itself
    const place = (e?: object) => { if (!isFollowing(e)) tidy(tags) }
    place()
    map.on('moveend', place)
    return () => {
      map.off('moveend', place)
      markers.forEach((m) => m.remove())
    }
  }, [map, riders, selectedId, onSelect])

  // The selected rider's path and stops
  useEffect(() => {
    if (!map) return
    const path = day?.journey.path ?? []
    map.getSource<GeoJSONSource>('path')?.setData(lines(path))
    map.getSource<GeoJSONSource>('gaps')?.setData(lines(day?.journey.gaps ?? []))
    map.getSource<GeoJSONSource>('speed')?.setData({ type: 'FeatureCollection', features: (bySpeed ? speed?.parts ?? [] : []).map((p) => (
      { type: 'Feature', properties: { color: BANDS[p.band].color }, geometry: { type: 'LineString', coordinates: p.path } })) })
    const pin = (cls: string, text: string, at: [number, number]) => {
      const el = document.createElement('div')
      el.className = `pin ${cls}`
      el.textContent = text
      return newMarker(map, { element: el }).setLngLat(at).addTo(map)
    }
    const slow = bySpeed ? [] : day?.journey.slow ?? [] // the speed colours already show it
    map.getSource<GeoJSONSource>('slow')?.setData(lines(slow.map((s) => s.path)))
    const stops = (day?.journey.segments ?? []).filter((s) => s.type === 'stop')
    const visits = stops.filter((s) => s.atBase)
    const colorOf = (s: (typeof stops)[number]) => (s.atBase ? BASE : s.onFoot ? FOOT : HERE)
    map.getSource<GeoJSONSource>('stops')?.setData({ type: 'FeatureCollection', features: stops.map((s) => circle(s.lng!, s.lat!, s.radiusM ?? 25, colorOf(s))) })
    // With several rides the map shows no words, except when pointing at a pin
    const many = (day?.journey.rides.length ?? 0) > 1
    // How long the rider was there, next to the number, where there is room for it
    const notes: HTMLElement[] = []
    const noted = (cls: string, text: string, at: [number, number], words: string, color: string) => {
      const marker = pin(cls, text, at)
      if (many && cls.startsWith('stop')) {
        marker.getElement().title = words
        return marker
      }
      const note = document.createElement('span')
      note.textContent = words
      note.style.color = note.style.borderColor = color
      marker.getElement().append(note)
      notes.push(note)
      return marker
    }
    // All visits to the base share one pin, so they do not lie on top of each other.
    const pins = visits.length ? [noted('stop base', 'B', [visits[0].lng!, visits[0].lat!], visits.length === 1 ? stopWords(visits[0])
      : `At the base ${count(visits.length, 'time')}, ${duration(visits.reduce((ms, s) => ms + s.end - s.start, 0))}`, BASE)] : []
    for (const s of stops) if (!s.atBase) pins.push(noted('stop', String(s.stopNumber), [s.lng!, s.lat!], stopWords(s), colorOf(s)))
    if (!many) for (const s of slow) pins.push(noted('slow', '', s.path[Math.floor(s.path.length / 2)], `Slow ${duration(s.end - s.start)} (possible traffic)`, SLOW))
    if (!many) for (const s of day?.journey.shortStops ?? []) pins.push(noted('short', '', [s.lng, s.lat], `Short stop ${duration(s.end - s.start)}`, HERE))
    const stopNotes = notes.splice(0) // the others come first where there is little room
    const one = day?.journey.rides.length === 1 ? rideOfDay(day, 0)! : day
    const all = one?.journey.path.flat() ?? []
    const times = one && all.length && ends && !many ? rideEnds(one.journey, one.shifts) : null
    if (times) {
      pins.push(noted('start', '', all[0], `Start ${clock(times.start)}`, ''))
      if (times.end !== null) pins.push(noted('end', '', all[all.length - 1], `End ${clock(times.end)}`, ''))
    }
    if (speed?.fastest) pins.push(noted('fast', '', speed.fastest.place, `Top ${Math.round(speed.fastest.kmh)} km/h`, ''))
    for (const a of alerts) {
      const marker = noted('alert', '', [a.lng, a.lat], a.words, '')
      marker.getElement().insertAdjacentHTML('afterbegin', svgOf(a.kind, 16))
      pins.push(marker)
    }
    notes.push(...stopNotes)
    const place = (e?: object) => { if (!isFollowing(e)) tidy(notes, pins.map((p) => p.getElement())) }
    place()
    map.on('moveend', place)
    return () => {
      map.off('moveend', place)
      pins.forEach((p) => p.remove())
    }
  }, [map, day, speed, bySpeed, alerts, ends, replaying])

  // With nobody chosen, show every rider. Those far from the first, such as in another country, are left out of the frame.
  useEffect(() => {
    if (!map || !overview || shownFor.current === overview) return
    const places = riders.flatMap((r) => (r.position ? [[r.position.lng, r.position.lat] as [number, number]] : []))
    if (!places.length) return
    const near = places.filter(([x, y]) => Math.abs(x - places[0][0]) < 5 && Math.abs(y - places[0][1]) < 5)
    map.fitBounds(near.reduce((b, p) => b.extend(p), new LngLatBounds(near[0], near[0])), { padding: padding(map), maxZoom: 13, animate: shownFor.current !== '' && !calm() })
    shownFor.current = overview
  }, [map, overview, riders])

  // Move to the selected rider once per click or date, then leave the map where the viewer puts it
  const position = riders.find((r) => r.id === selectedId)?.position
  useEffect(() => {
    if (!map || !day || overview) return
    const key = `${selectedId} ${day.date} ${clicks} ${replaying}`
    if (shownFor.current === key) return
    const all = day.journey.path.flat()
    if (!all.length && position) all.push([position.lng, position.lat])
    if (!all.length) return
    const animate = shownFor.current !== '' && !calm()
    shownFor.current = key
    map.resize() // on a phone the map is taller during a replay
    map.fitBounds(all.reduce((b, p) => b.extend(p), new LngLatBounds(all[0], all[0])), { padding: padding(map, replaying), maxZoom: 15, animate })
  }, [map, day, position, selectedId, clicks, overview, replaying])

  if (failed) return (
    <div className="map no-map" role="status">
      <p><b>The map cannot be shown right now.</b><br />Everything else on this page works.</p>
    </div>
  )
  return <div ref={box} className="map" role="region" aria-label="Map of riders" />
}
