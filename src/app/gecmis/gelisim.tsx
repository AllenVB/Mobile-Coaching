import { useState } from 'react'
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { Text } from '@/components/Text'
import { LiftProgress } from '@/components/tracking/LiftProgress'
import { Body, Empty, ErrorText, Loading } from '@/components/ui'
import { liftsOf, liftSummary, type Lift } from '@/lib/liftProgress'
import { useTrainingStats } from '@/lib/queries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { kgText, shortDate, todayIso } from '@/lib/workout'
import type { ExerciseStats } from '@/types/training'

/**
 * "Gelişim kayıtlarım" (Planlarım → Antrenman): per exercise the best estimated one-rep max so far, and for every
 * workout the one set that counts as its progress record — the set with the highest Epley estimate, so of 10 kg × 10
 * and 20 kg × 6 it is the second. The records joined make the progress line; the server keeps them apart from the
 * programme, so changing or deleting it loses nothing.
 */
export default function Progress() {
  const stats = useTrainingStats()
  const today = todayIso()
  const exercises = stats.data?.exercises ?? []
  const cards = liftsOf(exercises).map((lift) => ({ lift, exercise: exercises.find((exercise) => exercise.exerciseId === lift.id)! }))
  return (
    <SafeAreaView style={styles.screen} edges={['left', 'right']}>
      <FlatList
        data={cards}
        keyExtractor={(card) => card.lift.id}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl tintColor={colors.primary} refreshing={stats.isRefetching} onRefresh={() => void stats.refetch()} />}
        ListHeaderComponent={
          <View style={{ gap: space.md, marginBottom: space.md }}>
            <Body muted>
              Harekete dokun, grafiği aç. Her nokta bir antrenmanın en güçlü seti: tahmini 1 tekrar maksimumu (1RM) =
              kilo × (1 + tekrar / 30). Programın değişse de kayıtların burada kalır.
            </Body>
            {stats.isLoading ? <Loading /> : null}
            {stats.isError ? <ErrorText>{stats.error.message}</ErrorText> : null}
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
        renderItem={({ item }) => <ExerciseCard exercise={item.exercise} lift={item.lift} today={today} />}
        ListEmptyComponent={
          stats.data ? <Empty title="Henüz gelişim kaydı yok">Antrenmanını kilo ve tekrarla kaydettikçe her hareketin en güçlü seti burada birikir.</Empty> : undefined
        }
      />
    </SafeAreaView>
  )
}

function ExerciseCard({ exercise, lift, today }: { exercise: ExerciseStats; lift: Lift; today: string }) {
  const [open, setOpen] = useState(false)
  // Without a set of 12 reps or fewer there is no record, only the line; then its highest point stands in.
  const best = exercise.best ?? liftSummary(lift.points)!.highest
  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${exercise.name}, en iyi tahmini 1RM ${kgText(best.estimatedOneRepMaxKg)} kilo`}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => [styles.head, pressed && { opacity: 0.85 }]}
      >
        <View style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: 2 }}>
          <View style={styles.titleRow}>
            <Text style={styles.name} numberOfLines={2}>
              {exercise.name}
            </Text>
            {exercise.newRecordInLastSession ? <Text style={styles.badge}>{upper('Yeni rekor')}</Text> : null}
          </View>
          <Text style={styles.muted}>
            {best.weightKg !== undefined && best.reps !== undefined ? `En iyi: ${kgText(best.weightKg)} kg × ${best.reps} · ` : ''}
            {shortDate(best.on)} · {lift.points.length} antrenman
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.oneRm}>{kgText(best.estimatedOneRepMaxKg)} kg</Text>
          <Text style={styles.oneRmLabel}>1RM ≈</Text>
        </View>
      </Pressable>
      {open ? (
        <View style={styles.body}>
          <LiftProgress lift={lift} today={today} />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, paddingBottom: space.xxl },
  card: { backgroundColor: colors.surface, borderColor: colors.outline, borderWidth: 1, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  name: { color: colors.textPrimary, fontSize: 17, fontWeight: '800', flexShrink: 1 },
  badge: { color: colors.success, fontSize: 13, fontWeight: '900', letterSpacing: 0.2, borderWidth: 1, borderColor: colors.success, borderRadius: radius.pill, paddingHorizontal: 6, paddingVertical: 1 },
  muted: { color: colors.textSecondary, fontSize: 15 },
  oneRm: { color: colors.textPrimary, fontSize: 20, fontWeight: '900' },
  oneRmLabel: { color: colors.textMuted, fontSize: 13 },
  body: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.md },
})
