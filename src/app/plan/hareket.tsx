import { Stack, router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native'

import { Icon } from '@/components/icons'
import { Text, TextInput } from '@/components/Text'
import { Body, Button, Card, ErrorText, Field, Loading } from '@/components/ui'
import { ChipStrip, Chips } from '@/components/form'
import { confirmAction } from '@/lib/confirm'
import { addSet, draftOfExercise, emptyExerciseDraft, exerciseInput, removeSet, withSetType, type ExerciseDraft, type SetDraft } from '@/lib/exerciseDraft'
import { catalogueMatches } from '@/lib/catalogue'
import { useCatalogue, usePlans, useTrainingPlanEdits, useTrainingSystems } from '@/lib/planQueries'
import { upper } from '@/lib/text'
import { SET_TONE_COLORS, setToneOf } from '@/lib/setTone'
import { colors, radius, space } from '@/lib/theme'
import { DROP_PERCENTS, MAX_DROPS, MAX_SETS, SET_TYPES, setTypeDescription, type SetType, type TrainingPlan } from '@/types/training'

/**
 * One exercise of a training day, new or existing: its sets row by row (reps, kind; a drop set's drops),
 * clusters, superset with the next one, target weight, rest and a note.
 */
export default function ExerciseEditor() {
  const { planId, dayId, exerciseId, uye } = useLocalSearchParams<{ planId: string; dayId: string; exerciseId?: string; uye?: string }>()
  const plans = usePlans<TrainingPlan>('antrenman', uye)
  const plan = plans.data?.find((entry) => entry.id === planId)
  const exercise = plan?.days.flatMap((day) => day.exercises).find((entry) => entry.id === exerciseId)
  if (plans.isLoading) return <Loading />
  if (!plan || (exerciseId && !exercise)) return <ErrorText>Hareket bulunamadı.</ErrorText>
  return <Editor key={exerciseId ?? 'new'} planId={planId} dayId={dayId} memberId={uye} exerciseId={exerciseId} initial={exercise ? draftOfExercise(exercise) : emptyExerciseDraft()} />
}

function Editor({ planId, dayId, memberId, exerciseId, initial }: { planId: string; dayId: string; memberId?: string; exerciseId?: string; initial: ExerciseDraft }) {
  const edits = useTrainingPlanEdits(planId, memberId)
  const systems = useTrainingSystems()
  const [draft, setDraft] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<number | null>(null)
  const catalogue = useCatalogue()
  const suggestions = catalogueMatches(catalogue.data ?? [], draft.name)
  const saving = edits.addExercise.isPending || edits.updateExercise.isPending
  const serverError = edits.addExercise.error ?? edits.updateExercise.error ?? edits.deleteExercise.error

  const setAt = (index: number, change: Partial<SetDraft>) => setDraft({ ...draft, sets: draft.sets.map((set, at) => (at === index ? { ...set, ...change } : set)) })
  const done = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/plan/[kind]/[planId]', params: memberId ? { kind: 'antrenman', planId, uye: memberId } : { kind: 'antrenman', planId } }))

  const save = () => {
    const result = exerciseInput(draft)
    if ('error' in result) {
      setError(result.error)
      return
    }
    setError(null)
    if (exerciseId) edits.updateExercise.mutate({ id: exerciseId, input: result.input }, { onSuccess: done })
    else edits.addExercise.mutate({ dayId, input: result.input }, { onSuccess: done })
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: exerciseId ? draft.name || 'Hareket' : 'Yeni hareket' }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Field label="Hareket" placeholder="örn. Squat" value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} maxLength={120} />
        {suggestions.length > 0 ? (
          <View style={styles.suggestions}>
            {suggestions.map((exercise) => (
              <Pressable
                key={exercise.id}
                accessibilityRole="button"
                accessibilityLabel={`${exercise.name} seç`}
                onPress={() => setDraft({ ...draft, name: exercise.name })}
                style={styles.suggestion}
              >
                <Text style={styles.suggestionText}>{exercise.name}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        <Text style={styles.nameHint}>Katalogda olmayan bir ad yazarsan katalogdan yeni hareket olarak eklenir.</Text>

        <Card style={{ gap: space.sm }}>
          <View style={styles.headRow}>
            <Text style={[styles.col, { width: 36 }]}>{upper('Set')}</Text>
            <Text style={[styles.col, { flex: 1 }]}>{upper('Tekrar')}</Text>
            <Text style={[styles.col, { width: 92 }]}>{upper('Tür')}</Text>
          </View>
          {draft.sets.map((set, index) => (
            <View key={index} style={{ gap: space.sm }}>
              <View style={styles.setRow}>
                <Text style={styles.setNo}>{index + 1}</Text>
                <TextInput
                  accessibilityLabel={`${index + 1}. set tekrar`}
                  value={set.reps}
                  onChangeText={(reps) => setAt(index, { reps })}
                  placeholder="8-10"
                  placeholderTextColor={colors.textMuted}
                  maxLength={16}
                  style={[styles.input, { flex: 1, flexBasis: 0, minWidth: 0 }]}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${index + 1}. set türü: ${SET_TYPES.find((entry) => entry.value === set.type)?.label}`}
                  onPress={() => setOpen(open === index ? null : index)}
                  style={[styles.kind, kindBox(set.type)]}
                >
                  <Text style={[styles.kindText, { color: SET_TONE_COLORS[setToneOf(set.type)].fg }]} numberOfLines={1}>
                    {set.type === 'NORMAL' ? 'çalışma' : SET_TYPES.find((entry) => entry.value === set.type)?.short}
                  </Text>
                </Pressable>
              </View>
              {open === index ? (
                <View style={styles.kindPanel}>
                  <ChipStrip label="Set türü" bleed={space.md} selected={SET_TYPES.findIndex((entry) => entry.value === set.type)}>
                    {SET_TYPES.map((entry) => (
                      <Pressable
                        key={entry.value}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: set.type === entry.value }}
                        onPress={() => setDraft({ ...draft, sets: draft.sets.map((row, at) => (at === index ? withSetType(row, entry.value) : row)) })}
                        style={[styles.chip, set.type === entry.value && styles.chipOn]}
                      >
                        <Text style={[styles.chipText, set.type === entry.value && { color: colors.canvas }]}>{entry.label}</Text>
                      </Pressable>
                    ))}
                  </ChipStrip>
                  <Text style={styles.hint}>{setTypeDescription(set.type)}</Text>
                  {set.type === 'DROP' && set.drop ? <DropFields set={set} onChange={(drop) => setAt(index, { drop })} /> : null}
                  {draft.sets.length > 1 ? (
                    <Button label="Bu seti çıkar" variant="ghost" onPress={() => { setOpen(null); setDraft(removeSet(draft, index)) }} />
                  ) : null}
                </View>
              ) : null}
            </View>
          ))}
          {draft.sets.length < MAX_SETS ? <Button label="Set ekle" variant="ghost" onPress={() => setDraft(addSet(draft))} /> : null}
        </Card>

        <Card style={{ gap: space.sm }}>
          <Text style={styles.heading}>{upper('Kümeler')}</Text>
          <Text style={styles.hint}>Ardışık setleri küme olarak yaptır: aralarında kısa dinlenme, isteğe bağlı tekrar farkı.</Text>
          {draft.clusters.map((cluster, index) => (
            <View key={index} style={styles.clusterRow}>
              <Text style={styles.clusterSets}>
                {cluster.fromSet}.–{cluster.toSet}. set
              </Text>
              <TextInput accessibilityLabel="Küme dinlenme saniyesi" value={cluster.rest} onChangeText={(rest) => setDraft({ ...draft, clusters: draft.clusters.map((entry, at) => (at === index ? { ...entry, rest } : entry)) })} keyboardType="number-pad" placeholder="sn" placeholderTextColor={colors.textMuted} style={[styles.input, { width: 60 }]} />
              <TextInput accessibilityLabel="Küme tekrar farkı" value={cluster.step} onChangeText={(step) => setDraft({ ...draft, clusters: draft.clusters.map((entry, at) => (at === index ? { ...entry, step } : entry)) })} keyboardType="numbers-and-punctuation" placeholder="±tekrar" placeholderTextColor={colors.textMuted} style={[styles.input, { width: 76 }]} />
              <Pressable accessibilityRole="button" accessibilityLabel="Kümeyi sil" hitSlop={8} onPress={() => setDraft({ ...draft, clusters: draft.clusters.filter((_entry, at) => at !== index) })}>
                <Icon name="trash" size={18} color={colors.error} />
              </Pressable>
            </View>
          ))}
          {draft.sets.length >= 2 ? (
            <ClusterAdder
              sets={draft.sets.length}
              onAdd={(fromSet, toSet) => setDraft({ ...draft, clusters: [...draft.clusters, { fromSet, toSet, rest: '15', step: '' }] })}
            />
          ) : null}
        </Card>

        <Card style={{ gap: space.sm }}>
          <Text style={styles.heading}>{upper('Antrenman sistemi')}</Text>
          <Text style={styles.hint}>6'lı set, piramit, A-B-A gibi bir sistemle yapılacaksa seç; öğrenci hareketin altında nasıl yapılacağını görür.</Text>
          <Chips
            label="Sistem"
            bleed={space.lg + space.md}
            options={[{ value: '', label: 'Sistem yok' }, ...(systems.data ?? []).map((system) => ({ value: system.id, label: system.name }))]}
            value={draft.systemId}
            onChange={(systemId) => setDraft({ ...draft, systemId })}
          />
        </Card>

        <Card style={{ gap: space.md }}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }}>
              <Text style={styles.heading}>{upper('Süper set')}</Text>
              <Text style={styles.hint}>Bitirince dinlenmeden sıradaki harekete geçilir.</Text>
            </View>
            <Switch accessibilityLabel="Süper set" value={draft.supersetWithNext} onValueChange={(supersetWithNext) => setDraft({ ...draft, supersetWithNext })} trackColor={{ true: colors.action, false: colors.surfaceHigh }} thumbColor={colors.textPrimary} />
          </View>
          <View style={styles.pair}>
            <View style={styles.half}>
              <Field label="Hedef kilo (kg)" keyboardType="decimal-pad" value={draft.targetWeight} onChangeText={(targetWeight) => setDraft({ ...draft, targetWeight })} />
            </View>
            <View style={styles.half}>
              <Field label="Dinlenme (sn)" keyboardType="number-pad" value={draft.rest} onChangeText={(rest) => setDraft({ ...draft, rest })} />
            </View>
          </View>
          <Field label="Not (öğrenci görür)" multiline maxLength={2000} value={draft.note} onChangeText={(note) => setDraft({ ...draft, note })} style={{ minHeight: 70, textAlignVertical: 'top', paddingTop: space.md }} />
        </Card>

        {error ? <ErrorText>{error}</ErrorText> : null}
        {serverError ? <ErrorText>{serverError.message}</ErrorText> : null}
        <Button label="Kaydet" busy={saving} onPress={save} />
        {exerciseId ? (
          <Button
            label="Hareketi sil"
            variant="dangerOutline"
            busy={edits.deleteExercise.isPending}
            onPress={() => confirmAction('Hareket silinsin mi?', `"${draft.name}" bu günden çıkarılacak.`, 'Evet, sil', () => edits.deleteExercise.mutate(exerciseId, { onSuccess: done }))}
          />
        ) : null}
        <Body muted>Kaydettiğin değişiklik öğrencinin planında hemen görünür.</Body>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function DropFields({ set, onChange }: { set: SetDraft; onChange: (drop: NonNullable<SetDraft['drop']>) => void }) {
  const drop = set.drop!
  return (
    <View style={{ gap: space.sm }}>
      <Text style={styles.heading}>{upper('Düşüşler')}</Text>
      <ChipStrip label="Düşüş sayısı" bleed={space.md}>
        {Array.from({ length: MAX_DROPS }, (_v, at) => at + 1).map((count) => (
          <Pressable key={count} accessibilityRole="radio" accessibilityState={{ selected: drop.count === count }} onPress={() => onChange({ ...drop, count })} style={[styles.chip, drop.count === count && styles.chipOn]}>
            <Text style={[styles.chipText, drop.count === count && { color: colors.canvas }]}>{count} düşüş</Text>
          </Pressable>
        ))}
      </ChipStrip>
      <TextInput accessibilityLabel="Düşüş tekrarı" value={drop.reps} onChangeText={(reps) => onChange({ ...drop, reps })} placeholder="Düşüş tekrarı (örn. 8)" placeholderTextColor={colors.textMuted} maxLength={16} style={styles.input} />
      <ChipStrip label="Düşüş yüzdesi" bleed={space.md}>
        {DROP_PERCENTS.map((percent) => (
          <Pressable key={percent} accessibilityRole="radio" accessibilityState={{ selected: drop.percent === percent }} onPress={() => onChange({ ...drop, percent })} style={[styles.chip, drop.percent === percent && styles.chipOn]}>
            <Text style={[styles.chipText, drop.percent === percent && { color: colors.canvas }]}>%{percent}</Text>
          </Pressable>
        ))}
      </ChipStrip>
    </View>
  )
}

function ClusterAdder({ sets, onAdd }: { sets: number; onAdd: (fromSet: number, toSet: number) => void }) {
  const [from, setFrom] = useState(1)
  const [to, setTo] = useState(2)
  const step = (value: number, by: number, min: number, max: number) => Math.min(max, Math.max(min, value + by))
  return (
    <View style={styles.clusterRow}>
      <Stepper label={`${from}. set`} onMinus={() => setFrom(step(from, -1, 1, to - 1))} onPlus={() => setFrom(step(from, 1, 1, to - 1))} />
      <Text style={styles.hint}>–</Text>
      <Stepper label={`${to}. set`} onMinus={() => setTo(step(to, -1, from + 1, sets))} onPlus={() => setTo(step(to, 1, from + 1, sets))} />
      <Button label="Ekle" variant="ghost" onPress={() => onAdd(from, Math.min(to, sets))} />
    </View>
  )
}

function Stepper({ label, onMinus, onPlus }: { label: string; onMinus: () => void; onPlus: () => void }) {
  return (
    <View style={styles.stepper}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label} azalt`} onPress={onMinus} hitSlop={6}>
        <Icon name="minus" size={16} color={colors.textPrimary} />
      </Pressable>
      <Text style={styles.stepLabel}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label} artır`} onPress={onPlus} hitSlop={6}>
        <Icon name="plus" size={16} color={colors.textPrimary} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: -space.sm },
  suggestion: { borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 34, justifyContent: 'center', maxWidth: '100%' },
  suggestionText: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  nameHint: { color: colors.textMuted, fontSize: 13, lineHeight: 19, marginTop: -space.sm },
  headRow: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  col: { color: colors.textMuted, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  setRow: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  setNo: { width: 36, color: colors.textPrimary, fontSize: 17, fontWeight: '800', textAlign: 'center' },
  input: { minHeight: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, color: colors.textPrimary, paddingHorizontal: space.md, fontSize: 17 },
  kind: { width: 92, minHeight: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  kindText: { color: colors.textSecondary, fontSize: 15, fontWeight: '700' },
  kindPanel: { gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: colors.surfaceElevated },
  chip: { borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 34, justifyContent: 'center' },
  chipOn: { borderColor: colors.textPrimary, backgroundColor: colors.textPrimary },
  chipText: { color: colors.textSecondary, fontSize: 15, fontWeight: '700' },
  hint: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  heading: { color: colors.textPrimary, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  clusterRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  clusterSets: { color: colors.textPrimary, fontSize: 15, fontWeight: '700', minWidth: 80 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  pair: { flexDirection: 'row', gap: space.md },
  half: { flex: 1, flexBasis: 0, minWidth: 0 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.surfaceElevated, borderRadius: radius.pill, paddingHorizontal: space.sm, minHeight: 36 },
  stepLabel: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
})

function kindBox(type: SetType) {
  const tone = SET_TONE_COLORS[setToneOf(type)]
  return { backgroundColor: tone.bg, borderColor: tone.border }
}
