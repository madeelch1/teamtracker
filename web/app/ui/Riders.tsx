'use client'
import { useEffect, useState } from 'react'
import { BETA_LAST_DAY } from '../../core/beta.ts'
import { hours, minuteOfDay } from '../../core/format.ts'
import { call, copy, load, ZONE, type Result } from './client.ts'
import { Nav } from './Nav.tsx'
import type { Rider, Team } from './types.ts'

type Row = Team['riders'][number]

const asInput = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
const asMinute = (time: FormDataEntryValue | null) => {
  const [h, m] = String(time).split(':').map(Number)
  return h * 60 + m
}

const spaced = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`

export function Riders({ team, refresh }: { team: Team; refresh: () => Promise<void> }) {
  const query = `?team=${team.teamId}`
  const [week, setWeek] = useState<Record<string, number>>({})
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState<{ id: string; about: 'code' | 'remove' | 'hours' } | null>(null)
  const [renaming, setRenaming] = useState(false)

  useEffect(() => {
    load<{ riders: Rider[] }>(`/api/riders?zone=${ZONE}&team=${team.teamId}`)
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
              <span className="note">
                {hours(week[r.id] ?? 0)} this week
                <button type="button" className="plain" aria-label={`Change the duty hours of ${r.name}`} onClick={() => setAsking({ id: r.id, about: 'hours' })}>{minuteOfDay(r.dutyFrom)} – {minuteOfDay(r.dutyTo)}</button>
              </span>
              {asking?.id === r.id && asking.about === 'hours' ? (
                <form className="buttons" onSubmit={(e) => {
                  e.preventDefault()
                  const form = new FormData(e.currentTarget)
                  void act(call('PUT', `riders/${r.id}/hours${query}`, { from: asMinute(form.get('from')), to: asMinute(form.get('to')) }), `Duty hours of ${r.name} saved. The phone gets them the next time it sends.`)
                }}>
                  <label>From <input type="time" name="from" defaultValue={asInput(r.dutyFrom)} required /></label>
                  <label>to <input type="time" name="to" defaultValue={asInput(r.dutyTo)} required /></label>
                  <button type="button" onClick={() => setAsking(null)}>Cancel</button>
                  <button className="main" disabled={busy}>Save</button>
                </form>
              ) : asking?.id === r.id ? (
                <span className="buttons">
                  <span>{asking.about === 'code' ? 'The old code stops working.' : `Remove ${r.name}? Their phone stops sending. Their journeys are kept, but no longer shown.`}</span>
                  <button type="button" onClick={() => setAsking(null)}>Cancel</button>
                  <button type="button" className="danger" disabled={busy} onClick={() => void act(
                    asking.about === 'code' ? call('POST', `riders/${r.id}/code${query}`) : call('DELETE', `riders/${r.id}${query}`),
                    asking.about === 'code' ? `${r.name} has a new code.` : `${r.name} was removed.`)}>
                    {asking.about === 'code' ? 'Make new code' : 'Remove'}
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
          <input type="checkbox" checked={team.autoStart} disabled={busy} onChange={(e) => {
            const autoStart = e.target.checked
            void act(call('PUT', `team/auto${query}`, { autoStart }), autoStart ? 'Automatic start is on. Each rider is asked to agree in the app.' : 'Automatic start is off for this team.')
          }} />
          <span><b>Start duty by itself when a rider drives</b><br />For riders who forget to tap Start duty. Only within their duty hours, only after they agree in the app, and not again after they end duty. Needs app 1.2.2.</span>
        </label>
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
