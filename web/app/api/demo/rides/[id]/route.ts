import { respond, SHARED_CACHE, type WithId } from '../../../../../lib/server.ts'

/** One ride's route. */
export async function GET(_: Request, { params }: WithId) {
  const { id } = await params
  return respond((api) => api.demoRide(id), SHARED_CACHE)
}
