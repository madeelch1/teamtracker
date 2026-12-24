// Shows our logo from the first moment until the first screen is drawn, instead of the picture in Expo's template.
const { copyFileSync, mkdirSync, readdirSync, rmSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const { AndroidConfig, withAndroidStyles, withDangerousMod } = require('expo/config-plugins')

const START = `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
  <item><color android:color="#0B7A43"/></item>
  <item android:width="288dp" android:height="288dp" android:gravity="center" android:drawable="@drawable/start_mark"/>
</layer-list>
`
// From Android 12 the system draws the first screen itself: a colour, with the picture in the middle.
const ANDROID_12 = `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <style name="Theme.App.SplashScreen" parent="AppTheme">
    <item name="android:windowSplashScreenBackground">#0B7A43</item>
    <item name="android:windowSplashScreenAnimatedIcon">@drawable/start_mark</item>
  </style>
</resources>
`

module.exports = (config) => {
  config = withDangerousMod(config, ['android', (c) => {
    const res = join(c.modRequest.platformProjectRoot, 'app/src/main/res')
    for (const folder of readdirSync(res)) rmSync(join(res, folder, 'splashscreen_logo.png'), { force: true })
    for (const folder of ['drawable', 'drawable-nodpi', 'values-v31']) mkdirSync(join(res, folder), { recursive: true })
    writeFileSync(join(res, 'drawable/splashscreen_logo.xml'), START)
    writeFileSync(join(res, 'values-v31/styles.xml'), ANDROID_12)
    copyFileSync(join(c.modRequest.projectRoot, 'assets/icon-foreground.png'), join(res, 'drawable-nodpi/start_mark.png'))
    return c
  }])
  // Stays behind the app while its code loads, so there is no empty screen in between.
  return withAndroidStyles(config, (c) => {
    c.modResults = AndroidConfig.Styles.assignStylesValue(c.modResults, {
      add: true, parent: { name: 'AppTheme', parent: 'Theme.AppCompat.DayNight.NoActionBar' }, name: 'android:windowBackground', value: '@drawable/splashscreen_logo',
    })
    return c
  })
}
