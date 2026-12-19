import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Icon } from '@/components/icons'
import { Text } from '@/components/Text'
import { Body, Button, Card, ErrorText, Field, Segmented } from '@/components/ui'
import { confirmAction } from '@/lib/confirm'
import { emptyItemDraft, itemInput, targetsDraftOf, targetsInput, type ItemDraft, type TargetsDraft } from '@/lib/planDrafts'
import { useNutritionPlanEdits } from '@/lib/planQueries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { DAY_TYPES, mealCalories, mealsOfDay, type Meal, type NutritionDayType, type NutritionPlan } from '@/types/nutrition'

/** The nutrition plan as the coach shapes it: targets for training and rest days, water, then the meals of each day type. */
export function NutritionEditor({ plan, memberId }: { plan: NutritionPlan; memberId?: string }) {
  const edits = useNutritionPlanEdits(plan.id, memberId)
  const [targets, setTargets] = useState<TargetsDraft>(() => targetsDraftOf(plan))
  const [targetsError, setTargetsError] = useState<string | null>(null)
  const [dayType, setDayType] = useState<NutritionDayType>('TRAINING')
  const [mealName, setMealName] = useState('')
  const [mealTime, setMealTime] = useState('')
  const meals = mealsOfDay(plan, dayType).sort((a, b) => a.displayOrder - b.displayOrder)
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

  const mutationError = [edits.addMeal, edits.deleteMeal, edits.addItem, edits.deleteItem, edits.update].find((mutation) => mutation.isError)?.error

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

      <Segmented options={DAY_TYPES.map((entry) => ({ value: entry.value, label: entry.short }))} value={dayType} onChange={setDayType} />
      {mutationError ? <ErrorText>{mutationError.message}</ErrorText> : null}

      {meals.length === 0 ? <Body muted>Bu gün türüne öğün eklenmedi.</Body> : null}
      {meals.map((meal) => (
        <MealCard key={meal.id} meal={meal} edits={edits} />
      ))}

      <Card style={{ gap: space.sm }}>
        <Text style={styles.heading}>{upper(`Yeni öğün · ${DAY_TYPES.find((entry) => entry.value === dayType)?.short}`)}</Text>
        <View style={styles.pair}>
          <View style={{ flex: 2, flexBasis: 0, minWidth: 0 }}>
            <Field label="Ad" placeholder="örn. Kahvaltı" value={mealName} onChangeText={setMealName} maxLength={120} />
          </View>
          <View style={styles.half}>
            <Field label="Saat" placeholder="08:00" value={mealTime} onChangeText={setMealTime} maxLength={60} />
          </View>
        </View>
        <Button
          label="Öğün ekle"
          variant="secondary"
          busy={edits.addMeal.isPending}
          disabled={!mealName.trim()}
          onPress={() =>
            edits.addMeal.mutate(
              { name: mealName.trim(), timeHint: mealTime.trim() || null, dayType },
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

function MacroRow({ values, onChange }: { values: string[]; onChange: ((value: string) => void)[] }) {
  const labels = ['kcal', 'P (g)', 'K (g)', 'Y (g)']
  return (
    <View style={styles.macros}>
      {labels.map((label, index) => (
        <View key={label} style={styles.macro}>
          <Field label={label} keyboardType="number-pad" value={values[index]} onChangeText={onChange[index]} />
        </View>
      ))}
    </View>
  )
}

function MealCard({ meal, edits }: { meal: Meal; edits: ReturnType<typeof useNutritionPlanEdits> }) {
  const [adding, setAdding] = useState(false)
  const [item, setItem] = useState<ItemDraft>(emptyItemDraft())
  const [error, setError] = useState<string | null>(null)
  const items = [...meal.items].sort((a, b) => a.displayOrder - b.displayOrder)
  const kcal = mealCalories(meal)
  const set = (key: keyof ItemDraft) => (value: string) => setItem({ ...item, [key]: value })

  const add = () => {
    const result = itemInput(item)
    if ('error' in result) {
      setError(result.error)
      return
    }
    setError(null)
    edits.addItem.mutate(
      { mealId: meal.id, input: result.input },
      {
        onSuccess: () => {
          setItem(emptyItemDraft())
          setAdding(false)
        },
      },
    )
  }

  return (
    <Card style={{ gap: space.sm }}>
      <View style={styles.mealHead}>
        <Text style={styles.mealName}>{meal.name}</Text>
        <Text style={styles.muted}>{[meal.timeHint, kcal > 0 ? `${kcal} kcal` : null].filter(Boolean).join(' · ')}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${meal.name} öğününü sil`}
          hitSlop={8}
          onPress={() => confirmAction('Öğün silinsin mi?', `"${meal.name}" ve içindeki besinler silinecek.`, 'Evet, sil', () => edits.deleteMeal.mutate(meal.id))}
        >
          <Icon name="trash" size={18} color={colors.error} />
        </Pressable>
      </View>
      {items.map((entry) => (
        <View key={entry.id} style={styles.item}>
          <View style={{ flex: 1, flexBasis: 0, minWidth: 0 }}>
            <Text style={styles.itemName}>{entry.name}</Text>
            <Text style={styles.muted}>
              {[entry.amount, entry.calories != null ? `${entry.calories} kcal` : null, entry.proteinG != null ? `P ${entry.proteinG}` : null, entry.carbsG != null ? `K ${entry.carbsG}` : null, entry.fatG != null ? `Y ${entry.fatG}` : null]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`${entry.name} sil`} hitSlop={8} onPress={() => edits.deleteItem.mutate(entry.id)}>
            <Icon name="close" size={18} color={colors.textMuted} />
          </Pressable>
        </View>
      ))}
      {adding ? (
        <View style={styles.addBox}>
          <View style={styles.pair}>
            <View style={{ flex: 2, flexBasis: 0, minWidth: 0 }}>
              <Field label="Besin" placeholder="örn. Yulaf" value={item.name} onChangeText={set('name')} maxLength={160} />
            </View>
            <View style={styles.half}>
              <Field label="Miktar" placeholder="60 g" value={item.amount} onChangeText={set('amount')} maxLength={60} />
            </View>
          </View>
          <MacroRow values={[item.calories, item.protein, item.carbs, item.fat]} onChange={[set('calories'), set('protein'), set('carbs'), set('fat')]} />
          {error ? <ErrorText>{error}</ErrorText> : null}
          <Button label="Ekle" busy={edits.addItem.isPending} onPress={add} />
          <Button label="Vazgeç" variant="ghost" onPress={() => setAdding(false)} />
        </View>
      ) : (
        <Button label="Besin ekle" variant="ghost" onPress={() => setAdding(true)} />
      )}
    </Card>
  )
}

const styles = StyleSheet.create({
  heading: { color: colors.textPrimary, fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  macros: { flexDirection: 'row', gap: space.sm },
  macro: { flex: 1, flexBasis: 0, minWidth: 0 },
  pair: { flexDirection: 'row', gap: space.sm },
  half: { flex: 1, flexBasis: 0, minWidth: 0 },
  mealHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  mealName: { color: colors.textPrimary, fontSize: 16, fontWeight: '800', flex: 1 },
  muted: { color: colors.textSecondary, fontSize: 12 },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.sm },
  itemName: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  addBox: { gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: colors.surfaceElevated },
})
