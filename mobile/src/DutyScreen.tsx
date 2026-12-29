import { useCallback, useEffect, useState } from 'react'
import { Alert, AppState, Linking, Pressable, ScrollView, StatusBar, Text, View } from 'react-native'
import { hourMinute, hoursText, minuteOfDay, timeOnDuty } from '../core/clock.ts'
import { distanceText, speedText } from '../core/history.ts'
import { weakGps } from '../core/sense.ts'
import type { Duty, Summary } from '../core/phoneStore.ts'
import { Button } from './Button.tsx'
import { agree, isBatteryLimited, settings, type Settings } from './native.ts'
import { GET_APP, getNewVersion, hasNewVersion, store, syncIfDue, syncNow, syncResult, VERSION, type Member } from './phone.ts'
import { Stats } from './Stats.tsx'
import { color, looks, styles } from './theme.ts'
import { allowAlways, endDuty, lastGoodFix, locationIsOn, resume, startDuty, takeBreak, turnOnLocation, type StartProblem } from './tracking.ts'

const PROBLEMS: Record<StartProblem | 'failed', string> = {
  permission: 'Team Tracker needs your location while you are on duty.',
  precise: 'Choose Precise location, so your route is correct.',
  gps: 'Turn on location on this phone, then try again.',
  failed: 'That did not work. Try again.',
}

type Now = { time: number; duty: Duty; summary: Summary; waiting: number; located: boolean; batteryLimited: boolean; settings: Settings | null }
type Props = { member: Member; onReplaced: () => void; onHistory: () => void; onHelp: () => void; onChangeTeam: () => void; moved: boolean; onMovedSeen: () => void }

