import { readBody } from '../../../core/body.ts'
import { bearer, respond } from '../../../lib/server.ts'

export async function POST(req: Request) {
  const body = readBody(new Uint8Array(await req.arrayBuffer().catch(() => new ArrayBuffer(0))))
  return respond((api) => api.sync(bearer(req), body))
}
