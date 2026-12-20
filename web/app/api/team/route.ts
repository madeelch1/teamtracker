import { bodyOf, change, respond, session } from '../../../lib/server.ts'

export const GET = (req: Request) => respond((api) => api.teamView(session(req)))

export async function PATCH(req: Request) {
  const body = (await bodyOf(req)) as { name?: unknown } | null
  return change(req, (api) => api.renameTeam(session(req), body?.name))
}
