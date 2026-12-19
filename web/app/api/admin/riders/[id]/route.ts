import { respond, session } from '../../../../../lib/server.ts'

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return respond((api) => api.removeRider(session(req), id))
}
