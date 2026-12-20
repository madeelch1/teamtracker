import { Pressable, Text } from 'react-native'
import { color, styles } from './theme.ts'

const KINDS = {
  main: { back: color.green, text: color.white, edge: color.green },
  end: { back: color.white, text: color.red, edge: '#E3B4AE' },
  plain: { back: color.white, text: color.ink, edge: color.field },
  onDark: { back: 'transparent', text: color.white, edge: '#5E927B' },
}
type Props = { label: string; kind?: keyof typeof KINDS; disabled?: boolean; onPress: () => void }

export function Button({ label, kind = 'main', disabled, onPress }: Props) {
  const k = KINDS[kind]
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: k.back, borderColor: k.edge, opacity: disabled ? 0.45 : pressed ? 0.75 : 1 }]}
    >
      <Text style={[styles.buttonText, { color: k.text }]}>{label}</Text>
    </Pressable>
  )
}
