// Records the rider's location while on duty, also with the screen locked.
import * as Location from 'expo-location'
import * as TaskManager from 'expo-task-manager'
import { AppRegistry, PermissionsAndroid, Platform } from 'react-native'
import * as native from './native.ts'
import type { ChangeProblem } from '../core/changeTeam.ts'
import { phoneTime } from '../core/clock.ts'
import { startWork, type Problem as StartProblem } from '../core/startWork.ts'
import { isUrgent } from '../core/syncTiming.ts'
import { getMember, joinOther, noteSaved, ready, store, syncIfDue, syncNow } from './phone.ts'

const TASK = 'team-tracker-location'
export type { StartProblem }

// Fixes are handled one after another, so two cannot be saved as the same step.
let queue: Promise<unknown> = Promise.resolve()

const GOOD_M = 30 // as on the website: weaker positions are left out of the line
let goodAt = Date.now()
/** When the last good position came, or the app was opened. */
export const lastGoodFix = () => goodAt

// Our own recorder (modules/ride-sense). It keeps everything until told that it is saved.
let selfStartSeen: number | null = null
async function collect(): Promise<void> {
  await ready
  const news = native.take()
  if (!news) return
  selfStartSeen = news.selfStartedAt
  if (await isNewStart(news.selfStartedAt)) await store.startDuty(news.selfStartedAt!)
  const [counter, now] = [native.clock(), Date.now()]
  for (const fix of news.fixes) {
    if (await store.record(fix, phoneTime(counter, now, fix.sense ?? null) ?? undefined)) noteSaved(fix.recordedAt)
    if ((fix.accuracy ?? Infinity) <= GOOD_M) goodAt = Date.now()
  }
  native.savedFixes(news.lastFix)
  if (news.endAskedAt !== null) await finishDuty(news.endAskedAt)
  for (const l of news.logs) await store.log(l.at, l.kind, l.detail)
  urgent ||= isUrgent(news.logs)
  native.savedLogs(news.lastLog)
}
/** Duty started because the rider drives, and it is not one that was already saved and ended. */
async function isNewStart(at: number | null): Promise<boolean> {
  if (at === null || !(await getMember())) return false
  const { state, endedAt } = await store.duty()
  return state === 'off' && (endedAt ?? 0) < at
}
let urgent = false
async function send(): Promise<void> {
  if (!urgent) return syncIfDue()
  urgent = false
  await syncNow()
}
let ringing = 0
function onRing(): Promise<void> {
  ringing++
  const work = queue.then(collect)
  queue = work.catch(() => {})
  return work.then(send).catch(() => {}).finally(() => { if (--ringing === 0) native.rest() })
}
// Android calls this with every kept position. While it runs, timers work with the screen off too.
AppRegistry.registerHeadlessTask('ride', () => onRing)
if (native.records) void onRing() // Android may have started the app only for this

// Expo's recorder, for versions without our own Android code.
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, ({ data, error }) => {
  if (error || !data) return Promise.resolve()
  const work = queue.then(async () => {
    await ready
    for (const { coords, timestamp, mocked } of data.locations) {
      const saved = await store.record({
        lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy, speed: coords.speed, recordedAt: Math.round(timestamp), mocked,
      })
      if ((coords.accuracy ?? Infinity) <= GOOD_M) goodAt = Date.now()
      if (saved) noteSaved(Math.round(timestamp))
    }
  })
  queue = work.catch(() => {})
  return work.then(syncIfDue)
})

async function beginUpdates(): Promise<void> {
  if (!native.records) return expoUpdates()
  await stopExpo() // still running after an update from an older version
  if (!native.begin()) throw new Error('Android refused')
}
const expoUpdates = () =>
  Location.startLocationUpdatesAsync(TASK, {
    accuracy: Location.Accuracy.High,
    timeInterval: 5_000, // dense points draw the real path; parked phones still save only once a minute
    distanceInterval: 0,
    foregroundService: {
      notificationTitle: 'Team Tracker',
      notificationBody: 'On duty. Recording your location.',
      notificationColor: '#0B7A43',
    },
  })

async function stopExpo() {
  try {
    if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK)
  } catch {
    // It was not running
  }
}

