// Connects the API to TiDB and to web requests.
import { connect } from '@tidbcloud/serverless'
import { createApi, SESSION_MS, type Api, type Reply } from '../core/api.ts'
import { sqlStore } from '../db/sqlStore.ts'

const SESSION_COOKIE = 'tt_admin'
const shared = globalThis as unknown as { teamTrackerApi?: Promise<Api> }

async function start(): Promise<Api> {
  const { DATABASE_URL: url, SESSION_SECRET: key, ADMIN_PASSWORD: adminPassword } = process.env
  if (!url && process.env.NODE_ENV !== 'production') return (await import('./preview.ts')).previewApi()
  if (!url || !adminPassword || !key || key.length < 32)
    throw new Error('Set DATABASE_URL, ADMIN_PASSWORD and SESSION_SECRET (32 characters or more). See docs/SETUP.md.')
  const store = sqlStore(async (sql, values = []) => {
    // A connection handles one query at a time, so each query gets its own.
    const r = await connect({ url }).execute(sql, values, { fullResult: true })
    return { rows: (r.rows ?? []) as Record<string, unknown>[], affected: r.rowsAffected ?? 0 }
  })
  return createApi({ store, now: Date.now, key, adminPassword })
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

/** Shared by everyone watching, so many viewers do not mean many database reads. */
export const BRIEF_CACHE = 'public, max-age=0, s-maxage=5'

export const bodyOf = (req: Request): Promise<unknown> => req.json().catch(() => null)
export const visitorIp = (req: Request) => req.headers.get('x-real-ip') ?? 'unknown'
export const bearer = (req: Request) => req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1]
export const session = (req: Request) =>
  req.headers.get('cookie')?.split('; ').find((c) => c.startsWith(`${SESSION_COOKIE}=`))?.slice(SESSION_COOKIE.length + 1)
export const sessionCookie = (value: string) =>
  `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_MS / 1000}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`
