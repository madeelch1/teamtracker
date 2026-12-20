import { bodyOf, change, query, respond, session } from '../../../lib/server.ts'

export const GET = (req: Request) => respond((api) => api.riders(session(req), query(req, 'zone')))

export async function POST(req: Request) {
  const body = (await bodyOf(req)) as { name?: unknown } | null
  return change(req, (api) => api.addRider(session(req), body?.name))
}
