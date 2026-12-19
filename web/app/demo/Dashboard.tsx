'use client'
import dynamic from 'next/dynamic'
import { useCallback, useEffect, useState } from 'react'
import { statusNote, today } from '../../core/format.ts'
import { StatusTag } from '../StatusTag.tsx'
import { JourneyPanel } from './JourneyPanel.tsx'
import type { Day, Rider } from './types.ts'

const RiderMap = dynamic(() => import('./RiderMap.tsx').then((m) => m.RiderMap), {
  ssr: false, loading: () => <div className="map" />,
})
const REFRESH_MS = 15_000
const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

async function load<T>(url: string, signal: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(String(res.status))
  return res.json()
}

/** Runs now and every 15 seconds, but not while the page is hidden. */
function useRefresh(task: (signal: AbortSignal) => Promise<void>, onResult: (worked: boolean) => void) {
  useEffect(() => {
    const stop = new AbortController()
    const run = () => {
      if (document.hidden) return
      task(stop.signal).then(() => onResult(true), () => !stop.signal.aborted && onResult(false))
    }
    run()
    const timer = setInterval(run, REFRESH_MS)
    document.addEventListener('visibilitychange', run)
    return () => {
      stop.abort()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', run)
    }
  }, [task, onResult])
}

export function Dashboard() {
  const [team, setTeam] = useState<{ teamName: string; riders: Rider[] } | null>(null)
  const [online, setOnline] = useState(true)
  const [chosenId, setChosenId] = useState<string | null>(null)
  const [clicks, setClicks] = useState(0)
  const [chosenDate, setChosenDate] = useState<string | null>(null)
  const [loaded, setLoaded] = useState<{ key: string; day: Day } | null>(null)
  const [now, setNow] = useState(0)

  useEffect(() => {
    const tick = () => setNow(Date.now())
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [])

  useRefresh(useCallback(async (signal) => setTeam(await load('/api/riders', signal)), []), setOnline)

  const choose = useCallback((id: string) => {
    setChosenId(id)
    setClicks((n) => n + 1)
  }, [])

  const riders = team?.riders ?? []
  const rider = riders.find((r) => r.id === chosenId) ?? riders.find((r) => r.status === 'on_duty') ?? riders[0]
  const maxDate = now ? today(now) : ''
  const date = chosenDate ?? maxDate
  const key = rider && date ? `${rider.id}/journey?date=${date}&zone=${encodeURIComponent(ZONE)}` : ''

  useRefresh(useCallback(async (signal) => {
    if (key) setLoaded({ key, day: await load(`/api/riders/${key}`, signal) })
  }, [key]), setOnline)

  const day = loaded?.key === key ? loaded.day : null

  return (
    <main className="dashboard">
      <nav className="riders" aria-label="Riders">
        <h1>{team?.teamName ?? 'Team Tracker'}<small>Team Tracker</small></h1>
        {!online && <p className="warning" role="status">Cannot reach the server. Trying again.</p>}
        {team && riders.length === 0 && <p className="empty">No riders yet. Add one on the <a href="/admin">admin page</a>.</p>}
        {riders.length > 0 && <h2>Riders <span>{riders.length}</span><small>Choose a rider to see their journey</small></h2>}
        <ul>
          {riders.map((r) => (
            <li key={r.id}>
              <button type="button" aria-pressed={r.id === rider?.id} onClick={() => choose(r.id)}>
                <b>{r.name}</b><StatusTag status={r.status} /><small>{now ? statusNote(r, now) : ''}</small>
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <RiderMap riders={riders} selectedId={rider?.id ?? null} day={day} clicks={clicks} onSelect={choose} />
      {rider && <JourneyPanel rider={rider} day={day} date={date} maxDate={maxDate} now={now} onDate={setChosenDate} />}
    </main>
  )
}
