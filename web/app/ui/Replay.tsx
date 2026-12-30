'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { GeoJSONSource, Map, Marker } from 'maplibre-gl'
import { clock, duration, kilometres } from '../../core/format.ts'
import { replayAt, type Replay as Played } from '../../core/replay.ts'
import { BANDS } from '../../core/speed.ts'
import { newMarker, ROUTE, SLOW } from './RiderMap.tsx'

/** An hour of riding takes 30 seconds. */
const TIMES = 120
/** A rest is skipped after a moment, so the viewer sees that there was one. */
const [SHORT_REST_MS, BRIEF_MS, MOMENT_MS] = [5 * 60_000, 500, 1200]
const DRAW_MS = 80
type LngLat = [number, number]
const NOTHING = { type: 'FeatureCollection' as const, features: [] }

/** Plays a ride, or all rides of a day, on the map. */
export function Replay({ map, replay, bySpeed, title, onClose }: { map: Map; replay: Played; bySpeed: boolean; title: React.ReactNode; onClose: () => void }) {
  const [playing, setPlaying] = useState(true)
  const [t, setT] = useState(0)
  const [words, setWords] = useState('Riding')
  const [follow, setFollow] = useState(false)
  const rider = useRef<Marker | null>(null)
  const drawn = useRef<unknown[]>([])
  const drawnAt = useRef(0)
  const held = useRef(0)
  const time = useRef(0)

  useEffect(() => {
    map.addSource('done', { type: 'geojson', data: NOTHING })
    map.addLayer({ id: 'done', type: 'line', source: 'done', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': 5 } }, 'gaps')
    const el = document.createElement('div')
    el.className = 'me'
    rider.current = newMarker(map, { element: el })
    drawn.current = []
    return () => {
      rider.current?.remove()
      // The whole map may be gone already
      if (map.getLayer('done')) map.removeLayer('done')
      if (map.getSource('done')) map.removeSource('done')
    }
  }, [map])

  // The rider, and the way behind them in the colours of the chosen view
  useEffect(() => {
    const here = replayAt(replay, t)
    rider.current?.setLngLat(here.place).addTo(map)
    if (follow) map.setCenter(here.place, { following: true })
    const what = [replay, bySpeed, playing]
    const now = performance.now()
    if (now - drawnAt.current < DRAW_MS && what.every((x, i) => x === drawn.current[i])) return
    drawnAt.current = now
    drawn.current = what
    const parts: { color: string; path: LngLat[]; part: number }[] = []
    const { frames } = replay
    const go = (i: number, to: LngLat) => {
      const f = frames[i]
      const color = bySpeed ? BANDS[f.band]?.color ?? ROUTE : f.slow ? SLOW : ROUTE
      const last = parts.at(-1)
      if (last && last.color === color && last.part === f.part) last.path.push(to)
      else parts.push({ color, part: f.part, path: [frames[i - 1].place, to] })
    }
    for (let i = 1; i <= here.index; i++) if (frames[i].part === frames[i - 1].part) go(i, frames[i].place)
    if (here.moving) go(here.index + 1, here.place)
    map.getSource<GeoJSONSource>('done')?.setData({ type: 'FeatureCollection', features: parts.map((p) => (
      { type: 'Feature', properties: { color: p.color }, geometry: { type: 'LineString', coordinates: p.path } })) })
  }, [map, replay, t, bySpeed, playing, follow])

  useEffect(() => {
    if (!playing) return
    let last = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const passed = Math.max(0, Math.min(100, now - last)) // a hidden page stands still
      last = now
      if (held.current > 0) {
        held.current -= passed
        if (held.current <= 0) setWords('Riding')
      } else {
        const was = time.current
        let next = Math.min(replay.total, was + passed * TIMES)
        const rest = replay.rests.find((r) => was < r.t && next >= r.t)
        if (rest) {
          next = rest.t
          held.current = rest.ms < SHORT_REST_MS ? BRIEF_MS : MOMENT_MS
          setWords(`Skipped ${duration(rest.ms)} ${rest.known ? 'of rest' : 'without data'}`)
        }
        time.current = next
        setT(next)
        if (next >= replay.total) {
          setWords('End')
          return setPlaying(false)
        }
      }
      frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [playing, replay])

  const { frames, rests, total } = replay
  const withSpeed = useMemo(() => frames.some((f) => f.kmh !== null), [frames]) // not on the public demo
  const here = replayAt(replay, t)
  const jump = (to: number) => {
    time.current = to
    held.current = 0
    setT(to)
    setWords(to >= total ? 'End' : playing ? 'Riding' : 'Paused')
  }
  const toggle = () => {
    if (!playing && time.current >= total) jump(0)
    setWords(playing ? 'Paused' : 'Riding')
    setPlaying(!playing)
  }
  return (
    <section className="player" aria-label="Replay">
      <div className="top"><p>{title}</p><button type="button" onClick={onClose}>Close</button></div>
      <div className="facts">
        <span>Time<strong>{clock(here.at)}</strong></span>
        {withSpeed && <span>Speed<strong>{here.kmh === null ? '–' : `${Math.round(here.kmh)} km/h`}</strong></span>}
        <span>Travelled<strong>{kilometres(here.gone)}</strong></span>
      </div>
      <div className="line">
        <button type="button" className="main" onClick={toggle}>{playing ? 'Pause' : 'Play'}</button>
        <div className="seek">
          <input type="range" min={0} max={total} step={1000} value={t} aria-label="Place in the ride" aria-valuetext={clock(here.at)} onChange={(e) => jump(Number(e.target.value) + 1000 > total ? total : Number(e.target.value))} />
          {rests.map((r) => <i key={r.t} className={r.ms < SHORT_REST_MS ? 'quiet' : ''} style={{ left: `${(r.t / total) * 100}%` }} />)}
        </div>
        <button type="button" aria-pressed={follow} onClick={() => {
          setFollow(!follow)
          if (!follow) map.jumpTo({ center: here.place, zoom: 15 })
        }}>Follow</button>
      </div>
      <div className="ends"><span>{clock(frames[0].at)}</span><span aria-live="polite">{words}</span><span>{clock(frames[frames.length - 1].at)}</span></div>
    </section>
  )
}
