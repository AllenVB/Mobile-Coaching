import { energySplit, isCounted } from '@/lib/foods'
import {
  DAY_TYPES,
  dayFigures,
  hasTargets,
  planTotals,
  splitBlocks,
  targetsOf,
  type DayTargets,
  type MacroTotals,
  type Meal,
  type NutritionPlan,
} from '@/types/nutrition'

/**
 * The same file as the website's (s2000Coaching → frontend/src/lib/nutritionSheet.ts); keep the two the same.
 */

/** One kind of day of the printed nutrition plan, decided here so the website's and the phone's PDF say the same. */
export interface SheetDay {
  /** "Antrenman günü" */
  title: string
  figures: { value: string; label: string }[]
  split: { protein: number; carbs: number; fat: number } | null
  /** False for a plan written without any figures: its tables then have no empty macro columns. */
  hasMacros: boolean
  meals: Meal[]
  supplements: Meal[]
  /** What the foods add up to beside the target; null without figures. */
  total: { label: string; written: MacroTotals; target: DayTargets | null } | null
}

const figure = (value: number) => value.toLocaleString('tr-TR')
const inOrder = (meal: Meal): Meal => ({ ...meal, items: [...meal.items].sort((a, b) => a.displayOrder - b.displayOrder) })

/** The days that have something written, training days first. */
export function sheetDays(plan: NutritionPlan): SheetDay[] {
  return DAY_TYPES.flatMap(({ value: dayType, short }) => {
    const { meals, supplements } = splitBlocks(plan, dayType)
    if (meals.length === 0 && supplements.length === 0) return []
    const day = dayFigures(plan, dayType)
    const targets = targetsOf(plan, dayType)
    const foods = meals.flatMap((meal) => meal.items)
    const hasMacros = foods.some(isCounted)
    return {
      title: short,
      figures: [
        day.calories !== null ? { value: figure(day.calories), label: 'kcal / gün' } : null,
        day.proteinG !== null ? { value: `${day.proteinG} g`, label: 'Protein' } : null,
        day.carbsG !== null ? { value: `${day.carbsG} g`, label: 'Karbonhidrat' } : null,
        day.fatG !== null ? { value: `${day.fatG} g`, label: 'Yağ' } : null,
        plan.waterLiters !== null ? { value: `${String(plan.waterLiters).replace('.', ',')} L`, label: 'Su' } : null,
      ].filter((entry) => entry !== null),
      split: energySplit(day),
      hasMacros,
      meals: meals.map(inOrder),
      supplements: supplements.map(inOrder),
      total: hasMacros
        ? {
            label: foods.every(isCounted) ? 'Plandaki besinler' : 'Makrosu yazılan besinler',
            written: planTotals(plan, dayType),
            target: hasTargets(targets) ? targets : null,
          }
        : null,
    }
  })
}

/** A table's four macro cells, "56 g", "0 g", "6 g", "278"; empty where nothing is known. */
export function macroCells(macros: DayTargets): string[] {
  const grams = (value: number | null) => (value === null ? '' : `${value} g`)
  return [grams(macros.proteinG), grams(macros.carbsG), grams(macros.fatG), macros.calories === null ? '' : figure(macros.calories)]
}
