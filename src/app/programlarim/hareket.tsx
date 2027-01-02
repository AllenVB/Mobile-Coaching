import { Stack, router, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { ChipStrip } from '@/components/form'
import { Body, Button, Card, ErrorText, Field, Loading } from '@/components/ui'
import { confirmAction } from '@/lib/confirm'
import { sharesText } from '@/lib/muscleMap'
import { draftOfOwnExercise, emptyOwnExercise, filterCatalogue, ownExerciseInput, type OwnExerciseDraft } from '@/lib/ownPlan'
import { useCatalogue, useOwnPlanEdits, useOwnPlans } from '@/lib/ownPlanQueries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { MAX_SETS, MUSCLE_GROUPS, muscleGroupLabel, type Exercise, type MuscleGroup } from '@/types/training'

/** How many matches the list shows at once; typing narrows it. */
const SHOWN = 40

/** One exercise of the member's own programme: picked from the coach's catalogue, with sets, reps, rest and a note. */
export default function OwnExercise() {
  const { planId, dayId, exerciseId } = useLocalSearchParams<{ planId: string; dayId: string; exerciseId?: string }>()
  const plans = useOwnPlans()
  const plan = plans.data?.find((entry) => entry.id === planId)
  const exercise = plan?.days.flatMap((day) => day.exercises).find((entry) => entry.id === exerciseId)
  if (plans.isLoading) return <Loading />
  if (!plan || (exerciseId && !exercise)) return <ErrorText>Hareket bulunamadı.</ErrorText>
  return <Editor key={exerciseId ?? 'new'} planId={planId} dayId={dayId} exerciseId={exerciseId} initial={exercise ? draftOfOwnExercise(exercise) : emptyOwnExercise()} />
}

function Editor({ planId, dayId, exerciseId, initial }: { planId: string; dayId: string; exerciseId?: string; initial: OwnExerciseDraft }) {
  const edits = useOwnPlanEdits(planId)
  const catalogue = useCatalogue()
  const [draft, setDraft] = useState(initial)
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<MuscleGroup | null>(null)
  const [picking, setPicking] = useState(initial.exerciseId === null)
  const [error, setError] = useState<string | null>(null)
  const chosen = catalogue.data?.find((entry) => entry.id === draft.exerciseId)
  const matches = useMemo(() => filterCatalogue(catalogue.data ?? [], query, group), [catalogue.data, query, group])
  const saving = edits.addExercise.isPending || edits.updateExercise.isPending
  const serverError = edits.addExercise.error ?? edits.updateExercise.error ?? edits.deleteExercise.error

  const save = () => {
    const result = ownExerciseInput(draft)
    if ('error' in result) {
      setError(result.error)
      return
    }
    setError(null)
    const done = () => router.back()
    if (exerciseId) edits.updateExercise.mutate({ id: exerciseId, input: result.input }, { onSuccess: done })
    else edits.addExercise.mutate({ dayId, input: result.input }, { onSuccess: done })
  }

  const pick = (exercise: Exercise) => {
    setDraft({ ...draft, exerciseId: exercise.id })
    setPicking(false)
    setError(null)
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: exerciseId ? (chosen?.name ?? 'Hareket') : 'Hareket ekle' }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.step}>{upper('Hareket')}</Text>
        {chosen && !picking ? (
          <Card style={{ gap: space.xs }}>
            <Text style={styles.chosen}>{chosen.name}</Text>
            <Text style={styles.muted}>{musclesText(chosen)}</Text>
            <Pressable accessibilityRole="button" onPress={() => setPicking(true)} hitSlop={6}>
              <Text style={styles.link}>Başka hareket seç</Text>
            </Pressable>
          </Card>
        ) : (
          <View style={{ gap: space.sm }}>
            <Field label="Ara" placeholder="örn. squat, bench, barfiks" value={query} onChangeText={setQuery} autoCorrect={false} />
            <ChipStrip label="Kas grubu" selected={group === null ? 0 : MUSCLE_GROUPS.findIndex((entry) => entry.value === group) + 1}>
              <GroupChip label="Hepsi" on={group === null} onPress={() => setGroup(null)} />
              {MUSCLE_GROUPS.map((entry) => (
                <GroupChip key={entry.value} label={entry.label} on={group === entry.value} onPress={() => setGroup(entry.value)} />
              ))}
            </ChipStrip>
            {catalogue.isLoading ? <Loading /> : null}
            {catalogue.isError ? <ErrorText>{catalogue.error.message}</ErrorText> : null}
            {catalogue.data && matches.length === 0 ? <Body muted>Bu adla bir hareket yok. Listede olmayan bir hareket için koçuna yaz.</Body> : null}
            {matches.slice(0, SHOWN).map((exercise) => (
              <Pressable
                key={exercise.id}
                accessibilityRole="button"
                accessibilityState={{ selected: exercise.id === draft.exerciseId }}
                onPress={() => pick(exercise)}
                style={({ pressed }) => [styles.option, exercise.id === draft.exerciseId && styles.optionOn, pressed && { opacity: 0.85 }]}
              >
                <Text style={styles.optionName}>{exercise.name}</Text>
                <Text style={styles.muted}>{musclesText(exercise)}</Text>
              </Pressable>
            ))}
            {matches.length > SHOWN ? <Body muted>{matches.length - SHOWN} hareket daha var; aramayı daralt.</Body> : null}
          </View>
        )}

        <Text style={styles.step}>{upper('Setler')}</Text>
        <View style={styles.row}>
          <View style={styles.stepper}>
            <Pressable accessibilityRole="button" accessibilityLabel="Bir set azalt" hitSlop={6} onPress={() => setDraft({ ...draft, sets: Math.max(1, draft.sets - 1) })} style={styles.stepButton}>
              <Text style={styles.stepText}>−</Text>
            </Pressable>
            <Text style={styles.count} accessibilityLabel={`${draft.sets} set`}>
              {draft.sets} set
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Bir set ekle" hitSlop={6} onPress={() => setDraft({ ...draft, sets: Math.min(MAX_SETS, draft.sets + 1) })} style={styles.stepButton}>
              <Text style={styles.stepText}>+</Text>
            </Pressable>
          </View>
          <View style={styles.cell}>
            <Field label="Tekrar" placeholder="10 ya da 8-12" value={draft.reps} onChangeText={(reps) => setDraft({ ...draft, reps })} maxLength={7} />
          </View>
        </View>
        <Field label="Dinlenme (sn)" placeholder="90" keyboardType="number-pad" value={draft.rest} onChangeText={(rest) => setDraft({ ...draft, rest: rest.replace(/\D/g, '') })} maxLength={3} />
        <Field label="Not (isteğe bağlı)" placeholder="örn. yavaş indir" value={draft.note} onChangeText={(note) => setDraft({ ...draft, note })} maxLength={2000} multiline />

        {error ? <ErrorText>{error}</ErrorText> : null}
        {serverError ? <ErrorText>{serverError.message}</ErrorText> : null}
        <Button label={exerciseId ? 'Kaydet' : 'Hareketi ekle'} onPress={save} busy={saving} />
        {exerciseId ? (
          <Button
            label="Hareketi çıkar"
            variant="dangerOutline"
            busy={edits.deleteExercise.isPending}
            onPress={() =>
              confirmAction('Hareket çıkarılsın mı?', 'Bu hareketle kaydettiğin setler de silinir.', 'Çıkar', () =>
                edits.deleteExercise.mutate(exerciseId, { onSuccess: () => router.back() }),
              )
            }
          />
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

/** "Göğüs %60 · Ön omuz %20 · Triceps %20" — how the muscle map will count it; the group when the server sends no split. */
function musclesText(exercise: Exercise): string {
  return sharesText(exercise.effectiveMuscleShares) || muscleGroupLabel(exercise.muscleGroup)
}

function GroupChip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, on && { color: colors.canvas }]}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  step: { color: colors.textMuted, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  chosen: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  muted: { color: colors.textSecondary, fontSize: 15 },
  link: { color: colors.primary, fontSize: 15, fontWeight: '800', marginTop: space.xs },
  option: { backgroundColor: colors.surface, borderColor: colors.outline, borderWidth: 1, borderRadius: radius.md, padding: space.md, gap: 2 },
  optionOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  optionName: { color: colors.textPrimary, fontSize: 17, fontWeight: '700' },
  chip: { borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 36, justifyContent: 'center' },
  chipOn: { borderColor: colors.textPrimary, backgroundColor: colors.textPrimary },
  chipText: { color: colors.textSecondary, fontSize: 15, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  cell: { flex: 1, flexBasis: 0, minWidth: 0 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, borderRadius: radius.pill, minHeight: 48, paddingHorizontal: 4 },
  stepButton: { width: 40, height: 46, alignItems: 'center', justifyContent: 'center' },
  stepText: { color: colors.primary, fontSize: 20, fontWeight: '700' },
  count: { color: colors.textPrimary, fontSize: 17, fontWeight: '800', minWidth: 48, textAlign: 'center' },
})
