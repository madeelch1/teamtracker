import { useState } from 'react'
import { Linking, Pressable, ScrollView, Text, View } from 'react-native'
import { Button } from './Button.tsx'
import { agree, missingNow, records, settings } from './native.ts'
import { allowAlways } from './tracking.ts'
import { hoursText } from '../core/clock.ts'
import { VERSION } from './phone.ts'
import { color, styles } from './theme.ts'

const LINK = [styles.text, { color: color.green, fontWeight: '600' as const }]
const TIPS = [
  'Tap Start duty when you begin work. You can then lock the phone or use other apps.',
  'Tap Break when you stop working for a while. Your location is not recorded until you tap Resume.',
  'Keep location switched on. If it is off, you hear a warning and your route has a gap.',
  'Without internet, your journey is saved on this phone and sent later.',
  records
    ? 'You can close Team Tracker from the recent apps list. Recording goes on while you see its notice.'
    : 'Do not close Team Tracker from the recent apps list while on duty. If it closes, open it again and recording continues.',
]

export function HelpScreen({ onClose, onSetup }: { onClose: () => void; onSetup: () => void }) {
  const [set, setSet] = useState(settings)
  const [refused, setRefused] = useState(false)
  const ask = () => void allowAlways(true).then((ok) => { setRefused(!ok); setSet(settings()) })
  return (
    <ScrollView style={{ backgroundColor: color.white }} contentContainerStyle={styles.page}>
      <Text style={styles.title}>Help</Text>
      {TIPS.map((t) => <Text key={t} style={styles.text}>{t}</Text>)}
      {missingNow().length > 0 && (
        <View style={styles.notice}>
          <Text style={styles.text}>This phone is not ready yet, so a ride may be lost.</Text>
          <Pressable style={styles.link} accessibilityRole="button" onPress={onSetup}><Text style={LINK}>Fix it now</Text></Pressable>
        </View>
      )}
      {set?.ownerWants && set.agreed !== null && (
        <View style={styles.notice}>
          <Text style={styles.text}>
            {set.agreed ? `Automatic start is on. Duty starts by itself when you drive between ${hoursText(set)}.` : `Automatic start is off. If you turn it on, duty starts and your location is recorded when you drive between ${hoursText(set)}, also with the app closed.`}
          </Text>
          <Pressable style={styles.link} accessibilityRole="button" onPress={() => { if (!set.agreed) return ask(); agree(false); setSet(settings()) }}>
            <Text style={LINK}>{set.agreed ? 'Turn it off' : 'Turn it on'}</Text>
          </Pressable>
        </View>
      )}
      {refused && <Text style={styles.problem}>Android did not allow it. Open settings, tap Permissions, then Location, then Allow all the time.</Text>}
      <View style={{ flex: 1 }} />
      <Text style={styles.small}>Version {VERSION}</Text>
      <View style={styles.actions}>
        <Button label="Open settings" kind="plain" onPress={() => void Linking.openSettings()} />
        <Button label="Back" onPress={onClose} />
      </View>
    </ScrollView>
  )
}
