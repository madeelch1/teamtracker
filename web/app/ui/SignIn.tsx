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
      <div className="show">
        <figure className="desk">
          <figcaption>The owner&apos;s website</figcaption>
          <img src="/sign-in-website.webp" width={1500} height={896} alt="A map with a rider's route, three stops and the list of riders" />
        </figure>
        <img className="phone" src="/sign-in-app.webp" width={560} height={1120} alt="The rider's app off duty, with the hours worked, Start duty and Change team" />
        <p className="about"><b>The rider&apos;s app</b><br />Sample data. Map © OpenMapTiles, OpenStreetMap</p>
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
