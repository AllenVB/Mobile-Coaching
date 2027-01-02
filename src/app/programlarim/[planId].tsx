import { Stack, router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { Text, TextInput } from '@/components/Text'
import { Body, Button, Card, Empty, ErrorText, Field, Loading } from '@/components/ui'
import { confirmAction } from '@/lib/confirm'
import { MAX_DAYS, prescriptionText } from '@/lib/ownPlan'
import { useOwnPlanEdits, useOwnPlans } from '@/lib/ownPlanQueries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import type { PlanDay, TrainingPlan } from '@/types/training'

/** One of the member's own programmes: its name, its days (up to seven) and each day's exercises; log a day from here. */
export default function MyProgram() {
  const { planId } = useLocalSearchParams<{ planId: string }>()
  const plans = useOwnPlans()
  const plan = plans.data?.find((entry) => entry.id === planId)
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: plan?.name ?? 'Programım' }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {plans.isLoading ? <Loading /> : null}
        {plans.isError ? <ErrorText>{plans.error.message}</ErrorText> : null}
        {plans.data && !plan ? <Empty title="Program bulunamadı">Silinmiş olabilir.</Empty> : null}
        {plan ? <Editor key={plan.id} plan={plan} /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function Editor({ plan }: { plan: TrainingPlan }) {
  const edits = useOwnPlanEdits(plan.id)
  const [name, setName] = useState(plan.name)
  const days = [...plan.days].sort((a, b) => a.dayOrder - b.dayOrder)
  const error = edits.rename.error ?? edits.addDay.error ?? edits.deleteDay.error ?? edits.renameDay.error ?? edits.remove.error

  return (
    <View style={{ gap: space.md }}>
      <View style={styles.nameRow}>
        <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }}>
          <Field label="Programın adı" value={name} onChangeText={setName} maxLength={120} />
        </View>
        {name.trim() && name.trim() !== plan.name ? (
          <View style={{ paddingTop: 22 }}>
            <Button label="Kaydet" variant="secondary" busy={edits.rename.isPending} onPress={() => edits.rename.mutate(name.trim())} />
          </View>
        ) : null}
      </View>

      {days.map((day, index) => (
        <DayCard key={day.id} planId={plan.id} day={day} index={index} canDelete={days.length > 1} edits={edits} />
      ))}

      {error ? <ErrorText>{error.message}</ErrorText> : null}
      {days.length < MAX_DAYS ? (
        <Button label="Gün ekle" variant="secondary" busy={edits.addDay.isPending} onPress={() => edits.addDay.mutate(`Gün ${days.length + 1}`)} />
      ) : (
        <Body muted>Bir programda en fazla {MAX_DAYS} gün olabilir.</Body>
      )}

      <Body muted>Koçun bu programı görebilir ama değiştiremez.</Body>
      <Button
        label="Programı sil"
        variant="dangerOutline"
        busy={edits.remove.isPending}
        onPress={() =>
          confirmAction('Program silinsin mi?', `"${plan.name}" ve bu programla kaydettiğin antrenmanlar silinir. Geri alınamaz.`, 'Sil', () =>
            edits.remove.mutate(undefined, { onSuccess: () => router.back() }),
          )
        }
      />
    </View>
  )
}

function DayCard({ planId, day, index, canDelete, edits }: {
  planId: string
  day: PlanDay
  index: number
  canDelete: boolean
  edits: ReturnType<typeof useOwnPlanEdits>
}) {
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState(day.name)
  const exercises = [...day.exercises].sort((a, b) => a.displayOrder - b.displayOrder)

  return (
    <Card style={{ gap: space.md }}>
      <View style={styles.dayHead}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{index + 1}</Text>
        </View>
        {renaming ? (
          <TextInput
            value={name}
            onChangeText={setName}
            autoFocus
            maxLength={120}
            accessibilityLabel="Günün adı"
            returnKeyType="done"
            onSubmitEditing={() => {
              if (name.trim()) edits.renameDay.mutate({ dayId: day.id, name: name.trim() }, { onSuccess: () => setRenaming(false) })
            }}
            style={styles.dayInput}
          />
        ) : (
          <Text style={styles.dayName} numberOfLines={2}>
            {day.name}
          </Text>
        )}
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => (renaming ? setRenaming(false) : setRenaming(true))}>
          <Text style={styles.link}>{renaming ? 'Vazgeç' : 'Adı'}</Text>
        </Pressable>
      </View>

      {exercises.length === 0 ? <Body muted>Bu güne henüz hareket eklemedin.</Body> : null}
      {exercises.map((exercise) => (
        <Pressable
          key={exercise.id}
          accessibilityRole="button"
          accessibilityLabel={`${exercise.exercise.name} hareketini düzenle`}
          onPress={() => router.push({ pathname: '/programlarim/hareket', params: { planId, dayId: day.id, exerciseId: exercise.id } })}
          style={({ pressed }) => [styles.exercise, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.exerciseName} numberOfLines={2}>
            {exercise.exercise.name}
          </Text>
          <Text style={styles.muted}>{prescriptionText(exercise)}</Text>
        </Pressable>
      ))}

      <View style={{ gap: space.sm }}>
        {exercises.length > 0 ? <Button label="Antrenmanı gir" onPress={() => router.push({ pathname: '/kayit/[dayId]', params: { dayId: day.id } })} /> : null}
        <Button label="Hareket ekle" variant="secondary" onPress={() => router.push({ pathname: '/programlarim/hareket', params: { planId, dayId: day.id } })} />
      </View>
      {canDelete ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${day.name} gününü sil`}
          style={{ alignSelf: 'flex-end' }}
          onPress={() => confirmAction('Gün silinsin mi?', `"${day.name}" ve bu günle kaydettiğin antrenmanlar silinir.`, 'Sil', () => edits.deleteDay.mutate(day.id))}
        >
          <Text style={styles.delete}>{upper('Günü sil')}</Text>
        </Pressable>
      ) : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  badge: { width: 30, height: 28, borderRadius: 8, backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: colors.textPrimary, fontSize: 13, fontWeight: '900' },
  dayName: { flex: 1, flexBasis: 0, minWidth: 0, color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  dayInput: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.outline,
    backgroundColor: colors.surfaceElevated,
    color: colors.textPrimary,
    paddingHorizontal: space.md,
    fontSize: 17,
    fontWeight: '700',
  },
  link: { color: colors.primary, fontSize: 15, fontWeight: '800' },
  exercise: { backgroundColor: colors.surfaceElevated, borderRadius: radius.md, padding: space.md, gap: 2 },
  exerciseName: { color: colors.textPrimary, fontSize: 17, fontWeight: '700' },
  muted: { color: colors.textSecondary, fontSize: 15 },
  delete: { color: colors.textMuted, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
})
