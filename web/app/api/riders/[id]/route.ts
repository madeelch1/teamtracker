import { change, session, type WithId } from '../../../../lib/server.ts'

export async function DELETE(req: Request, { params }: WithId) {
  const { id } = await params
  return change(req, (api) => api.removeRider(session(req), id))
}
