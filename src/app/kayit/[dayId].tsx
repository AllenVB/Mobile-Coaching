import { Ionicons } from '@expo/vector-icons'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'

import { Button, Card, Empty, ErrorText, Loading } from '@/components/ui'
import { ChipStrip } from '@/components/form'
import { inform } from '@/lib/confirm'
import { fillWeight, repTargetOf, sessionsBefore, suggestLoad, workingSets } from '@/lib/loadSuggestion'
import { isNetworkError } from '@/lib/offline'
import { bestCell, bestSet, bestSetText } from '@/lib/oneRepMax'
import { useOwnPlans } from '@/lib/ownPlanQueries'
import { exercisesOf } from '@/lib/plan'
import { useSaveWorkout, useTrainingPlan, useWorkoutLogs } from '@/lib/queries'
import { upper } from '@/lib/text'
import { SET_TONE_COLORS, setToneOf } from '@/lib/setTone'
import { colors, radius, space } from '@/lib/theme'
import { buildWorkout, copyWeights, dateLabel, kgText, previousSets, previousText, seedCells, shiftDay, shortDate, todayIso, type Cell } from '@/lib/workout'
import type { PlanDay, SetType, WorkoutLog } from '@/types/training'

/**
 * Logging a training day: pick the date (today, or an earlier day), write kg and reps per set, save. A date that already
 * has a log for this day opens filled in, and saving replaces it.
 */
export default function LogWorkout() {
  const { dayId, tarih } = useLocalSearchParams<{ dayId: string; tarih?: string }>()
  const today = todayIso()
  const [date, setDate] = useState(tarih && tarih <= today ? tarih : today)
  const training = useTrainingPlan()
  const own = useOwnPlans()
  const logs = useWorkoutLogs()
  const yesterday = shiftDay(today, -1)
  const older = date < yesterday
  // The coach's plan, or one of the member's own programmes when the day is from there.
  const plan = training.data?.days.some((candidate) => candidate.id === dayId)
    ? training.data
    : own.data?.find((candidate) => candidate.days.some((entry) => entry.id === dayId))
  const days = [...(plan?.days ?? [])].sort((a, b) => a.dayOrder - b.dayOrder)
  const day = days.find((candidate) => candidate.id === dayId)
  const finding = training.isLoading || (own.isLoading && !day)
  // Offline with nothing kept from before: log without last time's numbers rather than not at all.
  const pastLogs = logs.data ?? (logs.isError && isNetworkError(logs.error) ? [] : undefined)
  const existing = pastLogs?.find((log) => log.dayId === dayId && log.performedOn === date)

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.canvas }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: day ? `${day.name} · kayıt` : 'Antrenman kaydı' }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.step}>{upper('Hangi gün yaptın?')}</Text>
        <View style={styles.chips}>
          <Chip label="Bugün" on={date === today} onPress={() => setDate(today)} />
          <Chip label="Dün" on={date === yesterday} onPress={() => setDate(yesterday)} />
          <View style={[styles.stepper, older && styles.chipOn]}>
            <Pressable accessibilityRole="button" accessibilityLabel="Önceki gün" hitSlop={6} onPress={() => setDate(shiftDay(date, -1))} style={styles.stepperArrow}>
              <Text style={[styles.arrow, older && { color: colors.primary }]}>‹</Text>
            </Pressable>
            <Text style={[styles.chipText, older && { color: colors.primary }]}>{older ? shortDate(date) : 'Daha önce'}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sonraki gün"
              accessibilityState={{ disabled: !older }}
              disabled={!older}
              hitSlop={6}
              onPress={() => setDate(shiftDay(date, 1))}
              style={[styles.stepperArrow, !older && { opacity: 0.3 }]}
            >
              <Text style={[styles.arrow, older && { color: colors.primary }]}>›</Text>
            </Pressable>
          </View>
        </View>

        {days.length > 1 ? (
          <>
            <Text style={styles.step}>{upper('Hangi antrenman?')}</Text>
            <ChipStrip label="Antrenman günü" selected={days.findIndex((candidate) => candidate.id === dayId)}>
              {days.map((candidate) => (
                <Chip key={candidate.id} label={candidate.name} on={candidate.id === dayId} onPress={() => router.setParams({ dayId: candidate.id })} />
              ))}
            </ChipStrip>
          </>
        ) : null}
        <Text style={styles.summary}>{dateLabel(date, today)}{day ? ` · ${day.name}` : ''}</Text>

        {finding || logs.isLoading ? <Loading /> : null}
        {training.isError ? <ErrorText>{training.error.message}</ErrorText> : null}
        {logs.isError && !pastLogs ? <ErrorText>{logs.error.message}</ErrorText> : null}
        {!finding && !day ? <Empty title="Bu gün programında bulunamadı" /> : null}
        {day && pastLogs ? <Logger key={`${day.id}|${date}`} day={day} date={date} existing={existing} logs={pastLogs} /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, on && { color: colors.primary }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  )
}

