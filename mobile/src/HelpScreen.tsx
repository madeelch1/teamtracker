import { Linking, ScrollView, Text, View } from 'react-native'
import { Button } from './Button.tsx'
import { VERSION } from './phone.ts'
import { color, styles } from './theme.ts'

const TIPS = [
  'Tap Start duty when you begin work. You can then lock the phone or use other apps.',
  'Tap Break when you stop working for a while. Your location is not recorded until you tap Resume.',
  'Keep location switched on. Without it, your route has a gap.',
  'Without internet, your journey is saved on this phone and sent later.',
  'Do not close Team Tracker from the recent apps list while on duty. If it closes, open it again and recording continues.',
  'Some phones stop apps to save battery. Open settings, tap Battery, and choose Unrestricted or No restrictions.',
]

export function HelpScreen({ onClose }: { onClose: () => void }) {
  return (
    <ScrollView style={{ backgroundColor: color.white }} contentContainerStyle={styles.page}>
      <Text style={styles.title}>Help</Text>
      {TIPS.map((t) => <Text key={t} style={styles.text}>{t}</Text>)}
      <View style={{ flex: 1 }} />
      <Text style={styles.small}>Version {VERSION}</Text>
      <View style={styles.actions}>
        <Button label="Open settings" kind="plain" onPress={() => void Linking.openSettings()} />
        <Button label="Back" onPress={onClose} />
      </View>
    </ScrollView>
  )
}
