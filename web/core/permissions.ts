// What the app may do on the phone, and why. Shown on the page to get the app. A test compares it with the app itself.

/** The rider is asked for these. android: the names Android uses. */
export const ASKED: { name: string; tap: string; why: string; android: string[] }[] = [
  {
    name: 'Location', tap: 'Tap Precise, then “While using the app”.',
    why: 'To record your route, distance and speed. Only on duty, never during a break or after End duty.',
    android: ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION'],
  },
  {
    name: 'Location all the time', tap: 'Choose “Allow all the time”.',
    why: 'So recording goes on when your phone restarts on duty, and so duty can start by itself if you agree to that. Off duty nothing is recorded.',
    android: ['ACCESS_BACKGROUND_LOCATION'],
  },
  {
    name: 'Notifications', tap: 'Tap Allow.',
    why: 'To show that you are on duty, and to warn you when your route is not being recorded.',
    android: ['POST_NOTIFICATIONS'],
  },
  {
    name: 'Physical activity', tap: 'Tap Allow.',
    why: 'To notice when you begin to drive, so duty can start by itself. Asked only if your team uses this and you agree.',
    android: ['ACTIVITY_RECOGNITION'],
  },
  {
    name: 'Battery without limits', tap: 'Tap Allow, or choose Unrestricted in the battery settings of the app.',
    why: 'Your phone may stop apps to save battery. Then a part of your ride is lost.',
    android: ['REQUEST_IGNORE_BATTERY_OPTIMIZATIONS'],
  },
  {
    name: 'Install apps from this source', tap: 'Turn on the switch, then go back.',
    why: 'The app does not come from the Play Store, so Android asks this when you install or update it.',
    android: ['REQUEST_INSTALL_PACKAGES'],
  },
]

/** Android gives these to an app without a question. */
export const QUIET: { why: string; android: string[] }[] = [
  { why: 'Use the internet, and see whether there is a connection, to send your rides to your team', android: ['INTERNET', 'ACCESS_NETWORK_STATE'] },
  { why: 'Keep recording while the screen is off', android: ['FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_LOCATION', 'WAKE_LOCK'] },
  { why: 'Go on after the phone restarts', android: ['RECEIVE_BOOT_COMPLETED'] },
  { why: 'Vibrate with a warning', android: ['VIBRATE'] },
  { why: 'Use the fingerprint reader. The app does not use it. It comes with the part that keeps your sign-in safe on the phone', android: ['USE_BIOMETRIC', 'USE_FINGERPRINT'] },
]
