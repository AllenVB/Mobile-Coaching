import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import { Body, Button, Card, ErrorText, Field } from '@/components/ui'
import { confirmAction } from '@/lib/confirm'
import { useTrainingPlanEdits } from '@/lib/planQueries'
import { restText } from '@/lib/planHtml'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { MAX_DAYS, setSystemsSummary, supersetLabels, type PlanDay, type PlanExercise, type TrainingPlan } from '@/types/training'

/** The training plan as the coach shapes it: name and note, then each day with its exercises in order. */
export function TrainingEditor({ plan, memberId }: { plan: TrainingPlan; memberId?: string }) {
  const edits = useTrainingPlanEdits(plan.id, memberId)
  const [name, setName] = useState(plan.name)
  const [note, setNote] = useState(plan.note ?? '')
  const [dayName, setDayName] = useState('')
  const days = [...plan.days].sort((a, b) => a.dayOrder - b.dayOrder)

  /** Moves an exercise one place up or down within its day, through the plan's layout. */
  const move = (day: PlanDay, index: number, by: -1 | 1) => {
    const ids = [...day.exercises].sort((a, b) => a.displayOrder - b.displayOrder).map((exercise) => exercise.id)
    const target = index + by
    if (target < 0 || target >= ids.length) return
    ;[ids[index], ids[target]] = [ids[target], ids[index]]
    edits.layout.mutate(
      days.map((entry) =>
        entry.id === day.id
          ? { dayId: entry.id, exerciseIds: ids }
          : { dayId: entry.id, exerciseIds: [...entry.exercises].sort((a, b) => a.displayOrder - b.displayOrder).map((exercise) => exercise.id) },
      ),
    )
  }

  const errors = [edits.rename, edits.addDay, edits.renameDay, edits.deleteDay, edits.deleteExercise, edits.layout].find((mutation) => mutation.isError)

  return (
    <>
      <Card style={{ gap: space.md }}>
        <Field label="Plan adı" value={name} onChangeText={setName} maxLength={120} />
        <Field label="Not (öğrenci görür)" multiline value={note} onChangeText={setNote} maxLength={2000} style={{ minHeight: 70, textAlignVertical: 'top', paddingTop: space.md }} />
        <Button
          label="Kaydet"
          variant="secondary"
          busy={edits.rename.isPending}
          disabled={!name.trim() || (name.trim() === plan.name && (note.trim() || null) === (plan.note ?? null))}
          onPress={() => edits.rename.mutate({ name: name.trim(), note: note.trim() || null })}
        />
      </Card>

      {errors?.error ? <ErrorText>{errors.error.message}</ErrorText> : null}

      {days.map((day) => (
        <DayCard key={day.id} day={day} plan={plan} memberId={memberId} edits={edits} onMove={(index, by) => move(day, index, by)} />
      ))}

      {days.length < MAX_DAYS ? (
        <Card style={{ gap: space.sm }}>
          <Field label="Yeni gün" placeholder="örn. Göğüs & Arka kol" value={dayName} onChangeText={setDayName} maxLength={120} />
          <Button
            label="Gün ekle"
            variant="secondary"
            busy={edits.addDay.isPending}
            disabled={!dayName.trim()}
            onPress={() => edits.addDay.mutate(dayName.trim(), { onSuccess: () => setDayName('') })}
          />
        </Card>
      ) : (
        <Body muted>Bir planda en fazla {MAX_DAYS} gün olabilir.</Body>
      )}
    </>
  )
}

function DayCard({
  day,
  plan,
  memberId,
  edits,
  onMove,
}: {
  day: PlanDay
  plan: TrainingPlan
  memberId?: string
  edits: ReturnType<typeof useTrainingPlanEdits>
  onMove: (index: number, by: -1 | 1) => void
}) {
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState(day.name)
  const exercises = [...day.exercises].sort((a, b) => a.displayOrder - b.displayOrder)
  const labels = supersetLabels(exercises)
  const openExercise = (exercise?: PlanExercise) =>
    router.push({
      pathname: '/plan/hareket',
      params: { planId: plan.id, dayId: day.id, ...(exercise ? { exerciseId: exercise.id } : {}), ...(memberId ? { uye: memberId } : {}) },
    })

  return (
    <Card style={{ gap: space.sm }}>
      <View style={styles.dayHead}>
        <Text style={styles.dayOrder}>{upper(`${day.dayOrder}. gün`)}</Text>
        {renaming ? null : <Text style={styles.dayName}>{day.name}</Text>}
        <Pressable accessibilityRole="button" accessibilityLabel={`${day.name} gününün adını değiştir`} hitSlop={8} onPress={() => setRenaming(!renaming)}>
          <Ionicons name="create-outline" size={18} color={colors.textSecondary} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${day.name} gününü sil`}
          hitSlop={8}
          onPress={() => confirmAction('Gün silinsin mi?', `"${day.name}" ve içindeki hareketler silinecek.`, 'Evet, sil', () => edits.deleteDay.mutate(day.id))}
        >
          <Ionicons name="trash-outline" size={18} color={colors.error} />
        </Pressable>
      </View>
      {renaming ? (
        <View style={{ gap: space.sm }}>
          <Field label="Gün adı" value={name} onChangeText={setName} maxLength={120} />
          <Button
            label="Kaydet"
            variant="secondary"
            busy={edits.renameDay.isPending}
            disabled={!name.trim()}
            onPress={() => edits.renameDay.mutate({ dayId: day.id, name: name.trim(), note: day.note }, { onSuccess: () => setRenaming(false) })}
          />
        </View>
      ) : null}

      {exercises.map((exercise, index) => (
        <View key={exercise.id} style={styles.exercise}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${exercise.exercise.name} düzenle`} onPress={() => openExercise(exercise)} style={{ flex: 1, flexBasis: 0, minWidth: 0, gap: 2 }}>
            <Text style={styles.exerciseName}>
              {labels.get(exercise.id) ? `${labels.get(exercise.id)} · ` : ''}
              {exercise.exercise.name}
            </Text>
            <Text style={styles.muted}>
              {[
                exercise.setReps && exercise.setReps.length > 0 ? `${exercise.setReps.length} set: ${exercise.setReps.join(' / ')}` : `${exercise.setCount} × ${exercise.reps}`,
                exercise.restSeconds ? restText(exercise.restSeconds) : null,
                setSystemsSummary(exercise) || null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </Pressable>
          <View style={styles.moves}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${exercise.exercise.name} yukarı`} hitSlop={6} disabled={index === 0} onPress={() => onMove(index, -1)} style={index === 0 && { opacity: 0.3 }}>
              <Ionicons name="chevron-up" size={20} color={colors.textPrimary} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${exercise.exercise.name} aşağı`}
              hitSlop={6}
              disabled={index === exercises.length - 1}
              onPress={() => onMove(index, 1)}
              style={index === exercises.length - 1 && { opacity: 0.3 }}
            >
              <Ionicons name="chevron-down" size={20} color={colors.textPrimary} />
            </Pressable>
          </View>
        </View>
      ))}
      <Button label="Hareket ekle" variant="ghost" onPress={() => openExercise()} />
    </Card>
  )
}

const styles = StyleSheet.create({
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dayOrder: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  dayName: { color: colors.textPrimary, fontSize: 16, fontWeight: '800', flex: 1 },
  exercise: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.sm },
  exerciseName: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  muted: { color: colors.textSecondary, fontSize: 12 },
  moves: { gap: 2, alignItems: 'center', borderRadius: radius.sm },
})
