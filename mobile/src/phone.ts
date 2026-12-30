// The phone's storage, the rider's sign-in and the connection to the server.
import Constants from 'expo-constants'
import * as Crypto from 'expo-crypto'
import * as SecureStore from 'expo-secure-store'
import * as SQLite from 'expo-sqlite'
import { changeTeam, type ChangeProblem } from '../core/changeTeam.ts'
import { counterAt, knowSwitchOn, type Boot } from '../core/clock.ts'
import { isOlder } from '../core/sense.ts'
import type { ServerDay } from '../core/history.ts'
import { phoneStore, type Duty } from '../core/phoneStore.ts'
import { createSync, type Reply, type SavedShift, type SyncResult } from '../core/sync.ts'
import { newsOf, setupReport } from '../core/setup.ts'
import { isDue, syncEveryMs } from '../core/syncTiming.ts'
import * as native from './native.ts'

const SERVER: string = Constants.expoConfig?.extra?.serverUrl
export const VERSION = Constants.expoConfig?.version ?? ''
const TIMEOUT_MS = 20_000

const codeReadyMs = native.sinceStart()
let startLogged = false
/** Called when the first screen is there. Notes how long the start took. */
export function firstScreen(): void {
  if (startLogged) return
  startLogged = true
  const ms = native.sinceStart()
  // Longer means Android had started the app before, to record. The rider did not wait that long.
  if (ms !== null && ms < 60_000) void ready.then(() => store.log(Date.now(), 'start', { codeReadyMs, firstScreenMs: ms, version: VERSION })).catch(() => {})
}

export type Member = { token: string; riderName: string; teamName: string; teamCode: string }

