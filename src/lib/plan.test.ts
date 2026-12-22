import { describe, expect, it } from 'vitest'

import { daySummary, exercisesOf, repsText, restText, setRowsOf } from '@/lib/plan'
import type { PlanDay, PlanExercise } from '@/types/training'

function exercise(fields: Partial<PlanExercise>): PlanExercise {
  return {
    id: 'e1',
    exercise: { id: 'x', name: 'Incline Press' },
    displayOrder: 0,
    setCount: 3,
    reps: '8-12',
    targetWeightKg: null,
    restSeconds: null,
    note: null,
    lastPerformed: [],
    ...fields,
  } as PlanExercise
}

describe('plan reading', () => {
  it('writes rest and reps the way the member reads them', () => {
    expect([45, 60, 90, 120].map(restText)).toEqual(['45 sn', '1 dk', '1 dk 30 sn', '2 dk'])
    expect(repsText('10')).toBe('10 tekrar')
    expect(repsText('8-12')).toBe('8-12 tekrar')
    expect(repsText('max')).toBe('max')
  })

  it('gives one row per set with its kind and drop', () => {
    const rows = setRowsOf(
      exercise({
        setReps: ['10', '8', '8'],
        setTypes: ['ISINMA', 'NORMAL', 'DROP'],
        drops: [null, null, { count: 2, reps: '8-10', percent: 25 }],
        targetWeightKg: 80,
      }),
    )
    expect(rows.map((row) => [row.label, row.reps, row.kind])).toEqual([
      ['1. set', '10 tekrar', 'ısınma'],
      ['2. set', '8 tekrar', 'çalışma'],
      ['3. set', '8 tekrar', 'drop'],
    ])
    expect(rows[2].drop).toContain('2 düşüş')
  })

  it('spreads an exercise written the older way into working sets', () => {
    expect(setRowsOf(exercise({ setCount: 3, reps: '8-12' })).map((row) => row.reps)).toEqual(['8-12 tekrar', '8-12 tekrar', '8-12 tekrar'])
  })

  it('numbers exercises, labels supersets and lists their notes', () => {
    const day = {
      id: 'd',
      name: 'Push',
      dayOrder: 0,
      note: null,
      exercises: [
        exercise({ id: 'a', displayOrder: 0, supersetWithNext: true, setReps: ['10', '10'], note: 'Yavaş in.' }),
        exercise({ id: 'b', displayOrder: 1, exercise: { id: 'y', name: 'Chest Fly' } as never }),
        exercise({ id: 'c', displayOrder: 2, restSeconds: 90 }),
      ],
    } as unknown as PlanDay
    const list = exercisesOf(day)
    expect(list.map((item) => item.badge)).toEqual(['A1', 'A2', '03'])
    expect(list[0].notes.map((note) => note.label)).toEqual(['Süper set', 'Not'])
    expect(list[0].notes[0].text).toContain('Chest Fly')
    expect(list[2].rest).toBe('1 dk 30 sn')
    const withSystem = exercisesOf({ ...day, exercises: [exercise({ id: 'z', system: { id: 's', name: 'Piramit', principle: 'x', steps: ['12 tekrar', '8 tekrar'] } })] } as unknown as PlanDay)
    expect(withSystem[0].notes[0]).toEqual({ label: 'Sistem', text: 'Piramit: 12 tekrar · 8 tekrar.' })
    expect(daySummary(day)).toBe('3 hareket · 8 set')
  })
})
