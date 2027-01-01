import { describe, expect, it } from 'vitest'

import { goodMomentToRate, liftChangeText, minutesText, workoutMinutes, workoutResult } from '@/lib/workoutResult'
import type { PlanDay, TrainingStats, WorkoutLog } from '@/types/training'

const day = {
  id: 'd1',
  name: 'İtiş',
  exercises: [{ id: 'e1', orderIndex: 1, sets: 2, reps: '5', exercise: { id: 'x1', name: 'Bench Press' } }],
} as unknown as PlanDay

const log = (performedOn: string, weightKg: number, reps = 5): WorkoutLog => ({
  id: performedOn, dayId: 'd1', dayName: 'İtiş', performedOn, note: null,
  sets: [{ planExerciseId: 'e1', exerciseName: 'Bench Press', setNumber: 1, reps, weightKg }] as WorkoutLog['sets'],
})

const result = (logs: WorkoutLog[], weightKg: string, extra: Partial<Parameters<typeof workoutResult>[0]> = {}) =>
  workoutResult({
    day, date: '2027-01-01', today: '2027-01-01', cells: { e1: [{ weightKg, reps: '5' }] }, logs, stats: undefined,
    clock: { startedAt: 0, lastSetAt: 48 * 60_000 }, plannedDays: 3, queued: false, ...extra,
  })

describe('workout length', () => {
  it('leaves out one typed in afterwards or left open', () => {
    expect(workoutMinutes({ startedAt: 0, lastSetAt: 48 * 60_000 })).toBe(48)
    expect(workoutMinutes({ startedAt: 0, lastSetAt: 60_000 })).toBeNull()
    expect(workoutMinutes({ startedAt: 0, lastSetAt: 6 * 3_600_000 })).toBeNull()
    expect(workoutMinutes(null)).toBeNull()
    expect([minutesText(48), minutesText(60), minutesText(72)]).toEqual(['48 dk', '1 sa', '1 sa 12 dk'])
  })
})

describe('workoutResult', () => {
  it('compares with the last time and calls a record only what beats every earlier workout', () => {
    const logs = [log('2026-12-20', 110), log('2026-12-27', 90)]
    expect(result(logs, '100').lifts).toEqual([{ name: 'Bench Press', weightKg: 100, reps: 5, changeKg: 11.7, record: false }])
    expect(result(logs, '112,5').lifts[0].record).toBe(true)
  })

  it('does not call the first time a record', () => {
    expect(result([], '100')).toMatchObject({ volumeChange: '', minutes: 48, lifts: [{ changeKg: null, record: false }] })
  })

  it('takes the records the server keeps, without the one just sent', () => {
    const stats = {
      weeklyVolume: [],
      exercises: [{ name: 'bench press', best: { estimatedOneRepMaxKg: 140, weightKg: 120, reps: 5, on: '2027-01-01' }, progress: [{ on: '2026-06-01', estimatedOneRepMaxKg: 130, reps: 5 }, { on: '2027-01-01', estimatedOneRepMaxKg: 140, reps: 5 }] }],
    } as unknown as TrainingStats
    expect(result([log('2026-12-27', 90)], '110', { stats }).lifts[0].record).toBe(false)
    expect(result([log('2026-12-27', 90)], '120', { stats }).lifts[0].record).toBe(true)
  })

  it('counts this workout in the streak once, also when it was already sent', () => {
    const earlier = [log('2026-12-22', 90), log('2026-12-24', 90), log('2026-12-29', 90)]
    expect(result(earlier, '100')).toMatchObject({ streak: { weeks: 2, thisWeek: 2 }, streakGrew: true })
    expect(result([...earlier, log('2027-01-01', 100)], '100')).toMatchObject({ streak: { weeks: 2, thisWeek: 2 }, streakGrew: true })
    expect(result([...earlier, log('2026-12-30', 90)], '100').streakGrew).toBe(false)
  })

  it('gives no length for an earlier day', () => {
    expect(result([], '100', { date: '2026-12-31' }).minutes).toBeNull()
  })
})

describe('asking for a rating', () => {
  const now = Date.UTC(2027, 0, 1)
  const record = result([log('2026-12-27', 90)], '100')

  it('asks after a record or a fourth week, not when offline and not again within four months', () => {
    expect(goodMomentToRate(record, null, now)).toBe(true)
    expect(goodMomentToRate({ ...record, queued: true }, null, now)).toBe(false)
    expect(goodMomentToRate(record, now - 100 * 86_400_000, now)).toBe(false)
    expect(goodMomentToRate(record, now - 121 * 86_400_000, now)).toBe(true)
    const plain = { ...record, lifts: [], streakGrew: true }
    expect(goodMomentToRate({ ...plain, streak: { weeks: 4, thisWeek: 2, needed: 2 } }, null, now)).toBe(true)
    expect(goodMomentToRate({ ...plain, streak: { weeks: 3, thisWeek: 2, needed: 2 } }, null, now)).toBe(false)
  })
})

describe('liftChangeText', () => {
  it('says more, less, the same and the first time', () => {
    expect([liftChangeText(2.5), liftChangeText(-1), liftChangeText(0), liftChangeText(null)]).toEqual(['+2,5 kg', '−1 kg', 'Geçen seferle aynı', 'İlk kayıt'])
  })
})
