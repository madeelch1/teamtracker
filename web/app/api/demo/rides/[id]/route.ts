import { respond, type WithId } from '../../../../../lib/server.ts'

/** One ride's route. Kept for a minute and shared by everyone watching. */
export async function GET(_: Request, { params }: WithId) {
  const { id } = await params
  return respond((api) => api.demoRide(id), 'public, max-age=0, s-maxage=60, stale-while-revalidate=60')
}
