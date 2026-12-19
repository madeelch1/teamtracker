import { BRIEF_CACHE, respond } from '../../../../../lib/server.ts'

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return respond((api) => api.journey(id, new URL(req.url).searchParams.get('date') ?? ''), BRIEF_CACHE)
}
