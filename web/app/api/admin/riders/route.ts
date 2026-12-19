import { bodyOf, respond, session } from '../../../../lib/server.ts'

export async function GET(req: Request) {
  return respond((api) => api.adminView(session(req)))
}

export async function POST(req: Request) {
  const body = (await bodyOf(req)) as { name?: unknown } | null
  return respond((api) => api.addRider(session(req), body?.name))
}
