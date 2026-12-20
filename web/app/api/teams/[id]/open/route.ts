import { change, who, type WithId } from '../../../../../lib/server.ts'

export async function POST(req: Request, { params }: WithId) {
  const { id } = await params
  return change(req, (api) => api.openTeam(who(req), Number(id)))
}
