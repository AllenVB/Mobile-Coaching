import { describe, expect, it } from 'vitest'

import { buildMetrics, lastText, metricSeries, monthlyRows, progressSummary, spanLabel, type MemberDataInput } from './memberData'
import type { MonthlyRecord } from '@/types/monthlyRecord'
import type { NutritionPlan } from '@/types/nutrition'

const record = (over: Partial<MonthlyRecord>): MonthlyRecord => ({
  id: over.id ?? 'r',
  period: '2026-10',
  recordedOn: '2026-10-01',
  heightCm: null,
  weightKg: null,
  shoulderCm: null,
  chestCm: null,
  armCm: null,
  neckCm: null,
  waistCm: null,
  hipCm: null,
  thighCm: null,
  updatedAt: '',
  ...over,
})

const empty: MemberDataInput = { gender: 'MALE', heightCm: 184, monthly: [], measurements: [], checkIns: [], activity: [], intakes: [], activePlan: null }
const metric = (input: MemberDataInput, key: string) => buildMetrics(input).find((m) => m.key === key)!

describe('member data', () => {
  it('orders monthly tables by day, falling back to the month', () => {
    const rows = monthlyRows({ ...empty, monthly: [record({ id: 'b', period: '2026-11', recordedOn: '2026-11-01' }), record({ id: 'a', period: '2026-10', recordedOn: '2026-10-20' })] })
    expect(rows.map((row) => row.record.id)).toEqual(['a', 'b'])
  })

  it('works out body fat from the tape and labels it an estimate', () => {
    const fat = metric({ ...empty, monthly: [record({ weightKg: 80, neckCm: 38, waistCm: 80, recordedOn: '2026-10-05' })] }, 'd-fat')
    expect(fat.estimate).toBe(true)
    expect(fat.points[0]!.value).toBeCloseTo(11.4, 1)
  })

  it('compares a day with the target of its chosen type and skips days without one', () => {
    const plan = { targetCalories: 2200, restTargetCalories: 1900 } as NutritionPlan
    const intake = (consumedOn: string, calories: number, dayType: 'ANTRENMAN' | 'DINLENME' | null) =>
      ({ id: consumedOn, consumedOn, calories, dayType, proteinG: null, carbsG: null, fatG: null, sodiumMg: null, note: null, updatedAt: '', waterLiters: null })
    const gap = metric({ ...empty, activePlan: plan, intakes: [intake('2026-10-02', 2000, 'DINLENME'), intake('2026-10-01', 2300, 'ANTRENMAN'), intake('2026-10-03', 1800, null)] }, 'd-kcal-gap')
    expect(gap.points).toEqual([{ date: '2026-10-01', value: 100 }, { date: '2026-10-02', value: 100 }])
  })

  it('writes the last value and the movement', () => {
    const weight = metric(
      {
        ...empty,
        measurements: [
          { id: '2', measuredOn: '2026-11-12', weightKg: 82.4 },
          { id: '1', measuredOn: '2026-10-01', weightKg: 84.8 },
        ] as unknown as MemberDataInput["measurements"],
      },
      'w-weight',
    )
    expect(lastText(weight)).toBe('Son: 82,4 kg · 12.11.2026 · 2 kayıt')
    const { rows, single } = progressSummary([weight])
    expect(rows[0]!.change).toBe('−2,4 kg (−2,8%)')
    expect(rows[0]!.detail).toBe('84,8 kg → 82,4 kg · 6 hafta · 2 kayıt')
    expect(single).toBe(0)
    expect(metricSeries(weight).points.map((p) => p.label)).toEqual(['01.10', '12.11'])
  })

  it('says a span in the unit a coach thinks in', () => {
    expect(spanLabel(10)).toBe('10 gün')
    expect(spanLabel(42)).toBe('6 hafta')
    expect(spanLabel(120)).toBe('4 ay')
  })
})
