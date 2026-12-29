import { StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { DISPLAY } from '@/lib/fonts'
import { streakHint, type WeekStreak } from '@/lib/streak'
import { colors, radius, space } from '@/lib/theme'

/** "4 haftalık seri" and this week's marks: one per training day that is needed. */
export function StreakCard({ streak }: { streak: WeekStreak }) {
  return (
    <View accessible accessibilityLabel={`${streak.weeks} haftalık seri. ${streakHint(streak)}`} style={styles.card}>
      <Text style={styles.number}>{streak.weeks}</Text>
      <View style={styles.text}>
        <Text style={styles.title}>haftalık seri</Text>
        <Text style={styles.hint}>{streakHint(streak)}</Text>
      </View>
      <View style={styles.marks}>
        {Array.from({ length: streak.needed }, (_, index) => (
          <View key={index} style={[styles.mark, index < streak.thisWeek && styles.markOn]} />
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space.lg },
  number: { color: colors.primary, fontFamily: DISPLAY, fontSize: 40, lineHeight: 44, fontWeight: '900', fontVariant: ['tabular-nums'] },
  text: { flex: 1, flexBasis: 0, minWidth: 0, gap: 2 },
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  hint: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  marks: { flexDirection: 'row', gap: 6 },
  mark: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: colors.borderStrong },
  markOn: { backgroundColor: colors.primary, borderColor: colors.primary },
})
