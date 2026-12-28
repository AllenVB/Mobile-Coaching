import { describe, expect, it } from 'vitest'

import { daysBetween, labelledMarks, liftDays, liftNote, liftsOf, liftSummary, monthsBefore, pointsInRange, stepKg, type LiftPoint } from '@/lib/liftProgress'
import type { ExerciseStats } from '@/types/training'

const point = (on: string, estimatedOneRepMaxKg: number, weightKg: number, reps: number, dayName = 'Gün 1'): LiftPoint => ({ on, estimatedOneRepMaxKg, weightKg, reps, dayName })

const stats = (name: string, progress: LiftPoint[]): ExerciseStats => ({
  exerciseId: name,
  name,
  sessions: progress.length,
  lastSessionOn: progress[progress.length - 1]?.on ?? '2026-12-01',
  lastTopWeightKg: null,
  best: null,
  newRecordInLastSession: false,
  suggestion: { kind: 'INSUFFICIENT', nextWeightKg: null, text: '' },
  progress,
})

describe('liftsOf and liftDays', () => {
  const bench = stats('Bench Press', [point('2026-10-01', 105, 90, 5, 'Gün 1'), point('2026-12-10', 116.7, 100, 5, 'İtiş')])
  const squat = stats('Squat', [point('2026-12-12', 140, 120, 5, 'Bacak'), point('2026-12-14', 120, 100, 6, 'itiş ')])

  it('keeps one line across programmes, whatever the days were called', () => {
    expect(liftsOf([bench, squat]).map((lift) => [lift.name, lift.points.length])).toEqual([['Bench Press', 2], ['Squat', 2]])
  })

  it('leaves out an exercise without a point', () => {
    expect(liftsOf([stats('Plank', []), bench]).map((lift) => lift.name)).toEqual(['Bench Press'])
  })

  it('narrows to one day by name, in any case', () => {
    expect(liftsOf([bench, squat], 'İtiş').map((lift) => lift.points.map((entry) => entry.on))).toEqual([['2026-12-10'], ['2026-12-14']])
    expect(liftsOf([bench, squat], 'Bacak').map((lift) => lift.name)).toEqual(['Squat'])
  })

  it('lists each day once, the latest trained first', () => {
    expect(liftDays([bench, squat])).toEqual(['itiş', 'Bacak', 'Gün 1'])
  })

  it('has no days from a server that does not send them, and still draws the line', () => {
    const old = stats('Row', [{ on: '2026-12-01', estimatedOneRepMaxKg: 80 }])
    expect(liftDays([old])).toEqual([])
    expect(liftsOf([old])).toHaveLength(1)
    expect(liftNote(old.progress[0])).toBeNull()
  })
})

describe('pointsInRange and liftSummary', () => {
  const points = [point('2025-07-01', 80, 70, 4), point('2026-10-24', 100, 85, 5), point('2026-11-24', 119.6, 102.5, 5), point('2026-12-20', 116.7, 100, 5)]

  it('cuts to one, three and six months, or keeps everything', () => {
    expect((['1', '3', '6', '0'] as const).map((range) => pointsInRange(points, '2026-12-24', range).length)).toEqual([2, 3, 3, 4])
  })

  it('says where the 1RM started, where it is and the highest', () => {
    expect(liftSummary(points)).toMatchObject({ change: 36.7, percent: 46, highest: { on: '2026-11-24' } })
    expect(liftSummary([])).toBeNull()
  })

  it('takes a step to one decimal', () => {
    expect(stepKg(points[3], points[2])).toBe(2.9)
    expect(stepKg(points[2], points[3])).toBe(-2.9)
  })
})

describe('liftNote', () => {
  it('writes the weight used, and says when the estimate is rough', () => {
    expect(liftNote(point('2026-12-20', 119.6, 102.5, 5, 'İtiş'))).toBe('Not: 102,5 kg × 5 · İtiş')
    expect(liftNote(point('2026-12-20', 30, 20, 15))).toBe('Not: 20 kg × 15 (12 tekrardan fazla: 1RM kabaca) · Gün 1')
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
