import { Stack, router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { Text } from '@/components/Text'
import { ChangeMark } from '@/components/tracking/ChangeMark'
import { LiftProgress } from '@/components/tracking/LiftProgress'
import { Spark } from '@/components/tracking/Spark'
import { Button, Empty, ErrorText, Loading, Segmented } from '@/components/ui'
import { useStrengthReport, useStudent, useStudentTrainingStats } from '@/lib/coachQueries'
import { liftsOf } from '@/lib/liftProgress'
import { STRENGTH_PERIODS, liftCards, neighbours, strengthRoster, type LiftCard, type StrengthPeriod, type StudentStrength } from '@/lib/strength'
import { colors, radius, space } from '@/lib/theme'
import { kgText, todayIso } from '@/lib/workout'

const isPeriod = (value: string | undefined): value is StrengthPeriod => STRENGTH_PERIODS.some((period) => period.value === value)

/**
 * One student's exercises as small lines under each other, the ones going down first; a tap opens the exercise's big
 * chart. The buttons at the bottom go on to the next student in the coach's list, so a whole roster can be read through.
 */
export default function StudentStrengthScreen() {
  const { memberId, sure } = useLocalSearchParams<{ memberId: string; sure?: string }>()
  const [period, setPeriod] = useState<StrengthPeriod>(isPeriod(sure) ? sure : '28')
  const student = useStudent(memberId)
  const stats = useStudentTrainingStats(memberId)
  const report = useStrengthReport(period)
  const { previous, next } = neighbours(strengthRoster(report.data?.members ?? []), memberId)
  const today = todayIso()
  const days = Number(period)
  const lifts = liftsOf(stats.data?.exercises ?? [])
  const cards = liftCards(lifts, today, days)
  const go = (to: StudentStrength) => router.replace({ pathname: '/guc/[memberId]', params: { memberId: to.memberId, sure: period } })

  return (
    <SafeAreaView style={styles.screen} edges={['left', 'right', 'bottom']}>
      <Stack.Screen options={{ title: student.data?.fullName ?? '1RM grafikleri' }} />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl tintColor={colors.primary} refreshing={stats.isRefetching} onRefresh={() => void stats.refetch()} />}
      >
        <Segmented options={[...STRENGTH_PERIODS]} value={period} onChange={setPeriod} />
        <Text style={styles.small}>
          Açık zemin son {days / 7} hafta, kesikli çizgi önceki {days / 7} haftanın en iyisi. Büyük grafik için harekete dokun.
        </Text>
        {stats.isLoading ? <Loading /> : null}
        {stats.isError ? <ErrorText>{stats.error.message}</ErrorText> : null}
        {stats.data && cards.length === 0 ? (
          <Empty title={lifts.length === 0 ? 'Henüz kilo yazılmış antrenman yok' : 'Bu dönemde kayıt yok'}>
            {lifts.length === 0 ? undefined : 'Daha uzun bir süre seç; eski kayıtlar öğrencinin dosyasında Takip → Antrenman içinde de duruyor.'}
          </Empty>
        ) : null}
        {cards.map((card) => (
          <ExerciseCard key={`${memberId}-${card.lift.id}`} card={card} today={today} days={days} />
        ))}
        <Button label="Öğrencinin dosyası" variant="secondary" onPress={() => router.push({ pathname: '/ogrenci/[memberId]', params: { memberId } })} />
      </ScrollView>
      {previous || next ? (
        <View style={styles.steps}>
          <Step to={previous} label="Önceki" onPress={go} />
          <Step to={next} label="Sonraki" onPress={go} right />
        </View>
      ) : null}
    </SafeAreaView>
  )
}

function ExerciseCard({ card, today, days }: { card: LiftCard; today: string; days: number }) {
  const [open, setOpen] = useState(false)
  const { lift, change, previousKg, recentKg } = card
  const figures = [previousKg, recentKg].flatMap((kg) => (kg === null ? [] : [kgText(kg)])).join(' → ')
  return (
    <View style={[styles.card, open && { borderColor: colors.primary }]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={styles.head}>
        <View style={styles.words}>
          <Text style={styles.name} numberOfLines={2}>{lift.name}</Text>
          <Text style={styles.small}>{figures} kg</Text>
          <ChangeMark change={change} />
        </View>
        <Spark card={card} today={today} days={days} />
        <Text style={{ color: colors.primary }}>{open ? '▴' : '▾'}</Text>
      </Pressable>
      {open ? (
        <View style={styles.body}>
          <LiftProgress lift={lift} today={today} />
        </View>
      ) : null}
    </View>
  )
}

function Step({ to, label, onPress, right = false }: { to: StudentStrength | null; label: string; onPress: (to: StudentStrength) => void; right?: boolean }) {
  if (!to) return <View style={styles.step} />
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} öğrenci: ${to.fullName}`}
      onPress={() => onPress(to)}
      style={({ pressed }) => [styles.step, right && { alignItems: 'flex-end' }, pressed && { opacity: 0.7 }]}
    >
      <Text style={styles.small}>{right ? `${label} ›` : `‹ ${label}`}</Text>
      <Text style={styles.stepName} numberOfLines={1}>{to.fullName}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xl },
  small: { color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outline },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  words: { flex: 1, flexBasis: 0, minWidth: 0, gap: 2 },
  name: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  body: { padding: space.md, borderTopWidth: 1, borderTopColor: colors.border },
  steps: { flexDirection: 'row', gap: space.md, paddingHorizontal: space.lg, borderTopWidth: 1, borderTopColor: colors.border },
  step: { flex: 1, flexBasis: 0, minWidth: 0, minHeight: 56, justifyContent: 'center' },
  stepName: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
})
