import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { Chips } from '@/components/form'
import { Text } from '@/components/Text'
import { ChangeMark, STATE_COLOR, STATE_SIGN } from '@/components/tracking/ChangeMark'
import { Body, Empty, ErrorText, Loading, Segmented } from '@/components/ui'
import { useStrengthReport } from '@/lib/coachQueries'
import { STRENGTH_PERIODS, percentLabel, strengthFilters, strengthRoster, type StrengthFilter, type StrengthPeriod, type StudentStrength } from '@/lib/strength'
import { colors, radius, space } from '@/lib/theme'

/**
 * "1RM takibi": every active student's strength on one page, the ones losing it first. Each row is the average change
 * of the exercises done in both stretches and how many went up, stayed and went down; a tap opens the student's lines.
 */
export default function StrengthScreen() {
  const [period, setPeriod] = useState<StrengthPeriod>('28')
  const [filter, setFilter] = useState<StrengthFilter>('hepsi')
  const report = useStrengthReport(period)
  const roster = useMemo(() => strengthRoster(report.data?.members ?? []), [report.data])
  const shown = filter === 'hepsi' ? roster : roster.filter((student) => student.state === filter)
  const weeks = Number(period) / 7

  return (
    <SafeAreaView style={styles.screen} edges={['left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl tintColor={colors.primary} refreshing={report.isRefetching} onRefresh={() => void report.refetch()} />}
      >
        <Segmented options={[...STRENGTH_PERIODS]} value={period} onChange={setPeriod} />
        <Body muted>
          Son {weeks} haftanın en iyi tahmini 1RM'leri, önceki {weeks} haftanınkilerle karşılaştırılır.
        </Body>
        {report.isLoading ? <Loading /> : null}
        {report.isError ? <ErrorText>{report.error.message}</ErrorText> : null}
        {report.data === null ? <Empty title="Sunucu güncellemesi bekleniyor">Bu ekran, sunucunun yeni sürümü yayına alınınca dolacak.</Empty> : null}
        {report.data ? (
          <>
            <Chips label="Öğrenci süz" options={strengthFilters(roster)} value={filter} onChange={setFilter} />
            {shown.length === 0 ? <Empty title={roster.length === 0 ? 'Aktif öğrenci yok' : 'Bu grupta öğrenci yok'} /> : null}
            {shown.map((student) => (
              <StudentRow key={student.memberId} student={student} period={period} />
            ))}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  )
}

const PARTS = [
  { state: 'up', word: 'yükselen' },
  { state: 'flat', word: 'aynı' },
  { state: 'down', word: 'gerileyen' },
] as const

function StudentRow({ student, period }: { student: StudentStrength; period: StrengthPeriod }) {
  const { average, state } = student
  const parts = PARTS.filter((part) => student[part.state] > 0)
  const summary = average === null ? 'karşılaştırılacak hareket yok' : `ortalama ${percentLabel(average)}, ${parts.map((part) => `${student[part.state]} ${part.word}`).join(', ')}`
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${student.fullName}, ${summary}`}
      onPress={() => router.push({ pathname: '/guc/[memberId]', params: { memberId: student.memberId, sure: period } })}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
    >
      <View style={styles.head}>
        <Text style={styles.name} numberOfLines={1}>{student.fullName}</Text>
        {state && average !== null ? <ChangeMark change={{ state, percent: average }} /> : null}
        <Text style={styles.chevron}>›</Text>
      </View>
      {average === null ? (
        <Text style={styles.small}>Karşılaştırmak için iki dönemde de yapılmış hareket yok.</Text>
      ) : (
        <>
          <View style={styles.bar}>
            {parts.map((part) => (
              <View key={part.state} style={{ flex: student[part.state], backgroundColor: STATE_COLOR[part.state] }} />
            ))}
          </View>
          <View style={styles.counts}>
            {parts.map((part) => (
              <Text key={part.state} style={styles.small}>
                <Text style={{ color: STATE_COLOR[part.state] }}>{STATE_SIGN[part.state]}</Text> {student[part.state]} {part.word}
              </Text>
            ))}
          </View>
          {student.worst ? <Text style={styles.small} numberOfLines={1}>En çok gerileyen: {student.worst.name} {percentLabel(student.worst.percent)}</Text> : null}
          {student.best ? <Text style={styles.small} numberOfLines={1}>En çok yükselen: {student.best.name} {percentLabel(student.best.percent)}</Text> : null}
        </>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  card: { gap: space.sm, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outline, padding: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { flex: 1, flexBasis: 0, minWidth: 0, color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  chevron: { color: colors.textMuted, fontSize: 20 },
  bar: { flexDirection: 'row', gap: 2, height: 10, borderRadius: 4, overflow: 'hidden' },
  counts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md },
  small: { color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
})
