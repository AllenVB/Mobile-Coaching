import { describe, expect, it } from 'vitest'

import { betterFitText, correlationText, coverageStats, signedFixed, tdeeStats } from './analysis'
import type { BodyAnalysis } from '@/types/caseStudy'

const coverage: BodyAnalysis['coverage'] = {
  measurementFirst: '2026-09-01',
  measurementLast: '2026-12-01',
  measurementDays: 14,
  intakeFirst: null,
  intakeLast: null,
  intakeDays: 0,
  intakeMissingDays: 0,
  sodiumDays: 0,
  hasNeck: false,
  hasWaist: true,
}

describe('analysis words', () => {
  it('states what each part covers, and why calories cannot be read', () => {
    const stats = coverageStats({ coverage })
    expect(stats[0]!.hint).toBe('14 gün kayıt')
    expect(stats[1]).toMatchObject({ value: 'Veri yok', hint: 'Kalori analizi yapılamaz' })
    expect(stats[3]).toMatchObject({ value: 'bel', hint: 'Navy formülü için boyun gerekir' })
  })

  it('sums the maintenance-calorie windows', () => {
    expect(tdeeStats([])).toBeNull()
    const stats = tdeeStats([
      { windowStart: '2026-10-01', windowEnd: '2026-10-28', days: 28, avgCalories: 2300, trendWeightChangeKg: -0.4, estimatedTdee: 2410.4 },
      { windowStart: '2026-10-15', windowEnd: '2026-11-11', days: 28, avgCalories: 2250.6, trendWeightChangeKg: -0.6, estimatedTdee: 2415 },
    ] as Parameters<typeof tdeeStats>[0])!
    expect(stats.map((s) => s.value)).toEqual(['2415 kcal', '2410 – 2415 kcal', '2251 kcal'])
    expect(stats[2]!.hint).toBe('trend kilo -0,60 kg')
  })

  it('writes numbers the Turkish way and refuses empty correlations', () => {
    expect(signedFixed(0.25, 2)).toBe('+0,25')
    expect(correlationText(null)).toBe('Yeterli veri yok')
    expect(correlationText(0.4567)).toBe('0,46')
    expect(betterFitText('SONRAKI_HAFTA')).toBe('Sonraki hafta')
  })
})
