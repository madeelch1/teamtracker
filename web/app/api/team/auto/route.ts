import { bodyOf, change, who } from '../../../../lib/server.ts'

/** Lets duty start by itself when riders of this team drive, or not. */
export async function PUT(req: Request) {
  const body = (await bodyOf(req)) as { autoStart?: unknown } | null
  return change(req, (api) => api.setAutoStart(who(req), body?.autoStart))
}
