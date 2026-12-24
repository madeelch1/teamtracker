import { useState } from 'react'
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { join } from './phone.ts'
import { Button } from './Button.tsx'
import { color, styles } from './theme.ts'

export function JoinScreen({ replaced, onJoined }: { replaced: boolean; onJoined: () => void }) {
  const [teamCode, setTeamCode] = useState('')
  const [riderCode, setRiderCode] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  async function send() {
    setBusy(true)
    const p = await join(teamCode, riderCode)
    setBusy(false)
    setProblem(p)
    if (!p) onJoined()
  }

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Join your team</Text>
      {replaced && <Text style={styles.text}>This phone is no longer linked to your team. Ask for a new rider code.</Text>}
      <View>
        <Text style={styles.label}>Team code</Text>
        <TextInput style={styles.field} accessibilityLabel="Team code" value={teamCode} onChangeText={setTeamCode} autoCapitalize="characters" autoCorrect={false} autoComplete="off" maxLength={12} />
      </View>
      <View>
        <Text style={styles.label}>Rider code</Text>
        <TextInput style={styles.field} accessibilityLabel="Rider code" value={riderCode} onChangeText={setRiderCode} keyboardType="number-pad" autoComplete="off" maxLength={9} />
      </View>
      <Text style={styles.small}>
        Your location is recorded only while you are on duty, never during a break. Duty starts when you tap Start duty. Your team may offer to start it by itself when you drive, but only if you agree to that later. Your team owner sees it, and can share it. A demo team may be shown publicly.
      </Text>
      <Pressable style={styles.checkRow} accessibilityRole="checkbox" accessibilityState={{ checked: agreed }} onPress={() => setAgreed(!agreed)}>
        <View style={[styles.check, agreed && { backgroundColor: color.green, borderColor: color.green }]}>
          {agreed && <Text style={{ color: color.white, fontSize: 16, fontWeight: '700' }}>✓</Text>}
        </View>
        <Text style={styles.text}>I agree</Text>
      </Pressable>
      <View style={{ flex: 1 }} />
      {problem && <Text style={styles.problem} accessibilityLiveRegion="polite">{problem}</Text>}
      <View style={styles.actions}>
        <Button label={busy ? 'Joining…' : 'Join'} disabled={busy || !agreed || !teamCode.trim() || !riderCode.trim()} onPress={send} />
      </View>
    </ScrollView>
  )
}
