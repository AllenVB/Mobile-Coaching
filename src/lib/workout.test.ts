import { describe, expect, it } from 'vitest'

import { buildWorkout, copyWeights, dateLabel, previousSets, previousText, seedCells, shiftDay, suggestedDayId, todayIso } from '@/lib/workout'
import type { PlanDay, PlanExercise, WorkoutLog } from '@/types/training'

function exercise(id: string, name: string, fields: Partial<PlanExercise> = {}): PlanExercise {
  return { id, exercise: { id: `x-${id}`, name }, displayOrder: 0, setCount: 3, reps: '8-12', targetWeightKg: null, restSeconds: null, note: null, lastPerformed: [], ...fields } as PlanExercise
}

const day = {
  id: 'd1',
  name: 'Push',
  dayOrder: 0,
  note: null,
  exercises: [exercise('a', 'Incline Press', { setReps: ['10', '8'], displayOrder: 0 }), exercise('b', 'Chest Fly', { displayOrder: 1 })],
} as unknown as PlanDay

function log(performedOn: string, sets: Partial<WorkoutLog['sets'][number]>[]): WorkoutLog {
  return {
    id: performedOn,
    dayId: 'd1',
    dayName: 'Push',
    performedOn,
    note: null,
    sets: sets.map((set) => ({ planExerciseId: 'a', exerciseName: 'Incline Press', setNumber: 1, reps: 10, weightKg: null, rpe: null, ...set })),
  }
}

describe('workout logging', () => {
  it('reads today on an Istanbul clock and moves between days', () => {
    expect(todayIso(new Date('2026-12-01T22:30:00Z'))).toBe('2026-12-02')
    expect(shiftDay('2026-12-01', -1)).toBe('2026-11-30')
    expect(dateLabel('2026-12-01', '2026-12-01')).toBe('Bugün')
    expect(dateLabel('2026-11-30', '2026-12-01')).toBe('Dün')
    expect(dateLabel('2026-11-25', '2026-12-01')).toContain('25 Kasım')
  })

  it('gives one box per set, filled from a log already saved for that date', () => {
    const cells = seedCells(day, log('2026-12-01', [{ setNumber: 2, reps: 8, weightKg: 62.5 }]))
    expect(cells.a).toEqual([
      { reps: '', weightKg: '' },
      { reps: '8', weightKg: '62,5' },
    ])
    expect(cells.b).toHaveLength(3)
  })

  it('finds last time before the date, by exercise and then by name', () => {
    const logs = [
      log('2026-11-20', [{ setNumber: 1, reps: 12, weightKg: 60 }, { setNumber: 2, reps: 10, weightKg: 62.5 }]),
      log('2026-11-27', [{ planExerciseId: 'old', setNumber: 1, reps: 9, weightKg: 65 }]),
      log('2026-12-01', [{ setNumber: 1, reps: 1, weightKg: 1 }]),
    ]
    const byPlan = previousSets(logs, { planExerciseId: 'a', name: 'Incline Press' }, '2026-12-01')
    expect(byPlan?.performedOn).toBe('2026-11-20')
    expect(previousText(byPlan!)).toBe('12 × 60 kg · 10 × 62,5 kg')
    expect(previousSets(logs, { planExerciseId: 'new', name: ' Incline Press ' }, '2026-12-01')?.performedOn).toBe('2026-11-27')
    expect(previousSets(logs, { planExerciseId: 'a', name: 'x' }, '2026-11-01')).toBeNull()
  })

  it("copies last time's weights only into empty kg boxes", () => {
    const previous = { performedOn: '2026-11-20', sets: [{ setNumber: 1, reps: 12, weightKg: 60 }, { setNumber: 2, reps: 10, weightKg: 62.5 }] }
    expect(copyWeights([{ reps: '', weightKg: '' }, { reps: '', weightKg: '70' }], previous)).toEqual([
      { reps: '', weightKg: '60' },
      { reps: '', weightKg: '70' },
    ])
  })

  it('builds the request, skipping sets without reps and reading 62,5', () => {
    const result = buildWorkout(day, '2026-12-01', { a: [{ reps: '10', weightKg: '62,5' }, { reps: '', weightKg: '70' }], b: [{ reps: '12', weightKg: '' }] }, '  ')
    expect(result).toEqual({
      input: {
        dayId: 'd1',
        performedOn: '2026-12-01',
        note: null,
        sets: [
          { planExerciseId: 'a', setNumber: 1, reps: 10, weightKg: 62.5 },
          { planExerciseId: 'b', setNumber: 1, reps: 12, weightKg: null },
        ],
      },
    })
  })

  it('says in Turkish what is wrong', () => {
    expect(buildWorkout(day, '2026-12-01', { a: [{ reps: '', weightKg: '' }] }, null)).toEqual({ error: 'En az bir setin tekrar sayısını yaz.' })
    expect(buildWorkout(day, '2026-12-01', { a: [{ reps: '8,5', weightKg: '' }] }, null)).toEqual({ error: 'Incline Press 1. set: tekrar sayısını tam sayı olarak yaz.' })
    expect(buildWorkout(day, '2026-12-01', { a: [{ reps: '8', weightKg: 'abc' }] }, null)).toEqual({ error: 'Incline Press 1. set: kiloyu 0 ile 999 arasında yaz (örn. 62,5).' })
  })
})

describe('suggested day for quick logging', () => {
  const days = ['a', 'b', 'c']

  it('opens the day already logged today', () => {
    expect(suggestedDayId(days, [{ dayId: 'b', performedOn: '2026-12-03' }], '2026-12-03')).toBe('b')
  })

  it('goes on from the last logged day and wraps round to the first', () => {
    expect(suggestedDayId(days, [{ dayId: 'a', performedOn: '2026-12-01' }, { dayId: 'b', performedOn: '2026-12-02' }], '2026-12-03')).toBe('c')
    expect(suggestedDayId(days, [{ dayId: 'c', performedOn: '2026-12-02' }], '2026-12-03')).toBe('a')
  })

  it('ignores logs of other plans and logs after the date, and starts at the first day', () => {
    expect(suggestedDayId(days, [{ dayId: 'eski', performedOn: '2026-12-02' }, { dayId: 'b', performedOn: '2026-12-05' }], '2026-12-03')).toBe('a')
    expect(suggestedDayId([], [], '2026-12-03')).toBeNull()
  })
})
