import { change, who, type WithId } from '../../../../lib/server.ts'

export async function DELETE(req: Request, { params }: WithId) {
  const { id } = await params
  return change(req, (api) => api.removeRider(who(req), id))
}
