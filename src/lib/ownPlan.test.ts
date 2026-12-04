import { describe, expect, it } from 'vitest'

import type { Exercise, PlanExercise } from '@/types/training'

import { draftOfOwnExercise, emptyOwnExercise, filterCatalogue, ownExerciseInput, ownPlanSummary, prescriptionText } from './ownPlan'

function exercise(name: string, muscleGroup: Exercise['muscleGroup'] = null): Exercise {
  return { id: name, name, muscleGroup, videoUrl: null, video: null, note: null, hasImage: false, imageUpdatedAt: null }
}

describe('ownExerciseInput', () => {
  it('should repeat the rep target for every set', () => {
    const result = ownExerciseInput({ ...emptyOwnExercise(), exerciseId: 'squat', sets: 4, reps: ' 8 - 12 ', rest: '120', note: ' ağır ' })
    expect(result).toEqual({ input: { exerciseId: 'squat', setReps: ['8-12', '8-12', '8-12', '8-12'], restSeconds: 120, note: 'ağır' } })
  })

  it('should leave rest and note out when empty', () => {
    const result = ownExerciseInput({ exerciseId: 'x', sets: 1, reps: '5', rest: '', note: '' })
    expect(result).toEqual({ input: { exerciseId: 'x', setReps: ['5'], restSeconds: null, note: null } })
  })

  it('should ask for an exercise from the list', () => {
    expect(ownExerciseInput(emptyOwnExercise())).toEqual({ error: 'Listeden bir hareket seç.' })
  })

  it.each([
    ['sets', { sets: 0 }],
    ['sets', { sets: 11 }],
    ['reps', { reps: 'AMRAP' }],
    ['reps', { reps: '12-8' }],
    ['reps', { reps: '0' }],
    ['rest', { rest: '901' }],
    ['rest', { rest: '1,5' }],
  ])('should refuse a bad %s', (_field, change) => {
    expect(ownExerciseInput({ ...emptyOwnExercise(), exerciseId: 'x', ...change })).toHaveProperty('error')
  })
})

describe('draftOfOwnExercise', () => {
  it('should read sets, reps and rest back', () => {
    const planExercise = { exercise: exercise('Squat'), setReps: ['8', '8', '8'], setCount: 3, reps: '8', restSeconds: 90, note: null } as unknown as PlanExercise
    expect(draftOfOwnExercise(planExercise)).toEqual({ exerciseId: 'Squat', sets: 3, reps: '8', rest: '90', note: '' })
  })
})

describe('filterCatalogue', () => {
  const catalogue = [exercise('Squat', 'BACAK'), exercise('Incline Bench Press', 'GOGUS'), exercise('Barfiks', 'SIRT'), exercise('İtiş', 'GOGUS')]

  it('should match names in either case and Turkish letters', () => {
    expect(filterCatalogue(catalogue, 'incl', null).map((entry) => entry.name)).toEqual(['Incline Bench Press'])
    expect(filterCatalogue(catalogue, 'iti', null).map((entry) => entry.name)).toEqual(['İtiş'])
    expect(filterCatalogue(catalogue, 'BARF', null).map((entry) => entry.name)).toEqual(['Barfiks'])
  })

  it('should narrow by group and sort by name', () => {
    expect(filterCatalogue(catalogue, '', 'GOGUS').map((entry) => entry.name)).toEqual(['Incline Bench Press', 'İtiş'])
  })
})

describe('summaries', () => {
  it('should count days and exercises', () => {
    expect(ownPlanSummary({ days: [{ exercises: [{}, {}] }, { exercises: [{}] }] } as never)).toBe('2 gün · 3 hareket')
  })

  it('should write the prescription', () => {
    expect(prescriptionText({ setReps: ['10', '10', '10'], setCount: 3, reps: '10', restSeconds: 60 })).toBe('3 × 10 · 60 sn')
    expect(prescriptionText({ setReps: ['12', '10', '8'], setCount: 3, reps: '12-10-8', restSeconds: null })).toBe('12 · 10 · 8')
  })
})
