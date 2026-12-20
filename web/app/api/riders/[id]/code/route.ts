import { change, session, type WithId } from '../../../../../lib/server.ts'

export async function POST(req: Request, { params }: WithId) {
  const { id } = await params
  return change(req, (api) => api.newCode(session(req), id))
}
