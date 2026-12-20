import { bodyOf, change, respond, who } from '../../../lib/server.ts'

export const GET = (req: Request) => respond((api) => api.teamView(who(req)))

export async function PATCH(req: Request) {
  const body = (await bodyOf(req)) as { name?: unknown } | null
  return change(req, (api) => api.renameTeam(who(req), body?.name))
}
