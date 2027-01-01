import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AppState, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { Icon } from '@/components/icons'
import { ExerciseMedia } from '@/components/ExerciseMedia'
import { Text, TextInput } from '@/components/Text'
import { RestTimer, type RestRequest } from '@/components/RestTimer'
import { Button, Card, Empty, ErrorText, Loading } from '@/components/ui'
import { ChipStrip } from '@/components/form'
import { useAuth } from '@/lib/auth'
import { inform } from '@/lib/confirm'
import { fillWeight, repTargetOf, sessionsBefore, suggestLoad, workingSets } from '@/lib/loadSuggestion'
import { isNetworkError } from '@/lib/offline'
import { bestCell, bestSet, bestSetText } from '@/lib/oneRepMax'
import { useOwnPlans } from '@/lib/ownPlanQueries'
import { SystemNote } from '@/components/SystemNote'
import { exercisesOf } from '@/lib/plan'
import { tapLight, tapSuccess } from '@/lib/haptics'
import { phoneStore } from '@/lib/phoneStore'
import { useSaveWorkout, useTrainingPlan, useTrainingStats, useWorkoutLogs } from '@/lib/queries'
import { completeSet, isSetDone, setFill, volumeChangeText, workoutProgress } from '@/lib/setEntry'
import { upper } from '@/lib/text'
import { SET_TONE_COLORS, setToneOf } from '@/lib/setTone'
import { colors, radius, space } from '@/lib/theme'
import { buildWorkout, copyWeights, dateLabel, kgText, previousSets, previousText, seedCells, shiftDay, shortDate, todayIso, type Cell } from '@/lib/workout'
import { draftStillWanted, fitDraft, isBlank, readDraft, removeDraft, signatureOf, writeDraft } from '@/lib/workoutDraft'
import { keepResult, workoutResult, type WorkoutClock } from '@/lib/workoutResult'
import type { PlanDay, SetType, WorkoutLog } from '@/types/training'

