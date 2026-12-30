import { useCallback, useEffect, useRef, useState } from 'react'
import { BackHandler, StatusBar, View } from 'react-native'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import type { Duty } from '../core/phoneStore.ts'
import { DutyScreen } from './DutyScreen.tsx'
import { HelpScreen } from './HelpScreen.tsx'
import { HistoryScreen } from './HistoryScreen.tsx'
import { JoinScreen } from './JoinScreen.tsx'
import { missingNow } from './native.ts'
import { firstScreen, getMember, ready, sawSetup, store, type Member } from './phone.ts'
import { SetupScreen } from './SetupScreen.tsx'
import { looks, styles } from './theme.ts'
import { continueDuty, endDuty } from './tracking.ts'

type Page = 'duty' | 'history' | 'help' | 'team' | 'setup'

function Pages() {
  const insets = useSafeAreaInsets()
  const [member, setMember] = useState<Member | null | undefined>()
  const [replaced, setReplaced] = useState(false)
  const [page, setPage] = useState<Page>('duty')
  const changing = useRef(false)
  const [moved, setMoved] = useState(false)
  const [state, setState] = useState<Duty['state']>('off')

  const load = useCallback(async () => {
    const [saved, duty] = await Promise.all([getMember(), ready.then(() => store.duty())])
    // Once by itself, after joining or an update, and never in the middle of a duty
    if (saved && duty.state === 'off' && missingNow().length && !(await sawSetup().catch(() => true))) setPage('setup')
    setState(duty.state)
    setMember(saved)
    setReplaced(false)
  }, [])
  useEffect(() => {
    void load()
    continueDuty().catch(() => {}) // Permission may have been removed. Start duty asks again.
  }, [load])
  // The recorder must also know the duties from before the rider joined again
  const onJoined = () => void load().then(continueDuty).catch(() => {})
  const onMoved = () => { setMoved(true); setPage('duty'); onJoined() }
  // The area behind the status bar follows the duty screen's colour
  useEffect(() => {
    const check = () => {
      void ready.then(() => store.duty()).then((d) => setState(d.state))
      void getMember().then(setMember) // the owner may have changed a name
    }
    check()
    const timer = setInterval(check, 1000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (page === 'duty') return
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!changing.current) setPage('duty') // else a tap on Start duty could count for the new team
      return true
    })
    return () => back.remove()
  }, [page])

  useEffect(() => { if (member !== undefined) firstScreen() }, [member])

  const onReplaced = useCallback(() => {
    setReplaced(true)
    setPage('duty')
    endDuty().catch(() => {})
  }, [])

  if (member === undefined) return null // the logo is still there
  const joined = member && !replaced
  const look = joined && page === 'duty' ? looks[state] : looks.off
  return (
    <View style={[styles.screen, { backgroundColor: look.back, paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar barStyle={look.bar} />
      {!joined ? <JoinScreen replaced={replaced} onJoined={onJoined} />
        : page === 'history' ? <HistoryScreen onClose={() => setPage('duty')} />
        : page === 'help' ? <HelpScreen onClose={() => setPage('duty')} onSetup={() => setPage('setup')} />
        : page === 'setup' ? <SetupScreen onDuty={state !== 'off'} onClose={() => setPage('duty')} />
        : page === 'team' ? <JoinScreen from={member.teamName} onCancel={() => setPage('duty')} onBusy={(b) => { changing.current = b }} onJoined={onMoved} />
        : <DutyScreen key={member.token} member={member} onReplaced={onReplaced} onHistory={() => setPage('history')} onHelp={() => setPage('help')} onSetup={() => setPage('setup')}
            onChangeTeam={() => { setMoved(false); setPage('team') }} moved={moved} onMovedSeen={() => setMoved(false)} />}
    </View>
  )
}

export const App = () => <SafeAreaProvider><Pages /></SafeAreaProvider>
