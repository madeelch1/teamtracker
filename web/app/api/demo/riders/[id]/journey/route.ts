import { BRIEF_CACHE, query, respond, type WithId } from '../../../../../../lib/server.ts'

export async function GET(req: Request, { params }: WithId) {
  const { id } = await params
  return respond((api) => api.demoJourney(id, query(req, 'date') ?? '', query(req, 'zone') ?? 'UTC'), BRIEF_CACHE)
}
