import { respond, session } from '../../../../../../lib/server.ts'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return respond((api) => api.newCode(session(req), id))
}
