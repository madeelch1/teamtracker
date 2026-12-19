import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { Fira_Sans } from 'next/font/google'
import './globals.css'

const fira = Fira_Sans({ subsets: ['latin'], weight: ['400', '500', '700'], variable: '--font' })

export const metadata: Metadata = {
  title: 'Team Tracker',
  description: 'See where your riders are, the path they took and how long it took.',
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={fira.variable}>
      <body>{children}</body>
    </html>
  )
}
