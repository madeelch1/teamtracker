import type { Metadata } from 'next'
import { Admin } from './Admin.tsx'

export const metadata: Metadata = { title: 'Manage riders', robots: { index: false } }

export default function Page() {
  return <Admin />
}
