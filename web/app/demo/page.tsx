import type { Metadata } from 'next'
import { Dashboard } from '../ui/Dashboard.tsx'

export const metadata: Metadata = { title: 'Live demo, Team Tracker' }

export default function Page() {
  return <Dashboard />
}
