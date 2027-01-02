import { describe, expect, it } from 'vitest'

import { cardioInput, emptyItemDraft, emptySessionDraft, foodDraftOf, foodInput, itemDraftOf, itemInput, targetsDraftOf, targetsInput } from '@/lib/planDrafts'
import type { NutritionPlan } from '@/types/nutrition'

const plan = {
  name: 'Kesim',
  note: null,
  targetCalories: 2200,
  targetProteinG: 180,
  targetCarbsG: null,
  targetFatG: 70,
  restTargetCalories: null,
  restTargetProteinG: null,
  restTargetCarbsG: null,
  restTargetFatG: null,
  waterLiters: 3.5,
} as unknown as NutritionPlan

describe('nutrition targets', () => {
  it('round-trips a plan, with empty fields as null and water with a comma', () => {
    const draft = targetsDraftOf(plan)
    expect(draft.water).toBe('3,5')
    expect(targetsInput(draft)).toEqual({
      input: {
        name: 'Kesim',
        note: null,
        targetCalories: 2200,
        targetProteinG: 180,
        targetCarbsG: null,
        targetFatG: 70,
        restTargetCalories: null,
        restTargetProteinG: null,
        restTargetCarbsG: null,
        restTargetFatG: null,
        waterLiters: 3.5,
      },
    })
  })

  it('keeps every target in the server’s range', () => {
    expect(targetsInput({ ...targetsDraftOf(plan), calories: '300' })).toEqual({ error: 'Antrenman günü kalorisi 500 ile 10000 arasında olmalı.' })
    expect(targetsInput({ ...targetsDraftOf(plan), restFat: '12,5' })).toEqual({ error: 'Dinlenme günü yağı tam sayı olmalı.' })
    expect(targetsInput({ ...targetsDraftOf(plan), water: '25' })).toEqual({ error: 'Suyu litre olarak yaz (en fazla 20).' })
    expect(targetsInput({ ...targetsDraftOf(plan), name: ' ' })).toEqual({ error: 'Planın adını yaz.' })
  })
})

describe('meal items', () => {
  it('needs a name and keeps numbers whole', () => {
    expect(itemInput(emptyItemDraft())).toEqual({ error: 'Besinin adını yaz.' })
    expect(itemInput({ ...emptyItemDraft(), name: 'Yulaf', amount: '60 g', calories: '230', protein: '8' })).toEqual({
      input: { name: 'Yulaf', amount: '60 g', calories: 230, proteinG: 8, carbsG: null, fatG: null, note: null },
    })
    expect(itemInput({ ...emptyItemDraft(), name: 'Yağ', fat: '600' })).toEqual({ error: 'Yağ 0 ile 500 arasında olmalı.' })
  })

  it('counts the calories from the macros when they are left out', () => {
    expect(itemInput({ ...emptyItemDraft(), name: 'Köfte', protein: '20', fat: '10' })).toMatchObject({ input: { calories: 170 } })
  })

  it('keeps the note of a saved row', () => {
    const { displayOrder: _order, id: _id, ...saved } = { id: 'i', displayOrder: 1, name: 'Yulaf', amount: null, calories: 300, proteinG: 11, carbsG: 53, fatG: 5, note: 'suyla' }
    expect(itemInput(itemDraftOf({ id: 'i', displayOrder: 1, ...saved }))).toEqual({ input: saved })
  })
})

describe('the food list', () => {
  const draft = { ...foodDraftOf(null, 'Anne köftesi'), calories: '210', protein: '17,46', carbs: '8', fat: '12' }

  it('takes a comma and sends one decimal', () => {
    expect(foodInput(draft)).toEqual({ input: { name: 'Anne köftesi', baseUnit: 'g', calories: 210, proteinG: 17.5, carbsG: 8, fatG: 12, unitLabel: null, unitWeight: null } })
    expect(foodInput({ ...draft, unitLabel: 'adet', unitWeight: '35' })).toMatchObject({ input: { unitLabel: 'adet', unitWeight: 35 } })
  })

  it('names what is missing or cannot be right', () => {
    expect(foodInput({ ...draft, name: ' ' })).toEqual({ error: 'Besinin adını yaz.' })
    expect(foodInput({ ...draft, calories: '' })).toHaveProperty('error')
    expect(foodInput({ ...draft, fat: 'az' })).toHaveProperty('error')
    expect(foodInput({ ...draft, carbs: '90' })).toHaveProperty('error')
    expect(foodInput({ ...draft, unitLabel: 'adet' })).toEqual({ error: '1 adet kaç g, onu yaz.' })
    expect(foodInput({ ...draft, unitWeight: '35' })).toHaveProperty('error')
  })
})

describe('cardio sessions', () => {
  it('saves the sessions with blanks as null', () => {
    const result = cardioInput('Kardiyo', '', [{ ...emptySessionDraft(), activity: 'Yürüyüş', minutes: '40', intensity: 'HAFIF' }])
    expect(result).toEqual({
      input: { name: 'Kardiyo', note: null, sessions: [{ id: null, dayLabel: null, activity: 'Yürüyüş', durationMinutes: 40, intensity: 'HAFIF', target: null, note: null }] },
    })
  })

  it('names the session that is wrong', () => {
    expect(cardioInput('K', '', [{ ...emptySessionDraft(), activity: 'Bisiklet', minutes: '700' }])).toEqual({ error: '1. seans: süre 1 ile 600 arasında olmalı.' })
    expect(cardioInput('K', '', [emptySessionDraft()])).toEqual({ error: '1. seans: aktiviteyi yaz.' })
  })
})
