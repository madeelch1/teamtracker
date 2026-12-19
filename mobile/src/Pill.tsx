import { Pressable, Text } from 'react-native'
import { color, styles } from './theme.ts'

type Props = { label: string; onPress: () => void; disabled?: boolean; outline?: string }

export function Pill({ label, onPress, disabled, outline }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        { borderColor: outline ?? color.green, backgroundColor: outline ? color.white : color.green, opacity: disabled ? 0.45 : pressed ? 0.75 : 1 },
      ]}
    >
      <Text style={[styles.pillText, { color: outline ?? color.white }]}>{label}</Text>
    </Pressable>
  )
}
