import { respond } from '../../../../lib/server.ts'

export const dynamic = 'force-dynamic'

/** Kept for a minute and shared by everyone watching, because it reads many points. */
export const GET = () => respond((api) => api.demoRides(), 'public, max-age=0, s-maxage=60, stale-while-revalidate=60')
