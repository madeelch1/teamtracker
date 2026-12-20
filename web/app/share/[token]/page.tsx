import type { Metadata } from 'next'
import { Shared } from './Shared.tsx'

export const metadata: Metadata = { title: 'Live location, Team Tracker', robots: { index: false } }

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  return <Shared token={(await params).token} />
}
