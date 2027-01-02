import { describe, expect, it } from 'vitest'

import { dayFigures, type Meal, type MealItem, type NutritionPlan } from '@/types/nutrition'

const item = (calories: number | null): MealItem => ({ id: 'i', displayOrder: 1, name: 'Yulaf', amount: '80 g', calories, proteinG: calories === null ? null : 10, carbsG: calories === null ? null : 50, fatG: calories === null ? null : 5, note: null })
const meal = (items: MealItem[], kind: Meal['kind'] = 'MEAL'): Meal => ({ id: 'm', displayOrder: 1, name: 'Kahvaltı', timeHint: null, note: null, kind, items, dayType: 'TRAINING' })
const plan = (meals: Meal[], targetCalories: number | null = null) => ({ targetCalories, targetProteinG: null, targetCarbsG: null, targetFatG: null, meals }) as unknown as NutritionPlan

describe('dayFigures', () => {
  it('shows the coach’s targets when there are any', () => {
    expect(dayFigures(plan([meal([item(300)])], 2200), 'TRAINING').calories).toBe(2200)
  })

  it('adds the foods up only when every one of them is counted', () => {
    expect(dayFigures(plan([meal([item(300), item(200)]), meal([item(null)], 'SUPPLEMENT')]), 'TRAINING')).toEqual({ calories: 500, proteinG: 20, carbsG: 100, fatG: 10 })
    expect(dayFigures(plan([meal([item(300), item(null)])]), 'TRAINING').calories).toBeNull()
    expect(dayFigures(plan([]), 'TRAINING').calories).toBeNull()
  })
})
