'use client'
import { useCallback, useEffect, useState } from 'react'
import { call } from './ui/client.ts'
import { Dashboard } from './ui/Dashboard.tsx'
import { Riders, type Team } from './ui/Riders.tsx'
import { SignIn } from './ui/SignIn.tsx'

/** Shows the page to a signed-in owner, and the sign-in screen to anyone else. */
export function Home({ clientId, page }: { clientId: string; page: 'map' | 'riders' }) {
  const [team, setTeam] = useState<Team | 'signed-out' | null>(null)
  const [problem, setProblem] = useState('')

  const refresh = useCallback(async () => {
    const r = await call('GET', 'team')
    setProblem(r.status === 200 || r.status === 401 ? '' : r.body.error)
    if (r.status === 200) setTeam(r.body)
    if (r.status === 401) setTeam('signed-out')
  }, [])
  useEffect(() => void refresh(), [refresh])
  const signedOut = useCallback(() => setTeam('signed-out'), [])

  if (!team) return <main className="page"><p className="note" role="status">{problem || 'Loading…'}</p></main>
  if (team === 'signed-out') return <SignIn clientId={clientId} onSignedIn={refresh} />
  if (page === 'riders') return <Riders team={team} refresh={refresh} />
  return <Dashboard email={team.email} onSignedOut={signedOut} />
}