function Logger({ day, date, existing, logs }: { day: PlanDay; date: string; existing?: WorkoutLog; logs: WorkoutLog[] }) {
  const save = useSaveWorkout()
  const [cells, setCells] = useState<Record<string, Cell[]>>(() => seedCells(day, existing))
  const [note, setNote] = useState(existing?.note ?? '')
  const [error, setError] = useState<string | null>(null)
  const items = useMemo(() => exercisesOf(day), [day])

  if (items.length === 0) return <Empty title="Bu güne henüz hareket eklenmedi" />

  const change = (exerciseId: string, index: number, patch: Partial<Cell>) => {
    // A warning about a box goes once the member starts fixing it.
    setError(null)
    setCells((current) => ({ ...current, [exerciseId]: current[exerciseId].map((cell, at) => (at === index ? { ...cell, ...patch } : cell)) }))
  }

  const submit = () => {
    setError(null)
    const result = buildWorkout(day, date, cells, note)
    if ('error' in result) {
      setError(result.error)
      return
    }
    save.mutate(result.input, {
      onSuccess: ({ queued }) => {
        // Offline: the workout waits on the phone; Kayıtlarım says so until it has gone.
        if (queued) inform('İnternet yok', 'Antrenmanın telefonda saklandı; bağlantı gelince kendiliğinden gönderilecek.')
        router.replace('/gecmis/antrenman')
      },
    })
  }

  return (
    <View style={{ gap: space.md }}>
      {existing ? <Text style={styles.warning}>Bu tarihte bu gün için kaydın var; değerler onunla dolu. Kaydedersen güncellenir.</Text> : null}
      {items.map(({ exercise, badge, sets }) => {
        const previous = previousSets(logs, { planExerciseId: exercise.id, name: exercise.exercise.name }, date)
        const row = cells[exercise.id] ?? []
        // The set that counts as this workout's progress record for the exercise, and last time's for comparison.
        const best = bestCell(row)
        const before = previous ? bestSet(previous.sets) : null
        // Today's weight from last time against the coach's rep target (the server's rule, worked out on the phone).
        const exerciseRef = { planExerciseId: exercise.id, name: exercise.exercise.name }
        const load = previous ? suggestLoad(previous, repTargetOf(exercise), sessionsBefore(logs, exerciseRef, date)) : null
        const working = workingSets(exercise, row.length)
        const filled = load?.nextWeightKg != null && row.every((cell, index) => !working[index] || cell.weightKg.trim() !== '')
        return (
          <Card key={exercise.id} style={{ gap: space.md }}>
            <View style={styles.head}>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{badge}</Text>
              </View>
              <Text style={styles.name}>{exercise.exercise.name}</Text>
            </View>
            {previous ? (
              <View style={styles.previous}>
                <Text style={styles.previousText}>
                  <Text style={{ fontWeight: '800', color: colors.textSecondary }}>Geçen sefer · {shortDate(previous.performedOn)}: </Text>
                  {previousText(previous)}
                </Text>
                {previous.sets.some((set) => set.weightKg != null) ? (
                  <Pressable accessibilityRole="button" onPress={() => setCells((current) => ({ ...current, [exercise.id]: copyWeights(current[exercise.id], previous) }))}>
                    <Text style={styles.copy}>Kiloları aktar</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
            {load && load.kind !== 'INSUFFICIENT' ? (
              <View style={styles.suggestion}>
                <View style={styles.suggestionHead}>
                  <Ionicons name={load.kind === 'INCREASE' ? 'trending-up' : 'repeat'} size={18} color={colors.primary} />
                  <Text style={styles.suggestionTitle}>
                    {load.kind === 'INCREASE' ? `Bugün ${kgText(load.nextWeightKg!)} kg dene` : `Bugün ${kgText(load.nextWeightKg!)} kg ile devam`}
                  </Text>
                </View>
                <Text style={styles.suggestionText}>{load.text}</Text>
                {!filled ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Çalışma setlerine ${kgText(load.nextWeightKg!)} kilo yaz`}
                    onPress={() => setCells((current) => ({ ...current, [exercise.id]: fillWeight(current[exercise.id], load.nextWeightKg!, working) }))}
                  >
                    <Text style={styles.copy}>Çalışma setlerine {kgText(load.nextWeightKg!)} kg yaz</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
            <View style={styles.tableHead}>
              <Text style={[styles.colLabel, { width: 74 }]}>{upper('Set')}</Text>
              <Text style={[styles.colLabel, styles.headCell]}>{upper('Kilo (kg)')}</Text>
              <Text style={[styles.colLabel, styles.headCell]}>{upper('Tekrar')}</Text>
            </View>
            {row.map((cell, index) => {
              const target = sets[index]
              return (
                <View key={index} style={styles.setRow}>
                  <View style={{ width: 74 }}>
                    <Text style={[styles.setLabel, best?.index === index && { color: colors.primary }]}>
                      {upper(`${index + 1}. set`)}
                      {best?.index === index ? ' ★' : ''}
                    </Text>
                    {target ? (
                      <Text style={styles.target}>
                        {target.reps.replace(' tekrar', '')}
                        {target.kind !== 'çalışma' ? <Text style={[styles.targetKind, { color: kindColor(target.type) }]}> · {target.kind}</Text> : null}
                      </Text>
                    ) : null}
                  </View>
                  <TextInput
                    value={cell.weightKg}
                    onChangeText={(text) => change(exercise.id, index, { weightKg: text.replace(/[^\d.,]/g, '') })}
                    keyboardType="decimal-pad"
                    placeholder={previous?.sets.find((set) => set.setNumber === index + 1)?.weightKg?.toLocaleString('tr-TR') ?? 'kg'}
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel={`${exercise.exercise.name} ${index + 1}. set kilo`}
                    style={styles.input}
                    maxLength={6}
                  />
                  <TextInput
                    value={cell.reps}
                    onChangeText={(text) => change(exercise.id, index, { reps: text.replace(/\D/g, '') })}
                    keyboardType="number-pad"
                    placeholder={target ? target.reps.replace(' tekrar', '') : 'tekrar'}
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel={`${exercise.exercise.name} ${index + 1}. set tekrar`}
                    style={styles.input}
                    maxLength={4}
                  />
                </View>
              )
            })}
            {best ? (
              <View style={styles.record}>
                <Text style={styles.recordText}>
                  <Text style={{ fontWeight: '800', color: colors.primary }}>★ Gelişim kaydı: </Text>
                  {best.index + 1}. set · {bestSetText(best)}
                </Text>
                {before ? (
                  <Text style={styles.recordHint}>
                    {best.estimateKg > before.estimateKg
                      ? `Geçen seferden ${kgText(Math.round((best.estimateKg - before.estimateKg) * 10) / 10)} kg daha güçlü.`
                      : `Geçen sefer 1RM ≈ ${kgText(before.estimateKg)} kg.`}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </Card>
        )
      })}
      <View style={{ gap: space.xs }}>
        <Text style={styles.colLabel}>{upper('Not (isteğe bağlı)')}</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          multiline
          maxLength={2000}
          placeholder="Nasıl geçti? Koçun görür."
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Antrenman notu"
          style={[styles.input, { flex: 0, flexBasis: 'auto', minHeight: 80, textAlignVertical: 'top', paddingTop: 12 }]}
        />
      </View>
      {error ? <ErrorText>{error}</ErrorText> : null}
      {save.isError ? <ErrorText>{save.error.message}</ErrorText> : null}
      <Button label={existing ? 'Kaydı güncelle' : 'Antrenmanı kaydet'} onPress={submit} busy={save.isPending} />
    </View>
  )
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md, paddingBottom: 120 },
  step: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: -space.xs },
  chip: { borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 40, justifyContent: 'center', maxWidth: '100%' },
  chipOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  chipText: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.pill, minHeight: 40, paddingHorizontal: 2 },
  stepperArrow: { width: 32, height: 40, alignItems: 'center', justifyContent: 'center' },
  summary: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  arrow: { color: colors.textSecondary, fontSize: 24, fontWeight: '300', lineHeight: 26 },
  warning: { color: '#f6b63c', fontSize: 13, lineHeight: 19 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  badge: { minWidth: 34, height: 28, borderRadius: 8, backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { color: colors.textPrimary, fontSize: 12, fontWeight: '900' },
  name: { flex: 1, color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  previous: { backgroundColor: colors.surfaceElevated, borderRadius: radius.md, padding: space.md, gap: space.sm },
  previousText: { color: colors.textPrimary, fontSize: 13, lineHeight: 19 },
  copy: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  suggestion: { borderWidth: 1, borderColor: 'rgba(255, 107, 44, 0.35)', backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: space.md, gap: space.xs },
  suggestionHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  suggestionTitle: { flex: 1, flexBasis: 0, minWidth: 0, color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  suggestionText: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  tableHead: { flexDirection: 'row', gap: space.sm, marginBottom: -space.xs },
  headCell: { flex: 1, flexBasis: 0, minWidth: 0 },
  colLabel: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  record: { borderLeftWidth: 3, borderLeftColor: colors.primary, paddingLeft: space.md, gap: 2 },
  recordText: { color: colors.textPrimary, fontSize: 13, lineHeight: 19 },
  recordHint: { color: colors.textMuted, fontSize: 12 },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  setLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  target: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  targetKind: { fontWeight: '800' },
  input: {
    // flexBasis 0 and minWidth 0: the kg and reps boxes share the row equally instead of the first one taking it.
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceElevated,
    color: colors.textPrimary,
    paddingHorizontal: space.md,
    fontSize: 17,
    fontWeight: '700',
  },
})

/** The kind's word under the set number; the deep shade is a fill colour, so as text it uses the brand's deep orange. */
function kindColor(type: SetType): string {
  const tone = setToneOf(type)
  return tone === 'hard' ? colors.primaryDeep : SET_TONE_COLORS[tone].fg
}
