import { describe, expect, it } from 'vitest'

import { bestCell, bestSet, bestSetText, estimateOneRepMax } from './oneRepMax'

describe('estimateOneRepMax', () => {
  it('should use Epley rounded to one decimal', () => {
    expect(estimateOneRepMax(80, 8)).toBe(101.3)
    expect(estimateOneRepMax(10, 10)).toBe(13.3)
    expect(estimateOneRepMax(20, 6)).toBe(24)
    expect(estimateOneRepMax(85, 8)).toBe(107.7)
  })

  it('should take a single at its own weight', () => {
    expect(estimateOneRepMax(120, 1)).toBe(120)
  })

  it('should give nothing without weight, without reps or above twelve reps', () => {
    expect(estimateOneRepMax(null, 8)).toBeNull()
    expect(estimateOneRepMax(0, 8)).toBeNull()
    expect(estimateOneRepMax(60, 0)).toBeNull()
    expect(estimateOneRepMax(60, 13)).toBeNull()
  })
})

describe('bestSet', () => {
  it('should keep the set with the highest estimate rather than the most reps', () => {
    expect(bestSet([{ weightKg: 10, reps: 10 }, { weightKg: 20, reps: 6 }])).toEqual({ index: 1, weightKg: 20, reps: 6, estimateKg: 24 })
  })

  it('should keep the earlier set on a tie', () => {
    expect(bestSet([{ weightKg: 100, reps: 1 }, { weightKg: 100, reps: 1 }])?.index).toBe(0)
  })

  it('should give nothing when no set qualifies', () => {
    expect(bestSet([{ weightKg: null, reps: 10 }, { weightKg: 40, reps: 15 }])).toBeNull()
    expect(bestSet([])).toBeNull()
  })
})

describe('bestCell', () => {
  it('should read Turkish decimals and skip empty boxes', () => {
    // 62,5 × 8 ≈ 79,2 but 60 × 10 = 80: the lighter set with more reps is the stronger one here.
    expect(bestCell([{ weightKg: '62,5', reps: '8' }, { weightKg: '', reps: '' }, { weightKg: '60', reps: '10' }])).toEqual({
      index: 2,
      weightKg: 60,
      reps: 10,
      estimateKg: 80,
    })
  })

  it('should give nothing while the boxes are empty', () => {
    expect(bestCell([{ weightKg: '', reps: '' }])).toBeNull()
  })
})

describe('bestSetText', () => {
  it('should write weight, reps and the estimate', () => {
    expect(bestSetText({ weightKg: 62.5, reps: 8, estimateKg: 79.2 })).toBe('62,5 kg × 8 · 1RM ≈ 79,2 kg')
  })
})