const opening = SQLite.openDatabaseAsync('teamtracker.db')
export const store = phoneStore(
  {
    run: async (sql, values = []) => void (await (await opening).runAsync(sql, values)),
    all: async (sql, values = []) => (await opening).getAllAsync<Record<string, unknown>>(sql, values),
  },
  Crypto.randomUUID,
  (at) => counterAt(native.clock(), Date.now(), at),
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

/** The upload that is going on. */
let sending: { since: number; stop: AbortController } | null = null

async function post(path: string, body: object, token?: string, isUpload = token !== undefined) {
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS)
  const mine = { since: Date.now(), stop }
  if (isUpload) sending = mine
  const text = JSON.stringify(body)
  // A few positions pack to about a third, which saves the rider's mobile data
  const packed = token && text.length > 1_000 ? native.pack(text) : null
  try {
    const res = await fetch(SERVER + path, {
      method: 'POST',
      headers: { 'Content-Type': packed ? 'application/octet-stream' : 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: (packed ?? text) as BodyInit,
      signal: stop.signal,
    })
    return { status: res.status, body: await res.json() }
  } finally {
    clearTimeout(timer)
    if (sending === mine) sending = null
  }
}

const NO_SELF_START = { autoStart: false, dutyFrom: 420, dutyTo: 1320 }

/** Returns what went wrong, or null when the phone has joined. */
export async function join(teamCode: string, riderCode: string): Promise<string | null> {
  try {
    const r = await post('/api/join', { teamCode, riderCode, history: true })
    if (r.status !== 200) return r.body.error ?? 'Try again.'
    await ready
    const { history, ...me } = r.body as Member & { history?: SavedShift[] }
    await store.joinAs(me.teamCode, me.riderName, history, await getMember())
    await SecureStore.setItemAsync('member', JSON.stringify(me))
    member = me
    lastResult = 'waiting'
    // Another team may have other rules, so the rider is asked again
    native.setHours(NO_SELF_START)
    native.agree(null)
    belongs(true)
    toldSetup = null // the new owner has not heard of this phone
    return null
  } catch {
    return 'No internet. You need it once, to join.'
  }
}

let known: boolean | null = null
/** Android is told only when it changes, because it plans the reminder anew each time. */
function belongs(yes: boolean): void {
  if (known !== yes) native.joined(yes)
  known = yes
}

let toldSetup: string | null = null
/** Notes for the owner which settings this phone has, when they changed. */
async function tellSetup(): Promise<void> {
  const [phone, self] = [native.phoneSetup(), native.settings()]
  if (!phone || !self || !(await getMember())) return
  const report = setupReport(phone, self)
  const news = newsOf(toldSetup, report)
  if (news === null) return
  await store.log(Date.now(), 'setup', report)
  toldSetup = news
}

/** The setup opens by itself once. After that a notice on the duty screen leads to it. */
export const sawSetup = async () => (await SecureStore.getItemAsync('sawSetup')) !== null
export const rememberSetup = () => SecureStore.setItemAsync('sawSetup', '1')

let held = false // no uploads while the team changes
/** Sends everything to the old team, then joins the new one. */
export async function joinOther(teamCode: string, riderCode: string, loseRefused: boolean, duty: () => Promise<Duty>): Promise<ChangeProblem | null> {
  await ready
  const problem = await changeTeam({
    duty,
    waiting: store.waiting,
    sync: () => sync(true),
    hold: (on) => { held = on },
    selfStart: { get: () => native.settings()?.agreed ?? null, set: native.agree },
    join: () => join(teamCode, riderCode),
  }, loseRefused)
  if (!problem) await store.log(Date.now(), 'joined', { changedTeam: true }).catch(() => {})
  return problem
}

/** The owner may have changed the names since this phone joined. */
async function rename(me: Member, { teamName, riderName }: Partial<Member>): Promise<void> {
  // Another rider may have joined on this phone while the answer was on its way
  if (!teamName || !riderName || member !== me || (me.teamName === teamName && me.riderName === riderName)) return
  const next = { ...me, teamName, riderName }
  member = next
  if (me.riderName !== riderName) await store.renamed(me.teamCode, riderName)
  await SecureStore.setItemAsync('member', JSON.stringify(next))
}

let measured: Boot | null = null
async function knownBoots(): Promise<Boot[]> {
  const saved = await store.boots()
  return measured ? [measured, ...saved.filter((b) => b.boot !== measured!.boot)] : saved
}

const sync = createSync(store, async (batch): Promise<Reply> => {
  const me = await getMember()
  if (!me) return { status: 401, savedIds: [], rejectedIds: [] }
  await knowSwitchOn(native.clock, await knownBoots(), async () => {
    const { status, body } = await post('/api/sync', { points: [], shifts: [], app: VERSION }, me.token)
    if (status !== 200 && status !== 401) throw new Error('no answer')
    return typeof body.now === 'number' ? body.now : null
  }, async (b) => {
    measured = b
    await store.rememberBoot(b).catch(() => {}) // full storage must not stop the uploads
  })
  const boots = (await knownBoots()).map(({ boot, bootedBy }) => ({ boot, bootedBy }))
  const r = await post('/api/sync', { ...batch, clock: { ...native.clock(), at: Date.now(), boots }, app: VERSION }, me.token)
  if (r.status === 200) {
    newVersion = isOlder(VERSION, r.body.latestApp) ? r.body.latestApp : null
    watched = r.body.watched === true
    if (r.body.settings) native.setHours(r.body.settings)
    belongs(true)
    await rename(me, r.body).catch(() => {}) // the upload itself is done
  }
  if (r.status === 401) { // no longer in the team
    native.setHours(NO_SELF_START)
    belongs(false)
  }
  return { status: r.status, savedIds: r.body.savedIds ?? [], rejectedIds: r.body.rejectedIds ?? [] }
})

let newVersion: string | null = null
let watched = false
/** True once the server says there is a newer app. */
export const hasNewVersion = () => newVersion !== null
export const GET_APP = `${SERVER}/get-app`
/** Installs the new version from inside the app. "browser" when only the download page can help. */
export async function getNewVersion(): Promise<'asked' | 'permission' | 'browser'> {
  try {
    return await native.update(`https://github.com/madeelch1/teamtracker/releases/download/v${newVersion}/teamtracker-${newVersion}.apk`)
  } catch {
    return 'browser'
  }
}

let lastResult: SyncResult = 'synced'
let lastTry = 0
export const syncResult = () => lastResult

/** ask: also when nothing is waiting, for news from the server. */
export async function syncNow(ask = false): Promise<SyncResult> {
  if (held) return lastResult
  lastTry = Date.now()
  await ready
  if (held) return lastResult
  await tellSetup().catch(() => {})
  lastResult = await sync(ask)
  return lastResult
}

/** What the website worked out for these days, or nothing without internet. */
export async function askHistory(days: { start: number; end: number }[]): Promise<ServerDay[]> {
  const me = await getMember()
  if (!me || !days.length) return []
  try {
    const { status, body } = await post('/api/history', { days: days.map(({ start, end }) => ({ start, end })) }, me.token, false)
    return status === 200 && Array.isArray(body.days) ? body.days : []
  } catch {
    return []
  }
}

let savedTimes: number[] = []
/** Remembers when positions were saved, to send often while moving and rarely while parked. */
export function noteSaved(at: number): void {
  savedTimes = [...savedTimes.slice(-9), at]
}

export async function syncIfDue(): Promise<void> {
  // Android may hold back the timer above while the screen is off. Every position comes by here.
  if (sending && Date.now() - sending.since > TIMEOUT_MS + 5_000) sending.stop.abort()
  if (isDue(lastTry, Date.now(), syncEveryMs(savedTimes, Date.now(), watched))) await syncNow()
}
