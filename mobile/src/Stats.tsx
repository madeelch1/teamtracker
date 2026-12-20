import { Text, View } from 'react-native'
import { styles, type Look } from './theme.ts'

export function Stats({ look, items }: { look: Look; items: [value: string, label: string][] }) {
  return (
    <View style={styles.stats}>
      {items.map(([value, label], i) => (
        <View key={label} accessible style={[styles.stat, i > 0 && { borderLeftWidth: 1, borderColor: look.line }]}>
          <Text style={[styles.statValue, { color: look.text }]}>{value}</Text>
          <Text style={[styles.statLabel, { color: look.quiet }]}>{label}</Text>
        </View>
      ))}
    </View>
  )
}
