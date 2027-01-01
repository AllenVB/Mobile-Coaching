import { describe, expect, it } from 'vitest'

import { weekChanges } from '@/lib/weekChanges'
import type { CheckIn } from '@/types/checkIn'
import type { FormCheck } from '@/types/formCheck'
import type { Measurement } from '@/types/measurement'
import type { ProgressPhoto } from '@/types/member'
import type { WorkoutLog } from '@/types/training'

const TODAY = '2027-01-08'
const nothing = { workouts: [], checkIns: [], measurements: [], records: [], photos: [], formChecks: [] }
const log = (performedOn: string, weightKg: number) =>
  ({ id: performedOn, dayId: 'd', dayName: 'İtiş', performedOn, note: null, sets: [{ exerciseName: 'Bench Press', setNumber: 1, reps: 5, weightKg }] }) as unknown as WorkoutLog
const weight = (measuredOn: string, weightKg: number) =>
  ({ id: measuredOn, measuredOn, weightKg, waistCm: null, chestCm: null, hipCm: null, armCm: null, thighCm: null, note: null }) as Measurement
const week = (weekStart: string, note: string | null, coachReply: string | null = null) => ({ weekStart, note, coachReply }) as CheckIn

describe('weekChanges', () => {
  it('is empty when nothing came in', () => {
    expect(weekChanges(nothing, TODAY)).toEqual([])
    expect(weekChanges({ ...nothing, measurements: [weight('2026-12-20', 80)], checkIns: [week('2026-12-21', 'not')] }, TODAY)).toEqual([])
  })

  it('compares workouts, finds records and shows how the weight moved', () => {
    const changes = weekChanges(
      { ...nothing, workouts: [log('2026-12-28', 90), log('2027-01-02', 90), log('2027-01-08', 100)], measurements: [weight('2026-12-25', 82.5), weight('2027-01-08', 81.9)] },
      TODAY,
    )
    expect(changes).toEqual([
      { label: 'Antrenman', value: '2 (önceki hafta 1)', part: 'antrenman' },
      { label: 'Yeni rekor', value: 'Bench Press 100 kg × 5', part: 'antrenman' },
      { label: 'Kilo', value: '82,5 → 81,9 kg (−0,6)', part: 'olcum' },
    ])
  })

  it('marks what waits for an answer, also an older form video', () => {
    const changes = weekChanges(
      {
        ...nothing,
        checkIns: [week('2027-01-04', 'Dizim ağrıyor')],
        photos: [{ takenOn: '2027-01-05' } as ProgressPhoto],
        formChecks: [{ createdAt: '2026-12-20T10:00:00Z', coachReply: null } as FormCheck],
      },
      TODAY,
    )
    expect(changes).toEqual([
      { label: 'Fotoğraf', value: '1 yeni', part: 'foto' },
      { label: 'Haftalık takip', value: 'Notu yanıt bekliyor', part: 'haftalik', waiting: true },
      { label: 'Form videosu', value: '1 yanıt bekliyor', part: 'form', waiting: true },
    ])
    expect(weekChanges({ ...nothing, checkIns: [week('2027-01-04', null)] }, TODAY)[0].value).toBe('Girildi')
  })
})
