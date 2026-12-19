import { Linking, ScrollView, Text } from 'react-native'
import { Pill } from './Pill.tsx'
import { color, styles } from './theme.ts'

export function HelpScreen({ onClose }: { onClose: () => void }) {
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.title}>Help</Text>
      <Text style={styles.text}>Tap Start duty when you begin work. You can then lock the phone or use other apps.</Text>
      <Text style={styles.text}>Do not close Team Tracker from the recent apps list while on duty. If it closes, open it again and recording continues.</Text>
      <Text style={styles.text}>Some phones stop apps to save battery. Open settings, tap Battery, and choose Unrestricted or No restrictions.</Text>
      <Text style={styles.text}>Without internet, your journey is saved on this phone and sent later.</Text>
      <Pill label="Open settings" outline={color.green} onPress={() => void Linking.openSettings()} />
      <Pill label="Done" onPress={onClose} />
    </ScrollView>
  )
}
