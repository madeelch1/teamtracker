import { useCallback, useEffect, useState } from 'react'
import { BackHandler, StatusBar } from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { DutyScreen } from './DutyScreen.tsx'
import { HelpScreen } from './HelpScreen.tsx'
import { JoinScreen } from './JoinScreen.tsx'
import { getMember, ready, type Member } from './phone.ts'
import { styles } from './theme.ts'
import { continueDuty, endDuty } from './tracking.ts'

export function App() {
  const [member, setMember] = useState<Member | null | undefined>()
  const [replaced, setReplaced] = useState(false)
  const [help, setHelp] = useState(false)

  const load = useCallback(async () => {
    await ready
    setMember(await getMember())
    setReplaced(false)
  }, [])
  useEffect(() => {
    void load()
    continueDuty().catch(() => {}) // Permission may have been removed. Start duty asks again.
  }, [load])
  useEffect(() => {
    if (!help) return
    const back = BackHandler.addEventListener('hardwareBackPress', () => { setHelp(false); return true })
    return () => back.remove()
  }, [help])

  const onReplaced = useCallback(() => {
    setReplaced(true)
    endDuty().catch(() => {})
  }, [])

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <SafeAreaView style={styles.screen}>
        {member === undefined ? null
          : !member || replaced ? <JoinScreen replaced={replaced} onJoined={() => void load()} />
          : help ? <HelpScreen onClose={() => setHelp(false)} />
          : <DutyScreen member={member} onReplaced={onReplaced} onHelp={() => setHelp(true)} />}
      </SafeAreaView>
    </SafeAreaProvider>
  )
}
