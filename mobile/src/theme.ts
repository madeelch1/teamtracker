import { StyleSheet } from 'react-native'

export const color = {
  ink: '#14211B', muted: '#55635B', line: '#DCE3DE', white: '#FFFFFF',
  green: '#0B7A43', amber: '#A34A00', red: '#B42318', field: '#8A978F',
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.white },
  page: { flexGrow: 1, padding: 24, gap: 18 },
  title: { fontSize: 26, color: color.ink, marginTop: 8 },
  text: { fontSize: 16, lineHeight: 23, color: color.ink },
  small: { fontSize: 14, lineHeight: 20, color: color.muted },
  label: { fontSize: 14, color: color.muted, marginBottom: 4 },
  field: { borderWidth: 1, borderColor: color.field, borderRadius: 6, paddingHorizontal: 14, minHeight: 52, fontSize: 20, letterSpacing: 2, color: color.ink },
  problem: { fontSize: 15, lineHeight: 21, color: color.amber, textAlign: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 14, borderBottomWidth: 1, borderColor: color.line },
  team: { fontSize: 17, fontWeight: '700', color: color.ink, flexShrink: 1 },
  code: { fontSize: 17, fontWeight: '500', letterSpacing: 1.5, color: color.ink },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  clock: { fontSize: 76, fontWeight: '300', color: color.ink, fontVariant: ['tabular-nums'] },
  state: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
  pill: { alignSelf: 'center', minWidth: 148, minHeight: 50, borderRadius: 25, paddingHorizontal: 26, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  pillText: { fontSize: 17, fontWeight: '500' },
  check: { width: 26, height: 26, borderRadius: 6, borderWidth: 1.5, borderColor: color.field, alignItems: 'center', justifyContent: 'center' },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  link: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
})
