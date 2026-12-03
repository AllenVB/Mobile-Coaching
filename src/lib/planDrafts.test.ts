import { describe, expect, it } from 'vitest'

import { cardioInput, emptyItemDraft, emptySessionDraft, itemInput, targetsDraftOf, targetsInput } from '@/lib/planDrafts'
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
      input: { name: 'Yulaf', amount: '60 g', calories: 230, proteinG: 8, carbsG: null, fatG: null },
    })
    expect(itemInput({ ...emptyItemDraft(), name: 'Yağ', fat: '600' })).toEqual({ error: 'Yağ 0 ile 500 arasında olmalı.' })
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
