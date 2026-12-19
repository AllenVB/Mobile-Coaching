import { describe, expect, it } from 'vitest'

import { trendOf } from './progressSummary'

const p = (date: string, value: number) => ({ date, value })

describe('trendOf', () => {
  it('has no trend for fewer than two records', () => {
    expect(trendOf([])).toBeNull()
    expect(trendOf([p('2026-01-01', 80)])).toBeNull()
  })

  it('measures the change and its share between the first and the last record', () => {
    const trend = trendOf([p('2026-01-01', 80), p('2026-01-29', 76)])!
    expect(trend.change).toBe(-4)
    expect(trend.percent).toBeCloseTo(-5)
    expect(trend.direction).toBe('down')
    expect(trend.days).toBe(28)
    expect(trend.count).toBe(2)
  })

  it('sorts by date rather than trusting the order it is given', () => {
    const trend = trendOf([p('2026-03-01', 90), p('2026-01-01', 80), p('2026-02-01', 85)])!
    expect(trend.first.value).toBe(80)
    expect(trend.last.value).toBe(90)
    expect(trend.direction).toBe('up')
    expect(trend.count).toBe(3)
  })

  it('calls an unchanged figure flat and does not divide by a zero first value', () => {
    expect(trendOf([p('2026-01-01', 5), p('2026-02-01', 5)])!.direction).toBe('flat')
    const fromZero = trendOf([p('2026-01-01', 0), p('2026-02-01', 3)])!
    expect(fromZero.percent).toBeNull()
    expect(fromZero.change).toBe(3)
  })

  it('takes the share against the size of a negative first value, so the sign follows the change', () => {
    expect(trendOf([p('2026-01-01', -10), p('2026-02-01', -5)])!.percent).toBeCloseTo(50)
  })
})
