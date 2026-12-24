'use client'
import { useState, type PointerEvent } from 'react'
import { clock } from '../../core/format.ts'
import { BANDS, type Speed } from '../../core/speed.ts'

const [W, H, LEFT, TOP, BOTTOM] = [300, 140, 26, 10, 118]
const APART_MS = 2 * 60_000 // no line across a stop or missing data

/** The fastest and average speed, what the colours mean, and the speed over time. */
export function SpeedView({ speed }: { speed: Speed }) {
  const [at, setAt] = useState<number | null>(null)
  const known = speed.lines.flat().flatMap(([t, kmh]) => (kmh === null ? [] : [{ t, kmh }]))
  const [from, to] = [known[0].t, Math.max(known[known.length - 1].t, known[0].t + 1)]
  const top = Math.max(60, Math.ceil((speed.fastest?.kmh ?? 0) / 20) * 20)
  const x = (t: number) => LEFT + ((t - from) / (to - from)) * (W - LEFT - 6)
  const y = (kmh: number) => TOP + (1 - Math.min(kmh, top) / top) * (BOTTOM - TOP)
  const line = known.map((k, i) => `${i && k.t - known[i - 1].t <= APART_MS ? 'L' : 'M'}${x(k.t).toFixed(1)} ${y(k.kmh).toFixed(1)}`).join('')
  const near = at === null ? null : known.reduce((a, b) => (Math.abs(b.t - at) < Math.abs(a.t - at) ? b : a))
  const point = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    setAt(from + ((((e.clientX - box.left) / box.width) * W - LEFT) / (W - LEFT - 6)) * (to - from))
  }
  return (
    <div className="speed">
      <div className="big">
        {speed.fastest && <p><strong>{Math.round(speed.fastest.kmh)} km/h</strong>Fastest, at {clock(speed.fastest.at)}</p>}
        {speed.averageKmh !== null && <p><strong>{Math.round(speed.averageKmh)} km/h</strong>Average while moving</p>}
      </div>
      <p className="key">{BANDS.map((b) => <span key={b.label}><i style={{ background: b.color }} />{b.label}</span>)}</p>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Speed over time in km/h" onPointerMove={point} onPointerDown={point} onPointerLeave={() => setAt(null)}>
        {Array.from({ length: top / 20 + 1 }, (_, i) => i * 20).map((v) => (
          <g key={v}><line x1={LEFT} x2={W} y1={y(v)} y2={y(v)} /><text x={LEFT - 6} y={y(v) + 4} textAnchor="end">{v}</text></g>
        ))}
        <text x={LEFT} y={H - 4}>{clock(from)}</text>
        <text x={W - 2} y={H - 4} textAnchor="end">{clock(to)}</text>
        <path d={line} />
        {near && <line className="now" x1={x(near.t)} x2={x(near.t)} y1={TOP} y2={BOTTOM} />}
        {speed.fastest && <circle cx={x(speed.fastest.at)} cy={y(speed.fastest.kmh)} r={5} />}
      </svg>
      <p className="note">{near ? `${clock(near.t)}: ${Math.round(near.kmh)} km/h` : 'Speeds come from GPS and are estimates.'}</p>
    </div>
  )
}
