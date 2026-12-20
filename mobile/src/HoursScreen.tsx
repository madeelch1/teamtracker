import { useEffect, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { timeOnDuty } from '../core/clock.ts'
import type { Summary } from '../core/phoneStore.ts'
import { Button } from './Button.tsx'
import { store } from './phone.ts'
import { color, styles } from './theme.ts'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function HoursScreen({ onClose }: { onClose: () => void }) {
  const [hours, setHours] = useState<Summary | null>(null)
  useEffect(() => void store.summary(Date.now()).then(setHours), [])
  if (!hours) return null
  const longest = Math.max(1, ...hours.week.map((d) => d.workedMs))
  return (
    <ScrollView style={{ backgroundColor: color.white }} contentContainerStyle={styles.page}>
      <Text style={styles.title}>My hours</Text>
      <View>
        <Text style={styles.small}>Worked this week</Text>
        <Text style={[styles.clock, { color: color.ink }]}>{timeOnDuty(hours.workedWeekMs)}</Text>
      </View>
      {hours.week.length === 0 && <Text style={styles.text}>No hours yet this week.</Text>}
      {hours.week.map((d) => (
        <View key={d.start} accessible style={styles.day}>
          <Text style={[styles.small, { width: 36 }]}>{DAYS[new Date(d.start).getDay()]}</Text>
          <View style={{ flex: 1 }}><View style={[styles.bar, { width: `${Math.max(3, (d.workedMs / longest) * 100)}%` }]} /></View>
          <Text style={[styles.text, { fontWeight: '600', fontVariant: ['tabular-nums'] }]}>{timeOnDuty(d.workedMs)}</Text>
        </View>
      ))}
      <View style={{ flex: 1 }} />
      <View style={[styles.footer, { borderTopWidth: 1, borderColor: color.line, paddingTop: 16 }]}>
        <Text style={styles.text}>All time</Text>
        <Text style={[styles.text, { fontWeight: '600' }]}>{timeOnDuty(hours.allTimeMs)}</Text>
      </View>
      <Text style={styles.small}>Breaks are not counted.</Text>
      <View style={styles.actions}><Button label="Back" kind="plain" onPress={onClose} /></View>
    </ScrollView>
  )
}
