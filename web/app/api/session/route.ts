import { bodyOf, change, sessionCookie } from '../../../lib/server.ts'

/** Signs in with the token from Google. */
export async function POST(req: Request) {
  const body = (await bodyOf(req)) as { credential?: unknown } | null
  let cookie = ''
  const res = await change(req, async (api) => {
    const r = await api.signIn(body?.credential)
    if (r.status !== 200) return r
    cookie = sessionCookie(r.body.session)
    return { status: 200, body: {} }
  })
  if (cookie) res.headers.set('Set-Cookie', cookie)
  return res
}

/** Signs out. */
export async function DELETE(req: Request) {
  const res = await change(req, async () => ({ status: 200, body: {} }))
  if (res.ok) res.headers.set('Set-Cookie', sessionCookie(''))
  return res
}
