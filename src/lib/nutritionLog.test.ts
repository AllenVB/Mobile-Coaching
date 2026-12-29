import { describe, expect, it } from 'vitest'

import type { NutritionPlan } from '@/types/nutrition'
import {
  checkWeek,
  dayToRepeat,
  targetGapText,
  eatenOf,
  intakeDraftOf,
  macroCalories,
  macrosLine,
  macrosOf,
  missingWeeks,
  percentTotalText,
  remainingMacrosText,
  validateActivity,
  repeatedDraft,
  validateIntake,
  wholeOrNull,
  type IntakeDraft,
} from './nutritionLog'
import type { Intake } from '@/types/intake'

const empty: IntakeDraft = { dayType: '', calories: '', carbs: '', fat: '', protein: '', water: '' }

describe('daily intake', () => {
  it('asks for the kind of day, then the calories', () => {
    expect(validateIntake('2026-12-18', { ...empty, calories: '2400' })).toEqual({ error: 'Önce o günün antrenman mı dinlenme günü mü olduğunu seç.' })
    expect(validateIntake('2026-12-18', { ...empty, dayType: 'ANTRENMAN' })).toEqual({ error: 'O gün aldığın kaloriyi yaz (0 – 20.000).' })
    expect(validateIntake('2026-12-18', { ...empty, dayType: 'ANTRENMAN', calories: '25000' })).toHaveProperty('error')
  })

  it('refuses a bad macro or too much water', () => {
    expect(validateIntake('2026-12-18', { ...empty, dayType: 'DINLENME', calories: '2000', fat: 'çok' })).toHaveProperty('error')
    expect(validateIntake('2026-12-18', { ...empty, dayType: 'DINLENME', calories: '2000', water: '25' })).toHaveProperty('error')
  })

  it('rounds the grams and keeps the litres', () => {
    expect(validateIntake('2026-12-18', { dayType: 'ANTRENMAN', calories: '2400,4', carbs: '250,6', fat: '', protein: '160', water: '3,5' })).toEqual({
      input: { consumedOn: '2026-12-18', calories: 2400, carbsG: 251, fatG: null, proteinG: 160, waterLiters: 3.5, dayType: 'ANTRENMAN' },
    })
  })

  it('counts eaten calories by macros first', () => {
    expect(macroCalories({ carbs: '', fat: '', protein: '' })).toBeNull()
    expect(macroCalories({ carbs: '100', fat: '50', protein: '100' })).toBe(1250)
    expect(eatenOf({ ...empty, calories: '1800' })).toBe(1800)
    expect(eatenOf({ ...empty, calories: '1800', protein: '100' })).toBe(400)
  })

  it('says what is left of each macro target', () => {
    const targets = { calories: 2500, carbsG: 300, fatG: null, proteinG: 150 }
    expect(remainingMacrosText(targets, { ...empty, carbs: '120', protein: '165' })).toBe('Karbonhidrat 180 g · Protein 15 g fazla')
    expect(remainingMacrosText({ calories: 2500, carbsG: null, fatG: null, proteinG: null }, empty)).toBeNull()
    expect(remainingMacrosText(null, empty)).toBeNull()
  })

  it('opens a saved day with its values', () => {
    const saved = { dayType: 'DINLENME', calories: 2100, carbsG: 200, fatG: null, proteinG: 150, waterLiters: 2.5 } as Intake
    expect(intakeDraftOf(saved)).toEqual({ dayType: 'DINLENME', calories: '2100', carbs: '200', fat: '', protein: '150', water: '2,5' })
    expect(intakeDraftOf(undefined)).toEqual(empty)
    expect(macrosLine(saved)).toBe('200 / — / 150')
  })
})

