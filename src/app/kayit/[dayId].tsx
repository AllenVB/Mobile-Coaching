import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react'
import { AppState, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Icon, type IconName } from '@/components/icons'
import { ExerciseMedia } from '@/components/ExerciseMedia'
import { Text, TextInput } from '@/components/Text'
import { RestTimer, type RestRequest } from '@/components/RestTimer'
import { Button, Empty, ErrorText, Loading } from '@/components/ui'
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
import { SET_TONE_COLORS, setToneOf } from '@/lib/setTone'
import { DISPLAY } from '@/lib/fonts'
import { colors, radius, space } from '@/lib/theme'
import { firstOpenStep, restDue, stepSets, workoutSteps } from '@/lib/workoutSteps'
import { buildWorkout, copyWeights, dateLabel, kgText, previousSets, previousText, seedCells, shiftDay, shortDate, todayIso, type Cell } from '@/lib/workout'
import { draftStillWanted, fitDraft, isBlank, readDraft, removeDraft, signatureOf, writeDraft } from '@/lib/workoutDraft'
import { keepResult, workoutResult, type WorkoutClock } from '@/lib/workoutResult'
import type { PlanDay, SetType, WorkoutLog } from '@/types/training'

/**
 * Logging a training day, one exercise at a time (a superset's exercises together): its picture, last time's best, today's
 * weight, and a row per set. Each set's ✓ fills its empty boxes with what they show greyed and starts the rest timer at
 * the bottom, next to the button for the next exercise. The bars at the top jump to any exercise; "Bitir" opens the last
 * page: the list, the note and the button that closes the workout. The line above is the day being logged; a tap opens
 * the choice of another date or workout. Every change is kept on the phone, and leaving the screen or the app sends it
 * to the server (a re-send replaces the day's log), so nothing is lost without pressing a button. A date that already
 * has a log for this day opens filled in.
 */
