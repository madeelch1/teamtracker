import { BRIEF_CACHE, respond } from '../../../../../lib/server.ts'

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const query = new URL(req.url).searchParams
  return respond((api) => api.journey(id, query.get('date') ?? '', query.get('zone') ?? 'UTC'), BRIEF_CACHE)
}
