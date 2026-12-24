import { describe, expect, it } from 'vitest'

import { daysBetween, labelledMarks, monthsBefore, pointsInRange, trackedDays, weightSummary } from '@/lib/weightTracking'
import type { WorkoutLog } from '@/types/training'

const log = (performedOn: string, dayName: string, sets: [string, number, number | null][]): WorkoutLog => ({
  id: `${performedOn}-${dayName}`,
  dayId: `${performedOn}-${dayName}`,
  dayName,
  performedOn,
  note: null,
  sets: sets.map(([exerciseName, reps, weightKg], index) => ({ planExerciseId: exerciseName + performedOn, exerciseName, setNumber: index + 1, reps, weightKg, rpe: null })),
})

describe('trackedDays', () => {
  it('keeps the heaviest set of each workout, oldest first, across programmes', () => {
    const days = trackedDays([
      log('2026-12-10', 'İtiş', [['Bench Press', 12, 20], ['Bench Press', 6, 30], ['Bench Press', 8, 30]]),
      log('2026-11-10', 'itiş ', [['bench press', 10, 25]]),
    ])
    expect(days).toHaveLength(1)
    expect(days[0].name).toBe('İtiş')
    expect(days[0].exercises[0].points).toEqual([
      { on: '2026-11-10', weightKg: 25, reps: 10 },
      { on: '2026-12-10', weightKg: 30, reps: 8 },
    ])
  })

  it('keeps the same exercise of two days apart and puts the latest day first', () => {
    const days = trackedDays([log('2026-12-01', 'Gün 1', [['Squat', 5, 100]]), log('2026-12-03', 'Gün 2', [['Squat', 10, 70]])])
    expect(days.map((day) => [day.name, day.exercises[0].points.length, day.exercises[0].points[0].weightKg])).toEqual([
      ['Gün 2', 1, 70],
      ['Gün 1', 1, 100],
    ])
  })

  it('lists an exercise without weights, with no points, and skips a workout without sets', () => {
    const days = trackedDays([log('2026-12-01', 'Gün 1', [['Barfiks', 8, null], ['Dips', 0, 10]]), log('2026-12-02', 'Boş', [])])
    expect(days).toHaveLength(1)
    expect(days[0].exercises.map((exercise) => exercise.points)).toEqual([[], []])
  })
})

describe('pointsInRange and weightSummary', () => {
  const points = [
    { on: '2026-07-01', weightKg: 20, reps: 10 },
    { on: '2026-10-24', weightKg: 25, reps: 10 },
    { on: '2026-11-24', weightKg: 32.5, reps: 8 },
    { on: '2026-12-20', weightKg: 30, reps: 8 },
  ]

  it('cuts to one, three and six months', () => {
    expect([1, 3, 6].map((months) => pointsInRange(points, '2026-12-24', months as 1 | 3 | 6).length)).toEqual([2, 3, 4])
  })

  it('says where it started, where it is and the highest', () => {
    expect(weightSummary(points)).toMatchObject({ change: 10, percent: 50, highest: { weightKg: 32.5 } })
    expect(weightSummary([])).toBeNull()
  })
})

describe('labelledMarks', () => {
  it('always labels the first and last, and others where there is room', () => {
    expect([...labelledMarks([0, 10, 40, 80, 90], 30)]).toEqual([0, 2, 4])
    expect([...labelledMarks([0, 5], 30)]).toEqual([0, 1])
    expect([...labelledMarks([7], 30)]).toEqual([0])
  })
})

describe('date helpers', () => {
  it('steps back whole months and counts days', () => {
    expect(monthsBefore('2026-05-31', 3)).toBe('2026-02-28')
    expect(monthsBefore('2026-02-15', 3)).toBe('2025-11-15')
    expect(daysBetween('2026-10-20', '2026-11-03')).toBe(14)
  })
})
