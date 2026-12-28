'use client'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { hours, statusNote, today } from '../../core/format.ts'
import type { Signals } from '../../core/signals.ts'
import { speedOf } from '../../core/speed.ts'
import { HttpError, load, useNow, useRefresh, ZONE } from './client.ts'
import { JourneyPanel } from './JourneyPanel.tsx'
import { rideOfDay } from './types.ts'
import { RiderMap } from './LazyMap.tsx'
import { Nav } from './Nav.tsx'
import { StatusTag } from './StatusTag.tsx'
import type { Day, Rider, Team } from './types.ts'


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
  // Test readings, only for a tester. Others never ask for them, and the server would refuse.
  const testUrl = owner.tester && rider && date ? `/api/riders/${rider.id}/signals?date=${date}&${common}` : null
  const [readings, setReadings] = useState<{ url: string; signals: Signals } | null>(null)
  const [readingsFailed, setReadingsFailed] = useState(false)
  const loadReadings = useCallback(async (signal?: AbortSignal) => {
    if (testUrl) setReadings({ url: testUrl, signals: await load(testUrl, signal) })
  }, [testUrl])
  const onReadings = useCallback((problem: unknown) => setReadingsFailed(!!problem), [])
  useRefresh(loadReadings, onReadings)
  const signals = readings?.url === testUrl ? readings.signals : null
  const [part, setPart] = useState<number | null>(null)
  useEffect(() => setPart(null), [rider?.id, date])
  const [bySpeed, setBySpeed] = useState(false)
  const shown = useMemo(() => rideOfDay(day, part), [day, part])
  const brakes = useMemo(() => signals?.brakes.filter((b) => shown?.shifts.some((s) => b.at >= s.startedAt && b.at <= (s.endedAt ?? Infinity))), [signals, shown])
  const speed = useMemo(() => shown && speedOf(shown.journey), [shown])

  return (
    <div className="shell">
      <Nav page="map" owner={owner} />
      <main className="stage">
        <RiderMap riders={riders} selectedId={rider?.id ?? null} day={shown} speed={bySpeed ? speed : null} brakes={brakes} clicks={clicks} onSelect={choose} />
        {speed && (
          <div className="switch view" role="group" aria-label="What the route shows">
            <button type="button" aria-pressed={!bySpeed} onClick={() => setBySpeed(false)}>Route</button>
            <button type="button" aria-pressed={bySpeed} onClick={() => setBySpeed(true)}>Speed</button>
          </div>
        )}
        <section className="float riders" aria-label="Riders">
          <h1>Riders {riders.length > 0 && <span>{riders.length}</span>}</h1>
          {!online && <p className="warning" role="status">Cannot reach the server. Trying again.</p>}
          {team && riders.length === 0 && <p className="note">No riders yet. <Link href="/riders">Add your first rider</Link></p>}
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
            onDate={setChosenDate} speed={bySpeed ? speed : null} part={part} onPart={setPart} teamId={owner.teamId} onShared={() => void loadTeam().catch(() => {})} onBase={() => void loadDay().catch(() => {})}
            readings={testUrl ? { signals, failed: readingsFailed } : null} />
        )}
      </main>
    </div>
  )
}
