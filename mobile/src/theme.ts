import { StyleSheet } from 'react-native'

export const color = {
  ink: '#101A15', muted: '#5A6861', line: '#E1E7E3', soft: '#F4F7F5', white: '#FFFFFF', field: '#AEBBB4',
  green: '#0B7A43', deep: '#0A3D29', mint: '#E3F3EA', warn: '#8A4B00', red: '#B42318',
}

/** The whole screen shows the state: white off duty, deep green on duty, light green on a break. */
export const looks = {
  off: { back: color.white, text: color.ink, quiet: color.muted, line: color.line, chip: color.soft, bar: 'dark-content' },
  work: { back: color.deep, text: color.white, quiet: '#BFDACD', line: '#2A6B4F', chip: '#1B5A40', bar: 'light-content' },
  break: { back: color.mint, text: color.deep, quiet: '#35604B', line: '#B9DCC8', chip: '#C6E6D4', bar: 'dark-content' },
} as const
export type Look = (typeof looks)[keyof typeof looks]

export const styles = StyleSheet.create({
  screen: { flex: 1 },
  page: { flexGrow: 1, padding: 24, gap: 18 },
  bottom: { paddingHorizontal: 24, paddingBottom: 24, gap: 18 },
  title: { fontSize: 28, fontWeight: '600', letterSpacing: -0.5, color: color.ink, marginTop: 8 },
  text: { fontSize: 16, lineHeight: 23, color: color.ink },
  small: { fontSize: 14, lineHeight: 20, color: color.muted },
  label: { fontSize: 14, color: color.muted, marginBottom: 4 },
  field: { borderWidth: 1, borderColor: color.field, borderRadius: 12, paddingHorizontal: 16, minHeight: 54, fontSize: 20, letterSpacing: 2, color: color.ink },
  problem: { fontSize: 15, lineHeight: 21, color: color.warn, textAlign: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16 },
  team: { fontSize: 16, fontWeight: '600', flexShrink: 1 },
  code: { fontSize: 16, fontWeight: '500', letterSpacing: 1.5 },
  middle: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  chip: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6 },
  chipText: { fontSize: 14, fontWeight: '600' },
  clock: { fontSize: 88, fontWeight: '200', letterSpacing: -3, fontVariant: ['tabular-nums'] },
  stats: { flexDirection: 'row' },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 18, fontWeight: '600', fontVariant: ['tabular-nums'] },
  statLabel: { fontSize: 13 },
  actions: { flexDirection: 'row', gap: 12 },
  button: { flex: 1, minHeight: 52, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  buttonText: { fontSize: 17, fontWeight: '600' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  footText: { fontSize: 13, flexShrink: 1 },
  link: { minHeight: 48, justifyContent: 'center' },
  check: { width: 26, height: 26, borderRadius: 7, borderWidth: 1.5, borderColor: color.field, alignItems: 'center', justifyContent: 'center' },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  notice: { backgroundColor: '#FFF4E0', borderRadius: 14, padding: 14, gap: 4 },
  sample: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1.5, borderColor: color.line, borderRadius: 14, padding: 16 },
  sampleSwitch: { width: 46, height: 26, borderRadius: 13, backgroundColor: color.green, padding: 3, alignItems: 'flex-end' },
  sampleKnob: { width: 20, height: 20, borderRadius: 10, backgroundColor: color.white },
  arrow: { width: 48, height: 48, borderWidth: 1, borderColor: color.line, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 24, lineHeight: 28, color: color.green },
  bars: { flexDirection: 'row', gap: 4 },
  barDay: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 14 },
  barHours: { fontSize: 14, fontWeight: '600', minHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  barSpace: { height: 136, width: 30, justifyContent: 'flex-end', gap: 2, marginTop: 4, marginBottom: 8 },
  barDate: { fontSize: 16, fontWeight: '600', color: color.ink },
  card: { backgroundColor: color.soft, borderRadius: 18, padding: 16, gap: 14 },
  keyLine: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  keyDot: { width: 11, height: 11, borderRadius: 4 },
  keyValue: { fontSize: 17, fontWeight: '600', fontVariant: ['tabular-nums'] },
})
