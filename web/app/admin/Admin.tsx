'use client'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { Status } from '../../core/rules.ts'
import { StatusTag } from '../StatusTag.tsx'

type Row = { id: string; name: string; joined: boolean; status: Status }
type Team = { teamName: string; teamCode: string; riders: Row[] }
type Fresh = { name: string; riderCode: string; teamCode: string }
type Result = { status: number; body: any }

async function call(method: string, path: string, body?: object): Promise<Result> {
  const res = await fetch(`/api/admin/${path}`, {
    method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body),
  })
  return { status: res.status, body: await res.json().catch(() => ({ error: 'The server had a problem. Try again.' })) }
}

function readField(e: FormEvent<HTMLFormElement>, name: string) {
  e.preventDefault()
  return String(new FormData(e.currentTarget).get(name))
}

export function Admin() {
  const [team, setTeam] = useState<Team | null>(null)
  const [signedOut, setSignedOut] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [fresh, setFresh] = useState<Fresh | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const refresh = useCallback(async () => {
    const r = await call('GET', 'riders')
    if (r.status === 200) setTeam(r.body)
    setSignedOut(r.status === 401)
    if (r.status >= 500) setError(r.body.error)
  }, [])
  useEffect(() => {
    refresh().catch(() => setError('No internet. Reload the page to try again.'))
  }, [refresh])

  async function act(work: Promise<Result>, done?: (body: any) => void) {
    setBusy(true)
    setError('')
    try {
      const r = await work
      if (r.status === 200) done?.(r.body)
      else setError(r.body.error)
      await refresh()
    } catch {
      setError('No internet. Try again.')
    }
    setBusy(false)
  }
  const showCode = (name: string) => (body: Omit<Fresh, 'name'>) => {
    setCopied(false)
    setFresh({ name, riderCode: body.riderCode, teamCode: body.teamCode })
  }

  if (signedOut)
    return (
      <main className="page">
        <h1>Manage riders</h1>
        <form className="card" onSubmit={(e) => act(call('POST', 'login', { password: readField(e, 'password') }))}>
          <label>Admin password<input name="password" type="password" autoComplete="current-password" required /></label>
          {error && <p className="warning" role="alert">{error}</p>}
          <button className="primary" disabled={busy}>Sign in</button>
        </form>
      </main>
    )
  if (!team) return <main className="page"><p className="note">{error || 'Loading…'}</p></main>

  const message = fresh && [
    `Install Team Tracker: ${location.origin}/get-app`,
    `Team code: ${fresh.teamCode}`,
    `Rider code: ${fresh.riderCode.slice(0, 3)} ${fresh.riderCode.slice(3)}`,
  ].join('\n')
  const copy = () => navigator.clipboard.writeText(message!).then(
    () => setCopied(true), () => setError('Copying did not work. Select the text and copy it.'))

  return (
    <main className="page">
      <h1>{team.teamName}</h1>
      <p className="note">Team code <b className="code">{team.teamCode}</b>. <a href="/demo">Open the map</a></p>
      {error && <p className="warning" role="alert">{error}</p>}

      <form className="card add" onSubmit={(e) => {
        const form = e.currentTarget
        const name = readField(e, 'name').trim()
        act(call('POST', 'riders', { name }), (body) => {
          form.reset()
          showCode(name)(body)
        })
      }}>
        <label>Code name<input name="name" maxLength={30} required placeholder="Falcon" autoComplete="off" /></label>
        <button className="primary" disabled={busy}>Add rider</button>
        <p className="note">The map is public, so use a code name, not a real name.</p>
      </form>

      {fresh && (
        <section className="card fresh" aria-live="polite">
          <h2>Code for {fresh.name}</h2>
          <p>Send this to the rider. The rider code is shown only once.</p>
          <pre>{message}</pre>
          <button className="primary" type="button" onClick={copy}>{copied ? 'Copied' : 'Copy message'}</button>
        </section>
      )}

      {team.riders.length > 0 && (
        <section className="card">
          <ul className="manage">
            {team.riders.map((r) => (
              <li key={r.id}>
                <b>{r.name}</b>
                {r.joined ? <StatusTag status={r.status} /> : <span className="note">Not joined yet</span>}
                {removing === r.id ? (
                  <span className="actions">
                    <span>Delete {r.name} and all journeys?</span>
                    <button type="button" onClick={() => setRemoving(null)}>Keep</button>
                    <button type="button" className="danger" disabled={busy} onClick={() => act(call('DELETE', `riders/${r.id}`), () => setRemoving(null))}>Delete</button>
                  </span>
                ) : (
                  <span className="actions">
                    <button type="button" disabled={busy} onClick={() => act(call('POST', `riders/${r.id}/code`), showCode(r.name))}>New code</button>
                    <button type="button" className="danger" onClick={() => setRemoving(r.id)}>Remove</button>
                  </span>
                )}
              </li>
            ))}
          </ul>
          <p className="note">Use <b>New code</b> when a rider changes phone or loses the code. The old phone stops working when the new one joins.</p>
        </section>
      )}
    </main>
  )
}
