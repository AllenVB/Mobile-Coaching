import { describe, expect, it } from 'vitest'

import { addSet, draftOfExercise, emptyExerciseDraft, exerciseInput, removeSet, withSetType } from '@/lib/exerciseDraft'
import type { PlanExercise } from '@/types/training'

const base = () => ({ ...emptyExerciseDraft(), name: 'Squat' })

describe('exercise editor', () => {
  it('sends sets, kinds, weights and the rest as the server takes them', () => {
    const draft = { ...base(), targetWeight: '62,5', rest: '120', note: ' Dizler dışa ' }
    draft.sets[0] = withSetType(draft.sets[0], 'ISINMA')
    expect(exerciseInput(draft)).toEqual({
      input: {
        exerciseName: 'Squat',
        setReps: ['10', '10', '10'],
        setTypes: ['ISINMA', 'NORMAL', 'NORMAL'],
        setWeightPercents: [80, null, null],
        drops: [null, null, null],
        clusters: [],
        supersetWithNext: false,
        targetWeightKg: 62.5,
        restSeconds: 120,
        note: 'Dizler dışa',
      },
    })
  })

  it('fills the usual weight share once, and starts a drop set with two 20 % drops of its reps', () => {
    const set = { reps: '8', type: 'NORMAL' as const, weight: '', drop: null }
    expect(withSetType(set, 'BACKOFF').weight).toBe('70')
    expect(withSetType({ ...set, weight: '65' }, 'BACKOFF').weight).toBe('65')
    expect(withSetType(set, 'DROP')).toMatchObject({ type: 'DROP', drop: { count: 2, reps: '8', percent: 20 } })
    expect(withSetType(withSetType(set, 'DROP'), 'NORMAL').drop).toBeNull()
  })

  it('refuses what the server would refuse, in words', () => {
    expect(exerciseInput({ ...base(), name: ' ' })).toEqual({ error: 'Hareketin adını yaz.' })
    const noReps = base()
    noReps.sets[1] = { ...noReps.sets[1], reps: '' }
    expect(exerciseInput(noReps)).toEqual({ error: '2. set: tekrarı yaz (örn. 8-10).' })
    const badWeight = base()
    badWeight.sets[0] = { ...badWeight.sets[0], weight: '250' }
    expect(exerciseInput(badWeight)).toHaveProperty('error', '1. set: ağırlık yüzdesi 1 ile 200 arasında tam sayı olmalı.')
    const badDrop = base()
    badDrop.sets[2] = { ...withSetType(badDrop.sets[2], 'DROP'), drop: { count: 2, reps: '8', percent: 80 } }
    expect(exerciseInput(badDrop)).toHaveProperty('error', '3. set drop set: ağırlık düşüşü %5 ile %60 arasında olmalı.')
    expect(exerciseInput({ ...base(), rest: '1000' })).toHaveProperty('error', 'Dinlenmeyi 0 ile 900 saniye arasında yaz.')
  })

  it('checks clusters, and that two clusters do not share a set', () => {
    const one = { ...base(), clusters: [{ fromSet: 1, toSet: 2, rest: '15', step: '-2' }] }
    expect(exerciseInput(one)).toMatchObject({ input: { clusters: [{ fromSet: 1, toSet: 2, restSeconds: 15, repStep: -2 }] } })
    const overlap = { ...addSet(base()), clusters: [{ fromSet: 1, toSet: 2, rest: '15', step: '' }, { fromSet: 2, toSet: 3, rest: '15', step: '' }] }
    expect(exerciseInput(overlap)).toEqual({ error: 'Kümeler aynı seti paylaşamaz.' })
    expect(exerciseInput({ ...base(), clusters: [{ fromSet: 1, toSet: 2, rest: '2', step: '' }] })).toHaveProperty('error')
  })

  it('adds and removes sets, dropping a cluster that no longer fits', () => {
    const draft = { ...base(), clusters: [{ fromSet: 2, toSet: 3, rest: '15', step: '' }] }
    expect(addSet(draft).sets).toHaveLength(4)
    const removed = removeSet(draft, 0)
    expect(removed.sets).toHaveLength(2)
    expect(removed.clusters).toEqual([])
  })

  it('opens an exercise written the older way as that many rows', () => {
    const exercise = { exercise: { name: 'Bench' }, setCount: 4, reps: '6-8', targetWeightKg: 80, restSeconds: 150, note: null } as unknown as PlanExercise
    const draft = draftOfExercise(exercise)
    expect(draft.sets.map((set) => set.reps)).toEqual(['6-8', '6-8', '6-8', '6-8'])
    expect(draft.targetWeight).toBe('80')
    expect(draft.rest).toBe('150')
  })
})
