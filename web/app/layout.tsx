import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { Geist } from 'next/font/google'
import './globals.css'
import { VisitCounter } from './ui/VisitCounter.tsx'

const geist = Geist({ subsets: ['latin'], variable: '--font' })

export const metadata: Metadata = {
  title: 'Team Tracker',
  description: 'See where your riders are, the path they took and how long it took.',
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={geist.variable}>
      <body>
        {children}
        <VisitCounter />
      </body>
    </html>
  )
}