export default function LogWorkout() {
  const { dayId, tarih } = useLocalSearchParams<{ dayId: string; tarih?: string }>()
  const insets = useSafeAreaInsets()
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
  const [choosing, setChoosing] = useState(false)
  // Which exercise is on the screen; one past the last is the closing page.
  const [step, setStep] = useState(0)
  const count = day ? workoutSteps(exercisesOf(day)).length : 0
  const ready = Boolean(day && pastLogs && count > 0)
  const closing = step >= count
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  const goTo = useCallback((next: number) => {
    Keyboard.dismiss()
    setStep(next)
    scroll.current?.scrollTo({ y: 0, animated: false })
  }, [])

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.canvas }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen
        options={{
          title: !ready ? 'Antrenman kaydı' : closing ? 'Bitir' : `${step + 1} / ${count}`,
          headerRight: () =>
            ready && !closing ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Antrenmanı bitirme sayfası" onPress={() => goTo(count)} hitSlop={12} style={styles.headerButton}>
                <Text style={styles.headerButtonText}>Bitir</Text>
              </Pressable>
            ) : null,
        }}
      />
      <ScrollView ref={scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable accessibilityRole="button" accessibilityLabel="Tarihi ya da antrenmanı değiştir" accessibilityState={{ expanded: choosing }} onPress={() => setChoosing(!choosing)} hitSlop={8} style={styles.when}>
          <Text style={styles.whenText} numberOfLines={1}>
            {dateLabel(date, today)}
            {day ? ` · ${day.name}` : ''}
          </Text>
          <Icon name={choosing ? 'chevronUp' : 'chevronDown'} size={16} color={colors.textSecondary} />
        </Pressable>
        {choosing ? (
          <View style={styles.choice}>
            <Text style={styles.colLabel}>Hangi gün yaptın?</Text>
            <View style={styles.chips}>
              <Chip label="Bugün" on={date === today} onPress={() => setDate(today)} />
              <Chip label="Dün" on={date === yesterday} onPress={() => setDate(yesterday)} />
              <View style={[styles.stepper, older && styles.chipOn]}>
                <Pressable accessibilityRole="button" accessibilityLabel="Önceki gün" hitSlop={6} onPress={() => setDate(shiftDay(date, -1))} style={styles.stepperArrow}>
                  <Text style={[styles.arrow, older && { color: colors.canvas }]}>‹</Text>
                </Pressable>
                <Text style={[styles.chipText, older && { color: colors.canvas }]}>{older ? shortDate(date) : 'Daha önce'}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Sonraki gün"
                  accessibilityState={{ disabled: !older }}
                  disabled={!older}
                  hitSlop={6}
                  onPress={() => setDate(shiftDay(date, 1))}
                  style={[styles.stepperArrow, !older && { opacity: 0.3 }]}
                >
                  <Text style={[styles.arrow, older && { color: colors.canvas }]}>›</Text>
                </Pressable>
              </View>
            </View>
            {days.length > 1 ? (
              <>
                <Text style={styles.colLabel}>Hangi antrenman?</Text>
                <ChipStrip label="Antrenman günü" selected={days.findIndex((candidate) => candidate.id === dayId)}>
                  {days.map((candidate) => (
                    <Chip key={candidate.id} label={candidate.name} on={candidate.id === dayId} onPress={() => router.setParams({ dayId: candidate.id })} />
                  ))}
                </ChipStrip>
              </>
            ) : null}
          </View>
        ) : null}

        {finding || logs.isLoading ? <Loading /> : null}
        {training.isError ? <ErrorText>{training.error.message}</ErrorText> : null}
        {logs.isError && !pastLogs ? <ErrorText>{logs.error.message}</ErrorText> : null}
        {!finding && !day ? <Empty title="Bu gün programında bulunamadı" /> : null}
        {day && pastLogs ? (
          <Logger
            key={`${day.id}|${date}`}
            day={day}
            plannedDays={days.length}
            date={date}
            existing={existing}
            logs={pastLogs}
            step={step}
            onStep={goTo}
            onRest={(seconds) => setRest({ id: Date.now(), seconds })}
          />
        ) : null}
      </ScrollView>
      {ready ? (
        <View style={[styles.restBar, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
          {/* Stays in place from page to page, so a running rest goes on. */}
          <RestTimer
            request={rest}
            beside={
              closing ? <Button label="Hareketlere dön" variant="secondary" onPress={() => goTo(count - 1)} /> : <Button label={step === count - 1 ? 'Bitir' : 'Sonraki hareket'} onPress={() => goTo(step + 1)} />
            }
          />
        </View>
      ) : null}
    </KeyboardAvoidingView>
  )
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, on && { color: colors.canvas }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  )
}

type SaveState = { kind: 'idle' } | { kind: 'sent'; at: number } | { kind: 'queued' } | { kind: 'failed' }

