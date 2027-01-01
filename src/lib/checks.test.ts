import { describe, expect, it } from 'vitest'

import { canCheckOn, checkDays, checkText, firstAndLast, monthAverages, nextCheckOn } from '@/lib/checks'
import type { CheckIn } from '@/types/checkIn'

describe('body checks', () => {
  it('counts a weight and a table of one day as one check', () => {
    expect(checkDays([{ measuredOn: '2027-01-01' }, { measuredOn: '2027-01-15' }], [{ recordedOn: '2027-01-01' }])).toEqual(['2027-01-15', '2027-01-01'])
  })

  it('has room for three days a month; a day that is a check is always open', () => {
    const full = ['2027-01-29', '2027-01-15', '2027-01-01']
    expect(canCheckOn(full.slice(1), '2027-01-29')).toBe(true)
    expect(canCheckOn(full, '2027-01-30')).toBe(false)
    expect(canCheckOn(full, '2027-01-15')).toBe(true)
    expect(canCheckOn(full, '2027-02-01')).toBe(true)
  })

  it('puts the next check two weeks on, today when it is due, and into the next month when this one is full', () => {
    expect(nextCheckOn([], '2027-01-01')).toBe('2027-01-01')
    expect(nextCheckOn(['2026-12-25'], '2027-01-01')).toBe('2027-01-08')
    expect(nextCheckOn(['2026-11-25'], '2027-01-01')).toBe('2027-01-01')
    expect(nextCheckOn(['2026-12-16', '2026-12-09', '2026-12-02'], '2026-12-16')).toBe('2027-01-01')
  })

  it('says where the member is', () => {
    expect(checkText([], '2027-01-01')).toContain('İlk kontrolünü')
    expect(checkText(['2027-01-01'], '2027-01-01')).toBe('Bugünkü kontrolün kayıtlı. Bu ay 1 / 3 kontrol. Sonraki kontrol 15 Oca.')
    expect(checkText(['2026-12-10'], '2027-01-01')).toBe('Kontrol zamanı: sonuncusu 10 Ara. Bu ay 0 / 3 kontrol.')
    expect(checkText(['2026-12-28'], '2027-01-01')).toBe('Bu ay 0 / 3 kontrol. Sonraki kontrol 11 Oca.')
  })
})

describe('monthAverages', () => {
  const week = (weekStart: string, sleep: number): CheckIn => ({
    id: weekStart, weekStart, sleep, stress: 2, energy: 3, hunger: 3, dietAdherencePercent: null, note: null, coachReply: null, coachRepliedAt: null, updatedAt: '',
  })

  it('averages the last 30 days to one decimal and leaves older weeks out', () => {
    const averages = monthAverages([week('2026-12-28', 5), week('2026-12-21', 4), week('2026-12-02', 4), week('2026-12-01', 1)], '2027-01-01')
    expect(averages?.weeks).toBe(3)
    expect(averages?.scales[0]).toMatchObject({ label: 'Uyku', average: 4.3 })
    expect(monthAverages([week('2026-11-02', 5)], '2027-01-01')).toBeNull()
  })
})

describe('firstAndLast', () => {
  const photo = (takenOn: string, pose: string) => ({ takenOn, pose })

  it('takes the oldest and the newest photo of one pose', () => {
    const photos = [photo('2026-12-01', 'ON'), photo('2026-10-01', 'ON'), photo('2026-11-01', 'ON'), photo('2026-09-01', 'ARKA')]
    expect(firstAndLast(photos, 'ON')).toEqual({ first: photo('2026-10-01', 'ON'), last: photo('2026-12-01', 'ON') })
    expect(firstAndLast(photos, 'ARKA')).toBeNull()
  })
})
