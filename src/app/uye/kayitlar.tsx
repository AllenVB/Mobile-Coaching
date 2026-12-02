import { router } from 'expo-router'
import { useState } from 'react'
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { Button, Empty, ErrorText, Eyebrow, Loading, Title } from '@/components/ui'
import { useDeleteWorkout, useFlushPendingLogs, usePendingLogs, useWorkoutLogs } from '@/lib/queries'
import { colors, radius, space } from '@/lib/theme'
import { dateLabel, kgText, todayIso } from '@/lib/workout'
import type { WorkoutLog } from '@/types/training'

/** "Kayıtlarım": the workouts the member logged, newest first, with the coach's reaction. Tap to open and edit. */
export default function MyLogs() {
  const logs = useWorkoutLogs()
  const pending = usePendingLogs().data ?? []
  const flush = useFlushPendingLogs()
  const [sending, setSending] = useState(false)
  const today = todayIso()
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <FlatList
        data={logs.data ?? []}
        keyExtractor={(log) => log.id}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl tintColor={colors.primary} refreshing={logs.isRefetching} onRefresh={() => void logs.refetch()} />}
        ListHeaderComponent={
          <View style={{ gap: space.md, marginBottom: space.md }}>
            <View style={{ gap: space.xs }}>
              <Eyebrow>Kayıtlarım</Eyebrow>
              <Title>Antrenmanlarım</Title>
            </View>
            {pending.length > 0 ? (
              <View style={styles.pending}>
                <Text style={styles.pendingText}>
                  {pending.length} antrenman internet gelince gönderilecek ({pending.map((item) => dateLabel(item.input.performedOn, today)).join(', ')}).
                </Text>
                <Button
                  label="Şimdi gönder"
                  variant="secondary"
                  busy={sending}
                  onPress={() => {
                    setSending(true)
                    void flush()
                      .catch(() => undefined)
                      .finally(() => setSending(false))
                  }}
                />
              </View>
            ) : null}
            {logs.isLoading ? <Loading /> : null}
            {logs.isError ? <ErrorText>{logs.error.message}</ErrorText> : null}
          </View>
        }
        ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
        renderItem={({ item }) => <LogCard log={item} today={today} />}
        ListEmptyComponent={
          logs.data ? (
            <Empty title="Henüz kayıt yok">Planlarım'da bir antrenman gününü açıp "Antrenmanı kaydet"e bas.</Empty>
          ) : undefined
        }
      />
    </SafeAreaView>
  )
}

function LogCard({ log, today }: { log: WorkoutLog; today: string }) {
  const remove = useDeleteWorkout()
  const [confirming, setConfirming] = useState(false)
  const exercises = new Set(log.sets.map((set) => set.planExerciseId)).size
  const volume = log.sets.reduce((total, set) => total + (set.weightKg ?? 0) * set.reps, 0)
  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${log.dayName}, ${dateLabel(log.performedOn, today)} kaydını aç`}
        onPress={() => router.push({ pathname: '/kayit/[dayId]', params: { dayId: log.dayId, tarih: log.performedOn } })}
        style={({ pressed }) => [{ gap: 4 }, pressed && { opacity: 0.8 }]}
      >
        <Text style={styles.date}>{dateLabel(log.performedOn, today)}</Text>
        <Text style={styles.dayName}>{log.dayName}</Text>
        <Text style={styles.muted}>
          {exercises} hareket · {log.sets.length} set{volume > 0 ? ` · ${kgText(Math.round(volume))} kg toplam` : ''}
        </Text>
        {log.note ? <Text style={styles.note}>“{log.note}”</Text> : null}
      </Pressable>
      {log.coachReaction || log.coachComment ? (
        <View style={styles.coach}>
          <Text style={styles.coachLabel}>Koçun</Text>
          <Text style={styles.coachText}>
            {log.coachReaction ? `${log.coachReaction} ` : ''}
            {log.coachComment ?? ''}
          </Text>
        </View>
      ) : null}
      {confirming ? (
        <View style={{ gap: space.sm }}>
          <Text style={styles.muted}>Bu kayıt silinsin mi? Geri alınamaz.</Text>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <Button label="Vazgeç" variant="secondary" onPress={() => setConfirming(false)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label="Sil" onPress={() => remove.mutate(log.id)} busy={remove.isPending} />
            </View>
          </View>
          {remove.isError ? <ErrorText>{remove.error.message}</ErrorText> : null}
        </View>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel={`${log.dayName} kaydını sil`} onPress={() => setConfirming(true)} style={styles.deleteLink}>
          <Text style={styles.deleteText}>Sil</Text>
        </Pressable>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  pending: { gap: space.sm, borderWidth: 1, borderColor: 'rgba(246, 182, 60, 0.45)', backgroundColor: 'rgba(246, 182, 60, 0.08)', borderRadius: radius.md, padding: space.md },
  pendingText: { color: colors.textPrimary, fontSize: 14, lineHeight: 20 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, paddingBottom: space.xxl },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  date: { color: colors.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  dayName: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  muted: { color: colors.textSecondary, fontSize: 13 },
  note: { color: colors.textSecondary, fontSize: 13, fontStyle: 'italic', marginTop: 4 },
  coach: { flexDirection: 'row', gap: space.sm, backgroundColor: colors.surfaceElevated, borderRadius: radius.md, padding: space.md },
  coachLabel: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  coachText: { flex: 1, color: colors.textPrimary, fontSize: 14, lineHeight: 20 },
  deleteLink: { alignSelf: 'flex-end', paddingVertical: 4, paddingHorizontal: 8 },
  deleteText: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
})
