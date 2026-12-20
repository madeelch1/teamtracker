'use client'
import { useEffect, useRef, useState } from 'react'
import { AttributionControl, LngLatBounds, Map, Marker, NavigationControl, setWorkerUrl, type GeoJSONSource, type MapLayerMouseEvent } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { Day, Ride, Rider } from './types.ts'

const WORLD: [number, number] = [20, 25] // until we know where the riders are
const STYLE = process.env.NEXT_PUBLIC_MAP_STYLE ?? 'https://tiles.openfreemap.org/styles/positron'
const lines = (coordinates: [number, number][][]) =>
  ({ type: 'Feature' as const, properties: {}, geometry: { type: 'MultiLineString' as const, coordinates } })

/** Keeps the route clear of the panels that float over the map on wide screens. */
const padding = (map: Map) =>
  map.getContainer().clientWidth > 900 && document.querySelector('.float')
    ? { top: 60, bottom: 60, left: 320, right: 380 } : 50

type Props = {
  riders: Pick<Rider, 'id' | 'name' | 'status' | 'position'>[]
  selectedId: string | null
  day: Day | null
  /** Many rides at once, drawn lightly. */
  rides?: Ride[]
  onRide?: (id: string) => void
  /** Changes on every click, so clicking the same rider again brings them back into view. */
  clicks: number
  onSelect: (id: string) => void
}

export function RiderMap({ riders, selectedId, day, rides, onRide, clicks, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<Map | null>(null)
  const shownFor = useRef('')

  useEffect(() => {
    setWorkerUrl('/maplibre-gl-worker.mjs')
    const m = new Map({ container: box.current!, style: STYLE, center: WORLD, zoom: 1.5, attributionControl: false })
    m.addControl(new AttributionControl({ compact: false }), 'bottom-left') // must stay visible
    m.addControl(new NavigationControl({ showCompass: false }), 'bottom-left')
    m.on('load', () => {
      m.addSource('path', { type: 'geojson', data: lines([]) })
      m.addSource('gaps', { type: 'geojson', data: lines([]) })
      const layout = { 'line-cap': 'round', 'line-join': 'round' } as const
      m.addSource('rides', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
      m.addLayer({ id: 'rides', type: 'line', source: 'rides', filter: ['==', '$type', 'LineString'], layout, paint: { 'line-color': '#1D4ED8', 'line-width': 4, 'line-opacity': 0.5 } })
      m.addLayer({ id: 'ride-ends', type: 'circle', source: 'rides', filter: ['==', '$type', 'Point'], paint: { 'circle-radius': 6, 'circle-color': '#101A15', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } })
      m.addLayer({ id: 'path-edge', type: 'line', source: 'path', layout, paint: { 'line-color': '#fff', 'line-width': 9 } })
      m.addLayer({ id: 'path', type: 'line', source: 'path', layout, paint: { 'line-color': '#1D4ED8', 'line-width': 4 } })
      m.addLayer({ id: 'gaps', type: 'line', source: 'gaps', layout, paint: { 'line-color': '#55635B', 'line-width': 3, 'line-dasharray': [0.1, 2.5] } })
      setMap(m)
    })
    return () => {
      setMap(null)
      m.remove()
    }
  }, [])

  // Riders who are on duty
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
      return [new Marker({ element: el, anchor: 'left', offset: [-10, 0] }).setLngLat(r.position).addTo(map)]
    })
    return () => markers.forEach((m) => m.remove())
  }, [map, riders, selectedId, onSelect])

  // The selected rider's path and stops
  useEffect(() => {
    if (!map) return
    const path = day?.journey.path ?? []
    map.getSource<GeoJSONSource>('path')?.setData(lines(path))
    map.getSource<GeoJSONSource>('gaps')?.setData(lines(day?.journey.gaps ?? []))
    const pin = (cls: string, text: string, at: [number, number]) => {
      const el = document.createElement('div')
      el.className = `pin ${cls}`
      el.textContent = text
      return new Marker({ element: el }).setLngLat(at).addTo(map)
    }
    const pins = (day?.journey.segments ?? []).flatMap((s) =>
      s.type === 'stop' ? [pin('stop', String(s.stopNumber), [s.lng!, s.lat!])] : [])
    const all = path.flat()
    if (day && all.length) {
      pins.push(pin('start', '', all[0]))
      if (day.shifts.at(-1)?.endedAt != null) pins.push(pin('end', '', all[all.length - 1]))
    }
    return () => pins.forEach((p) => p.remove())
  }, [map, day])

  // Every ride, each with a dot where it ended
  useEffect(() => {
    if (!map) return
    map.getSource<GeoJSONSource>('rides')?.setData({
      type: 'FeatureCollection',
      features: (rides ?? []).flatMap((r) => {
        const end = r.path.at(-1)?.at(-1)
        const properties = { id: r.id }
        return [
          ...r.path.map((coordinates) => ({ type: 'Feature' as const, properties, geometry: { type: 'LineString' as const, coordinates } })),
          ...(end ? [{ type: 'Feature' as const, properties, geometry: { type: 'Point' as const, coordinates: end } }] : []),
        ]
      }),
    })
  }, [map, rides])
  useEffect(() => {
    if (!map || !onRide) return
    const layers = ['rides', 'ride-ends']
    const click = (e: MapLayerMouseEvent) => { if (e.features?.[0]) onRide(String(e.features[0].properties.id)) }
    const hand = () => { map.getCanvas().style.cursor = 'pointer' }
    const plain = () => { map.getCanvas().style.cursor = '' }
    const listening = layers.flatMap((l) => [map.on('click', l, click), map.on('mouseenter', l, hand), map.on('mouseleave', l, plain)])
    return () => listening.forEach((x) => x.unsubscribe())
  }, [map, onRide])

  // With no ride chosen, show them all. Rides far from the newest one, such as in another country, are left out of the frame.
  const ridesShown = rides?.map((r) => r.id).join()
  useEffect(() => {
    if (!map || !rides) return
    const ends = rides.flatMap((r) => r.path.at(-1)?.at(-1) ?? [])
    const newest = rides.find((r) => r.path.length)?.path[0][0]
    if (!ends.length || !newest) return
    const near = rides.flatMap((r) => r.path.flat()).filter(([x, y]) => Math.abs(x - newest[0]) < 5 && Math.abs(y - newest[1]) < 5)
    map.fitBounds(near.reduce((b, p) => b.extend(p), new LngLatBounds(near[0], near[0])), { padding: padding(map), maxZoom: 15, animate: false })
  }, [map, ridesShown])

  // Move to the selected rider once per click or date, then leave the map where the viewer puts it
  const position = riders.find((r) => r.id === selectedId)?.position
  useEffect(() => {
    if (!map || !day) return
    const key = `${selectedId} ${day.date} ${clicks}`
    if (shownFor.current === key) return
    const all = day.journey.path.flat()
    if (!all.length && position) all.push([position.lng, position.lat])
    if (!all.length) return
    const animate = shownFor.current !== '' && !matchMedia('(prefers-reduced-motion: reduce)').matches
    shownFor.current = key
    map.fitBounds(all.reduce((b, p) => b.extend(p), new LngLatBounds(all[0], all[0])), { padding: padding(map), maxZoom: 15, animate })
  }, [map, day, position, selectedId, clicks])

  return <div ref={box} className="map" role="region" aria-label="Map of riders" />
}
