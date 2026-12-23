import { bodyOf, change, who } from '../../../../lib/server.ts'

/** Chooses the team's base, or takes it off with null. */
export async function PUT(req: Request) {
  const body = (await bodyOf(req)) as { base?: unknown } | null
  return change(req, (api) => api.setBase(who(req), body?.base))
}
