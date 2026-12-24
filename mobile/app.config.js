const serverUrl = process.env.SERVER_URL ?? 'https://teamtracker-eosin.vercel.app'
if (!/^https:\/\/[\w.-]+$/.test(serverUrl)) throw new Error('SERVER_URL must look like https://example.com')

export default {
  name: 'Team Tracker',
  slug: 'teamtracker',
  version: '1.2.3', // chosen by hand for every release. The build workflow reads it from here.
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  icon: './assets/icon.png',
  platforms: ['android'],
  extra: { serverUrl },
  android: {
    package: 'pk.maloomat.teamtracker',
    versionCode: Number(process.env.VERSION_CODE ?? 1),
    allowBackup: false,
    adaptiveIcon: { foregroundImage: './assets/icon-foreground.png', backgroundColor: '#0B7A43' },
    // Lets the "On duty" notice show on the lock screen.
    permissions: ['android.permission.POST_NOTIFICATIONS'],
    // Added by the Expo template, not used here.
    blockedPermissions: ['SYSTEM_ALERT_WINDOW', 'VIBRATE', 'READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE'].map((p) => `android.permission.${p}`),
  },
  plugins: [
    './plugins/startLogo.cjs',
    ['expo-location', {
      isAndroidForegroundServiceEnabled: true,
      // To go on after a restart, and to start by itself. Asked only when it is needed.
      isAndroidBackgroundLocationEnabled: true,
      androidForegroundServiceIcon: './assets/icon-notice.png',
    }],
    'expo-sqlite',
    'expo-secure-store',
  ],
}