function Logger({ day, plannedDays, date, existing, logs, step, onStep, onRest }: {
  day: PlanDay
  plannedDays: number
  date: string
  existing?: WorkoutLog
  logs: WorkoutLog[]
  step: number
  onStep: (step: number) => void
  onRest: (seconds: number | null) => void
}) {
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
  const steps = useMemo(() => workoutSteps(exercisesOf(day)), [day])


  // The latest values for what runs on leaving (focus lost, app sent to the background, screen closed).
  const latest = useRef({ cells, note })
  latest.current = { cells, note }

  // Another date or workout starts from its own first unfinished exercise.
  const open = useRef((written: Record<string, Cell[]>) => onStep(firstOpenStep(steps, written)))
  useEffect(() => open.current(latest.current.cells), [])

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
        const written = fitDraft(day, draft.cells)
        setCells(written)
        open.current(written)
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

  if (steps.length === 0) return <Empty title="Bu güne henüz hareket eklenmedi" />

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

  const stepBars = (
    <View style={styles.bars}>
      {steps.map((each, index) => {
        const { done, total } = stepSets(each, cells)
        const names = each.map(({ exercise }) => exercise.exercise.name).join(' + ')
        return (
          <Pressable key={index} accessibilityRole="button" accessibilityState={{ selected: index === step }} accessibilityLabel={`${index + 1}. hareket: ${names}, ${done}/${total} set`} onPress={() => onStep(index)} style={styles.barHit}>
            <View style={[styles.track, index === step && styles.trackOn]}>
              <View style={[styles.fill, { width: `${total > 0 ? (done / total) * 100 : 0}%` }]} />
            </View>
          </Pressable>
        )
      })}
    </View>
  )

  if (step >= steps.length) {
    const progress = workoutProgress(day, cells, logs, date)
    const facts = [progress.volumeKg > 0 ? `${kgText(progress.volumeKg)} kg hacim` : '', volumeChangeText(progress)].filter(Boolean)
    return (
      <View style={{ gap: space.xl }}>
        <View style={{ gap: space.xs }}>
          <Text accessibilityRole="header" style={styles.name}>
            {progress.doneSets} / {progress.totalSets} set tamam
          </Text>
          {facts.length > 0 ? <Text style={styles.grey}>{facts.join(' · ')}</Text> : null}
          {progress.records > 0 ? <Text style={styles.recordText}>★ {progress.records} harekette gelişim kaydı</Text> : null}
        </View>
        <View>
          {steps.map((each, index) => {
            const { done, total } = stepSets(each, cells)
            return (
              <Pressable key={index} accessibilityRole="button" onPress={() => onStep(index)} style={({ pressed }) => [styles.listRow, index > 0 && styles.listLine, pressed && { opacity: 0.7 }]}>
                <Text style={styles.listName}>{each.map(({ exercise }) => exercise.exercise.name).join(' + ')}</Text>
                <Text style={[styles.count, done === total && { color: colors.primary }]}>{done === total ? '✓ ' : ''}{done}/{total}</Text>
              </Pressable>
            )
          })}
        </View>
        <TextInput
          value={note}
          onChangeText={setNote}
          multiline
          maxLength={2000}
          placeholder="Nasıl geçti? Koçun görür. (isteğe bağlı)"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Antrenman notu"
          style={styles.note}
        />
        <View style={{ gap: space.md }}>
          {error ? <ErrorText>{error}</ErrorText> : null}
          {save.isError && saveState.kind !== 'failed' ? <ErrorText>{save.error.message}</ErrorText> : null}
          <Button label="Antrenmanı bitir" onPress={finish} busy={save.isPending && finishing.current} />
          <Text style={[styles.grey, { textAlign: 'center' }]}>{saveText(saveState)}</Text>
        </View>
      </View>
    )
  }

  return (
    <View style={{ gap: space.lg }}>
      {stepBars}
      {saveState.kind === 'queued' || saveState.kind === 'failed' ? <Text style={styles.warning}>{saveText(saveState)}</Text> : null}
      {existing && sent.current === null && saveState.kind === 'idle' ? <Text style={styles.warning}>Bu antrenmanın kaydı var. Değiştirdiklerin kendiliğinden kaydedilir.</Text> : null}
      {steps[step].map(({ exercise, badge, inSuperset, sets }) => {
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
        const sameTarget = commonTarget(sets)
        const types = sets.map((set) => set.type)
        const suggestedKg = load && load.kind !== 'INSUFFICIENT' ? load.nextWeightKg : null
        return (
          <View key={exercise.id} style={{ gap: space.md }}>
            <ExerciseMedia exercise={exercise.exercise} compact />
            <View style={{ gap: space.xs }}>
              <Text accessibilityRole="header" style={styles.name}>
                {inSuperset ? <Text style={[styles.name, { color: colors.primary }]}>{badge} </Text> : null}
                {exercise.exercise.name}
              </Text>
              {previous ? <Text style={styles.grey}>Geçen sefer {before ? bestSetText(before).split(' · ')[0] : previousText(previous)}</Text> : null}
            </View>
            <SystemNote system={exercise.system} />
            {previous ? (
              <LastTime
                title={load && load.kind !== 'INSUFFICIENT' ? (load.kind === 'INCREASE' ? `Bugün ${kgText(load.nextWeightKg!)} kg dene` : `Bugün ${kgText(load.nextWeightKg!)} kg ile devam`) : 'Geçen seferin setleri'}
                icon={load?.kind === 'INCREASE' ? 'trendingUp' : 'repeat'}
              >
                {load && load.kind !== 'INSUFFICIENT' ? <Text style={styles.grey}>{load.text}</Text> : null}
                <Text style={styles.grey}>
                  {shortDate(previous.performedOn)}: {previousText(previous)}
                </Text>
                <View style={styles.actions}>
                  {load && load.kind !== 'INSUFFICIENT' && !filled ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Çalışma setlerine ${kgText(load.nextWeightKg!)} kilo yaz`}
                      hitSlop={8}
                      onPress={() => setCells((current) => ({ ...current, [exercise.id]: fillWeight(current[exercise.id], load.nextWeightKg!, working) }))}
                    >
                      <Text style={styles.copy}>{kgText(load.nextWeightKg!)} kg yaz</Text>
                    </Pressable>
                  ) : null}
                  {previous.sets.some((set) => set.weightKg != null) ? (
                    <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setCells((current) => ({ ...current, [exercise.id]: copyWeights(current[exercise.id], previous) }))}>
                      <Text style={styles.copy}>Geçen seferin kilolarını yaz</Text>
                    </Pressable>
                  ) : null}
                </View>
              </LastTime>
            ) : null}
            <View style={styles.tableHead}>
              <Text style={[styles.colLabel, styles.setCol]}>Set</Text>
              <Text style={[styles.colLabel, styles.headCell]}>Kilo</Text>
              <Text style={[styles.colLabel, styles.headCell]}>{sameTarget ? `Tekrar (${sameTarget})` : 'Tekrar'}</Text>
              <View style={{ width: 54 }} />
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
                const rest = restDue(steps, step, exercise.id, index, { ...cells, [exercise.id]: completeSet(row, index, fill) })
                if (rest) onRest(rest.seconds)
              }
              return (
                <View key={index} style={styles.setRow}>
                  <View style={styles.setCol}>
                    <Text style={[styles.setLabel, best?.index === index && { color: colors.primary }]}>{best?.index === index ? `${index + 1} ★` : index + 1}</Text>
                    {targetReps && !sameTarget ? (
                      <Text style={styles.target} numberOfLines={1}>
                        {targetReps}
                      </Text>
                    ) : null}
                    {target && target.kind !== 'çalışma' ? (
                      <Text style={[styles.targetKind, { color: kindColor(target.type) }]} numberOfLines={1}>
                        {target.kind}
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
              <Text style={styles.recordText}>
                ★ {bestSetText(best)}
                {before && best.estimateKg > before.estimateKg ? <Text style={styles.grey}> · geçen seferden {kgText(Math.round((best.estimateKg - before.estimateKg) * 10) / 10)} kg güçlü</Text> : null}
              </Text>
            ) : null}
          </View>
        )
      })}
    </View>
  )
}

/** Today's weight in one line; a tap opens why, last time's sets, and the buttons that write the weights. */
function LastTime({ title, icon, children }: { title: string; icon: IconName; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <View style={styles.last}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} hitSlop={6} style={styles.lastHead}>
        <Icon name={icon} size={18} color={colors.primary} />
        <Text style={styles.lastTitle}>{title}</Text>
        <Icon name={open ? 'chevronUp' : 'chevronDown'} size={16} color={colors.primary} />
      </Pressable>
      {open ? children : null}
    </View>
  )
}

/** The rep target when every set has the same one; null when they differ (each set then shows its own). */
function commonTarget(sets: readonly { reps: string }[]): string | null {
  const targets = new Set(sets.map((set) => set.reps.replace(' tekrar', '')))
  return targets.size === 1 ? [...targets][0] : null
}

/** Where what is written stands. */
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
  headerButton: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.sm, marginRight: Platform.OS === 'web' ? space.sm : 0 },
  headerButtonText: { color: colors.primary, fontSize: 17, fontWeight: '800' },
  when: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, maxWidth: '100%' },
  whenText: { flexShrink: 1, color: colors.textSecondary, fontSize: 15, fontWeight: '700' },
  choice: { gap: space.md, backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg },
  restBar: { paddingHorizontal: space.lg, paddingTop: space.md, backgroundColor: colors.canvas, borderTopWidth: 1, borderTopColor: colors.border },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: -space.xs },
  chip: { borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceHigh, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 40, justifyContent: 'center', maxWidth: '100%' },
  chipOn: { borderColor: colors.textPrimary, backgroundColor: colors.textPrimary },
  chipText: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceHigh, borderRadius: radius.pill, minHeight: 40, paddingHorizontal: 2 },
  stepperArrow: { width: 32, height: 40, alignItems: 'center', justifyContent: 'center' },
  arrow: { color: colors.textSecondary, fontSize: 24, fontWeight: '300', lineHeight: 26 },
  warning: { color: colors.warning, fontSize: 15, lineHeight: 20 },
  bars: { flexDirection: 'row', gap: 6, marginVertical: -space.sm },
  barHit: { flex: 1, flexBasis: 0, minWidth: 0, height: 36, justifyContent: 'center' },
  track: { height: 4, borderRadius: radius.pill, backgroundColor: colors.surfaceHigh, overflow: 'hidden' },
  trackOn: { height: 8, backgroundColor: colors.textMuted },
  fill: { height: '100%', backgroundColor: colors.action },
  name: { color: colors.textPrimary, fontFamily: DISPLAY, fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -0.5 },
  grey: { color: colors.textSecondary, fontSize: 15, lineHeight: 20 },
  copy: { color: colors.primary, fontSize: 15, fontWeight: '800' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, paddingVertical: space.xs },
  last: { gap: space.sm, backgroundColor: colors.primarySoft, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.md },
  lastHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  lastTitle: { flex: 1, flexBasis: 0, minWidth: 0, color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  tableHead: { flexDirection: 'row', gap: space.sm, marginBottom: -space.xs },
  headCell: { flex: 1, flexBasis: 0, minWidth: 0, textAlign: 'center' },
  colLabel: { color: colors.textMuted, fontSize: 15, fontWeight: '700' },
  recordText: { color: colors.primary, fontSize: 15, lineHeight: 20, fontWeight: '800' },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  setCol: { width: 56 },
  tick: { width: 54, height: 54, borderRadius: radius.md, backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center' },
  tickDone: { backgroundColor: colors.textPrimary },
  count: { color: colors.textMuted, fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 54 },
  listLine: { borderTopWidth: 1, borderTopColor: colors.border },
  listName: { flex: 1, flexBasis: 0, minWidth: 0, color: colors.textPrimary, fontSize: 17, fontWeight: '700' },
  setLabel: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  target: { color: colors.textMuted, fontSize: 13 },
  targetKind: { fontSize: 13, fontWeight: '700' },
  note: { minHeight: 88, borderRadius: radius.md, backgroundColor: colors.surfaceElevated, color: colors.textPrimary, fontSize: 17, padding: space.lg, textAlignVertical: 'top' },
  input: {
    // flexBasis 0 and minWidth 0: the kg and reps boxes share the row equally instead of the first one taking it.
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    height: 54,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceElevated,
    color: colors.textPrimary,
    paddingHorizontal: space.sm,
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
})

/** The kind's word under the set number; the deep shade is a fill colour, so as text it uses the brand's deep orange. */
function kindColor(type: SetType): string {
  const tone = setToneOf(type)
  return tone === 'hard' ? colors.primaryDeep : SET_TONE_COLORS[tone].fg
}
