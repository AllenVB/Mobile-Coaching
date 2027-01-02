import { describe, expect, it } from 'vitest'

import {
  calorieTile,
  caloriesOf,
  comparisonText,
  membershipStatus,
  recentNutrition,
  recentWorkouts,
  renewalTone,
  signedText,
  summariseMonth,
  todayCalories,
  weekCircles,
  weightTile,
} from './home'
import type { Intake } from '@/types/intake'
import type { NutritionPlan } from '@/types/nutrition'
import type { WorkoutLog } from '@/types/training'

const plan = { targetCalories: 2600, restTargetCalories: 2200 } as NutritionPlan

function intake(consumedOn: string, extra: Partial<Intake> = {}): Intake {
  return {
    id: consumedOn,
    consumedOn,
    calories: 2000,
    proteinG: null,
    carbsG: null,
    fatG: null,
    sodiumMg: null,
    note: null,
    updatedAt: consumedOn,
    waterLiters: null,
    dayType: null,
    ...extra,
  }
}

describe('membership', () => {
  it('words the days left and only warns in the last two weeks', () => {
    expect(membershipStatus({ daysLeft: 12 })).toBe('12 gün kaldı.')
    expect(membershipStatus({ daysLeft: 0 })).toBe('Süren bugün doluyor.')
    expect(membershipStatus({ daysLeft: -3 })).toBe('Süren 3 gün önce doldu.')
    expect(renewalTone({ daysLeft: 15 })).toBeNull()
    expect(renewalTone({ daysLeft: 14 })).toBe('ending')
    expect(renewalTone({ daysLeft: -1 })).toBe('ended')
    expect(renewalTone(null)).toBeNull()
  })
})

describe('todayCalories', () => {
  it('needs a plan', () => {
    expect(todayCalories(null, [], '2026-12-18', false)).toEqual({ state: 'no-plan' })
  })

  it('shows both targets until the kind of day is known', () => {
    expect(todayCalories(plan, [], '2026-12-18', false)).toEqual({ state: 'both', training: 2600, rest: 2200 })
  })

  it('counts a logged workout as a training day, with nothing eaten yet', () => {
    expect(todayCalories(plan, [], '2026-12-18', true)).toEqual({ state: 'day', kind: 'ANTRENMAN', target: 2600, eaten: null, left: null })
  })

  it('takes the chosen kind and what is left, by macros when written', () => {
    const rows = [intake('2026-12-18', { dayType: 'DINLENME', proteinG: 150, carbsG: 200, fatG: 60 })]
    expect(todayCalories(plan, rows, '2026-12-18', true)).toEqual({ state: 'day', kind: 'DINLENME', target: 2200, eaten: 1940, left: 260 })
  })
})

describe('caloriesOf', () => {
  it('prefers the macros and falls back to the figure', () => {
    expect(caloriesOf({ calories: 1800, proteinG: null, carbsG: null, fatG: null })).toBe(1800)
    expect(caloriesOf({ calories: 1800, proteinG: 100, carbsG: 100, fatG: 50 })).toBe(1250)
  })
})

describe('weekCircles', () => {
  it('runs Monday to Sunday and marks trained, today and future days', () => {
    const week = weekCircles(new Set(['2026-12-15']), '2026-12-18')
    expect(week.start).toBe('2026-12-14')
    expect(week.end).toBe('2026-12-20')
    expect(week.days.map((day) => day.name)).toEqual(['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'])
    expect(week.days[1].trained).toBe(true)
    expect(week.days[4]).toMatchObject({ today: true, future: false })
    expect(week.days[5].future).toBe(true)
    expect(weekCircles(new Set(), '2026-12-18', 1).start).toBe('2026-12-07')
  })
})

