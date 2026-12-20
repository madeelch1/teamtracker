'use client'
import { useEffect, useState } from 'react'
import { BETA_LAST_DAY } from '../../core/beta.ts'
import { hours } from '../../core/format.ts'
import { call, copy, load, type Result } from './client.ts'
import { Nav } from './Nav.tsx'
import type { Rider, Team } from './types.ts'

type Row = Team['riders'][number]

const spaced = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`

export function Riders({ team, refresh }: { team: Team; refresh: () => Promise<void> }) {
  const query = `?team=${team.teamId}`
  const [week, setWeek] = useState<Record<string, number>>({})
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState<{ id: string; about: 'code' | 'remove' } | null>(null)
  const [renaming, setRenaming] = useState(false)

  useEffect(() => {
    const zone = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')
    load<{ riders: Rider[] }>(`/api/riders?zone=${zone}&team=${team.teamId}`)
      .then((r) => setWeek(Object.fromEntries(r.riders.map((x) => [x.id, x.workedWeekMs]))), () => {})
  }, [team])

  async function act(work: Promise<Result>, done: string | (() => void)) {
    setBusy(true)
    setProblem('')
    setMessage('')
    const r = await work
    if (r.status !== 200) setProblem(r.body.error)
    else if (typeof done === 'string') setMessage(done)
    else done()
    setAsking(null)
    await refresh()
    setBusy(false)
  }
  async function send(r: Row) {
    const text = [`Install Team Tracker: ${location.origin}/get-app`, `Team code: ${team.teamCode}`, `Rider code: ${spaced(r.riderCode!)}`].join('\n')
    setMessage((await copy(text)) ? `Message for ${r.name} copied. Paste it into WhatsApp.` : text)
  }

  return (
    <div className="shell">
      <Nav page="riders" owner={team} />
      <main className="page">
        {renaming ? (
          <form className="row" onSubmit={(e) => {
            e.preventDefault()
            const name = String(new FormData(e.currentTarget).get('name'))
            void act(call('PATCH', `team${query}`, { name }), () => setRenaming(false))
          }}>
            <input name="name" aria-label="Team name" defaultValue={team.teamName} maxLength={40} required autoFocus />
            <button className="main" disabled={busy}>Save</button>
            <button type="button" onClick={() => setRenaming(false)}>Cancel</button>
          </form>
        ) : (
          <div className="title"><h1>{team.teamName}</h1><button type="button" className="plain" onClick={() => setRenaming(true)}>Rename</button></div>
        )}
        <p>Team code <code>{team.teamCode}</code></p>

        <form className="row" onSubmit={(e) => {
          e.preventDefault()
          const form = e.currentTarget
          const name = String(new FormData(form).get('name')).trim()
          void act(call('POST', `riders${query}`, { name }), () => {
            form.reset()
            setMessage(`${name} added. Choose Send codes to invite them.`)
          })
        }}>
          <input name="name" aria-label="Code name of the rider" placeholder="Code name, such as Shaheen" maxLength={30} required autoComplete="off" />
          <button className="main" disabled={busy}>Add rider</button>
        </form>
        {problem && <p className="warning" role="alert">{problem}</p>}
        {message && <p className="success" role="status">{message}</p>}

        <ul className="list">
          {team.riders.map((r) => (
            <li key={r.id}>
              <b>{r.name}</b>
              <span className={r.joined ? 'good' : 'note'}>{r.joined ? 'Joined' : 'Not joined yet'}</span>
              {r.riderCode ? <code aria-label="Rider code">{spaced(r.riderCode)}</code> : <span className="note">Code shown after joining</span>}
              <span className="note">{hours(week[r.id] ?? 0)} this week</span>
              {asking?.id === r.id ? (
                <span className="buttons">
                  <span>{asking.about === 'code' ? 'The old code stops working.' : `Delete ${r.name} and all journeys?`}</span>
                  <button type="button" onClick={() => setAsking(null)}>Cancel</button>
                  <button type="button" className="danger" disabled={busy} onClick={() => void act(
                    asking.about === 'code' ? call('POST', `riders/${r.id}/code${query}`) : call('DELETE', `riders/${r.id}${query}`),
                    asking.about === 'code' ? `${r.name} has a new code.` : `${r.name} was deleted.`)}>
                    {asking.about === 'code' ? 'Make new code' : 'Delete'}
                  </button>
                </span>
              ) : (
                <span className="buttons">
                  {r.riderCode && <button type="button" onClick={() => void send(r)}>Send codes</button>}
                  <button type="button" onClick={() => setAsking({ id: r.id, about: 'code' })}>New code</button>
                  <button type="button" className="danger" onClick={() => setAsking({ id: r.id, about: 'remove' })}>Remove</button>
                </span>
              )}
            </li>
          ))}
        </ul>
        {team.riders.length === 0 && <p className="note">No riders yet. Add one above.</p>}
        <label className="choice">
          <input type="checkbox" checked={team.isPublic} disabled={busy} onChange={(e) => {
            const isPublic = e.target.checked
            void act(call('PUT', `team/public${query}`, { isPublic }), isPublic ? 'This team is now on the public demo.' : 'This team is private again. It leaves the demo within about two minutes.')
          }} />
          <span><b>Show this team on the public demo</b><br />Anyone can then see its riders&apos; live places and every past ride, until the beta ends after {BETA_LAST_DAY}. Ask your riders first.</span>
        </label>
        <p className="note">A code keeps working until you make a new one. If a rider joins on another phone, the old phone stops.</p>
      </main>
    </div>
  )
}
