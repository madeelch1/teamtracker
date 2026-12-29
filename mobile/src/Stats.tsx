import { Text, View } from 'react-native'
import { styles, type Look } from './theme.ts'

type Item = [value: string, label: string]

/** Three beside each other. */
export function Stats({ look, items }: { look: Pick<Look, 'line' | 'text' | 'quiet'>; items: Item[] }) {
  const rows = Array.from({ length: Math.ceil(items.length / 3) }, (_, i) => items.slice(i * 3, i * 3 + 3))
  return (
    <View style={{ gap: 14 }}>
      {rows.map((row) => (
        <View key={row[0][1]} style={styles.stats}>
          {row.map(([value, label], i) => (
            <View key={label} accessible style={[styles.stat, i > 0 && { borderLeftWidth: 1, borderColor: look.line }]}>
              <Text style={[styles.statValue, { color: look.text }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
              <Text style={[styles.statLabel, { color: look.quiet }]} numberOfLines={1} adjustsFontSizeToFit>{label}</Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  )
}
