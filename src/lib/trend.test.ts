import { describe, expect, it } from 'vitest'

import type { Measurement } from '@/types/measurement'
import type { MonthlyRecord } from '@/types/monthlyRecord'

import { bodySeries, changeText, layoutTrend } from './trend'

const measurement = (measuredOn: string, weightKg: number, waistCm: number | null = null): Measurement => ({
  id: measuredOn,
  measuredOn,
  weightKg,
  waistCm,
  chestCm: null,
  hipCm: null,
  armCm: null,
  thighCm: null,
  note: null,
  updatedAt: measuredOn,
})

const month = (period: string, weightKg: number | null, waistCm: number | null): MonthlyRecord => ({
  id: period,
  period: period.slice(0, 7),
  recordedOn: period.length > 7 ? period : `${period}-01`,
  heightCm: 180,
  weightKg,
  shoulderCm: null,
  chestCm: null,
  armCm: null,
  neckCm: null,
  waistCm,
  hipCm: null,
  thighCm: null,
  updatedAt: period,
})

describe('bodySeries', () => {
  it('shouldJoinTheWeightsAndTheTablesOldestFirst', () => {
    const series = bodySeries([measurement('2026-11-20', 80, 85), measurement('2026-11-06', 82)], [month('2026-12-04', 79, 84)])

    expect(series.map((item) => item.label)).toEqual(['Kilo', 'Bel'])
    expect(series[0].points).toEqual([{ label: '06.11', value: 82 }, { label: '20.11', value: 80 }, { label: '04.12', value: 79 }])
    expect(series[1].points).toEqual([{ label: '20.11', value: 85 }, { label: '04.12', value: 84 }])
  })

  it('shouldTakeTheTableWhenBothAreOnOneDay', () => {
    expect(bodySeries([measurement('2026-11-20', 80)], [month('2026-11-20', 80.4, null)])[0].points).toEqual([{ label: '20.11', value: 80.4 }])
    expect(bodySeries([measurement('2026-11-20', 80)], [month('2026-11-20', null, 84)])[0].points).toEqual([{ label: '20.11', value: 80 }])
  })

  it('shouldBeEmptyWithoutFigures', () => {
    expect(bodySeries([], [])).toEqual([])
  })
})

describe('layoutTrend', () => {
  it('shouldSpreadPointsAcrossAndPutTheHighestNearTheTop', () => {
    const layout = layoutTrend([{ label: 'a', value: 80 }, { label: 'b', value: 90 }, { label: 'c', value: 85 }])

    expect(layout.points.map((point) => point.x)).toEqual([0, 0.5, 1])
    expect(layout.points[1].y).toBeLessThan(layout.points[2].y)
    expect(layout.points[2].y).toBeLessThan(layout.points[0].y)
    expect(layout.min).toBe(79)
    expect(layout.max).toBe(91)
  })

  it('shouldCentreASinglePointOrAFlatLine', () => {
    expect(layoutTrend([{ label: 'a', value: 80 }]).points[0]).toMatchObject({ x: 0.5, y: 0.5 })
    expect(layoutTrend([{ label: 'a', value: 80 }, { label: 'b', value: 80 }]).points.map((point) => point.y)).toEqual([0.5, 0.5])
  })

  it('shouldKeepOnlyTheLastPoints', () => {
    const points = Array.from({ length: 20 }, (_unused, index) => ({ label: String(index), value: index }))

    expect(layoutTrend(points, 12).points.map((point) => point.label)[0]).toBe('8')
  })
})

describe('changeText', () => {
  it('shouldWriteTheChangeSinceTheFirstPointWithItsSign', () => {
    expect(changeText([{ label: 'a', value: 82 }, { label: 'b', value: 79.6 }], 'kg')).toBe('−2,4 kg')
    expect(changeText([{ label: 'a', value: 30 }, { label: 'b', value: 31.5 }], 'cm')).toBe('+1,5 cm')
    expect(changeText([{ label: 'a', value: 30 }, { label: 'b', value: 30 }], 'cm')).toBe('±0 cm')
    expect(changeText([{ label: 'a', value: 30 }], 'cm')).toBe('')
  })
})
