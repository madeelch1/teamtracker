'use client'
import Link from 'next/link'
import { call } from './client.ts'

async function signOut() {
  await call('DELETE', 'session')
  location.href = '/'
}

export function Nav({ team, page, email }: { team: string; page: 'map' | 'riders' | 'demo'; email?: string }) {
  return (
    <header className="nav">
      <b>{team}</b>
      {page === 'demo' ? <span className="tag">Live demo</span> : (
        <nav aria-label="Pages">
          <Link href="/" aria-current={page === 'map' ? 'page' : undefined}>Map</Link>
          <Link href="/riders" aria-current={page === 'riders' ? 'page' : undefined}>Riders</Link>
        </nav>
      )}
      <span className="who">{email}</span>
      {page === 'demo' ? <Link href="/">Sign in</Link> : <button type="button" className="plain" onClick={signOut}>Sign out</button>}
    </header>
  )
}
