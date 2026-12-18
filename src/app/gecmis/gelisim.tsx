import { useState } from 'react'
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { Text } from '@/components/Text'
import { Body, Empty, ErrorText, Loading } from '@/components/ui'
import { bestSetText } from '@/lib/oneRepMax'
import { useTrainingStats } from '@/lib/queries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { kgText, shortDate } from '@/lib/workout'
import type { ExerciseStats } from '@/types/training'

/**
 * "Gelişim kayıtlarım" (Planlarım → Antrenman): per exercise the best estimated one-rep max so far, and for every
 * workout the one set that counts as its progress record — the set with the highest Epley estimate, so of 10 kg × 10
 * and 20 kg × 6 it is the second. Worked out on the server from the logged sets.
 */
export default function Progress() {
  const stats = useTrainingStats()
  const exercises = (stats.data?.exercises ?? []).filter((exercise) => exercise.best !== null)
  return (
    <SafeAreaView style={styles.screen} edges={['left', 'right']}>
      <FlatList
        data={exercises}
        keyExtractor={(exercise) => exercise.exerciseId}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl tintColor={colors.primary} refreshing={stats.isRefetching} onRefresh={() => void stats.refetch()} />}
        ListHeaderComponent={
          <View style={{ gap: space.md, marginBottom: space.md }}>
            <Body muted>
              Her antrenmanda her hareketin en güçlü seti gelişim kaydı olur: kilo × (1 + tekrar / 30) ile tahmini 1 tekrar
              maksimumu (1RM) en yüksek olan set. 12 tekrarın üstündeki ve kilosuz setler sayılmaz.
            </Body>
            {stats.isLoading ? <Loading /> : null}
            {stats.isError ? <ErrorText>{stats.error.message}</ErrorText> : null}
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
        renderItem={({ item }) => <ExerciseCard exercise={item} />}
        ListEmptyComponent={
          stats.data ? <Empty title="Henüz gelişim kaydı yok">Antrenmanını kilo ve tekrarla kaydettikçe her hareketin en güçlü seti burada birikir.</Empty> : undefined
        }
      />
    </SafeAreaView>
  )
}

function ExerciseCard({ exercise }: { exercise: ExerciseStats }) {
  const [open, setOpen] = useState(false)
  const best = exercise.best!
  // Newest first: the latest workout is what the member just did.
  const sessions = [...exercise.progress].reverse()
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
            En iyi: {kgText(best.weightKg)} kg × {best.reps} · {shortDate(best.on)} · {exercise.sessions} antrenman
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.oneRm}>{kgText(best.estimatedOneRepMaxKg)} kg</Text>
          <Text style={styles.oneRmLabel}>1RM ≈</Text>
        </View>
      </Pressable>
      {open ? (
        <View style={styles.sessions}>
          {sessions.map((point, index) => {
            const previous = sessions[index + 1]
            const up = previous !== undefined && point.estimatedOneRepMaxKg > previous.estimatedOneRepMaxKg
            return (
              <View key={point.on} style={styles.sessionRow}>
                <Text style={styles.sessionDate}>{shortDate(point.on)}</Text>
                <Text style={styles.sessionText}>
                  {point.weightKg !== undefined && point.reps !== undefined
                    ? bestSetText({ weightKg: point.weightKg, reps: point.reps, estimateKg: point.estimatedOneRepMaxKg })
                    : `1RM ≈ ${kgText(point.estimatedOneRepMaxKg)} kg`}
                </Text>
                <Text style={[styles.trend, up && { color: colors.success }]}>{up ? '▲' : ''}</Text>
              </View>
            )
          })}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, paddingBottom: space.xxl },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  name: { color: colors.textPrimary, fontSize: 16, fontWeight: '800', flexShrink: 1 },
  badge: { color: colors.success, fontSize: 10, fontWeight: '900', letterSpacing: 1, borderWidth: 1, borderColor: colors.success, borderRadius: radius.pill, paddingHorizontal: 6, paddingVertical: 1 },
  muted: { color: colors.textSecondary, fontSize: 13 },
  oneRm: { color: colors.textPrimary, fontSize: 20, fontWeight: '900' },
  oneRmLabel: { color: colors.textMuted, fontSize: 11 },
  sessions: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.sm, gap: space.sm },
  sessionRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  sessionDate: { width: 56, color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  sessionText: { flex: 1, flexBasis: 0, minWidth: 0, color: colors.textPrimary, fontSize: 13 },
  trend: { width: 14, color: colors.textMuted, fontSize: 11, textAlign: 'right' },
})
