import { describe, expect, it } from 'vitest'

import { macroCells, sheetDays } from '@/lib/nutritionSheet'
import type { Meal, MealItem, NutritionPlan } from '@/types/nutrition'

const item = (name: string, displayOrder: number, calories: number | null): MealItem => ({ id: name, displayOrder, name, amount: '80 g', calories, proteinG: calories === null ? null : 10, carbsG: calories === null ? null : 50, fatG: calories === null ? null : 5, note: null })
const meal = (over: Partial<Meal>): Meal => ({ id: 'm', displayOrder: 1, name: 'Kahvaltı', timeHint: null, note: null, kind: 'MEAL', items: [], dayType: 'TRAINING', ...over })
const plan = (meals: Meal[], over: Partial<NutritionPlan> = {}): NutritionPlan => ({
  id: 'p', name: 'Yağ kaybı', note: null, active: true, targetCalories: null, targetProteinG: null, targetCarbsG: null, targetFatG: null,
  restTargetCalories: null, restTargetProteinG: null, restTargetCarbsG: null, restTargetFatG: null, waterLiters: null, meals, ...over,
}) as NutritionPlan

describe('the printed nutrition plan', () => {
  it('leaves out a day without meals and puts the foods in order', () => {
    const days = sheetDays(plan([meal({ items: [item('Yumurta', 2, 200), item('Yulaf', 1, 300)] })]))
    expect(days.map((day) => day.title)).toEqual(['Antrenman günü'])
    expect(days[0]!.meals[0]!.items.map((food) => food.name)).toEqual(['Yulaf', 'Yumurta'])
  })

  it('shows the figures, the split and the total beside the target', () => {
    const [day] = sheetDays(plan([meal({ items: [item('Yulaf', 1, 1300)] })], { targetCalories: 2200, targetProteinG: 160, targetCarbsG: 245, targetFatG: 60, waterLiters: 3.5 }))
    expect(day!.figures.map((entry) => entry.value)).toEqual(['2.200', '160 g', '245 g', '60 g', '3,5 L'])
    expect(day!.split).toEqual({ protein: 30, carbs: 45, fat: 25 })
    expect(day!.total).toMatchObject({ label: 'Plandaki besinler', written: { calories: 1300 }, target: { calories: 2200 } })
  })

  it('has no macro columns or total for a plan without figures, and says so when only some have them', () => {
    const [bare] = sheetDays(plan([meal({ items: [item('Yulaf', 1, null)] })]))
    expect(bare).toMatchObject({ hasMacros: false, total: null, figures: [], split: null })
    const [some] = sheetDays(plan([meal({ items: [item('Yulaf', 1, 300), item('Salata', 2, null)] })]))
    expect(some!.total).toMatchObject({ label: 'Makrosu yazılan besinler', target: null })
  })

  it('writes the cells of a row, empty where unknown', () => {
    expect(macroCells({ calories: 1280, proteinG: 56, carbsG: 0, fatG: null })).toEqual(['56 g', '0 g', '', '1.280'])
  })
})
