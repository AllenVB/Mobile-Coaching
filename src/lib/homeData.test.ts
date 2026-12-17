import { describe, expect, it } from 'vitest'

import { caloriesOf, comparisonText, membershipStatus, recentNutrition, recentWorkouts, summariseMonth, weekDays } from '@/lib/homeData'
import type { Intake } from '@/types/intake'
import type { WorkoutLog } from '@/types/training'

const intake = (consumedOn: string, extra: Partial<Intake> = {}): Intake => ({
  id: consumedOn, consumedOn, calories: 2000, proteinG: null, carbsG: null, fatG: null, sodiumMg: null, note: null, updatedAt: '', waterLiters: null, dayType: null, ...extra,
})

const log = (id: string, performedOn: string, planExerciseIds: string[]): WorkoutLog =>
  ({ id, performedOn, dayName: 'Sırt', coachReaction: null, sets: planExerciseIds.map((planExerciseId) => ({ planExerciseId })) }) as unknown as WorkoutLog

describe('home data', () => {
  it('takes calories from the macros when written, else the typed figure', () => {
    expect(caloriesOf({ calories: 2000, proteinG: 100, carbsG: 200, fatG: 50 })).toBe(1650)
    expect(caloriesOf({ calories: 2000, proteinG: null, carbsG: null, fatG: null })).toBe(2000)
  })

  it('lists the newest workouts first with exercise and set counts', () => {
    const rows = recentWorkouts([log('a', '2026-12-01', ['x']), log('b', '2026-12-05', ['x', 'x', 'y'])], 5)
    expect(rows.map((row) => row.id)).toEqual(['b', 'a'])
    expect(rows[0]).toMatchObject({ exercises: 2, sets: 3 })
  })

  it('keeps only the days of the last week that have an entry or a meal photo', () => {
    const rows = recentNutrition('2026-12-16', [intake('2026-12-16', { waterLiters: 3 }), intake('2026-12-01')], ['2026-12-14', '2026-12-14'])
    expect(rows.map((row) => row.date)).toEqual(['2026-12-16', '2026-12-14'])
    expect(rows[1]).toMatchObject({ calories: null, meals: 2 })
  })

  it('draws the week Monday to Sunday and marks trained, today and future days', () => {
    const days = weekDays(new Set(['2026-12-14', '2026-12-16']), '2026-12-16')
    expect(days.map((day) => day.date)[0]).toBe('2026-12-14')
    expect(days.filter((day) => day.trained).map((day) => day.name)).toEqual(['Pzt', 'Çar'])
    expect(days[2].today).toBe(true)
    expect(days[3].future).toBe(true)
    expect(weekDays(new Set(), '2026-12-16', 1)[0].date).toBe('2026-12-07')
  })

  it('counts the last thirty days against the thirty before', () => {
    const summary = summariseMonth(['2026-12-16', '2026-12-10', '2026-12-10', '2026-11-10', '2026-10-25', '2026-12-17'], '2026-12-16')
    expect(summary).toEqual({ workoutDays: 2, previousWorkoutDays: 2, activeWeeks: 1 })
    expect(comparisonText(0)).toBe('önceki 30 günle aynı')
    expect(comparisonText(2)).toBe('önceki 30 güne göre +2')
    expect(comparisonText(-1)).toBe('önceki 30 güne göre -1')
  })

  it('says where the membership stands', () => {
    expect(membershipStatus({ daysLeft: -3 })).toBe('Süren 3 gün önce doldu.')
    expect(membershipStatus({ daysLeft: 0 })).toBe('Süren bugün doluyor.')
    expect(membershipStatus({ daysLeft: 12 })).toBe('12 gün kaldı.')
  })
})
