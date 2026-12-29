import { useEffect, useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { barOf, dayName, daysUntil, dayStart, detailOf, DAYS_SHOWN, pages, pick, shiftDays, spanName, weekday, withServer, type ServerDay } from '../core/history.ts'
import { timeOnDuty } from '../core/clock.ts'
import type { PhoneStore } from '../core/phoneStore.ts'
import { askHistory, store } from './phone.ts'
import { Stats } from './Stats.tsx'
import { color, looks, styles } from './theme.ts'

const BAR_HEIGHT = 130
const PARTS = { rest: '#D97706', still: '#8B9992', ride: '#1D4ED8', unknown: '#D5DDD8' } // the bar from top to bottom

type Loaded = Awaited<ReturnType<PhoneStore['history']>> & { newest: number; today: number }

/** Five days as bars. Choosing one shows its numbers. */
export function HistoryScreen({ onClose }: { onClose: () => void }) {
  const [newest, setNewest] = useState(() => dayStart(Date.now()))
  const [chosen, setChosen] = useState<number | null>(newest)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [server, setServer] = useState<ServerDay[]>([])

  useEffect(() => {
    let open = true
    void (async () => {
      const now = Date.now()
      const today = dayStart(now)
      const found = await store.history(newest, now)
      if (!open) return
      setLoaded({ ...found, newest, today })
      const answer = await askHistory(found.days.filter((d) => d.workedMs > 0 && d.start < today))
      if (open) setServer((before) => [...answer, ...before])
    })().catch(() => {})
    return () => { open = false }
  }, [newest])

  if (!loaded) return null
  const { today } = loaded
  const days = withServer(loaded.days, server, today, loaded.unsentFrom)
  const day = pick(days, chosen)
  const { older, newer } = pages(loaded.newest, today, loaded.first)
  const detail = detailOf(day)
  const move = (by: number) => {
    const next = shiftDays(newest, by)
    setChosen(next === today ? today : null)
    setNewest(next)
  }
  const arrow = (label: string, sign: string, by: number, on: boolean) => (
    <Pressable style={[styles.arrow, { opacity: on ? 1 : 0.35 }]} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !on }}
      disabled={!on} onPress={() => move(by)}>
      <Text style={styles.arrowText}>{sign}</Text>
    </Pressable>
  )
  const line = (label: string, value: string, part?: keyof typeof PARTS) => (
    <View key={label} accessible style={styles.keyLine}>
      <View style={[styles.keyDot, { backgroundColor: part ? PARTS[part] : 'transparent' }]} />
      <Text style={[styles.text, { flex: 1 }, !part && { fontWeight: '600' }]}>{label}</Text>
      <Text style={[styles.text, styles.keyValue, !part && { fontSize: 22, lineHeight: 28 }]}>{value}</Text>
    </View>
  )

  return (
    <ScrollView style={{ backgroundColor: color.white }} contentContainerStyle={styles.page}>
      <View>
        <Pressable style={[styles.link, { alignSelf: 'flex-start' }]} accessibilityRole="button" onPress={onClose}>
          <Text style={[styles.text, { color: color.green, fontWeight: '600' }]}>‹ Back</Text>
        </Pressable>
        <Text style={[styles.title, { marginTop: 0 }]}>History</Text>
      </View>
      <View style={styles.header}>
        {arrow('Five days before', '‹', -DAYS_SHOWN, older)}
        <Text style={[styles.text, { fontWeight: '600' }]}>{spanName(daysUntil(loaded.newest))}</Text>
        {arrow('Five days after', '›', DAYS_SHOWN, newer)}
      </View>
      <View style={styles.bars}>
        {days.map((d) => {
          const [bar, isChosen, works] = [barOf(d, days), d.start === day.start, d.workedMs + d.breakMs > 0]
          return (
            <Pressable key={d.start} style={[styles.barDay, isChosen && { backgroundColor: color.mint }]} onPress={() => setChosen(d.start)}
              accessibilityRole="button" accessibilityState={{ selected: isChosen }}
              accessibilityLabel={`${dayName(d.start)}, ${works ? `worked ${timeOnDuty(d.workedMs)}` : 'no work'}`}>
              <Text style={styles.barHours}>{works ? timeOnDuty(d.workedMs) : ''}</Text>
              <View style={styles.barSpace}>
                {works ? (Object.keys(PARTS) as (keyof typeof PARTS)[]).map((part) =>
                  bar[part] > 0 && <View key={part} style={{ height: Math.max(2, bar[part] * BAR_HEIGHT), borderRadius: 4, backgroundColor: PARTS[part] }} />)
                  : <View style={{ height: 3, backgroundColor: color.line }} />}
              </View>
              <Text style={styles.statLabel}>{d.start === today ? 'Today' : weekday(d.start).slice(0, 3)}</Text>
              <Text style={styles.barDate}>{new Date(d.start).getDate()}</Text>
            </Pressable>
          )
        })}
      </View>
      <View style={styles.card}>
        <Text style={[styles.text, { fontSize: 18, fontWeight: '600' }]}>{day.start === today ? 'Today' : dayName(day.start)}</Text>
        {day.workedMs + day.breakMs === 0 ? <Text style={styles.small}>No work on this day.</Text> : (
          <>
            <View style={{ gap: 5 }}>
              {line('Work hours', detail.work)}
              {line('Riding', detail.riding, 'ride')}
              {line('Not moving', detail.still, 'still')}
              {line('Break time', detail.rest, 'rest')}
            </View>
            <View style={{ borderTopWidth: 1, borderColor: color.line, paddingTop: 14 }}>
              <Stats look={looks.off} items={[[detail.distance, 'Distance'], [detail.average, 'Average speed'], [detail.top, 'Top speed']]} />
            </View>
            {day.rideMs === null && <Text style={styles.small}>Riding and speeds of older days need internet.</Text>}
          </>
        )}
      </View>
    </ScrollView>
  )
}
