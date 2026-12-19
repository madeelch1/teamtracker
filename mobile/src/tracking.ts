// Records the rider's location while on duty, also with the screen locked.
import * as Location from 'expo-location'
import * as TaskManager from 'expo-task-manager'
import { PermissionsAndroid, Platform } from 'react-native'
import { ready, store, syncIfDue, syncNow } from './phone.ts'

const TASK = 'team-tracker-location'
export type StartProblem = 'permission' | 'precise' | 'gps'

// Fixes are handled one after another, so two cannot be saved as the same step.
let queue: Promise<unknown> = Promise.resolve()

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, ({ data, error }) => {
  if (error || !data) return Promise.resolve()
  const work = queue.then(async () => {
    await ready
    for (const { coords, timestamp } of data.locations)
      await store.record({
        lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy, speed: coords.speed, recordedAt: Math.round(timestamp),
      })
  })
  queue = work.catch(() => {})
  return work.then(syncIfDue)
})

const beginUpdates = () =>
  Location.startLocationUpdatesAsync(TASK, {
    accuracy: Location.Accuracy.High,
    timeInterval: 15_000,
    distanceInterval: 0,
    foregroundService: {
      notificationTitle: 'Team Tracker',
      notificationBody: 'On duty. Recording your location.',
      notificationColor: '#0B7A43',
    },
  })

async function stopUpdates() {
  if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK)
}

/** Returns what the rider must fix first, or null when tracking has started. */
export async function startDuty(): Promise<StartProblem | null> {
  const allowed = await Location.requestForegroundPermissionsAsync()
  if (!allowed.granted) return 'permission'
  if (allowed.android?.accuracy === 'coarse') return 'precise'
  if (!(await Location.hasServicesEnabledAsync())) {
    await Location.enableNetworkProviderAsync().catch(() => {}) // Android's own "turn on location" question
    if (!(await Location.hasServicesEnabledAsync())) return 'gps'
  }
  // Tracking works without this. It only decides whether the notice is visible.
  if (Platform.OS === 'android' && Platform.Version >= 33)
    await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS')
  await beginUpdates()
  await store.startDuty(Date.now())
  void syncNow()
  return null
}

export async function endDuty(): Promise<void> {
  await store.endDuty(Date.now())
  await stopUpdates()
  void syncNow()
}

/** Tracking stops if the app was closed or the phone restarted during duty. Opening the app continues it. */
export async function continueDuty(): Promise<void> {
  await ready
  const { startedAt, endedAt } = await store.duty()
  if (startedAt !== null && endedAt === null) await beginUpdates()
  else await stopUpdates()
}
