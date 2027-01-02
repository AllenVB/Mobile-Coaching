import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { MacroRow } from '@/components/plans/FoodEntry'
import { MealEditor } from '@/components/plans/MealEditor'
import { Text } from '@/components/Text'
import { Body, Button, Card, ErrorText, Field, Segmented } from '@/components/ui'
import { targetsDraftOf, targetsInput, type TargetsDraft } from '@/lib/planDrafts'
import { useNutritionPlanEdits } from '@/lib/planQueries'
import { upper } from '@/lib/text'
import { colors, space } from '@/lib/theme'
import { DAY_TYPES, splitBlocks, type MealKind, type NutritionDayType, type NutritionPlan } from '@/types/nutrition'

/** The nutrition plan as the coach shapes it: targets for training and rest days, water, then the meals of each day type. */
export function NutritionEditor({
  plan,
  memberId,
  dayType,
  onDayType,
}: {
  plan: NutritionPlan
  memberId?: string
  dayType: NutritionDayType
  onDayType: (next: NutritionDayType) => void
}) {
  const edits = useNutritionPlanEdits(plan.id, memberId)
  const [targets, setTargets] = useState<TargetsDraft>(() => targetsDraftOf(plan))
  const [targetsError, setTargetsError] = useState<string | null>(null)
  const [kind, setKind] = useState<MealKind>('MEAL')
  const [mealName, setMealName] = useState('')
  const [mealTime, setMealTime] = useState('')
  const { meals, supplements } = splitBlocks(plan, dayType)
  const blocks = [...meals, ...supplements]
  const set = (key: keyof TargetsDraft) => (value: string) => setTargets({ ...targets, [key]: value })

  const saveTargets = () => {
    const result = targetsInput(targets)
    if ('error' in result) {
      setTargetsError(result.error)
      return
    }
    setTargetsError(null)
    edits.update.mutate(result.input)
  }

  const mutationError = [edits.addMeal, edits.updateMeal, edits.copyMeal, edits.deleteMeal, edits.addItem, edits.updateItem, edits.deleteItem, edits.update].find((mutation) => mutation.isError)?.error

  return (
    <>
      <Card style={{ gap: space.md }}>
        <Field label="Plan adı" value={targets.name} onChangeText={set('name')} maxLength={120} />
        <Field label="Not (öğrenci görür)" multiline value={targets.note} onChangeText={set('note')} maxLength={2000} style={{ minHeight: 70, textAlignVertical: 'top', paddingTop: space.md }} />
        <Text style={styles.heading}>{upper('Antrenman günü hedefi')}</Text>
        <MacroRow values={[targets.calories, targets.protein, targets.carbs, targets.fat]} onChange={[set('calories'), set('protein'), set('carbs'), set('fat')]} />
        <Text style={styles.heading}>{upper('Dinlenme günü hedefi')}</Text>
        <MacroRow values={[targets.restCalories, targets.restProtein, targets.restCarbs, targets.restFat]} onChange={[set('restCalories'), set('restProtein'), set('restCarbs'), set('restFat')]} />
        <Field label="Su (litre / gün)" keyboardType="decimal-pad" value={targets.water} onChangeText={set('water')} />
        {targetsError ? <ErrorText>{targetsError}</ErrorText> : null}
        <Button label="Hedefleri kaydet" variant="secondary" busy={edits.update.isPending} onPress={saveTargets} />
      </Card>

      <Segmented options={DAY_TYPES.map((entry) => ({ value: entry.value, label: entry.short }))} value={dayType} onChange={onDayType} />
      {mutationError ? <ErrorText>{mutationError.message}</ErrorText> : null}

      {blocks.length === 0 ? <Body muted>Bu gün türüne öğün eklenmedi.</Body> : null}
      {blocks.map((meal) => (
        <MealEditor key={meal.id} meal={meal} edits={edits} />
      ))}

      <Card style={{ gap: space.sm }}>
        <Text style={styles.heading}>{upper(`Yeni bölüm · ${DAY_TYPES.find((entry) => entry.value === dayType)?.short}`)}</Text>
        <Segmented
          options={[
            { value: 'MEAL', label: 'Öğün' },
            { value: 'SUPPLEMENT', label: 'Supplement' },
          ]}
          value={kind}
          onChange={setKind}
        />
        <View style={styles.pair}>
          <View style={{ flex: 2, flexBasis: 0, minWidth: 0 }}>
            <Field label="Ad" placeholder="örn. Kahvaltı" value={mealName} onChangeText={setMealName} maxLength={120} />
          </View>
          <View style={styles.half}>
            <Field label="Saat" placeholder="08:00" value={mealTime} onChangeText={setMealTime} maxLength={60} />
          </View>
        </View>
        <Button
          label={kind === 'MEAL' ? 'Öğün ekle' : 'Supplement bölümü ekle'}
          variant="secondary"
          busy={edits.addMeal.isPending}
          disabled={!mealName.trim()}
          onPress={() =>
            edits.addMeal.mutate(
              { name: mealName.trim(), timeHint: mealTime.trim() || null, kind, dayType },
              {
                onSuccess: () => {
                  setMealName('')
                  setMealTime('')
                },
              },
            )
          }
        />
      </Card>
    </>
  )
}

const styles = StyleSheet.create({
  heading: { color: colors.textPrimary, fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  pair: { flexDirection: 'row', gap: space.sm },
  half: { flex: 1, flexBasis: 0, minWidth: 0 },
})
