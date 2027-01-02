import { StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Empty } from '@/components/ui'
import { energySplit, sumOf } from '@/lib/foods'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { dayFigures, splitBlocks, type Meal, type NutritionDayType, type NutritionPlan } from '@/types/nutrition'

const figure = (value: number) => value.toLocaleString('tr-TR')

/**
 * One kind of day as the student reads it: the day's calories and macros first, then each meal with the food on the left
 * and the amount on the right (website: NutritionDayView). An amount not written yet shows as a dash.
 */
export function NutritionDay({ plan, dayType }: { plan: NutritionPlan; dayType: NutritionDayType }) {
  const { meals, supplements } = splitBlocks(plan, dayType)
  return (
    <View style={{ gap: space.xl }}>
      <DayFigures plan={plan} dayType={dayType} />
      {meals.length === 0 ? <Empty title="Bu gün için öğün yok" /> : null}
      {meals.map((meal) => (
        <MealBlock key={meal.id} meal={meal} />
      ))}
      {supplements.map((meal) => (
        <MealBlock key={meal.id} meal={meal} />
      ))}
    </View>
  )
}

function DayFigures({ plan, dayType }: { plan: NutritionPlan; dayType: NutritionDayType }) {
  const day = dayFigures(plan, dayType)
  const split = energySplit(day)
  const facts = [
    day.proteinG != null ? { value: `${day.proteinG} g`, label: 'protein' } : null,
    day.carbsG != null ? { value: `${day.carbsG} g`, label: 'karb.' } : null,
    day.fatG != null ? { value: `${day.fatG} g`, label: 'yağ' } : null,
    plan.waterLiters != null ? { value: `${String(plan.waterLiters).replace('.', ',')} L`, label: 'su' } : null,
  ].filter((fact): fact is { value: string; label: string } => fact !== null)
  if (day.calories == null && facts.length === 0) return null
  return (
    <View style={{ gap: space.md }}>
      {day.calories != null ? (
        <View style={styles.big}>
          <Text style={styles.calories}>{figure(day.calories)}</Text>
          <Text style={styles.unit}>kcal / gün</Text>
        </View>
      ) : null}
      {split ? (
        <View accessible accessibilityLabel={`Kalorinin yüzde ${split.protein} kadarı protein, ${split.carbs} kadarı karbonhidrat, ${split.fat} kadarı yağ`} style={styles.split}>
          <View style={{ flex: split.protein, backgroundColor: colors.action }} />
          <View style={{ flex: split.carbs, backgroundColor: colors.textPrimary }} />
          <View style={{ flex: split.fat, backgroundColor: '#9a9a9a' }} />
        </View>
      ) : null}
      <View style={styles.facts}>
        {facts.map((fact) => (
          <Text key={fact.label} style={styles.fact}>
            <Text style={styles.factValue}>{fact.value}</Text>
            {` ${fact.label}`}
          </Text>
        ))}
      </View>
    </View>
  )
}

function MealBlock({ meal }: { meal: Meal }) {
  const items = [...meal.items].sort((a, b) => a.displayOrder - b.displayOrder)
  const total = sumOf(items)
  return (
    <View>
      <View style={styles.head}>
        <Text style={styles.name}>
          {upper(meal.name)}
          {meal.timeHint ? <Text style={styles.time}>{`  ${meal.timeHint}`}</Text> : null}
        </Text>
        {total ? <Text style={styles.time}>{`${figure(total.calories)} kcal`}</Text> : null}
      </View>
      {items.length === 0 ? <Text style={[styles.itemNote, { paddingVertical: space.md }]}>Henüz besin eklenmedi.</Text> : null}
      {items.map((item, index) => (
        <View key={item.id} style={[styles.row, index > 0 && styles.divider]}>
          <View style={styles.grow}>
            <Text style={styles.item}>{item.name}</Text>
            {item.note ? <Text style={styles.itemNote}>{item.note}</Text> : null}
          </View>
          <Text style={[styles.amount, !item.amount && { color: colors.textMuted }]}>{item.amount || '—'}</Text>
        </View>
      ))}
      {meal.note ? <Text style={styles.mealNote}>{meal.note}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  big: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  calories: { color: colors.textPrimary, fontSize: 48, lineHeight: 54, fontWeight: '800' },
  unit: { color: colors.textSecondary, fontSize: 17 },
  split: { flexDirection: 'row', gap: 2, height: 10 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: space.md, rowGap: space.xs },
  fact: { color: colors.textSecondary, fontSize: 15 },
  factValue: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: space.md, borderBottomWidth: 2, borderBottomColor: colors.textPrimary, paddingBottom: space.sm },
  name: { color: colors.textPrimary, fontSize: 20, lineHeight: 25, fontWeight: '800', flex: 1, flexBasis: 0, minWidth: 0 },
  time: { color: colors.textSecondary, fontSize: 15, fontWeight: '400' },
  grow: { flex: 1, flexBasis: 0, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingVertical: space.md },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  item: { color: colors.textPrimary, fontSize: 17, lineHeight: 22 },
  itemNote: { color: colors.textSecondary, fontSize: 15, lineHeight: 19 },
  amount: { color: colors.textPrimary, fontSize: 17, lineHeight: 22, fontWeight: '800', maxWidth: '45%', textAlign: 'right' },
  mealNote: { color: colors.textSecondary, fontSize: 15, lineHeight: 20, backgroundColor: colors.surfaceElevated, padding: space.md, borderRadius: radius.md, overflow: 'hidden' },
})
