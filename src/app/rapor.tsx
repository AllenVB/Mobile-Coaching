import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { Text } from '@/components/Text'
import { Stepper } from '@/components/form'
import { Empty, ErrorText, Loading, Segmented } from '@/components/ui'
import { studentRoute } from '@/lib/attentionLinks'
import { useWeeklyReport } from '@/lib/coachQueries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { formatWeek, weekEnd } from '@/lib/tracking'
import {
  isCurrentWeek,
  lastWeekStart,
  lastWorkoutText,
  rowTone,
  sortRows,
  stepWeek,
  weightText,
  workoutsText,
  type ReportOrder,
  type RowTone,
} from '@/lib/weeklyReport'
import type { WeeklyReportRow } from '@/types/weeklyReport'

const TONE_COLOR: Record<RowTone, string> = { good: colors.success, warn: colors.warning, bad: colors.error }

/**
 * The coach's weekly report: every active student's week at a glance (workouts against the plan, the check-in, the
 * weight and new records), the ones who need a word first. A tap opens the student's file.
 */
export default function WeeklyReportScreen() {
  const [monday, setMonday] = useState(() => lastWeekStart())
  const [order, setOrder] = useState<ReportOrder>('dikkat')
  const report = useWeeklyReport(monday)
  const data = report.data
  const current = isCurrentWeek(monday)

  return (
    <SafeAreaView style={styles.screen} edges={['left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl tintColor={colors.primary} refreshing={report.isRefetching} onRefresh={() => void report.refetch()} />}
      >
        <Stepper
          caption={upper(current ? 'Bu hafta (sürüyor)' : 'Hafta')}
          label={formatWeek({ start: monday, end: weekEnd(monday) })}
          onPrevious={() => setMonday(stepWeek(monday, -1))}
          onNext={() => setMonday(stepWeek(monday, 1))}
          nextDisabled={current}
        />

        {report.isLoading ? <Loading /> : null}
        {report.isError ? <ErrorText>{report.error.message}</ErrorText> : null}

        {data ? (
          <>
            <View style={styles.stats}>
              <Stat value={data.totals.workouts} label="Antrenman" />
              <Stat value={`${data.totals.checkIns}/${data.totals.members}`} label="Takip" />
              <Stat value={data.totals.records} label="Rekor" highlight={data.totals.records > 0} />
              <Stat value={data.totals.idle} label="Boşta" warn={data.totals.idle > 0} />
            </View>

            <Segmented
              options={[
                { value: 'dikkat', label: 'Önce dikkat' },
                { value: 'isim', label: 'İsme göre' },
              ]}
              value={order}
              onChange={setOrder}
            />

            {data.rows.length === 0 ? <Empty title="Aktif öğrenci yok" /> : null}
            {sortRows(data.rows, order).map((row) => (
              <StudentWeek key={row.memberId} row={row} weekStart={data.weekStart} weekEnd={data.weekEnd} />
            ))}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  )
}

function Stat({ value, label, highlight = false, warn = false }: { value: number | string; label: string; highlight?: boolean; warn?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, highlight && { color: colors.primary }, warn && { color: TONE_COLOR.warn }]}>{value}</Text>
      <Text style={styles.statLabel} numberOfLines={2}>{upper(label)}</Text>
    </View>
  )
}

function StudentWeek({ row, weekStart, weekEnd }: { row: WeeklyReportRow; weekStart: string; weekEnd: string }) {
  const tone = rowTone(row)
  const weight = weightText(row)
  const away = lastWorkoutText(row, weekEnd, weekStart)
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${row.fullName}, ${workoutsText(row)}`}
      onPress={() => router.push(studentRoute(row.memberId))}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
    >
      <View style={styles.head}>
        <View style={[styles.dot, { backgroundColor: TONE_COLOR[tone] }]} />
        <Text style={styles.name} numberOfLines={1}>{row.fullName}</Text>
        <Text style={styles.chevron}>›</Text>
      </View>
      <View style={styles.facts}>
        <Fact text={workoutsText(row)} tone={row.workouts === 0 ? 'bad' : undefined} />
        <Fact text={row.checkInSent ? 'Takip ✓' : 'Takip yok'} tone={row.checkInSent ? undefined : 'warn'} />
        {weight ? <Fact text={weight} /> : null}
        {row.records > 0 ? <Fact text={`★ ${row.records} rekor`} tone="good" /> : null}
      </View>
      {away ? <Text style={styles.away}>{away}</Text> : null}
    </Pressable>
  )
}

function Fact({ text, tone }: { text: string; tone?: RowTone }) {
  return (
    <View style={[styles.fact, tone && { borderColor: TONE_COLOR[tone] }]}>
      <Text style={[styles.factText, tone && { color: TONE_COLOR[tone] }]}>{text}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  stats: { flexDirection: 'row', gap: space.sm },
  stat: { flex: 1, flexBasis: 0, minWidth: 0, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outline, padding: space.sm, gap: 2 },
  statValue: { color: colors.textPrimary, fontSize: 20, fontWeight: '900' },
  statLabel: { color: colors.textMuted, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  card: { gap: space.sm, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outline, padding: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  name: { flex: 1, flexBasis: 0, minWidth: 0, color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  chevron: { color: colors.textMuted, fontSize: 20 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  fact: { borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 3 },
  factText: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  away: { color: colors.textMuted, fontSize: 13 },
})
