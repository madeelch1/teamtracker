'use client'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { hours, statusNote, today } from '../../core/format.ts'
import { HttpError, load, useRefresh } from './client.ts'
import { JourneyPanel } from './JourneyPanel.tsx'
import { Nav } from './Nav.tsx'
import { StatusTag } from './StatusTag.tsx'
import type { Day, Rider, Team } from './types.ts'

const RiderMap = dynamic(() => import('./RiderMap.tsx').then((m) => m.RiderMap), { ssr: false, loading: () => <div className="map" /> })
const ZONE = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')

/** The private dashboard, or the public demo when there is no email. */
export function Dashboard({ owner, onSignedOut }: { owner?: Team; onSignedOut?: () => void }) {
  const base = owner ? '/api/riders' : '/api/demo/riders'
  const common = owner ? `zone=${ZONE}&team=${owner.teamId}` : `zone=${ZONE}`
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

  const onResult = useCallback((problem: unknown) => {
    setOnline(!problem)
    if (problem instanceof HttpError && problem.status === 401) onSignedOut?.()
  }, [onSignedOut])
  const loadTeam = useCallback(async (signal?: AbortSignal) => setTeam(await load(`${base}?${common}`, signal)), [base, common])
  useRefresh(loadTeam, onResult)

  const choose = useCallback((id: string) => {
    setChosenId(id)
    setClicks((n) => n + 1)
  }, [])

  const riders = team?.riders ?? []
  const rider = riders.find((r) => r.id === chosenId) ?? riders.find((r) => r.status === 'on_duty') ?? riders[0]
  const maxDate = now ? today(now) : ''
  const date = chosenDate ?? maxDate
  const key = rider && date ? `${rider.id}/journey?date=${date}&${common}` : ''

  useRefresh(useCallback(async (signal) => {
    if (key) setLoaded({ key, day: await load(`${base}/${key}`, signal) })
  }, [base, key]), onResult)
  const day = loaded?.key === key ? loaded.day : null

  return (
    <div className="shell">
      <Nav page={owner ? 'map' : 'demo'} owner={owner} team={team?.teamName} />
      <main className="stage">
        <RiderMap riders={riders} selectedId={rider?.id ?? null} day={day} clicks={clicks} onSelect={choose} />
        <section className="float riders" aria-label="Riders">
          <h1>Riders {riders.length > 0 && <span>{riders.length}</span>}</h1>
          {!online && <p className="warning" role="status">Cannot reach the server. Trying again.</p>}
          {team && riders.length === 0 && <p className="note">No riders yet. {owner && <Link href="/riders">Add your first rider</Link>}</p>}
          <ul>
            {riders.map((r) => (
              <li key={r.id}>
                <button type="button" aria-pressed={r.id === rider?.id} onClick={() => choose(r.id)}>
                  <b>{r.name}</b><StatusTag status={r.status} />
                  <small>{now ? statusNote(r, now) : ''}</small><small title="Worked today">{hours(r.workedTodayMs)}</small>
                </button>
              </li>
            ))}
          </ul>
        </section>
        {rider && (
          <JourneyPanel key={rider.id} rider={rider} day={day} date={date} maxDate={maxDate} now={now}
            onDate={setChosenDate} teamId={owner?.teamId} onShared={() => void loadTeam().catch(() => {})} />
        )}
      </main>
    </div>
  )
}