export function DutyScreen({ member, onReplaced, onHistory, onHelp, onChangeTeam, moved, onMovedSeen }: Props) {
  const [now, setNow] = useState<Now | null>(null)
  const [busy, setBusy] = useState(false)
  const [justEnded, setJustEnded] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [problem, setProblem] = useState<keyof typeof PROBLEMS | null>(null)

  const refresh = useCallback(async () => {
    const time = Date.now()
    const [duty, summary, waiting, located] = await Promise.all([store.duty(), store.summary(time), store.waiting(), locationIsOn()])
    setNow({ time, duty, summary, waiting, located, batteryLimited: isBatteryLimited(), settings: settings() })
    if (syncResult() === 'join_again') onReplaced()
  }, [onReplaced])

  useEffect(() => {
    void refresh()
    void syncNow(true).then(refresh)
    const timer = setInterval(() => {
      if (AppState.currentState !== 'active') return
      void syncIfDue()
      void refresh()
    }, 2000)
    const opened = AppState.addEventListener('change', (s) => { if (s === 'active') void syncNow(true).then(refresh) })
    return () => {
      clearInterval(timer)
      opened.remove()
    }
  }, [refresh])

  async function press(work: () => Promise<StartProblem | null>, ended = false) {
    setBusy(true)
    try {
      setProblem(await work())
      setJustEnded(ended)
    } catch {
      setProblem('failed')
    }
    await refresh()
    setBusy(false)
  }
  const askToEnd = () =>
    Alert.alert('End duty?', 'Recording will stop. Take a break instead if you will continue today.', [
      { text: 'Stay on duty', style: 'cancel' },
      { text: 'End duty', onPress: () => void press(endDuty, true) },
    ])

  // What the rider agrees to, in full, before Android asks its own questions
  const askSelfStart = (s: Settings) =>
    Alert.alert('Start duty by itself?',
      `When you begin to drive between ${hoursText(s)}, duty starts and your location is recorded, even if you forgot to tap Start duty or the app is closed. You always see a notice, and can end it there.\n\nOutside these hours, and after you end duty, nothing is recorded. It ends by itself after ${minuteOfDay(s.dutyTo)}, once you are parked.\n\nAndroid will ask two questions. Choose Allow, then Allow all the time.`, [
        { text: 'No thanks', style: 'cancel', onPress: () => { agree(false); void refresh() } },
        { text: 'I agree', onPress: () => void allowAlways(true).then((ok) => { setNote(ok ? null : 'Automatic start is not on yet. In settings, tap Permissions, then Location, then Allow all the time.'); return refresh() }) },
      ])
  async function install() {
    setNote('Downloading the new version. Keep the app open.')
    const answer = await getNewVersion()
    if (answer === 'browser') void Linking.openURL(GET_APP)
    setNote(answer === 'permission' ? 'Allow Team Tracker to install apps, come back, and tap Update again.' : null)
  }

  if (!now) return null
  const { duty, summary, waiting } = now
  const { state } = duty
  const look = looks[state]
  const km = distanceText(summary.distanceM)
  const since = duty.since === null ? '' : hourMinute(duty.since)
  const start = duty.startedAt === null ? '' : hourMinute(duty.startedAt)
  const locationOff = state === 'work' && !now.located

  // One notice at a time, the most useful first. None of them stops the work.
  const openSettings = () => void Linking.openSettings()
  const advice: { text: string; link?: string; onPress?: () => void } | null =
    state === 'off' && moved
      ? { text: `You are now in ${member.teamName}. Tap Start duty when you begin work.`, link: 'OK', onPress: onMovedSeen }
    : state === 'work' && !locationOff && weakGps({ since: duty.since, goodAt: lastGoodFix() }, now.time)
      ? { text: 'The GPS signal is weak here, so your route may have a gap. It gets better outside.' }
    : state !== 'break' && now.batteryLimited
      ? { text: 'This phone may stop recording to save battery. In settings, tap Battery, then Unrestricted.', link: 'Open settings', onPress: openSettings }
    : state === 'off' && hasNewVersion()
      ? { text: note ?? 'A new version of Team Tracker is ready.', link: 'Update', onPress: () => void install() }
    : note
      ? { text: note, link: 'Open settings', onPress: () => { setNote(null); openSettings() } }
    : state === 'off' && now.settings?.ownerWants && now.settings.agreed === null
      ? { text: 'Your team can let duty start by itself when you drive, so no trip is lost.', link: 'Read more', onPress: () => askSelfStart(now.settings!) }
    : state === 'off' && now.settings?.ownerWants && now.settings.agreed && !(now.settings.always && now.settings.activity)
      ? { text: 'Automatic start is not working, because Android no longer allows it.', link: 'Allow it again', onPress: () => askSelfStart(now.settings!) }
    : null

  const view = {
    off: justEnded
      ? { chip: `Duty ended at ${hourMinute(duty.endedAt ?? now.time)}`, clock: summary.workedTodayMs, note: `Well done, ${member.riderName}. Worked today.` }
      : { chip: 'Off duty', clock: summary.workedTodayMs, note: summary.workedTodayMs ? 'Worked today' : `Hi ${member.riderName}, ready to start?` },
    work: { chip: 'On duty', clock: summary.workedTodayMs, note: `${member.riderName}, since ${start}` },
    break: { chip: 'On a break', clock: now.time - (duty.since ?? now.time), note: `${member.riderName}, since ${since}` },
  }[state]
  const breaks: [string, string] = [timeOnDuty(summary.breakTodayMs), 'Breaks']
  const stats: [string, string][] =
    state === 'break' ? [[timeOnDuty(summary.workedTodayMs), 'Worked'], [km, 'Distance'], breaks]
    : [[km, 'Distance'], [speedText(summary.averageKmh), 'Average speed'], [speedText(summary.topKmh), 'Top speed'],
      [String(summary.stops), 'Stops'], [summary.rideTodayMs === null ? '–' : timeOnDuty(summary.rideTodayMs), 'Riding'], breaks]

  const saved = `${waiting} update${waiting === 1 ? '' : 's'}`
  const syncText = waiting === 0 ? (state === 'break' ? 'Location is off' : 'All synced')
    : syncResult() === 'waiting' ? `${saved} saved, no internet` : `Sending ${saved}`

  return (
    <View style={{ flex: 1, backgroundColor: look.back }}>
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.page} alwaysBounceVertical={false}>
      <StatusBar barStyle={look.bar} />
      <View style={styles.header}>
        <Text style={[styles.team, { color: look.text }]} numberOfLines={1}>{member.teamName}</Text>
        <Text style={[styles.code, { color: look.text }]} accessibilityLabel={`Team code ${member.teamCode}`}>{member.teamCode}</Text>
      </View>

      <View style={styles.middle} accessibilityLiveRegion="none">
        <View style={[styles.chip, { backgroundColor: look.chip }]}><Text style={[styles.chipText, { color: look.text }]}>{view.chip}</Text></View>
        <Text style={[styles.clock, { color: look.text }]}>{timeOnDuty(view.clock)}</Text>
        <Text style={[styles.text, { color: look.quiet, textAlign: 'center' }]}>{view.note}</Text>
      </View>

      {(locationOff || problem) && (
        <View style={styles.notice} accessibilityLiveRegion="polite">
          <Text style={[styles.text, { color: color.warn }]}>
            {locationOff ? 'Location is switched off, so your route is not being recorded.' : PROBLEMS[problem!]}
          </Text>
          {(locationOff || problem === 'gps') && (
            <Pressable style={styles.link} accessibilityRole="button" onPress={() => void turnOnLocation().then(refresh)}>
              <Text style={[styles.text, { color: color.green, fontWeight: '600' }]}>Turn on location</Text>
            </Pressable>
          )}
          {(problem === 'permission' || problem === 'precise') && (
            <Pressable style={styles.link} accessibilityRole="button" onPress={() => void Linking.openSettings()}>
              <Text style={[styles.text, { color: color.green, fontWeight: '600' }]}>Open settings</Text>
            </Pressable>
          )}
        </View>
      )}

      {!locationOff && !problem && advice && (
        <View style={styles.notice} accessibilityLiveRegion="polite">
          <Text style={styles.text}>{advice.text}</Text>
          {advice.link && (
            <Pressable style={styles.link} accessibilityRole="button" onPress={advice.onPress}>
              <Text style={[styles.text, { color: color.green, fontWeight: '600' }]}>{advice.link}</Text>
            </Pressable>
          )}
        </View>
      )}

      <Stats look={look} items={stats} />
    </ScrollView>
    {/* Always on the screen, however small it is */}
    <View style={styles.bottom}>
      <View style={styles.actions}>
        {state === 'off' && justEnded && <Button label="Done" onPress={() => setJustEnded(false)} />}
        {state === 'off' && !justEnded && <Button label="Start duty" disabled={busy} onPress={() => { onMovedSeen(); void press(startDuty) }} />}
        {state === 'work' && <Button label="Break" kind="onDark" disabled={busy} onPress={() => void press(takeBreak)} />}
        {state === 'break' && <Button label="Resume" disabled={busy} onPress={() => void press(resume)} />}
        {state !== 'off' && <Button label="End duty" kind="end" disabled={busy} onPress={askToEnd} />}
      </View>

      <View>
        <View style={styles.footer}>
          <Pressable style={styles.link} accessibilityRole="button" onPress={onHistory}><Text style={[styles.footText, { color: look.text, fontWeight: '600' }]}>History</Text></Pressable>
          {state === 'off' && <Pressable style={styles.link} accessibilityRole="button" disabled={busy} onPress={onChangeTeam}><Text style={[styles.footText, { color: look.text, fontWeight: '600' }]}>Change team</Text></Pressable>}
          <Pressable style={styles.link} accessibilityRole="button" onPress={onHelp}><Text style={[styles.footText, { color: look.text, fontWeight: '600' }]}>Help</Text></Pressable>
        </View>
        <View style={styles.footer}>
          <Text style={[styles.footText, { color: look.quiet }]}>{syncText}</Text>
          <Text style={[styles.footText, { color: look.quiet }]}>Version {VERSION}</Text>
        </View>
      </View>
    </View>
    </View>
  )
}
