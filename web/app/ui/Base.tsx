'use client'
import { useState } from 'react'
import { clock, count, duration } from '../../core/format.ts'
import { call } from './client.ts'
import type { Day } from './types.ts'

/** Optional: the owner picks one of the day's stops as the place riders work from. */
export function Base({ day, teamId, onChange }: { day: Day; teamId: number; onChange: () => void }) {
  const [picked, setPicked] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const stops = day.journey.segments.filter((s) => s.type === 'stop')
  const visits = stops.filter((s) => s.atBase)
  const others = stops.filter((s) => !s.atBase)

  async function save(base: { lat: number; lng: number } | null) {
    setBusy(true)
    const r = await call('PUT', `team/base?team=${teamId}`, { base })
    setProblem(r.status === 200 ? '' : r.body.error)
    if (r.status === 200) {
      setPicked('')
      onChange()
    }
    setBusy(false)
  }
  const chosen = others.find((s) => String(s.start) === picked)

  if (!day.base && !stops.length) return null
  return (
    <details className="base">
      <summary>{day.base ? <><b>Base</b>{visits.length ? ` ${count(visits.length, 'visit')}, ${duration(visits.reduce((ms, s) => ms + s.end - s.start, 0))}` : ' no visits this day'}</> : 'Mark your base (optional)'}</summary>
      <p className="note">Stops within 100 m of the base say &ldquo;At the base&rdquo;, for every rider in this team. Only you see it.</p>
      {others.length > 0 && (
        <select value={picked} aria-label="Stop to use as the base" onChange={(e) => setPicked(e.target.value)}>
          <option value="">Choose a stop</option>
          {others.map((s) => <option key={s.start} value={s.start}>Stop {s.stopNumber}, {clock(s.start)}, {duration(s.end - s.start)}</option>)}
        </select>
      )}
      <div className="buttons">
        {others.length > 0 && <button type="button" disabled={busy || !chosen} onClick={() => chosen && save({ lat: chosen.lat!, lng: chosen.lng! })}>{day.base ? 'Move the base here' : 'Make this the base'}</button>}
        {day.base && <button type="button" className="danger" disabled={busy} onClick={() => save(null)}>Remove base</button>}
      </div>
      {problem && <p className="warning" role="status">{problem}</p>}
    </details>
  )
}