describe('recent records', () => {
  it('lists the newest workouts with distinct exercises and sets', () => {
    const logs = [
      { id: 'a', dayId: 'd', dayName: 'İtiş', performedOn: '2026-12-10', note: null, sets: [{ planExerciseId: 'x' }, { planExerciseId: 'x' }, { planExerciseId: 'y' }] },
      { id: 'b', dayId: 'd', dayName: 'Çekiş', performedOn: '2026-12-12', note: null, sets: [], coachReaction: '🔥' },
    ] as unknown as WorkoutLog[]
    expect(recentWorkouts(logs)).toEqual([
      { id: 'b', date: '2026-12-12', dayName: 'Çekiş', exercises: 0, sets: 0, reaction: '🔥' },
      { id: 'a', date: '2026-12-10', dayName: 'İtiş', exercises: 2, sets: 3, reaction: null },
    ])
  })

  it('keeps the last seven days that have an entry or a meal photo', () => {
    const rows = recentNutrition('2026-12-18', [intake('2026-12-17', { waterLiters: 2.5 }), intake('2026-12-01')], ['2026-12-18', '2026-12-18', '2026-12-17'])
    expect(rows).toEqual([
      { date: '2026-12-18', calories: null, waterLiters: null, meals: 2 },
      { date: '2026-12-17', calories: 2000, waterLiters: 2.5, meals: 1 },
    ])
  })
})

describe('summariseMonth', () => {
  it('counts trained days in the last thirty, the thirty before and the active weeks', () => {
    const summary = summariseMonth(['2026-12-18', '2026-12-18', '2026-12-10', '2026-11-25', '2026-11-10', '2026-12-25'], '2026-12-18')
    expect(summary).toEqual({ workoutDays: 3, previousWorkoutDays: 1, activeWeeks: 3 })
    expect(comparisonText(summary)).toBe('önceki 30 güne göre +2')
    expect(comparisonText({ workoutDays: 0, previousWorkoutDays: 0, activeWeeks: 0 })).toBeNull()
    expect(comparisonText({ workoutDays: 2, previousWorkoutDays: 2, activeWeeks: 1 })).toBe('önceki 30 günle aynı')
  })

  it('writes the weight change with its sign', () => {
    expect(signedText(-0.84)).toBe('−0,8')
    expect(signedText(1.5)).toBe('+1,5')
    expect(weightTile([])).toEqual({ value: '—', hint: 'ölçü kaydı gerekir' })
    expect(weightTile([80])).toEqual({ value: '80 kg', hint: 'son kayıt' })
    expect(weightTile([82, 80.5, 79.7])).toEqual({ value: '−0,8 kg', hint: 'önceki kayda göre' })
  })
})

describe('calorieTile', () => {
  it('shows what is left once something is written today', () => {
    expect(calorieTile({ state: 'day', kind: 'ANTRENMAN', target: 2300, eaten: 1382, left: 918 })).toEqual({ value: '918', unit: 'kcal', hint: 'Bugün kalan' })
    expect(calorieTile({ state: 'day', kind: 'ANTRENMAN', target: 2300, eaten: 2450, left: -150 })).toEqual({ value: '150', unit: 'kcal', hint: 'Hedefi aştın' })
    expect(calorieTile({ state: 'day', kind: 'DINLENME', target: null, eaten: 1900, left: null })).toEqual({ value: '1.900', unit: 'kcal', hint: 'Bugün yediğin' })
  })

  it('shows the target before that, with the rest day when it differs', () => {
    expect(calorieTile({ state: 'day', kind: 'ANTRENMAN', target: 2300, eaten: null, left: null })).toEqual({ value: '2.300', unit: 'kcal', hint: 'Bugünün hedefi' })
    expect(calorieTile({ state: 'both', training: 2300, rest: 2050 })).toEqual({ value: '2.300', unit: 'kcal', hint: 'Dinlenme günü 2.050' })
    expect(calorieTile({ state: 'both', training: null, rest: 2050 })).toEqual({ value: '2.050', unit: 'kcal', hint: 'Bugünün hedefi' })
  })

  it('asks for an entry when there is no plan or target', () => {
    for (const none of [{ state: 'no-plan' }, { state: 'both', training: null, rest: null }, { state: 'day', kind: 'ANTRENMAN', target: null, eaten: null, left: null }] as const) {
      expect(calorieTile(none)).toEqual({ value: '—', hint: 'Kalorini gir' })
    }
  })
})
