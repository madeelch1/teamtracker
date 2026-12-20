'use client'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { BETA_LAST_DAY } from '../../core/beta.ts'
import { call } from './client.ts'
import { Brand } from './Logo.tsx'

type Google = { accounts: { id: {
  initialize(o: { client_id: string; callback: (r: { credential: string }) => void }): void
  renderButton(el: HTMLElement, o: Record<string, string | number>): void
} } }
declare global { interface Window { google?: Google } }

export function SignIn({ clientId, onSignedIn }: { clientId: string; onSignedIn: () => void }) {
  const button = useRef<HTMLDivElement>(null)
  const [problem, setProblem] = useState('')

  const send = useCallback(async (credential: string) => {
    const r = await call('POST', 'session', { credential })
    if (r.status === 200) onSignedIn()
    else setProblem(r.body.error)
  }, [onSignedIn])

  useEffect(() => {
    if (!clientId) return
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.onload = () => {
      if (!window.google || !button.current) return
      window.google.accounts.id.initialize({ client_id: clientId, callback: (r) => void send(r.credential) })
      window.google.accounts.id.renderButton(button.current, { theme: 'filled_blue', size: 'large', text: 'continue_with', shape: 'pill', logo_alignment: 'left', width: 300 })
    }
    script.onerror = () => setProblem('Google sign-in could not load. Check your internet and reload.')
    document.head.append(script)
    return () => script.remove()
  }, [clientId, send])

  return (
    <main className="welcome">
      <div className="art" aria-hidden="true">
        <svg viewBox="0 0 560 560" preserveAspectRatio="xMidYMid slice">
          <path className="road" d="M0 110H560M0 250H560M0 400H560M90 0V560M250 0V560M400 0V560" />
          <path className="road wide" d="M0 20L560 320M120 560L420 0" />
          <path className="route" d="M90 470V400H250V250H400V110H480" />
          <circle className="stop" cx="250" cy="400" r="17" /><circle className="stop" cx="400" cy="250" r="17" />
          <text x="250" y="406">1</text><text x="400" y="256">2</text>
          <circle className="live" cx="480" cy="110" r="14" />
        </svg>
      </div>
      <section>
        <Brand size={44} />
        <h1>Know where your team is, without calling.</h1>
        <p>Live location, routes, stops and hours for every rider.</p>
        <div className="signin">
          <h2>Sign in or create your team</h2>
          <div ref={button} className="google" />
          {!clientId && (process.env.NODE_ENV === 'development'
            ? <button type="button" className="main" onClick={() => void send('preview')}>Sign in to the preview</button>
            : <p className="warning">Sign-in is being set up. Try the live demo.</p>)}
          {problem && <p className="warning" role="alert">{problem}</p>}
          <p className="note">New here? Your first sign-in makes a team of your own.</p>
        </div>
        <div className="rider">
          <p><b>Are you a rider?</b> Get the app and join with your codes.</p>
          <Link className="button" href="/get-app">Download the Android app</Link>
        </div>
        <Link href="/demo">See the live demo</Link>
        <p className="note">Team Tracker is in beta until {BETA_LAST_DAY}. During that time, some rides are shown publicly on the live demo. New teams are private unless their owner shares them. <Link href="/privacy">Privacy</Link></p>
      </section>
    </main>
  )
}
