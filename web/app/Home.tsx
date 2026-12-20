'use client'
import { useCallback, useEffect, useState } from 'react'
import { call } from './ui/client.ts'
import { Dashboard } from './ui/Dashboard.tsx'
import { Riders } from './ui/Riders.tsx'
import { SignIn } from './ui/SignIn.tsx'
import { Summary } from './ui/Summary.tsx'
import type { Team } from './ui/types.ts'

/** Shows the page to a signed-in owner, and the sign-in screen to anyone else. */
export function Home({ clientId, page }: { clientId: string; page: 'map' | 'summary' | 'riders' }) {
  const [team, setTeam] = useState<Team | 'signed-out' | null>(null)
  const [problem, setProblem] = useState('')

  const load = useCallback(async (path: string) => {
    const r = await call('GET', path)
    setProblem(r.status === 200 || r.status === 401 ? '' : r.body.error)
    if (r.status === 200) setTeam(r.body)
    if (r.status === 401) setTeam('signed-out')
  }, [])
  useEffect(() => void load('team'), [load])
  const signedOut = useCallback(() => setTeam('signed-out'), [])

  if (!team) return <main className="page"><p className="note" role="status">{problem || 'Loading…'}</p></main>
  if (team === 'signed-out') return <SignIn clientId={clientId} onSignedIn={() => load('team')} />
  if (page === 'riders') return <Riders team={team} refresh={() => load(`team?team=${team.teamId}`)} />
  if (page === 'summary') return <Summary team={team} onSignedOut={signedOut} />
  return <Dashboard owner={team} onSignedOut={signedOut} />
}
