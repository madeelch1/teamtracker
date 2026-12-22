'use client'

import { Analytics } from '@vercel/analytics/next'
import { hidePrivateParts } from '../../core/analytics.ts'

// Counts page visits without cookies. See core/analytics.ts.
export function VisitCounter() {
  return <Analytics beforeSend={(visit) => ({ ...visit, url: hidePrivateParts(visit.url) })} />
}
