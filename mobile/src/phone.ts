// The phone's storage, the rider's sign-in and the connection to the server.
import Constants from 'expo-constants'
import * as Crypto from 'expo-crypto'
import * as SecureStore from 'expo-secure-store'
import * as SQLite from 'expo-sqlite'
import { isOlder } from '../core/sense.ts'
import { phoneStore } from '../core/phoneStore.ts'
import { createSync, type Reply, type SavedShift, type SyncResult } from '../core/sync.ts'
import { syncEveryMs } from '../core/syncTiming.ts'
import { clock } from './native.ts'

const SERVER: string = Constants.expoConfig?.extra?.serverUrl
export const VERSION = Constants.expoConfig?.version ?? ''
const TIMEOUT_MS = 20_000

export type Member = { token: string; riderName: string; teamName: string; teamCode: string }

const opening = SQLite.openDatabaseAsync('teamtracker.db')
export const store = phoneStore(
  {
    run: async (sql, values = []) => void (await (await opening).runAsync(sql, values)),
    all: async (sql, values = []) => (await opening).getAllAsync<Record<string, unknown>>(sql, values),
  },
  Crypto.randomUUID,
)
/** Tries again when the phone's storage is full or busy, so the rider is not left with only the logo. */
async function setUp(): Promise<void> {
  for (;;) {
    try {
      return await store.setUp()
    } catch {
      await new Promise((again) => setTimeout(again, 3000))
    }
  }
}
export const ready = setUp()

let member: Member | null | undefined
export async function getMember(): Promise<Member | null> {
  if (member === undefined) {
    const saved = await SecureStore.getItemAsync('member')
    member = saved ? (JSON.parse(saved) as Member) : null
  }
  return member
}

async function post(path: string, body: object, token?: string) {
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(SERVER + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: JSON.stringify(body),
      signal: stop.signal,
    })
    return { status: res.status, body: await res.json() }
  } finally {
    clearTimeout(timer)
  }
}

/** Returns what went wrong, or null when the phone has joined. */
export async function join(teamCode: string, riderCode: string): Promise<string | null> {
  try {
    const r = await post('/api/join', { teamCode, riderCode, history: true })
    if (r.status !== 200) return r.body.error ?? 'Try again.'
    await ready
    const { history, ...me } = r.body as Member & { history?: SavedShift[] }
    await store.joinAs(me.teamCode, me.riderName, history)
    await SecureStore.setItemAsync('member', JSON.stringify(me))
    member = me
    lastResult = 'waiting'
    return null
  } catch {
    return 'No internet. You need it once, to join.'
  }
}

const sync = createSync(store, async (batch): Promise<Reply> => {
  const me = await getMember()
  if (!me) return { status: 401, savedIds: [], rejectedIds: [] }
  const r = await post('/api/sync', { ...batch, clock: clock() }, me.token)
  if (r.status === 200) newVersion = isOlder(VERSION, r.body.latestApp)
  return { status: r.status, savedIds: r.body.savedIds ?? [], rejectedIds: r.body.rejectedIds ?? [] }
})

let newVersion = false
/** True once the server says there is a newer app. */
export const hasNewVersion = () => newVersion
export const GET_APP = `${SERVER}/get-app`

let lastResult: SyncResult = 'synced'
let lastTry = 0
export const syncResult = () => lastResult

export async function syncNow(): Promise<SyncResult> {
  lastTry = Date.now()
  await ready
  lastResult = await sync()
  return lastResult
}

let savedTimes: number[] = []
/** Remembers when positions were saved, to send often while moving and rarely while parked. */
export function noteSaved(at: number): void {
  savedTimes = [...savedTimes.slice(-9), at]
}

export async function syncIfDue(): Promise<void> {
  if (Date.now() - lastTry >= syncEveryMs(savedTimes, Date.now())) await syncNow()
}
