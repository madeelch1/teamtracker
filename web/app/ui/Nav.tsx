'use client'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { call } from './client.ts'
import { Brand, Logo } from './Logo.tsx'
import type { Team } from './types.ts'

const PAGES = [['map', '/', 'Map'], ['summary', '/summary', 'Summary'], ['riders', '/riders', 'Riders']] as const
const NEW = 'new'

async function signOut() {
  await call('DELETE', 'session')
  location.href = '/'
}

/** Changes team, or makes a new one. The page then reloads with that team. */
function TeamPicker({ owner }: { owner: Team }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  async function open(id: string) {
    if (id === NEW) return dialog.current?.showModal()
    const r = await call('POST', `teams/${id}/open`)
    if (r.status === 200) location.reload()
    else setProblem(r.body.error)
  }
  async function create(name: string) {
    setBusy(true)
    const r = await call('POST', 'teams', { name })
    if (r.status === 200) location.href = '/riders'
    else {
      setProblem(r.body.error)
      setBusy(false)
    }
  }

  return (
    <>
      <select aria-label="Team" value={owner.teamId} onChange={(e) => void open(e.target.value)}>
        {owner.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        <option value={NEW}>Create a new team…</option>
      </select>
      {problem && !dialog.current?.open && <span className="warning" role="alert">{problem}</span>}
      <dialog ref={dialog} aria-labelledby="new-team" onClose={() => setProblem('')}>
        <form onSubmit={(e) => {
          e.preventDefault()
          void create(String(new FormData(e.currentTarget).get('name')))
        }}>
          <h2 id="new-team">Create a team</h2>
          <p className="note">It gets its own team code, riders and summary.</p>
          <input name="name" aria-label="Team name" placeholder="Team name, such as Lahore Riders" maxLength={40} required autoComplete="off" />
          {problem && <p className="warning" role="alert">{problem}</p>}
          <div className="buttons">
            <button className="main" disabled={busy}>Create team</button>
            <button type="button" onClick={() => dialog.current?.close()}>Cancel</button>
          </div>
        </form>
      </dialog>
    </>
  )
}

/** With an owner, the private pages. Without one, the public demo. */
export function Nav({ page, owner }: { page: 'map' | 'summary' | 'riders' | 'demo'; owner?: Team }) {
  if (!owner)
    return (
      <header className="nav">
        <Link href="/" aria-label="Team Tracker, home"><Brand size={30} /></Link><span className="tag">Live demo</span><span className="who" /><Link href="/get-app">Android app</Link><Link href="/">Sign in</Link>
      </header>
    )
  return (
    <header className="nav">
      <Link href="/" aria-label="Team Tracker, home"><Logo size={32} /></Link>
      <TeamPicker owner={owner} />
      <nav aria-label="Pages">
        {PAGES.map(([id, href, name]) => <Link key={id} href={href} aria-current={page === id ? 'page' : undefined}>{name}</Link>)}
      </nav>
      <span className="who">{owner.email}</span>
      <Link href="/get-app">Android app</Link>
      <button type="button" className="plain" onClick={signOut}>Sign out</button>
    </header>
  )
}
