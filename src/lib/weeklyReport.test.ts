import { describe, expect, it } from 'vitest'

import type { WeeklyReportRow } from '@/types/weeklyReport'

import {
  completion,
  isCurrentWeek,
  lastWeekStart,
  lastWorkoutText,
  rowTone,
  sortRows,
  stepWeek,
  weightText,
  workoutsText,
} from './weeklyReport'

const row = (fullName: string, over: Partial<WeeklyReportRow> = {}): WeeklyReportRow => ({
  memberId: fullName,
  fullName,
  workouts: 3,
  plannedDays: 4,
  checkInSent: true,
  weightKg: null,
  weightChangeKg: null,
  records: 0,
  lastWorkoutOn: '2026-12-05',
  ...over,
})

describe('weeks', () => {
  it('shouldStartFromTheLastFinishedWeek', () => {
    expect(lastWeekStart('2026-12-10')).toBe('2026-11-30')
    expect(lastWeekStart('2026-12-07')).toBe('2026-11-30')
  })

  it('shouldStepByWeeksButNotPastTheCurrentOne', () => {
    expect(stepWeek('2026-11-30', -1, '2026-12-10')).toBe('2026-11-23')
    expect(stepWeek('2026-11-30', 1, '2026-12-10')).toBe('2026-12-07')
    expect(stepWeek('2026-12-07', 1, '2026-12-10')).toBe('2026-12-07')
    expect(isCurrentWeek('2026-12-07', '2026-12-10')).toBe(true)
    expect(isCurrentWeek('2026-11-30', '2026-12-10')).toBe(false)
  })
})

describe('rowTone', () => {
  it('shouldBeGoodWhenThePlanIsDoneAndTheCheckInSent', () => {
    expect(rowTone(row('a', { workouts: 4 }))).toBe('good')
    expect(rowTone(row('a', { workouts: 2, plannedDays: null }))).toBe('good')
  })

  it('shouldBeAmberWhenBehindThePlanOrWithoutTheCheckIn', () => {
    expect(rowTone(row('a', { workouts: 3 }))).toBe('warn')
    expect(rowTone(row('a', { workouts: 4, checkInSent: false }))).toBe('warn')
  })

  it('shouldBeRedWithoutAnyWorkout', () => {
    expect(rowTone(row('a', { workouts: 0 }))).toBe('bad')
  })
})

describe('sortRows', () => {
  it('shouldPutTheStudentsWhoNeedTheCoachFirst', () => {
    const rows = [
      row('Ayşe', { workouts: 4 }),
      row('Burak', { workouts: 1 }),
      row('Can', { workouts: 0 }),
      row('Deniz', { workouts: 3 }),
    ]

    expect(sortRows(rows, 'dikkat').map((item) => item.fullName)).toEqual(['Can', 'Burak', 'Deniz', 'Ayşe'])
    expect(sortRows(rows, 'isim').map((item) => item.fullName)).toEqual(['Ayşe', 'Burak', 'Can', 'Deniz'])
  })

  it('shouldCapCompletionAtTheWholePlan', () => {
    expect(completion(row('a', { workouts: 6 }))).toBe(1)
    expect(completion(row('a', { plannedDays: null }))).toBeNull()
  })
})

describe('texts', () => {
  it('shouldWriteWorkoutsAgainstThePlan', () => {
    expect(workoutsText(row('a'))).toBe('3/4 antrenman')
    expect(workoutsText(row('a', { plannedDays: null, workouts: 2 }))).toBe('2 antrenman')
  })

  it('shouldWriteTheWeightAndItsChange', () => {
    expect(weightText(row('a', { weightKg: 82.2, weightChangeKg: -0.8 }))).toBe('82,2 kg (−0,8)')
    expect(weightText(row('a', { weightKg: 82.2, weightChangeKg: 0.4 }))).toBe('82,2 kg (+0,4)')
    expect(weightText(row('a', { weightKg: 82.2 }))).toBe('82,2 kg')
    expect(weightText(row('a'))).toBeNull()
  })

  it('shouldSayHowLongTheStudentHasBeenAway', () => {
    expect(lastWorkoutText(row('a', { lastWorkoutOn: '2026-12-02' }), '2026-12-06', '2026-11-30')).toBe('')
    expect(lastWorkoutText(row('a', { lastWorkoutOn: '2026-11-24' }), '2026-12-06', '2026-11-30')).toBe('Son antrenman 12 gün önce')
    expect(lastWorkoutText(row('a', { lastWorkoutOn: null }), '2026-12-06', '2026-11-30')).toBe('Hiç antrenman kaydı yok')
  })
})
