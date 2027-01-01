import { describe, expect, it } from 'vitest'

import {
  emptyMonthlyDraft,
  mealDays,
  missingPoses,
  parseWeight,
  photosByMonth,
  mondayOf,
  recentWeeks,
  validateMonthly,
  validateWeeklyCheck,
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
})

describe('weekly check', () => {
  const scores = { sleep: 4, stress: 2, energy: 3, hunger: 1 }

  it('never fills in a score the member did not pick', () => {
    expect(validateWeeklyCheck(scores, '')).toEqual({ scores, dietAdherencePercent: null })
    expect(validateWeeklyCheck({ ...scores, stress: null, hunger: null }, '')).toEqual({ error: 'Stres, Açlık için 1 ile 5 arasında bir puan seç.' })
  })

  it('keeps diet adherence between 0 and 100', () => {
    expect(validateWeeklyCheck(scores, '85')).toMatchObject({ dietAdherencePercent: 85 })
    expect(validateWeeklyCheck(scores, '120')).toEqual({ error: 'Beslenmeye uyum 0 ile 100 arasında olmalı.' })
  })
})

describe('parseWeight', () => {
  it('reads a decimal comma and keeps to 30–300 kg', () => {
    expect(parseWeight('82,54')).toBe(82.5)
    expect(parseWeight('')).toBeNull()
    expect(parseWeight('25')).toBeNull()
    expect(parseWeight('seksen')).toBeNull()
  })
})

describe('body table', () => {
  const day = (recordedOn: string) => ({ recordedOn })

  it('needs at least one figure, a number in each filled one, and refuses a day already saved', () => {
    const draft = emptyMonthlyDraft()
    expect(validateMonthly('2026-12-02', draft, [], [], '2026-12-16')).toEqual({ error: 'En az bir değer gir.' })
    expect(validateMonthly('2026-12-02', { ...draft, waistCm: 'abc' }, [], [], '2026-12-16')).toEqual({ error: 'Bel Çevresi için geçerli bir sayı gir.' })
    expect(validateMonthly('2026-12-02', { ...draft, weightKg: '80' }, [day('2026-12-02')], [], '2026-12-16')).toHaveProperty('error')
    const ok = validateMonthly('2026-12-02', { ...draft, weightKg: '80,4', waistCm: '84' }, [], [], '2026-12-16')
    expect(ok).toMatchObject({ input: { recordedOn: '2026-12-02', weightKg: 80.4, waistCm: 84, heightCm: null } })
  })

  it('allows three checks a month, weights included, and no day in the future', () => {
    const draft = { ...emptyMonthlyDraft(), weightKg: '80' }
    const three = ['2026-12-15', '2026-12-07', '2026-12-02']
    expect(validateMonthly('2026-12-16', draft, [], three.slice(1), '2026-12-16')).toHaveProperty('input')
    expect(validateMonthly('2026-12-16', draft, [], three, '2026-12-16')).toEqual({
      error: '12/2026 için en fazla 3 kontrol olabilir; kontroller 2 haftada bir yapılır.',
    })
    // A day with only a weight takes its table later.
    expect(validateMonthly('2026-12-15', draft, [], three, '2026-12-16')).toHaveProperty('input')
    expect(validateMonthly('2026-12-17', draft, [], [], '2026-12-16')).toEqual({ error: 'Gelecekteki bir gün için veri girilemez.' })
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
