'use client'
import dynamic from 'next/dynamic'
import { useCallback, useEffect, useState } from 'react'
import { clock, statusNote } from '../../../core/format.ts'
import type { Status } from '../../../core/rules.ts'
import { HttpError, load, useRefresh } from '../../ui/client.ts'
import { Brand } from '../../ui/Logo.tsx'
import { StatusTag } from '../../ui/StatusTag.tsx'
import { NO_DAY } from '../../ui/types.ts'

const RiderMap = dynamic(() => import('../../ui/RiderMap.tsx').then((m) => m.RiderMap), { ssr: false, loading: () => <div className="map" /> })
type Live = { teamName: string; name: string; status: Status; lastSeenAt: number | null; position: { lat: number; lng: number } | null; expiresAt: number }
const nothing = () => {}

export function Shared({ token }: { token: string }) {
  const [live, setLive] = useState<Live | null>(null)
  const [ended, setEnded] = useState(false)
  const [online, setOnline] = useState(true)
  const [now, setNow] = useState(0)

  useEffect(() => {
    const tick = () => setNow(Date.now())
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [])
  useRefresh(
    useCallback(async (signal) => setLive(await load(`/api/share/${encodeURIComponent(token)}`, signal)), [token]),
    useCallback((problem: unknown) => {
      const over = problem instanceof HttpError && problem.status === 410
      if (over) setEnded(true)
      setOnline(!problem || over)
    }, []),
  )

  if (ended || (live && now >= live.expiresAt))
    return <main className="page"><h1>This link has ended</h1><p>Ask for a new one if you still need it.</p></main>
  if (!live) return <main className="page"><p className="note" role="status">{online ? 'Loading…' : 'Cannot reach the server. Trying again.'}</p></main>
  return (
    <main className="stage alone">
      <RiderMap riders={[{ id: 'shared', ...live }]} selectedId="shared" day={NO_DAY} clicks={0} onSelect={nothing} />
      <section className="card">
        <div className="heading"><h1>{live.name}</h1><StatusTag status={live.status} /></div>
        <p>{live.status === 'off_duty' ? 'Not on duty, so there is no location to show.' : statusNote({ ...live, dutyEndedAt: null }, now)}</p>
        <p className="note">Shared by {live.teamName} until {clock(live.expiresAt)}.</p>
        <Brand size={22} />
        {!online && <p className="warning">Cannot reach the server. Trying again.</p>}
      </section>
    </main>
  )
}
