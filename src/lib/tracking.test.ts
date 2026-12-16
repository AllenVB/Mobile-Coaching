import { describe, expect, it } from 'vitest'

import {
  emptyMonthlyDraft,
  mealDays,
  missingPoses,
  photosByMonth,
  mondayOf,
  recentWeeks,
  countInMonth,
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

describe('body table', () => {
  const day = (recordedOn: string) => ({ period: recordedOn.slice(0, 7), recordedOn })

  it('counts the tables a month holds', () => {
    expect(countInMonth([day('2026-12-02'), day('2026-12-09'), day('2026-11-30')], '2026-12')).toBe(2)
  })

  it('needs at least one figure, a number in each filled one, and refuses a day already saved', () => {
    const draft = emptyMonthlyDraft()
    expect(validateMonthly('2026-12-02', draft, [], '2026-12-16')).toEqual({ error: 'En az bir değer gir.' })
    expect(validateMonthly('2026-12-02', { ...draft, waistCm: 'abc' }, [], '2026-12-16')).toEqual({ error: 'Bel Çevresi için geçerli bir sayı gir.' })
    expect(validateMonthly('2026-12-02', { ...draft, weightKg: '80' }, [day('2026-12-02')], '2026-12-16')).toHaveProperty('error')
    const ok = validateMonthly('2026-12-02', { ...draft, weightKg: '80,4', waistCm: '84' }, [], '2026-12-16')
    expect(ok).toMatchObject({ input: { recordedOn: '2026-12-02', weightKg: 80.4, waistCm: 84, heightCm: null } })
  })

  it('allows four a month and refuses a fifth, and a day in the future', () => {
    const draft = { ...emptyMonthlyDraft(), weightKg: '80' }
    const four = [day('2026-12-02'), day('2026-12-07'), day('2026-12-11'), day('2026-12-15')]
    expect(validateMonthly('2026-12-16', draft, four.slice(0, 3), '2026-12-16')).toHaveProperty('input')
    expect(validateMonthly('2026-12-16', draft, four, '2026-12-16')).toEqual({
      error: '12/2026 için en fazla 4 kayıt girilebilir. Düzeltme için koçuna yaz.',
    })
    expect(validateMonthly('2026-12-17', draft, [], '2026-12-16')).toEqual({ error: 'Gelecekteki bir gün için veri girilemez.' })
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
