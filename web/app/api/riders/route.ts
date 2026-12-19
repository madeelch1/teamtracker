import { BRIEF_CACHE, respond } from '../../../lib/server.ts'

export const dynamic = 'force-dynamic'

export async function GET() {
  return respond((api) => api.riders(), BRIEF_CACHE)
}
