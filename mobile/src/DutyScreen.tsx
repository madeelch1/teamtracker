import { useCallback, useEffect, useState } from 'react'
import { Alert, AppState, Linking, Pressable, Text, View } from 'react-native'
import { hourMinute, timeOnDuty } from '../core/clock.ts'
import type { Duty } from '../core/phoneStore.ts'
import { store, syncIfDue, syncNow, syncResult, type Member } from './phone.ts'
import { Pill } from './Pill.tsx'
import { color, styles } from './theme.ts'
import { endDuty, startDuty, type StartProblem } from './tracking.ts'

const PROBLEMS: Record<StartProblem, string> = {
  permission: 'Team Tracker needs your location while you are on duty.',
  precise: 'Choose Precise location, so your route is correct.',
  gps: 'Turn on location on this phone, then try again.',
}

type Props = { member: Member; onReplaced: () => void; onHelp: () => void }

export function DutyScreen({ member, onReplaced, onHelp }: Props) {
  const [duty, setDuty] = useState<Duty | null>(null)
  const [waiting, setWaiting] = useState(0)
  const [now, setNow] = useState(Date.now())
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<StartProblem | 'failed' | null>(null)

  const refresh = useCallback(async () => {
    setDuty(await store.duty())
    setWaiting(await store.waiting())
    setNow(Date.now())
    if (syncResult() === 'join_again') onReplaced()
  }, [onReplaced])

  useEffect(() => {
    void syncNow().then(refresh)
    const timer = setInterval(() => {
      if (AppState.currentState !== 'active') return
      void syncIfDue()
      void refresh()
    }, 2000)
    const opened = AppState.addEventListener('change', (s) => { if (s === 'active') void syncNow().then(refresh) })
    return () => {
      clearInterval(timer)
      opened.remove()
    }
  }, [refresh])

  async function change(work: () => Promise<StartProblem | null | void>) {
    setBusy(true)
    try {
      setProblem((await work()) ?? null)
    } catch {
      setProblem('failed')
    }
    await refresh()
    setBusy(false)
  }
  const askToEnd = () =>
    Alert.alert('End duty?', 'Recording will stop.', [
      { text: 'Stay on duty', style: 'cancel' },
      { text: 'End duty', onPress: () => void change(endDuty) },
    ])

  if (!duty) return null
  const { startedAt, endedAt } = duty
  const onDuty = startedAt !== null && endedAt === null
  const tint = onDuty ? color.green : color.muted
  const state = onDuty ? `On duty since ${hourMinute(startedAt)}` : endedAt !== null ? `Duty ended at ${hourMinute(endedAt)}` : 'Off duty'
  const points = waiting === 1 ? '1 update' : `${waiting} updates`
  const offline = waiting > 0 && syncResult() === 'waiting'

  return (
    <View style={[styles.page, { flex: 1 }]}>
      <View style={styles.header}>
        <View style={{ flexShrink: 1 }}>
          <Text style={styles.team}>{member.teamName}</Text>
          <Text style={styles.small}>Team code</Text>
        </View>
        <Text style={styles.code}>{member.teamCode}</Text>
      </View>
      <View style={styles.middle}>
        <Text style={[styles.text, { color: color.muted, fontSize: 18 }]}>{member.riderName}</Text>
        <Text style={styles.clock}>{timeOnDuty(startedAt === null ? 0 : (endedAt ?? now) - startedAt)}</Text>
        <View style={styles.state}>
          <View style={[styles.dot, { borderColor: tint, backgroundColor: onDuty ? tint : color.white }]} />
          <Text style={[styles.text, { color: tint }]}>{state}</Text>
        </View>
      </View>
      {problem && (
        <View>
          <Text style={styles.problem}>{problem === 'failed' ? 'That did not work. Try again.' : PROBLEMS[problem]}</Text>
          {(problem === 'permission' || problem === 'precise') && (
            <Pressable style={styles.link} accessibilityRole="button" onPress={() => void Linking.openSettings()}>
              <Text style={[styles.text, { color: color.green }]}>Open settings</Text>
            </Pressable>
          )}
        </View>
      )}
      <Text style={[styles.small, { textAlign: 'center' }, offline && { color: color.amber }]}>
        {waiting === 0 ? 'All synced' : offline ? `No connection. ${points} saved on this phone.` : `Sending ${points}`}
      </Text>
      {onDuty
        ? <Pill label="End duty" outline={color.red} disabled={busy} onPress={askToEnd} />
        : <Pill label="Start duty" disabled={busy} onPress={() => void change(startDuty)} />}
      <Pressable style={styles.link} accessibilityRole="button" onPress={onHelp}>
        <Text style={[styles.small, { textDecorationLine: 'underline' }]}>Help</Text>
      </Pressable>
    </View>
  )
}
