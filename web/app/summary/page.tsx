import type { Metadata } from 'next'
import { GOOGLE_CLIENT_ID } from '../../lib/server.ts'
import { Home } from '../Home.tsx'

export const metadata: Metadata = { title: 'Summary, Team Tracker' }

export default function Page() {
  return <Home clientId={GOOGLE_CLIENT_ID} page="summary" />
}
