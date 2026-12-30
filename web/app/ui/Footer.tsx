import Link from 'next/link'
import { WEB_VERSION } from '../../core/webVersion.ts'

export function Footer() {
  return (
    <footer className="foot">
      <span>Team Tracker, website {WEB_VERSION}</span><Link href="/about">About us</Link><Link href="/privacy">Privacy</Link>
    </footer>
  )
}
