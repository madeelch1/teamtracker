// Connects the API to TiDB and to web requests.
import { connect } from '@tidbcloud/serverless'
import { createApi, SESSION_MS, type Api, type Reply } from '../core/api.ts'
import { googleKeys, googleVerifier } from '../core/google.ts'
import { sameSite } from '../core/rules.ts'
import { sqlStore } from '../db/sqlStore.ts'

const SESSION_COOKIE = 'tt_owner'
/** Not a secret. Set GOOGLE_CLIENT_ID to use your own. */
export const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID
  ?? (process.env.DATABASE_URL ? '123280623623-sjqf8iuhr93cqnp4r9n5g27aeuppie7b.apps.googleusercontent.com' : '')
const shared = globalThis as unknown as { teamTrackerApi?: Promise<Api> }

async function start(): Promise<Api> {
  const { DATABASE_URL: url, SESSION_SECRET: key } = process.env
  if (!url && process.env.NODE_ENV !== 'production') return (await import('./preview.ts')).previewApi()
  if (!url || !key || key.length < 32)
    throw new Error('Set DATABASE_URL and SESSION_SECRET (32 characters or more). See docs/SETUP.md.')
  const store = sqlStore(async (sql, values = []) => {
    // A connection handles one query at a time, so each query gets its own.
    const r = await connect({ url }).execute(sql, values, { fullResult: true })
    return { rows: (r.rows ?? []) as Record<string, unknown>[], affected: r.rowsAffected ?? 0 }
  })
  const testers = process.env.TEST_OWNERS?.split(',')
  return createApi({ store, now: Date.now, key, testers, verifyGoogle: googleVerifier(GOOGLE_CLIENT_ID, googleKeys(), Date.now) })
}

/** Runs one API action and turns its result into a web response. */
export async function respond(action: (api: Api) => Promise<Reply>, cache = 'no-store') {
  try {
    shared.teamTrackerApi ??= start().catch((e) => {
      shared.teamTrackerApi = undefined
      throw e
    })
    const { status, body } = await action(await shared.teamTrackerApi)
    return Response.json(body, { status, headers: { 'Cache-Control': status === 200 ? cache : 'no-store' } })
  } catch (error) {
    console.error(error)
    return Response.json({ error: 'The server had a problem. Try again.' }, { status: 500 })
  }
}

/** Kept for a minute and shared by everyone watching, so many viewers do not mean many database reads. */
export const SHARED_CACHE = 'public, max-age=0, s-maxage=60, stale-while-revalidate=60'

export const bodyOf = (req: Request): Promise<unknown> => req.json().catch(() => null)
export const visitorIp = (req: Request) => req.headers.get('x-real-ip') ?? 'unknown'
export const bearer = (req: Request) => req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1]
const session = (req: Request) =>
  req.headers.get('cookie')?.split('; ').find((c) => c.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1)
export const sessionCookie = (value: string) =>
  `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${value ? SESSION_MS / 1000 : 0}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`

/** Changes are accepted only from our own pages. */
export async function change(req: Request, action: (api: Api) => Promise<Reply>) {
  if (!sameSite(req.headers.get('origin'), req.headers.get('host'))) return Response.json({ error: 'Not allowed.' }, { status: 403 })
  return respond(action)
}
export const query = (req: Request, name: string) => new URL(req.url).searchParams.get(name) ?? undefined
/** The signed-in owner, and the team the page is showing. */
export const who = (req: Request) => ({ session: session(req), team: Number(query(req, 'team')) || undefined })
export type WithId = { params: Promise<{ id: string }> }
