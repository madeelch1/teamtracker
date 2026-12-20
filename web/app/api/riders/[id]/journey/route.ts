import { query, respond, who, type WithId } from '../../../../../lib/server.ts'

export async function GET(req: Request, { params }: WithId) {
  const { id } = await params
  return respond((api) => api.journey(who(req), id, query(req, 'date') ?? '', query(req, 'zone') ?? 'UTC'))
}