/**
 * Logging a training day: pick the date (today, or an earlier day), write kg and reps per set. Each set's ✓ fills its
 * empty boxes with what they show greyed and starts the rest timer at the bottom. Every change is kept on the phone,
 * and leaving the screen or the app sends it to the server (a re-send replaces the day's log), so nothing is lost
 * without pressing a button. A date that already has a log for this day opens filled in.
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
  const [rest, setRest] = useState<RestRequest | null>(null)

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
        {day && pastLogs ? <Logger key={`${day.id}|${date}`} day={day} plannedDays={days.length} date={date} existing={existing} logs={pastLogs} onRest={(seconds) => setRest({ id: Date.now(), seconds })} /> : null}
      </ScrollView>
      {day ? (
        <View style={styles.restBar}>
          <RestTimer request={rest} />
        </View>
      ) : null}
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

type SaveState = { kind: 'idle' } | { kind: 'sent'; at: number } | { kind: 'queued' } | { kind: 'failed' }

function Logger({ day, plannedDays, date, existing, logs, onRest }: { day: PlanDay; plannedDays: number; date: string; existing?: WorkoutLog; logs: WorkoutLog[]; onRest: (seconds: number | null) => void }) {
  const save = useSaveWorkout()
  // Already asked for on this screen, the records of earlier programmes are there by the time it is finished.
  const stats = useTrainingStats()
  const { session } = useAuth()
  const memberId = session?.role === 'member' ? session.member.id : null
  const [cells, setCells] = useState<Record<string, Cell[]>>(() => seedCells(day, existing))
  const [note, setNote] = useState(existing?.note ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saveState, setSaveState] = useState<SaveState>({ kind: 'idle' })
  // Until the phone's draft has been read, nothing is written over it.
  const [restored, setRestored] = useState(false)
  const items = useMemo(() => exercisesOf(day), [day])

  // The latest values for what runs on leaving (focus lost, app sent to the background, screen closed).
  const latest = useRef({ cells, note })
  latest.current = { cells, note }
  const sent = useRef<string | null>(null)
  const finishing = useRef(false)
  // First and last set of a workout done now, for its length; a past day's has none.
  const clock = useRef<WorkoutClock | null>(null)
  // What is on its way to the server: leaving fires more than one event, and one send is enough.
  const sending = useRef<string | null>(null)

  // A draft left on the phone (the app closed mid-workout) opens where it was left.
  useEffect(() => {
    if (!memberId) {
      setRestored(true)
      return
    }
    let live = true
    void readDraft(phoneStore, memberId, day.id, date)
      .then((draft) => {
        if (!live || !draft || !draftStillWanted(draft, existing !== undefined)) return
        setCells(fitDraft(day, draft.cells))
        setNote(draft.note)
        sent.current = draft.sentSignature
        clock.current = draft.clock ?? null
        if (draft.sentSignature !== null) setSaveState({ kind: 'sent', at: draft.savedAt })
      })
      .catch(() => undefined)
      .finally(() => live && setRestored(true))
    return () => {
      live = false
    }
    // Read once per day and date; the log list refetching after a save must not reload it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memberId, day.id, date])

  // Every change is kept on the phone a moment after the last keystroke.
  useEffect(() => {
    if (!restored || !memberId || finishing.current) return
    const timer = setTimeout(() => {
      if (finishing.current) return
      if (isBlank(cells, note) && sent.current === null) {
        void removeDraft(phoneStore, memberId, day.id, date).catch(() => undefined)
        return
      }
      void writeDraft(phoneStore, memberId, day.id, date, { cells, note, savedAt: Date.now(), sentSignature: sent.current, clock: clock.current }).catch(() => undefined)
    }, 400)
    return () => clearTimeout(timer)
  }, [cells, note, restored, memberId, day.id, date])

  /** Sends what is written when it changed since the last send; quietly, the member is on their way elsewhere. */
  const sendQuietly = useRef(() => {})
  sendQuietly.current = () => {
    if (!restored || finishing.current) return
    const result = buildWorkout(day, date, latest.current.cells, latest.current.note)
    if ('error' in result) return
    const signature = signatureOf(result.input)
    if (signature === sent.current || signature === sending.current) return
    sending.current = signature
    save
      .mutateAsync(result.input)
      .then(({ queued }) => {
        // Offline it waits in the queue, which sends it later; the draft stays "not sent" until then.
        if (queued) {
          setSaveState({ kind: 'queued' })
          return
        }
        sent.current = signature
        setSaveState({ kind: 'sent', at: Date.now() })
        if (memberId) {
          void writeDraft(phoneStore, memberId, day.id, date, { ...latest.current, savedAt: Date.now(), sentSignature: signature, clock: clock.current }).catch(() => undefined)
        }
      })
      .catch(() => setSaveState({ kind: 'failed' }))
      .finally(() => {
        if (sending.current === signature) sending.current = null
      })
  }

  // Leaving the screen (another tab, back) or the app going to the background saves without a button.
  useFocusEffect(
    useCallback(() => {
      return () => sendQuietly.current()
    }, []),
  )
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') sendQuietly.current()
    })
    return () => {
      subscription.remove()
      // Another date or day picked: what was written for this one goes too.
      sendQuietly.current()
    }
  }, [])

  if (items.length === 0) return <Empty title="Bu güne henüz hareket eklenmedi" />

  const setWritten = () => {
    if (date !== todayIso()) return
    const now = Date.now()
    clock.current = { startedAt: clock.current?.startedAt ?? now, lastSetAt: now }
  }

  const change = (exerciseId: string, index: number, patch: Partial<Cell>) => {
    if (patch.reps && !isSetDone(cells[exerciseId][index])) setWritten()
    // A warning about a box goes once the member starts fixing it.
    setError(null)
    setCells((current) => ({ ...current, [exerciseId]: current[exerciseId].map((cell, at) => (at === index ? { ...cell, ...patch } : cell)) }))
  }

  const finish = () => {
    setError(null)
    const result = buildWorkout(day, date, cells, note)
    if ('error' in result) {
      setError(result.error)
      return
    }
    finishing.current = true
    save.mutate(result.input, {
      onSuccess: ({ queued }) => {
        tapSuccess()
        if (memberId) void removeDraft(phoneStore, memberId, day.id, date).catch(() => undefined)
        // Offline too: the workout waits on the phone, and the summary says so.
        keepResult(workoutResult({ day, date, cells, logs, stats: stats.data, clock: clock.current, plannedDays, today: todayIso(), queued }))
        router.replace('/antrenman-ozeti')
      },
      onError: () => {
        finishing.current = false
      },
    })
  }

  const progress = workoutProgress(day, cells, logs, date)
  const volumeChange = volumeChangeText(progress)

  return (
    <View style={{ gap: space.md }}>
      <View style={styles.progressCard}>
        <View style={styles.progressHead}>
          <Text style={styles.progressTitle}>
            {progress.doneSets}/{progress.totalSets} set
          </Text>
          {progress.volumeKg > 0 ? <Text style={styles.progressVolume}>{kgText(progress.volumeKg)} kg hacim</Text> : null}
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${progress.totalSets > 0 ? (progress.doneSets / progress.totalSets) * 100 : 0}%` }]} />
        </View>
        {volumeChange || progress.records > 0 ? (
          <Text style={styles.progressText}>
            {volumeChange}
            {volumeChange && progress.records > 0 ? ' · ' : ''}
            {progress.records > 0 ? <Text style={{ color: colors.primary, fontWeight: '800' }}>★ {progress.records} harekette gelişim kaydı</Text> : null}
          </Text>
        ) : null}
        <Text style={styles.saveText}>{saveText(saveState)}</Text>
      </View>
      {existing && sent.current === null && saveState.kind === 'idle' ? (
        <Text style={styles.warning}>Bu tarihte bu gün için kaydın var; değerler onunla dolu. Değiştirdiklerin kendiliğinden kaydedilir.</Text>
      ) : null}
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
        const types = sets.map((set) => set.type)
        const suggestedKg = load && load.kind !== 'INSUFFICIENT' ? load.nextWeightKg : null
        return (
          <Card key={exercise.id} style={{ gap: space.md }}>
            <View style={styles.head}>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{badge}</Text>
              </View>
              <Text style={styles.name}>{exercise.exercise.name}</Text>
              <Text style={styles.count}>
                {row.filter(isSetDone).length}/{row.length}
              </Text>
            </View>
            <SystemNote system={exercise.system} />
            <ExerciseMedia exercise={exercise.exercise} compact />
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
                  <Icon name={load.kind === 'INCREASE' ? 'trendingUp' : 'repeat'} size={18} color={colors.primary} />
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
              <View style={{ width: 44 }} />
            </View>
            {row.map((cell, index) => {
              const target = sets[index]
              const targetReps = target ? target.reps.replace(' tekrar', '') : null
              const fill = setFill({ row, index, types, target: targetReps, previous, suggestedKg })
              const done = isSetDone(cell)
              const tick = () => {
                if (done) {
                  // Untick: the reps go, the weight stays for the next try.
                  change(exercise.id, index, { reps: '' })
                  return
                }
                if (fill.reps === '') {
                  inform('Tekrar sayısını yaz', 'Bu set için önceden bir tekrar bilgisi yok; kaç tekrar yaptığını kutuya yaz.')
                  return
                }
                setError(null)
                setWritten()
                // The set that first beats last time's best is felt in the hand; every other one is a light tap.
                const now = bestCell(completeSet(row, index, fill))
                const beats = (cell: typeof now) => cell !== null && before !== null && cell.estimateKg > before.estimateKg
                if (beats(now) && !beats(best)) tapSuccess()
                else tapLight()
                setCells((current) => ({ ...current, [exercise.id]: completeSet(current[exercise.id], index, fill) }))
                const last = exercise === items[items.length - 1].exercise && index === row.length - 1
                if (!last) onRest(exercise.restSeconds ?? null)
              }
              return (
                <View key={index} style={[styles.setRow, done && styles.setRowDone]}>
                  <View style={{ width: 74 }}>
                    <Text style={[styles.setLabel, best?.index === index && { color: colors.primary }]}>
                      {upper(`${index + 1}. set`)}
                      {best?.index === index ? ' ★' : ''}
                    </Text>
                    {target ? (
                      <Text style={styles.target}>
                        {targetReps}
                        {target.kind !== 'çalışma' ? <Text style={[styles.targetKind, { color: kindColor(target.type) }]}> · {target.kind}</Text> : null}
                      </Text>
                    ) : null}
                  </View>
                  <TextInput
                    value={cell.weightKg}
                    onChangeText={(text) => change(exercise.id, index, { weightKg: text.replace(/[^\d.,]/g, '') })}
                    keyboardType="decimal-pad"
                    placeholder={fill.weightKg || 'kg'}
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel={`${exercise.exercise.name} ${index + 1}. set kilo`}
                    style={styles.input}
                    maxLength={6}
                    selectTextOnFocus
                  />
                  <TextInput
                    value={cell.reps}
                    onChangeText={(text) => change(exercise.id, index, { reps: text.replace(/\D/g, '') })}
                    keyboardType="number-pad"
                    placeholder={fill.reps || 'tekrar'}
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel={`${exercise.exercise.name} ${index + 1}. set tekrar`}
                    style={styles.input}
                    maxLength={4}
                    selectTextOnFocus
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={done ? `${exercise.exercise.name} ${index + 1}. set yapıldı, geri al` : `${exercise.exercise.name} ${index + 1}. set yapıldı olarak işaretle`}
                    accessibilityState={{ checked: done }}
                    onPress={tick}
                    hitSlop={4}
                    style={({ pressed }) => [styles.tick, done && styles.tickDone, pressed && { opacity: 0.8 }]}
                  >
                    <Icon name="check" size={22} color={done ? colors.canvas : colors.textMuted} />
                  </Pressable>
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
      {save.isError && saveState.kind !== 'failed' ? <ErrorText>{save.error.message}</ErrorText> : null}
      <Button label="Antrenmanı bitir" onPress={finish} busy={save.isPending && finishing.current} />
      <Text style={styles.finishHint}>Bitirmesen de yazdıkların kaybolmaz: telefonda saklanır, ekrandan çıkınca kendiliğinden kaydedilir.</Text>
    </View>
  )
}

/** The line under the progress bar: where what is written stands. */
function saveText(state: SaveState): string {
  switch (state.kind) {
    case 'sent':
      return `✓ Kaydedildi · ${new Date(state.at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`
    case 'queued':
      return 'İnternet yok: telefonda bekliyor, bağlantı gelince gönderilecek'
    case 'failed':
      return 'Sunucuya kaydedilemedi; yazdıkların telefonda duruyor'
    default:
      return 'Yazdıkların telefonda saklanıyor; ekrandan çıkınca kendiliğinden kaydedilir'
  }
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md, paddingBottom: 40 },
  restBar: { paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.md, backgroundColor: colors.canvas, borderTopWidth: 1, borderTopColor: colors.border },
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
  setRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.md, marginHorizontal: -6, paddingHorizontal: 6, paddingVertical: 2 },
  setRowDone: { backgroundColor: 'rgba(255, 107, 44, 0.07)' },
  tick: { width: 44, height: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  tickDone: { backgroundColor: colors.primary, borderColor: colors.primary },
  count: { color: colors.textMuted, fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  progressCard: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space.md, gap: space.sm },
  progressHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm },
  progressTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  progressVolume: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  progressText: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  track: { height: 6, borderRadius: radius.pill, backgroundColor: colors.surfaceHigh, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.primary },
  saveText: { color: colors.textMuted, fontSize: 12 },
  finishHint: { color: colors.textMuted, fontSize: 12, textAlign: 'center', lineHeight: 17 },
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
