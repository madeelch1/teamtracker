'use client'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { BETA_LAST_DAY } from '../../core/beta.ts'
import { hours, statusNote, today } from '../../core/format.ts'
import { HttpError, load, useRefresh } from './client.ts'
import { JourneyPanel } from './JourneyPanel.tsx'
import { Nav } from './Nav.tsx'
import { StatusTag } from './StatusTag.tsx'
import { RidesList } from './RidesList.tsx'
import type { Day, Ride, Rider, Team } from './types.ts'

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
  // The demo opens on all rides. One can be chosen to see that rider's whole day.
  const [showRides, setShowRides] = useState(!owner)
  const [rides, setRides] = useState<Ride[] | null>(null)
  const [rideId, setRideId] = useState<string | null>(null)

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

  useRefresh(useCallback(async (signal) => {
    if (showRides) setRides((await load<{ rides: Ride[] }>('/api/demo/rides', signal)).rides)
  }, [showRides]), onResult, 60_000)
  const chooseRide = useCallback((id: string) => {
    setRideId((old) => (old === id ? null : id))
    setClicks((n) => n + 1)
  }, [])

  const choose = useCallback((id: string) => {
    setChosenId(id)
    setClicks((n) => n + 1)
  }, [])

  const riders = team?.riders ?? []
  const ride = showRides ? rides?.find((r) => r.id === rideId) : undefined
  const rider = showRides ? riders.find((r) => r.id === ride?.riderId)
    : riders.find((r) => r.id === chosenId) ?? riders.find((r) => r.status === 'on_duty') ?? riders[0]
  const maxDate = now ? today(now) : ''
  const date = ride ? today(ride.startedAt) : chosenDate ?? maxDate
  const key = rider && date ? `${rider.id}/journey?date=${date}&${common}` : ''

  useRefresh(useCallback(async (signal) => {
    if (key) setLoaded({ key, day: await load(`${base}/${key}`, signal) })
  }, [base, key]), onResult)
  const day = loaded?.key === key ? loaded.day : null

  const showLive = useCallback((id: string) => {
    setShowRides(false)
    setChosenDate(null)
    choose(id)
  }, [choose])

  return (
    <div className="shell">
      <Nav page={owner ? 'map' : 'demo'} owner={owner} />
      <main className="stage">
        <RiderMap riders={riders} selectedId={rider?.id ?? null} day={day} clicks={clicks} onSelect={showRides ? showLive : choose}
          rides={showRides && !ride ? rides ?? undefined : undefined} onRide={chooseRide} />
        <section className="float riders" aria-label="Riders">
          {owner ? <h1>Riders {riders.length > 0 && <span>{riders.length}</span>}</h1> : (
            <div className="switch" role="group" aria-label="What to show">
              <button type="button" aria-pressed={showRides} onClick={() => { setShowRides(true); setRideId(null) }}>All rides</button>
              <button type="button" aria-pressed={!showRides} onClick={() => setShowRides(false)}>Riders</button>
            </div>
          )}
          {!online && <p className="warning" role="status">Cannot reach the server. Trying again.</p>}
          {team && riders.length === 0 && <p className="note">No riders yet. {owner && <Link href="/riders">Add your first rider</Link>}</p>}
          {!owner && <p className="note beta">Beta: real rides, shown until {BETA_LAST_DAY}.</p>}
          {showRides ? <RidesList rides={rides} selectedId={rideId} onSelect={chooseRide} /> : (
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
          )}
        </section>
        {rider && (
          <JourneyPanel key={rider.id} rider={rider} day={day} date={date} maxDate={maxDate} now={now}
            onDate={(d) => {
              if (ride) showLive(ride.riderId)
              setChosenDate(d)
            }} teamId={owner?.teamId} onShared={() => void loadTeam().catch(() => {})} />
        )}
      </main>
    </div>
  )
}
