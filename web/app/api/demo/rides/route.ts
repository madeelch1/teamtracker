import { respond, SHARED_CACHE } from '../../../../lib/server.ts'

export const dynamic = 'force-dynamic'

export const GET = () => respond((api) => api.demoRides(), SHARED_CACHE)
