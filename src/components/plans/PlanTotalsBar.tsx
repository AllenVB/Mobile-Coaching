import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Text } from '@/components/Text'
import { countable, isCounted } from '@/lib/foods'
import { useFoods, useNutritionPlanEdits } from '@/lib/planQueries'
import { colors, space } from '@/lib/theme'
import { mealsOfDay, planTotals, targetsOf, type NutritionDayType, type NutritionPlan } from '@/types/nutrition'

const figure = (value: number) => value.toLocaleString('tr-TR')

/**
 * What the chosen day's foods add up to beside its target, at the foot of the screen while the coach writes. Foods
 * without figures are named, so a total that leaves some out is not read as the whole day.
 */
export function PlanTotalsBar({ plan, dayType, memberId }: { plan: NutritionPlan; dayType: NutritionDayType; memberId?: string }) {
  const insets = useSafeAreaInsets()
  const { data: list = [] } = useFoods()
  const { updateItem } = useNutritionPlanEdits(plan.id, memberId)
  const [filling, setFilling] = useState(false)
  const foods = mealsOfDay(plan, dayType)
    .filter((meal) => meal.kind !== 'SUPPLEMENT')
    .flatMap((meal) => meal.items)
  if (foods.length === 0) return null
  const uncounted = foods.filter((item) => !isCounted(item)).length
  const fillable = countable(foods, list)
  const totals = planTotals(plan, dayType)
  const targets = targetsOf(plan, dayType)
  const left = targets.calories == null ? null : targets.calories - totals.calories

  // One after the other: every answer is the whole plan, so two at once could show an older one last.
  const fill = async () => {
    setFilling(true)
    try {
      for (const { item, amount, macros } of fillable) {
        await updateItem.mutateAsync({ itemId: item.id, input: { name: item.name, note: item.note, amount, ...macros } })
      }
    } catch {
      // The message is shown from the mutation; what was filled stays filled.
    } finally {
      setFilling(false)
    }
  }

  return (
    <View accessibilityLabel="Yazılan ve hedef" style={[styles.bar, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
      <View style={styles.line}>
        <Text style={styles.total}>{`${figure(totals.calories)}${targets.calories != null ? ` / ${figure(targets.calories)}` : ''} kcal`}</Text>
        {left != null ? <Text style={styles.small}>{left >= 0 ? `Kalan ${figure(left)} kcal` : `${figure(-left)} kcal fazla`}</Text> : null}
      </View>
      <View style={styles.line}>
        <Macro label="P" value={totals.proteinG} target={targets.proteinG} />
        <Macro label="K" value={totals.carbsG} target={targets.carbsG} />
        <Macro label="Y" value={totals.fatG} target={targets.fatG} />
      </View>
      {uncounted > 0 ? (
        <View style={styles.line}>
          <Text style={styles.small}>{`${uncounted} besinin makrosu yok`}</Text>
          {fillable.length > 0 ? (
            <Pressable accessibilityRole="button" disabled={filling} hitSlop={10} onPress={() => void fill()}>
              <Text style={styles.link}>{filling ? 'Hesaplanıyor…' : `${fillable.length} tanesini hesapla`}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {updateItem.isError ? (
        <Text accessibilityRole="alert" style={styles.small}>
          {updateItem.error.message}
        </Text>
      ) : null}
    </View>
  )
}

function Macro({ label, value, target }: { label: string; value: number; target: number | null }) {
  return <Text style={styles.small}>{`${label} ${value}${target != null ? ` / ${target}` : ''} g`}</Text>
}

const styles = StyleSheet.create({
  bar: { backgroundColor: colors.textPrimary, paddingHorizontal: space.lg, paddingTop: space.md, gap: 2 },
  line: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: space.md },
  total: { color: colors.canvas, fontSize: 20, fontWeight: '800' },
  small: { color: colors.canvas, fontSize: 15 },
  link: { color: colors.canvas, fontSize: 15, fontWeight: '800', textDecorationLine: 'underline' },
})
