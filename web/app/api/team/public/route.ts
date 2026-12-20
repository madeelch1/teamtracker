import { bodyOf, change, who } from '../../../../lib/server.ts'

/** Shows the team on the public demo, or takes it off. */
export async function PUT(req: Request) {
  const body = (await bodyOf(req)) as { isPublic?: unknown } | null
  return change(req, (api) => api.setPublic(who(req), body?.isPublic))
}
