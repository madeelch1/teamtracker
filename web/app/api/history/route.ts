import { bearer, bodyOf, respond } from '../../../lib/server.ts'

export async function POST(req: Request) {
  const body = await bodyOf(req)
  return respond((api) => api.history(bearer(req), body))
}
