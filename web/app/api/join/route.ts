import { bodyOf, respond, visitorIp } from '../../../lib/server.ts'

export async function POST(req: Request) {
  const body = await bodyOf(req)
  return respond((api) => api.join(body, visitorIp(req)))
}
