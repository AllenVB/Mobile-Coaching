import { describe, expect, it } from 'vitest'

import {
  emptyMeasurementDraft,
  emptyMonthlyDraft,
  firstFreeMonth,
  mealDays,
  missingPoses,
  photosByMonth,
  mondayOf,
  recentMonths,
  recentWeeks,
  validateMeasurement,
  validateMonthly,
  validateWeeklyCheck,
  weighInDate,
} from '@/lib/tracking'

describe('weeks', () => {
  it('finds the Monday of any day, Sunday included', () => {
    expect(mondayOf('2026-12-02')).toBe('2026-11-30') // Wednesday
    expect(mondayOf('2026-12-06')).toBe('2026-11-30') // Sunday
    expect(mondayOf('2026-11-30')).toBe('2026-11-30')
  })

  it('lists this week first and never a future week', () => {
    expect(recentWeeks(2, '2026-12-02')).toEqual([
      { start: '2026-11-30', end: '2026-12-06' },
      { start: '2026-11-23', end: '2026-11-29' },
    ])
  })

  it('weighs in today for this week and on the last day for a past week', () => {
    const [current, previous] = recentWeeks(2, '2026-12-02')
    expect(weighInDate(current, '2026-12-02')).toBe('2026-12-02')
    expect(weighInDate(previous, '2026-12-02')).toBe('2026-11-29')
  })
})

describe('weekly check', () => {
  it('needs a weight between 30 and 300 and reads a decimal comma', () => {
    expect(validateWeeklyCheck({ weight: '82,5', diet: '' })).toEqual({ weightKg: 82.5, dietAdherencePercent: null })
    expect(validateWeeklyCheck({ weight: '', diet: '' })).toEqual({ error: 'Seçtiğin haftanın kilosunu 30 ile 300 kg arasında gir.' })
    expect(validateWeeklyCheck({ weight: '25', diet: '' })).toHaveProperty('error')
  })

  it('keeps diet adherence between 0 and 100', () => {
    expect(validateWeeklyCheck({ weight: '80', diet: '85' })).toEqual({ weightKg: 80, dietAdherencePercent: 85 })
    expect(validateWeeklyCheck({ weight: '80', diet: '120' })).toEqual({ error: 'Beslenmeye uyum 0 ile 100 arasında olmalı.' })
  })
})

describe('monthly table', () => {
  it('lists months back from this one across the new year', () => {
    expect(recentMonths(3, '2026-01-15')).toEqual(['2026-01', '2025-12', '2025-11'])
  })

  it('suggests the newest month without a table', () => {
    expect(firstFreeMonth([{ period: '2026-12' }, { period: '2026-11' }], '2026-12-02')).toBe('2026-10')
    expect(firstFreeMonth([], '2026-12-02')).toBe('2026-12')
  })

  it('needs at least one figure, a number in each filled one, and refuses a month already saved', () => {
    const draft = emptyMonthlyDraft()
    expect(validateMonthly('2026-12', draft, [])).toEqual({ error: 'En az bir değer gir.' })
    expect(validateMonthly('2026-12', { ...draft, waistCm: 'abc' }, [])).toEqual({ error: 'Bel Çevresi için geçerli bir sayı gir.' })
    expect(validateMonthly('2026-12', { ...draft, weightKg: '80' }, [{ period: '2026-12' }])).toHaveProperty('error')
    const ok = validateMonthly('2026-12', { ...draft, weightKg: '80,4', waistCm: '84' }, [])
    expect(ok).toMatchObject({ input: { period: '2026-12', weightKg: 80.4, waistCm: 84, heightCm: null } })
  })
})

describe('photos', () => {
  const poses = [
    { value: 'ON', label: 'Ön' },
    { value: 'YAN', label: 'Yan' },
  ] as const

  it('asks only for the poses not sent this month', () => {
    const photos = [
      { takenOn: '2026-12-01', pose: 'ON' as const },
      { takenOn: '2026-11-20', pose: 'YAN' as const },
    ]
    expect(missingPoses(poses, photos, '2026-12-02').map((pose) => pose.value)).toEqual(['YAN'])
    expect(missingPoses(poses, [], '2026-12-02')).toHaveLength(2)
  })

  it('groups photos by month, newest first', () => {
    const grouped = photosByMonth([{ takenOn: '2026-11-03' }, { takenOn: '2026-12-01' }, { takenOn: '2026-11-28' }])
    expect(grouped.map((group) => [group.month, group.photos.length])).toEqual([
      ['2026-12', 1],
      ['2026-11', 2],
    ])
  })

  it('offers meal days from today back, across a month boundary', () => {
    expect(mealDays(2, '2026-12-01')).toEqual(['2026-12-01', '2026-11-30', '2026-11-29'])
  })
})

describe('daily measurement', () => {
  const labels = { weightKg: 'Kilo', waistCm: 'Bel', chestCm: 'Göğüs', hipCm: 'Kalça', armCm: 'Kol', thighCm: 'Bacak' }

  it('needs the weight and keeps empty circumferences as null', () => {
    expect(validateMeasurement('2026-12-02', emptyMeasurementDraft(), labels)).toEqual({ error: 'Kilonu gir.' })
    expect(validateMeasurement('2026-12-02', { ...emptyMeasurementDraft(), weightKg: '80,2', waistCm: '84' }, labels)).toEqual({
      input: { measuredOn: '2026-12-02', weightKg: 80.2, waistCm: 84, chestCm: null, hipCm: null, armCm: null, thighCm: null, note: null },
    })
  })

  it('keeps each figure in the server’s range', () => {
    expect(validateMeasurement('2026-12-02', { ...emptyMeasurementDraft(), weightKg: '80', armCm: '120' }, labels)).toEqual({
      error: 'Kol 15 ile 100 arasında olmalı.',
    })
  })
})
