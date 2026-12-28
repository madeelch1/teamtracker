import { useState } from 'react'
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import type { ChangeProblem } from '../core/changeTeam.ts'
import { join, store } from './phone.ts'
import { Button } from './Button.tsx'
import { color, styles } from './theme.ts'
import { joinOtherTeam } from './tracking.ts'

type Props = {
  replaced?: boolean
  /** The team to leave, when the rider moves to another one. */
  from?: string
  onCancel?: () => void
  onBusy?: (busy: boolean) => void
  onJoined: () => void
}

async function explain(p: Exclude<ChangeProblem, 'refused'>, from: string): Promise<string> {
  if (p === 'on_duty') return 'You are on duty. End duty first, then change team.'
  if (p !== 'unsent') return p.problem
  const n = await store.waiting()
  return `${n ? `${n} update${n === 1 ? ' is' : 's are'}` : 'Your last rides are'} not sent to ${from} yet. Connect to the internet, then try again.`
}

export function JoinScreen({ replaced, from, onCancel, onBusy, onJoined }: Props) {
  const [teamCode, setTeamCode] = useState('')
  const [riderCode, setRiderCode] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const askToLose = (n: number) =>
    Alert.alert('Rides cannot be sent', `${from} no longer accepts this phone, so ${n} update${n === 1 ? '' : 's'} cannot be sent. If you change team now, they are deleted.\n\nTo keep them, ask ${from} for a new rider code and enter its codes here first.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete and change', style: 'destructive', onPress: () => void send(true) },
    ])

  async function send(loseRefused = false) {
    setBusy(true)
    onBusy?.(true)
    setProblem(null)
    let p: string | null
    try {
      if (from) {
        const why = await joinOtherTeam(teamCode, riderCode, loseRefused)
        if (why === 'refused') {
          p = `${from} no longer accepts this phone.`
          askToLose(await store.waiting())
        } else p = why && (await explain(why, from))
      } else p = await join(teamCode, riderCode)
    } catch {
      p = 'That did not work. Try again.'
    }
    setBusy(false)
    onBusy?.(false)
    setProblem(p)
    if (!p) onJoined()
  }

  const teamLabel = from ? 'New team code' : 'Team code'
  const riderLabel = from ? 'New rider code' : 'Rider code'
  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>{from ? 'Change team' : 'Join your team'}</Text>
      {from && <Text style={styles.text}>You are now in {from}. Ask your new team for its two codes.</Text>}
      {replaced && <Text style={styles.text}>This phone is no longer linked to your team. Ask for a new rider code.</Text>}
      <View>
        <Text style={styles.label}>{teamLabel}</Text>
        <TextInput style={styles.field} accessibilityLabel={teamLabel} value={teamCode} onChangeText={setTeamCode} autoCapitalize="characters" autoCorrect={false} autoComplete="off" maxLength={12} />
      </View>
      <View>
        <Text style={styles.label}>{riderLabel}</Text>
        <TextInput style={styles.field} accessibilityLabel={riderLabel} value={riderCode} onChangeText={setRiderCode} keyboardType="number-pad" autoComplete="off" maxLength={9} />
      </View>
      {from && (
        <View style={[styles.notice, { backgroundColor: color.mint }]}>
          <Text style={[styles.text, { color: color.deep }]}>
            {from} keeps your old rides and gets nothing new. Your new team cannot see the old ones. To come back, change team again with the codes of {from}.
          </Text>
        </View>
      )}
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
        {onCancel && <Button label="Cancel" kind="plain" disabled={busy} onPress={onCancel} />}
        <Button label={from ? (busy ? 'Changing…' : 'Change team') : busy ? 'Joining…' : 'Join'} disabled={busy || !agreed || !teamCode.trim() || !riderCode.trim()} onPress={() => void send()} />
      </View>
    </ScrollView>
  )
}