export const locationIsOn = () => Location.hasServicesEnabledAsync()
/** Shows Android's own "turn on location" question. */
export const turnOnLocation = () => Location.enableNetworkProviderAsync().catch(() => {})

let asking = false
/** Asks when location is off, but not again at once after the rider said no. */
export async function askIfOff(): Promise<void> {
  if (asking || (await locationIsOn())) return
  asking = true
  await turnOnLocation()
  setTimeout(() => { asking = false }, 3_000) // closing the question looks like opening the app
}

/** Returns what the rider must allow first, or null when recording may start. */
async function allow(): Promise<StartProblem | null> {
  const allowed = await Location.requestForegroundPermissionsAsync()
  if (!allowed.granted) return 'permission'
  if (allowed.android?.accuracy === 'coarse') return 'precise'
  // Tracking works without this. It only decides whether the notice is visible.
  if (Platform.OS === 'android' && Platform.Version >= 33)
    await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS')
  return null
}

/** In turn, so that the first position waits until the duty is saved. */
const begin = (work: () => Promise<void>) =>
  startWork({ allowed: allow, begin: () => inTurn(work), locationIsOn, askForLocation: askIfOff })

export async function startDuty(): Promise<StartProblem | null> {
  const problem = await begin(async () => {
    await collect() // a duty that is over must be saved first
    await beginUpdates()
    await store.startDuty(Date.now())
  })
  if (problem) return problem
  void syncNow()
  return null
}

export async function resume(): Promise<StartProblem | null> {
  const problem = await begin(async () => {
    await beginUpdates()
    await store.resume(Date.now())
  })
  if (problem) return problem
  void syncNow()
  return null
}

/** One thing at a time, also with the positions that keep coming. */
function inTurn(work: () => Promise<void>): Promise<void> {
  const done = queue.then(work)
  queue = done.catch(() => {})
  return done
}
/** The recorder remembers the end until it is saved, so closing the app in between changes nothing. */
async function finishDuty(at: number): Promise<void> {
  native.end(at)
  await store.endDuty(at)
  native.ended(at, selfStartSeen)
  await stopExpo()
}

export async function takeBreak(): Promise<null> {
  await inTurn(async () => {
    await collect()
    if (!(await store.isWorking())) return // it ended a moment ago
    native.pause()
    await collect() // the last logs of this stretch of work
    await store.takeBreak(Date.now())
    await stopExpo()
  })
  void syncNow()
  return null
}

export async function endDuty(): Promise<null> {
  await inTurn(async () => {
    const at = Date.now()
    native.end(at) // first, so a full phone does not go on recording
    await collect()
    await finishDuty(at)
  })
  void syncNow()
  return null
}

/** The recorder's last positions are saved first, so they go to the old team. */
export async function joinOtherTeam(teamCode: string, riderCode: string, loseRefused: boolean): Promise<ChangeProblem | null> {
  let problem: ChangeProblem | null = null
  await inTurn(async () => {
    problem = await joinOther(teamCode, riderCode, loseRefused, async () => { await collect(); return store.duty() })
  })
  return problem
}

/** Without this the rider hears no warning. False when Android no longer asks, so only its settings help. */
export async function allowNotices(): Promise<boolean> {
  if (Platform.OS !== 'android' || Platform.Version < 33) return false
  return (await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS')) === 'granted'
}

/** Lets duty start by itself, and recording go on after a restart. False when Android did not allow it. */
export async function allowAlways(selfStart: boolean): Promise<boolean> {
  if (await allow()) return false
  if (selfStart && Platform.OS === 'android' && Platform.Version >= 29)
    if ((await PermissionsAndroid.request('android.permission.ACTIVITY_RECOGNITION')) !== 'granted') return false
  if (!(await Location.requestBackgroundPermissionsAsync()).granted) return false
  if (selfStart) native.agree(true)
  return true
}

/** Tracking stops if the app was closed or the phone restarted during duty. Opening the app continues it. */
export async function continueDuty(): Promise<void> {
  await inTurn(async () => {
    await collect() // duty may have started by itself a moment ago
    const { state, endedAt } = await store.duty()
    if (state === 'work') return beginUpdates()
    if (state === 'break') native.pause()
    else native.ended(endedAt, selfStartSeen) // the end may come from an older version, or from the server
    await stopExpo()
  })
  native.watch() // Android may have forgotten it
}
