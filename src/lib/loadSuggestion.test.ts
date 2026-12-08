import { describe, expect, it } from 'vitest'

import { fillWeight, nextLoads, parseRepRange, repTargetOf, sessionsBefore, suggestLoad, workingSets } from '@/lib/loadSuggestion'
import type { PreviousSets } from '@/lib/workout'
import type { PlanDay, PlanExercise, WorkoutLog } from '@/types/training'

function previous(...sets: [number | null, number, number?][]): PreviousSets {
  return { performedOn: '2026-12-01', sets: sets.map(([weightKg, reps, rpe], index) => ({ setNumber: index + 1, weightKg, reps, ...(rpe ? { rpe } : {}) })) }
}

describe('parseRepRange', () => {
  it('reads a number or a range and nothing else', () => {
    expect(parseRepRange('8-10')).toEqual([8, 10])
    expect(parseRepRange(' 8 – 12 ')).toEqual([8, 12])
    expect(parseRepRange('12')).toEqual([12, 12])
    expect(parseRepRange('AMRAP')).toBeNull()
    expect(parseRepRange('12-10-8')).toBeNull()
    expect(parseRepRange('10-8')).toBeNull()
    expect(parseRepRange(null)).toBeNull()
  })
})

describe('suggestLoad', () => {
  it('adds 2,5 kg when every working set reached the top of the range', () => {
    const suggestion = suggestLoad(previous([40, 12], [60, 10], [60, 10], [60, 10]), '8-10', 3)
    expect(suggestion).toMatchObject({ kind: 'INCREASE', nextWeightKg: 62.5 })
    expect(suggestion.text).toBe('Geçen sefer çalışma setlerinin hepsinde üst hedefi (10 tekrar) yaptın; bugün 62,5 kg dene.')
  })

  it('adds 5 kg from 100 kg up', () => {
    expect(suggestLoad(previous([100, 8], [100, 8]), '6-8', 2).nextWeightKg).toBe(105)
  })

  it('holds the weight when a working set fell below the range', () => {
    const suggestion = suggestLoad(previous([60, 10], [60, 7]), '8-10', 2)
    expect(suggestion).toMatchObject({ kind: 'HOLD', nextWeightKg: 60 })
    expect(suggestion.text).toContain('alt hedefin (8) altında')
  })

  it('holds inside the range until the top is reached', () => {
    expect(suggestLoad(previous([60, 10], [60, 9]), '8-10', 2).text).toContain('üst hedefe (10) ulaşana kadar 60 kg')
  })

  it('holds after a very hard session and does not add on a hard-but-done one', () => {
    expect(suggestLoad(previous([60, 10, 10], [60, 10, 9.5]), '8-10', 2)).toMatchObject({ kind: 'HOLD', nextWeightKg: 60 })
    expect(suggestLoad(previous([60, 10, 9], [60, 10, 9]), '8-10', 2).kind).toBe('HOLD')
    expect(suggestLoad(previous([60, 10, 8], [60, 10, 8]), '8-10', 2).kind).toBe('INCREASE')
  })

  it('says when it rests on one workout', () => {
    expect(suggestLoad(previous([60, 10]), '8-10', 1).text).toContain('(yalnızca 1 antrenmana dayanıyor)')
  })

  it('gives no weight without a numeric target or a logged weight', () => {
    expect(suggestLoad(previous([60, 10]), 'AMRAP', 2)).toMatchObject({ kind: 'INSUFFICIENT', nextWeightKg: null })
    expect(suggestLoad(previous([null, 10]), '8-10', 2)).toMatchObject({ kind: 'INSUFFICIENT', nextWeightKg: null })
    expect(suggestLoad(null, '8-10', 0).kind).toBe('INSUFFICIENT')
  })
})

