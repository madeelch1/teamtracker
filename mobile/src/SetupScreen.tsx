import { useCallback, useEffect, useState } from 'react'
import { AppState, Linking, Pressable, ScrollView, Text, View } from 'react-native'
import { hoursText, minuteOfDay } from '../core/clock.ts'
import type { Step } from '../core/setup.ts'
import { Button } from './Button.tsx'
import { agree, askBattery, missingNow, openAutostart, phoneSetup, saidAutostart, settings } from './native.ts'
import { rememberSetup, syncNow } from './phone.ts'
import { color, styles } from './theme.ts'
import { allowAlways, allowNotices, locationIsOn, startDuty, turnOnLocation } from './tracking.ts'

const openSettings = () => void Linking.openSettings()
const WORDS: Record<Step, { title: string; text: string; tap: string; button: string }> = {
  notifications: { title: 'Hear when something is wrong', text: 'Team Tracker warns you when your route is not being recorded.', tap: 'Tap the button, then tap Allow.', button: 'Allow warnings' },
  location: { title: 'Record with the phone locked', text: 'Your location is recorded only on duty, also when the app is closed. Never on a break or after End duty.', tap: 'Tap the button, then choose “Allow all the time”.', button: 'Allow location' },
  automatic: { title: 'Start duty by itself?', text: '', tap: 'If Android asks, tap Allow, then “Allow all the time”.', button: 'I agree' },
  battery: { title: 'Keep your ride recording', text: 'Your phone may stop Team Tracker to save battery. Then your ride is lost.', tap: 'Tap the button, then tap Allow.', button: 'Fix it now' },
  autostart: { title: 'Turn on Autostart', text: 'Your phone has a list of apps that may start by themselves. Find Team Tracker in it and turn it on:', tap: 'Then come back here.', button: 'Open Autostart' },
}

/** The settings a phone needs, one at a time. What is done already is left out. */
export function SetupScreen({ onDuty, onClose }: { onDuty: boolean; onClose: () => void }) {
  const [steps, setSteps] = useState(missingNow)
  const [located, setLocated] = useState(true)
  const [opened, setOpened] = useState(false)
  const [refused, setRefused] = useState(false)
  const [busy, setBusy] = useState(false)
  const step = steps[0]

  const look = useCallback(() => {
    setSteps(missingNow())
    void locationIsOn().then(setLocated)
  }, [])
  useEffect(() => {
    void rememberSetup().catch(() => {})
    look()
    const back = AppState.addEventListener('change', (s) => { if (s === 'active') look() })
    return () => back.remove()
  }, [look])
  useEffect(() => {
    setRefused(false)
    setOpened(false)
    void syncNow() // the owner sees which settings are missing
  }, [step])

  async function fix() {
    setBusy(true)
    try {
      if (step === 'notifications') { if (!(await allowNotices())) openSettings() }
      else if (step === 'location') setRefused(!(await allowAlways(false)))
      else if (step === 'automatic') setRefused(!(await allowAlways(true)))
      else if (step === 'battery') setRefused(!askBattery())
      else if (step === 'autostart') { setOpened(true); setRefused(!openAutostart()) }
    } catch {
      setRefused(true)
    }
    look()
    setBusy(false)
  }
  async function start() {
    setBusy(true)
    await startDuty().catch(() => {}) // the duty screen says what is wrong
    onClose()
  }

  if (!step) {
    const autostart = phoneSetup()?.autostart
    const ready = ['Location allowed all the time', 'Battery: no limit', 'Notifications on', ...(autostart ? ['Autostart on'] : [])]
    return (
      <ScrollView style={{ backgroundColor: color.white }} contentContainerStyle={styles.page}>
        <Text style={styles.title}>Your phone is ready</Text>
        {ready.map((t) => <Text key={t} style={styles.text}><Text style={{ color: color.green, fontWeight: '700' }}>✓  </Text>{t}</Text>)}
        {located ? <Text style={styles.text}><Text style={{ color: color.green, fontWeight: '700' }}>✓  </Text>Location is on</Text> : (
          <View style={styles.notice}>
            <Text style={[styles.text, { color: color.warn }]}>Location is off. Your route is not recorded without it.</Text>
            <Pressable style={styles.link} accessibilityRole="button" onPress={() => void turnOnLocation().then(look)}>
              <Text style={[styles.text, { color: color.green, fontWeight: '600' }]}>Turn on location</Text>
            </Pressable>
          </View>
        )}
        <View style={{ flex: 1 }} />
        <View style={styles.actions}>
          {onDuty ? <Button label="Done" onPress={onClose} /> : <><Button label="Not now" kind="plain" disabled={busy} onPress={onClose} /><Button label="Start duty" disabled={busy} onPress={() => void start()} /></>}
        </View>
      </ScrollView>
    )
  }

  const { title, text, tap, button } = WORDS[step]
  const self = settings()
  return (
    <ScrollView style={{ backgroundColor: color.white }} contentContainerStyle={styles.page}>
      <Text style={styles.small}>{steps.length === 1 ? 'Last step' : `${steps.length} steps left`}</Text>
      <Text style={styles.title}>{title}</Text>
      {step === 'automatic' && self ? (
        <>
          <Text style={styles.text}>When you begin to drive between {hoursText(self)}, duty starts and your location is recorded, even if you forgot to tap Start duty or the app is closed. You always see a notice, and can end it there.</Text>
          <Text style={styles.text}>Outside these hours, and after you end duty, nothing is recorded. It ends by itself after {minuteOfDay(self.dutyTo)}, once you are parked.</Text>
        </>
      ) : <Text style={styles.text}>{text}</Text>}
      {step === 'autostart' && (
        <View style={styles.sample} accessibilityLabel="Team Tracker with its switch turned on">
          <Text style={[styles.text, { fontWeight: '600' }]}>Team Tracker</Text>
          <View style={styles.sampleSwitch}><View style={styles.sampleKnob} /></View>
        </View>
      )}
      <Text style={styles.text}>{tap}</Text>
      {refused && (
        <View style={styles.notice} accessibilityLiveRegion="polite">
          <Text style={[styles.text, { color: color.warn }]}>
            {step === 'location' || step === 'automatic' ? 'Not allowed yet. In settings, tap Permissions, then Location, then Allow all the time.' : 'That page did not open. Look for it in the settings of your phone.'}
          </Text>
          <Pressable style={styles.link} accessibilityRole="button" onPress={openSettings}>
            <Text style={[styles.text, { color: color.green, fontWeight: '600' }]}>Open settings</Text>
          </Pressable>
        </View>
      )}
      <View style={{ flex: 1 }} />
      {step === 'autostart' && opened ? (
        <>
          <Text style={[styles.text, { textAlign: 'center' }]}>Did you turn it on?</Text>
          <View style={styles.actions}>
            <Button label="Not yet" kind="plain" onPress={() => setOpened(false)} />
            <Button label="Yes, it is on" onPress={() => { saidAutostart(true); look() }} />
          </View>
        </>
      ) : (
        <View style={styles.actions}>
          {step === 'automatic' ? <Button label="No thanks" kind="plain" disabled={busy} onPress={() => { agree(false); look() }} />
            : <Button label="Later" kind="plain" disabled={busy} onPress={onClose} />}
          <Button label={button} disabled={busy} onPress={() => void fix()} />
        </View>
      )}
    </ScrollView>
  )
}
