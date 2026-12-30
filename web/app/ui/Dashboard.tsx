'use client'
import type { Map as MapView } from 'maplibre-gl'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { hours, today } from '../../core/format.ts'
import { replayOf } from '../../core/replay.ts'
import { averageKmh, speedOf } from '../../core/speed.ts'
import { HttpError, load, useNow, useRefresh, ZONE } from './client.ts'
import { JourneyPanel } from './JourneyPanel.tsx'
import { rideOfDay } from './types.ts'
import { Replay, RiderMap } from './LazyMap.tsx'
import { Footer } from './Footer.tsx'
import { Nav } from './Nav.tsx'
import { Icon } from './PhoneHealth.tsx'
import { alertsOf, type Alert, type Kind } from './problems.ts'
import { noteOf, RiderWarning, tagOf } from './PhoneSetup.tsx'
import { StatusTag } from './StatusTag.tsx'
import type { Day, Rider, Team } from './types.ts'

const NO_ALERTS: Alert[] = []

/** The owner's private map of one team. */
export function Dashboard({ owner, onSignedOut }: { owner: Team; onSignedOut: () => void }) {
  const common = `zone=${ZONE}&team=${owner.teamId}`
  const [team, setTeam] = useState<{ teamName: string; riders: Rider[] } | null>(null)
  const [online, setOnline] = useState(true)
  const [chosenId, setChosenId] = useState<string | null>(null)
  const [clicks, setClicks] = useState(0)
  const [chosenDate, setChosenDate] = useState<string | null>(null)
  const [loaded, setLoaded] = useState<{ key: string; day: Day } | null>(null)
  const now = useNow()

  const onResult = useCallback((problem: unknown) => {
    setOnline(!problem)
    if (problem instanceof HttpError && problem.status === 401) onSignedOut()
  }, [onSignedOut])
  const loadTeam = useCallback(async (signal?: AbortSignal) => setTeam(await load(`/api/riders?${common}`, signal)), [common])

  const choose = useCallback((id: string) => {
    setChosenId(id)
    setClicks((n) => n + 1)
  }, [])

  const riders = team?.riders ?? []
  const rider = riders.find((r) => r.id === chosenId) ?? riders.find((r) => r.status === 'on_duty') ?? riders[0]
  // The phone of an open rider on duty sends every few seconds, so the list keeps up with it.
  useRefresh(loadTeam, onResult, rider?.status === 'on_duty' ? 5_000 : 15_000)
  const maxDate = now ? today(now) : ''
  const date = chosenDate ?? maxDate
  const key = rider && date ? `${rider.id}/journey?date=${date}&${common}` : ''

  const loadDay = useCallback(async (signal?: AbortSignal) => {
    if (key) setLoaded({ key, day: await load(`/api/riders/${key}`, signal) })
  }, [key])
  useRefresh(loadDay, onResult)
  const day = loaded?.key === key ? loaded.day : null
  const [part, setPart] = useState<number | null>(null)
  const [replaying, setReplaying] = useState(false)
  const [problem, setProblem] = useState<Kind | null>(null)
  const [bySpeed, setBySpeed] = useState(false)
  const [arrows, setArrows] = useState(true)
  const [ends, setEnds] = useState(true)
  const [map, setMap] = useState<MapView | null>(null)
  useEffect(() => {
    setPart(null)
    setReplaying(false)
    setProblem(null)
  }, [rider?.id, date])
  const show = (index: number | null) => {
    setPart(index)
    setReplaying(false)
  }
  const play = (index: number | null) => {
    setPart(index)
    setReplaying(true)
    scrollTo(0, 0) // on a phone the map is above the list
  }
  const shown = useMemo(() => rideOfDay(day, part), [day, part])
  const speed = useMemo(() => shown && speedOf(shown.journey), [shown])
  const daySpeed = useMemo(() => day && speedOf(day.journey), [day])
  const canPlay = useMemo(() => day !== null && replayOf(day.journey) !== null, [day])
  const alerts = useMemo(() => (day && shown && problem ? alertsOf(day, problem, shown.shifts) : NO_ALERTS), [day, shown, problem])
  const replay = useMemo(() => (replaying && shown ? replayOf(shown.journey) : null), [replaying, shown])
  const rides = shown?.journey.rides.length ?? 0
  const average = shown && averageKmh(shown.journey)

  return (
    <div className="shell">
      <Nav page="map" owner={owner} />
      <main className={replay ? 'stage replaying' : 'stage'}>
        <RiderMap riders={riders} selectedId={rider?.id ?? null} day={shown} speed={speed} bySpeed={bySpeed} alerts={alerts}
          arrows={arrows} ends={ends} replaying={replay !== null} clicks={clicks} onSelect={choose} onMap={setMap} />
        {speed && (
          <div className="switch view" role="group" aria-label="What the route shows">
            <button type="button" aria-pressed={!bySpeed} onClick={() => setBySpeed(false)}>Route</button>
            <button type="button" aria-pressed={bySpeed} onClick={() => setBySpeed(true)}>Speed</button>
          </div>
        )}
        {rides > 0 && (
          <div className="options" role="group" aria-label="What the map shows">
            <button type="button" aria-pressed={arrows} onClick={() => setArrows(!arrows)}>Arrows</button>
            {rides === 1 && <button type="button" aria-pressed={ends} onClick={() => setEnds(!ends)}>Start and end</button>}
          </div>
        )}
        {replay && map && rider && shown && (
          <Replay key={`${rider.id} ${shown.date}`} map={map} replay={replay} bySpeed={bySpeed} onClose={() => setReplaying(false)}
            title={<><b>{rider.name}, {part !== null ? `ride ${part + 1}` : rides > 1 ? 'whole day' : 'the ride'}</b>{' '}
              <span className="note">{average ? `Average ${Math.round(average)}` : ''}{speed?.fastest ? `, top ${Math.round(speed.fastest.kmh)}` : ''} km/h</span></>} />
        )}
        <section className="float riders" aria-label="Riders">
          <h1>Riders {riders.length > 0 && <span>{riders.length}</span>}</h1>
          {!online && <p className="warning" role="status">Cannot reach the server. Trying again.</p>}
          {team && riders.length === 0 && <p className="note">No riders yet. <Link href="/riders">Add your first rider</Link></p>}
          <ul>
            {riders.map((r) => (
              <li key={r.id}>
                <button type="button" aria-pressed={r.id === rider?.id} onClick={() => choose(r.id)}>
                  <b>{r.name}</b><StatusTag status={tagOf(r)} />
                  <small>{now ? noteOf(r, now) : ''}</small><small title="Worked today">{hours(r.workedTodayMs)}</small>
                  {now && r.warning && <RiderWarning warning={r.warning} now={now} />}
                  {r.lowBattery !== null && <em><Icon kind="low" size={16} /> Battery {r.lowBattery}%</em>}
                </button>
              </li>
            ))}
          </ul>
          <Footer />
        </section>
        {rider && (
          <JourneyPanel key={rider.id} rider={rider} day={day} date={date} maxDate={maxDate} now={now}
            onDate={setChosenDate} speed={daySpeed} chart={bySpeed ? speed : null} part={part} onPart={show} onReplay={canPlay && map ? play : undefined} teamId={owner.teamId} onShared={() => void loadTeam().catch(() => {})} onBase={() => void loadDay().catch(() => {})}
            problem={problem} onProblem={setProblem} />
        )}
        <Footer />{/* on a phone, where the panels are one long page */}
      </main>
    </div>
  )
}
