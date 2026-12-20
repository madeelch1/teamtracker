import { bodyOf, change, who } from '../../../lib/server.ts'

/** Makes another team and opens it. */
export async function POST(req: Request) {
  const body = (await bodyOf(req)) as { name?: unknown } | null
  return change(req, (api) => api.addTeam(who(req), body?.name))
}