describe('sessionsBefore', () => {
  const log = (performedOn: string, planExerciseId: string, exerciseName: string): WorkoutLog => ({
    id: performedOn,
    dayId: 'd',
    dayName: 'Gün',
    performedOn,
    note: null,
    sets: [{ planExerciseId, exerciseName, setNumber: 1, reps: 10, weightKg: 60, rpe: null }],
  })

  it('counts earlier workouts with the exercise, by plan exercise or by name', () => {
    const logs = [log('2026-11-20', 'a', 'Bench'), log('2026-11-25', 'old', ' bench '), log('2026-11-27', 'x', 'Squat'), log('2026-12-01', 'a', 'Bench')]
    expect(sessionsBefore(logs, { planExerciseId: 'a', name: 'Bench' }, '2026-12-01')).toBe(2)
  })
})

describe('fillWeight', () => {
  it('fills only empty boxes of working sets', () => {
    const cells = [{ reps: '', weightKg: '' }, { reps: '', weightKg: '' }, { reps: '', weightKg: '60' }]
    expect(fillWeight(cells, 62.5, [false, true, true]).map((cell) => cell.weightKg)).toEqual(['', '62,5', '60'])
  })
})

describe('repTargetOf', () => {
  it('uses the one target of an exercise written without per-set targets', () => {
    expect(repTargetOf({ reps: '8-10' })).toBe('8-10')
    expect(repTargetOf({ reps: 'AMRAP' })).toBeNull()
  })

  it('takes the shared target of the working sets, skipping warm-ups', () => {
    expect(repTargetOf({ reps: '15-8-10-8-10', setReps: ['15', '8-10', '8 - 10'], setTypes: ['ISINMA', 'NORMAL', 'NORMAL'] })).toBe('8-10')
    expect(repTargetOf({ reps: '10-10-10', setReps: ['10', '10', '10'] })).toBe('10')
  })

  it('gives nothing for a pyramid', () => {
    expect(repTargetOf({ reps: '12-10-8', setReps: ['12', '10', '8'] })).toBeNull()
  })
})

describe('workingSets', () => {
  it('marks the sets written as working, and every set of an older plan', () => {
    expect(workingSets({ setTypes: ['ISINMA', 'NORMAL', 'BACKOFF'] }, 3)).toEqual([false, true, false])
    expect(workingSets({}, 2)).toEqual([true, true])
  })
})

describe('nextLoads', () => {
  const planExercise = (id: string, name: string, reps: string, displayOrder: number): PlanExercise => ({
    id,
    exercise: { id: name, name, muscleGroup: null, videoUrl: null, video: null, note: null, hasImage: false, imageUpdatedAt: null },
    displayOrder,
    setCount: 2,
    reps,
    targetWeightKg: null,
    restSeconds: null,
    note: null,
    lastPerformed: [],
  })
  const days: PlanDay[] = [
    { id: 'd2', dayOrder: 2, name: 'B', note: null, lastPerformedOn: null, exercises: [planExercise('p3', 'Bench', '8-10', 1)] },
    {
      id: 'd1',
      dayOrder: 1,
      name: 'A',
      note: null,
      lastPerformedOn: null,
      exercises: [planExercise('p2', 'Row', 'AMRAP', 2), planExercise('p1', 'Bench', '8-10', 1), planExercise('p4', 'Squat', '5', 3)],
    },
  ]
  const logs: WorkoutLog[] = [
    {
      id: 'l1',
      dayId: 'd1',
      dayName: 'A',
      performedOn: '2026-12-08',
      note: null,
      sets: [
        { planExerciseId: 'p1', exerciseName: 'Bench', setNumber: 1, reps: 10, weightKg: 60, rpe: null },
        { planExerciseId: 'p1', exerciseName: 'Bench', setNumber: 2, reps: 10, weightKg: 60, rpe: null },
        { planExerciseId: 'p2', exerciseName: 'Row', setNumber: 1, reps: 12, weightKg: 50, rpe: null },
      ],
    },
  ]

  it('lists the active plan in order, each exercise once, counting a workout logged today', () => {
    const loads = nextLoads(days, logs, '2026-12-08')
    expect(loads.map((load) => load.name)).toEqual(['Bench'])
    expect(loads[0].suggestion).toMatchObject({ kind: 'INCREASE', nextWeightKg: 62.5 })
  })
})
