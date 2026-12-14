import { describe, expect, it } from 'vitest'

import { completeSet, setFill, volumeChangeText, volumeOf, workoutProgress } from './setEntry'
import type { Cell } from './workout'
import type { PlanDay, WorkoutLog } from '@/types/training'

const empty: Cell = { weightKg: '', reps: '' }
const previous = {
  performedOn: '2026-12-10',
  sets: [
    { setNumber: 1, reps: 15, weightKg: 40 },
    { setNumber: 2, reps: 9, weightKg: 80 },
    { setNumber: 3, reps: 12, weightKg: 80 },
  ],
}

describe('setFill', () => {
  it('shouldTakeTheWeightOfTheLastSetOfTheSameKindToday', () => {
    const row = [{ weightKg: '40', reps: '15' }, { weightKg: '82,5', reps: '8' }, empty]

    const fill = setFill({ row, index: 2, types: ['ISINMA', 'NORMAL', 'NORMAL'], target: '8-10', previous, suggestedKg: 85 })

    expect(fill.weightKg).toBe('82,5')
  })

  it('shouldUseTheSuggestionForAWorkingSetBeforeLastTime', () => {
    const fill = setFill({ row: [empty, empty, empty], index: 1, types: ['ISINMA', 'NORMAL', 'NORMAL'], target: '8-10', previous, suggestedKg: 82.5 })

    expect(fill.weightKg).toBe('82,5')
  })

  it('shouldFallBackToLastTimesWeightForTheSameSet', () => {
    const fill = setFill({ row: [empty, empty, empty], index: 0, types: ['ISINMA', 'NORMAL', 'NORMAL'], target: '15', previous, suggestedKg: 82.5 })

    expect(fill).toEqual({ weightKg: '40', reps: '15' })
  })

  it('shouldTakeLastTimesRepsWhenInTheRangeOtherwiseItsBottom', () => {
    const inRange = setFill({ row: [empty, empty, empty], index: 1, types: [], target: '8-10', previous, suggestedKg: null })
    const outOfRange = setFill({ row: [empty, empty, empty], index: 2, types: [], target: '8-10', previous, suggestedKg: null })

    expect(inRange.reps).toBe('9')
    expect(outOfRange.reps).toBe('8')
  })

  it('shouldUseLastTimesRepsWithoutARangeAndNothingWithoutEither', () => {
    expect(setFill({ row: [empty, empty, empty], index: 2, types: [], target: 'AMRAP', previous, suggestedKg: null }).reps).toBe('12')
    expect(setFill({ row: [empty], index: 0, types: [], target: null, previous: null, suggestedKg: null })).toEqual({ weightKg: '', reps: '' })
  })
})

describe('completeSet', () => {
  it('shouldFillOnlyTheEmptyBoxesOfThatSet', () => {
    const row = [{ weightKg: '90', reps: '' }, empty]

    expect(completeSet(row, 0, { weightKg: '80', reps: '8' })).toEqual([{ weightKg: '90', reps: '8' }, empty])
  })
})

describe('volume and progress', () => {
  const day = {
    id: 'd1',
    exercises: [{ id: 'e1', exercise: { name: 'Bench Press' } }],
  } as unknown as PlanDay
  const logs = [
    {
      id: 'l1',
      dayId: 'd1',
      performedOn: '2026-12-10',
      note: null,
      sets: [
        { planExerciseId: 'e1', exerciseName: 'Bench Press', setNumber: 1, reps: 8, weightKg: 80 },
        { planExerciseId: 'e1', exerciseName: 'Bench Press', setNumber: 2, reps: 8, weightKg: 80 },
      ],
    },
  ] as unknown as WorkoutLog[]

  it('shouldAddUpKgTimesRepsOfWrittenSets', () => {
    expect(volumeOf({ e1: [{ weightKg: '82,5', reps: '8' }, { weightKg: '', reps: '10' }, { weightKg: '80', reps: '' }] })).toBe(660)
  })

  it('shouldCompareWithTheLastTimeThisDayWasDone', () => {
    const progress = workoutProgress(day, { e1: [{ weightKg: '82,5', reps: '8' }, empty] }, logs, '2026-12-14')

    expect(progress).toEqual({ doneSets: 1, totalSets: 2, volumeKg: 660, lastVolumeKg: 1280, records: 1 })
    expect(volumeChangeText(progress)).toBe('Geçen seferden 620 kg az')
  })

  it('shouldSayNothingAboutVolumeTheFirstTime', () => {
    expect(volumeChangeText({ volumeKg: 500, lastVolumeKg: null })).toBe('')
  })
})
