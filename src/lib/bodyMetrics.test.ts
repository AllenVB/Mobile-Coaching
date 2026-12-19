import { describe, expect, it } from 'vitest'

import { derive, navyBodyFat } from '@/lib/bodyMetrics'
import type { MonthlyRecord } from '@/types/monthlyRecord'

describe('navyBodyFat (centimetres)', () => {
  it('gives about 11–12 % for a man of 184 cm with a 38 cm neck and an 80 cm waist', () => {
    const fat = navyBodyFat('MALE', 184, 38, 80, null)!
    expect(fat).toBeGreaterThan(11)
    expect(fat).toBeLessThan(12)
    expect(fat).toBeCloseTo(11.4, 1)
  })

  it('agrees with the inch form of the equation for the same person', () => {
    const inch = (cm: number) => cm / 2.54
    const imperial = 86.01 * Math.log10(inch(92) - inch(40)) - 70.041 * Math.log10(inch(178)) + 36.76
    expect(navyBodyFat('MALE', 178, 40, 92, null)).toBeCloseTo(imperial, 0)
  })

  it('uses the hip for a woman', () => {
    // 165 cm, neck 32, waist 70, hip 96: about 25 % on the metric Navy equation.
    const fat = navyBodyFat('FEMALE', 165, 32, 70, 96)!
    expect(fat).toBeGreaterThan(24)
    expect(fat).toBeLessThan(27)
    expect(navyBodyFat('FEMALE', 165, 32, 70, null)).toBeNull()
  })

  it('needs height, neck and waist, and a waist wider than the neck', () => {
    expect(navyBodyFat('MALE', null, 38, 80, null)).toBeNull()
    expect(navyBodyFat('MALE', 184, null, 80, null)).toBeNull()
    expect(navyBodyFat('MALE', 184, 38, 38, null)).toBeNull()
    expect(navyBodyFat(null, 184, 38, 80, null)).toBeNull()
  })
})

describe('derive', () => {
  const record = { heightCm: null, weightKg: 80, neckCm: 38, waistCm: 80, hipCm: null } as unknown as MonthlyRecord

  it('takes the height from the profile when the month has none, and builds lean mass on the fat estimate', () => {
    const d = derive(record, 'MALE', 184)
    expect(d.bodyFatPercent).toBeCloseTo(11.4, 1)
    expect(d.leanMassPercent).toBeCloseTo(88.6, 1)
    expect(d.leanMassKg).toBeCloseTo(70.9, 1)
    expect(d.ffmi).toBeCloseTo(70.9 / (1.84 * 1.84), 1)
  })
})
