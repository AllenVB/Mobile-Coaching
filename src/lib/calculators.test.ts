import { describe, expect, it } from 'vitest'

import {
  ACTIVITY_LEVELS,
  GOALS,
  PROTEIN_GOALS,
  basalMetabolicRate,
  bodyMassIndex,
  estimateCalories,
  oneRepMaxFormulas,
  plateWeight,
  proteinRange,
  readInRange,
} from './calculators'

const man = { sex: 'MALE' as const, ageYears: 30, heightCm: 180, weightKg: 80 }

describe('readInRange', () => {
  it('reads a Turkish decimal comma and the bounds', () => {
    expect(readInRange('78,5', 30, 300)).toBe(78.5)
    expect(readInRange(' ', 30, 300)).toBeNull()
    expect(readInRange('12', 30, 300)).toBe('invalid')
    expect(readInRange('7a', 30, 300)).toBe('invalid')
  })
})

describe('calories', () => {
  it('uses Mifflin–St Jeor with the sex constant', () => {
    expect(basalMetabolicRate(man)).toBe(1780)
    expect(basalMetabolicRate({ ...man, sex: 'FEMALE' })).toBe(1614)
  })

  it('moves maintenance by the goal and never goes under the resting rate', () => {
    const moderate = ACTIVITY_LEVELS.find((level) => level.value === 'moderate')!
    const lose = GOALS.find((goal) => goal.value === 'lose')!
    expect(estimateCalories(man, moderate, lose)).toEqual({ bmr: 1780, maintenance: 2759, target: 2345, heldAtBmr: false })
    const sedentary = ACTIVITY_LEVELS[0]
    const tiny = { sex: 'FEMALE' as const, ageYears: 60, heightCm: 150, weightKg: 45 }
    const estimate = estimateCalories(tiny, sedentary, { value: 'x', label: 'x', hint: 'x', factor: 0.7 })
    expect(estimate.heldAtBmr).toBe(true)
    expect(estimate.target).toBe(estimate.bmr)
  })
})

describe('bodyMassIndex', () => {
  it('gives the WHO band and the healthy weights for the height', () => {
    const bmi = bodyMassIndex(180, 80)
    expect(bmi.value).toBeCloseTo(24.69, 2)
    expect(bmi.category).toBe('Normal')
    expect(bmi.healthyRangeKg[0]).toBeCloseTo(59.9, 1)
    expect(bodyMassIndex(170, 95).category).toBe('Obez')
  })
})

describe('one-rep max', () => {
  it('is the weight itself for a single and the mean of three formulas otherwise', () => {
    expect(oneRepMaxFormulas(100, 1).estimate).toBe(100)
    const five = oneRepMaxFormulas(100, 5)
    expect(five.epley).toBeCloseTo(116.67, 2)
    expect(five.brzycki).toBeCloseTo(112.5, 2)
    expect(five.estimate).toBeCloseTo((five.epley + five.brzycki + five.lombardi) / 3, 6)
  })

  it('rounds a working weight to a loadable 2,5 kg', () => {
    expect(plateWeight(88.4)).toBe(87.5)
    expect(plateWeight(89)).toBe(90)
  })
})

describe('protein', () => {
  it('multiplies body weight by the goal range', () => {
    expect(proteinRange(80, PROTEIN_GOALS.find((goal) => goal.value === 'muscle')!)).toEqual({ lowG: 128, highG: 160 })
  })
})