describe('repeating a day', () => {
  const row = (consumedOn: string, dayType: Intake['dayType'] = 'DINLENME') =>
    ({ id: consumedOn, consumedOn, dayType, calories: 2100, carbsG: 200, fatG: 60, proteinG: 150, waterLiters: 2.5 }) as Intake

  it('takes the last day written before it, not a later or a very old one', () => {
    const rows = [row('2026-12-30'), row('2026-12-28'), row('2026-12-25')]
    expect(dayToRepeat(rows, '2026-12-29')?.consumedOn).toBe('2026-12-28')
    expect(dayToRepeat([row('2026-12-01')], '2026-12-29')).toBeNull()
    expect(dayToRepeat([], '2026-12-29')).toBeNull()
  })

  it('copies the food and lets a logged workout decide the kind of day', () => {
    expect(repeatedDraft(row('2026-12-28'), false)).toEqual({ dayType: 'DINLENME', calories: '2100', carbs: '200', fat: '60', protein: '150', water: '2,5' })
    expect(repeatedDraft(row('2026-12-28'), true).dayType).toBe('ANTRENMAN')
  })
})

describe('activity', () => {
  it('reads thousands dots and needs one of the two', () => {
    expect(wholeOrNull('9.500', 200000)).toBe(9500)
    expect(wholeOrNull('12,5', 200000)).toBe('invalid')
    expect(validateActivity('2026-12-18', { steps: '', cardio: '' })).toHaveProperty('error')
    expect(validateActivity('2026-12-18', { steps: '', cardio: '2000' })).toHaveProperty('error')
    expect(validateActivity('2026-12-18', { steps: '9.500', cardio: '' })).toEqual({ input: { performedOn: '2026-12-18', steps: 9500, cardioMinutes: null } })
  })
})

describe('weekly album', () => {
  it('splits the week into grams and a daily average', () => {
    expect(macrosOf(14000, 50, 25, 25)).toEqual({ calories: 14000, carbsG: 1750, fatG: 388.9, proteinG: 875 })
    expect(macrosOf(14000, 50, 25, 25, 7)).toEqual({ calories: 2000, carbsG: 250, fatG: 55.6, proteinG: 125 })
  })

  it('needs whole calories and percents that add up to 100', () => {
    expect(checkWeek({ calories: '', carbs: '50', fat: '25', protein: '25' })).toMatchObject({ ok: false, total: 100 })
    expect(checkWeek({ calories: '14000', carbs: '50', fat: '25', protein: '' })).toMatchObject({ ok: false, total: 75 })
    expect(checkWeek({ calories: '14000', carbs: '50', fat: '30', protein: '25' })).toEqual({ ok: false, error: 'Yüzdelerin toplamı 100 olmalı (şu an 105).', total: 105 })
    expect(checkWeek({ calories: '14000', carbs: '50', fat: '25', protein: '25' })).toMatchObject({ ok: true, daily: { calories: 2000 } })
    expect(percentTotalText(80)).toEqual({ text: 'Toplam %80 — 20 puan eksik', tone: 'short' })
    expect(percentTotalText(110).tone).toBe('over')
  })

  it('offers the latest missed weeks, not this one', () => {
    const weeks = ['w0', 'w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8', 'w9']
    expect(missingWeeks(weeks, new Set(['w2', 'w4']))).toEqual(['w1', 'w3', 'w5', 'w6'])
  })
})

describe('coach read of a logged day', () => {
  const plan = { targetCalories: 2200, restTargetCalories: 1900 } as NutritionPlan
  const day = { calories: 2000, proteinG: null, carbsG: null, fatG: null }
  it('compares with the target of the chosen day type', () => {
    expect(targetGapText({ ...day, dayType: 'ANTRENMAN' }, plan)).toEqual({ text: 'hedefe 200 kcal kaldı', over: false })
    expect(targetGapText({ ...day, dayType: 'DINLENME' }, plan)).toEqual({ text: 'hedefi 100 kcal aştı', over: true })
  })
  it('has nothing to say without a day type or a plan', () => {
    expect(targetGapText({ ...day, dayType: null }, plan)).toBeNull()
    expect(targetGapText({ ...day, dayType: 'ANTRENMAN' }, null)).toBeNull()
  })
})
