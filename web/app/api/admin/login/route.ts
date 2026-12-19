import { bodyOf, respond, sessionCookie, visitorIp } from '../../../../lib/server.ts'

export async function POST(req: Request) {
  const body = (await bodyOf(req)) as { password?: unknown } | null
  let cookie = ''
  const res = await respond(async (api) => {
    const r = await api.login(body?.password, visitorIp(req))
    if (r.status !== 200) return r
    cookie = sessionCookie(r.body.session)
    return { status: 200, body: {} }
  })
  if (cookie) res.headers.set('Set-Cookie', cookie)
  return res
}
