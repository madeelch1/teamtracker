import { bodyOf, change, who, type WithId } from '../../../../../lib/server.ts'

export async function PUT(req: Request, { params }: WithId) {
  const { id } = await params
  const body = await bodyOf(req)
  return change(req, (api) => api.setHours(who(req), id, body))
}
