import type { Metadata } from 'next'
import { Demo } from '../ui/Demo.tsx'

export const metadata: Metadata = { title: 'Live demo, Team Tracker' }

export default function Page() {
  return <Demo />
}
