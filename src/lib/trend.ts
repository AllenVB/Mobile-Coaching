import { decimalText } from '@/lib/tracking'
import { FIGURES, type MonthlyRecord } from '@/types/monthlyRecord'
import { MEASURE_FIELDS, type MeasureKey, type Measurement } from '@/types/measurement'

/**
 * The weight and body-measure charts: one series at a time, as on the website's MeasurementProgress. Points are placed
 * by order, not by date, so a missed week does not stretch the line; the axis is padded so a flat line sits mid-chart.
 */

export interface TrendPoint {
  /** What the point is called under the chart: a date or a month. */
  label: string
  value: number
}

export interface TrendSeries {
  key: string
  label: string
  unit: string
  points: TrendPoint[]
}

/** dd.mm from yyyy-mm-dd. */
const dayLabel = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`

/**
 * One series per figure, oldest first, out of both places a figure can come from: the weight entered on its own (older
 * entries also carry sizes) and the table of measures. On one day the table wins. Height is left out: it does not change.
 */
export function bodySeries(measurements: readonly Measurement[], records: readonly MonthlyRecord[]): TrendSeries[] {
  return FIGURES.filter((figure) => figure.key !== 'heightCm')
    .map((figure) => {
      const byDay = new Map<string, number>()
      if (MEASURE_FIELDS.some((field) => field.key === figure.key)) {
        for (const row of measurements) {
          const value = row[figure.key as MeasureKey]
          if (value !== null && value !== undefined) byDay.set(row.measuredOn, Number(value))
        }
      }
      for (const record of records) {
        const value = record[figure.key]
        if (value !== null) byDay.set(record.recordedOn, Number(value))
      }
      return {
        key: figure.key as string,
        label: figure.label.replace(' Çevresi', ''),
        unit: figure.unit,
        points: [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, value]) => ({ label: dayLabel(day), value })),
      }
    })
    .filter((series) => series.points.length > 0)
}

export interface PlacedPoint extends TrendPoint {
  /** 0 (left) … 1 (right). */
  x: number
  /** 0 (top) … 1 (bottom). */
  y: number
}

export interface TrendLayout {
  points: PlacedPoint[]
  min: number
  max: number
}

/** Where each point goes on a 0…1 square, the last `limit` points only. */
export function layoutTrend(points: readonly TrendPoint[], limit = 12): TrendLayout {
  const shown = points.slice(-limit)
  const values = shown.map((point) => point.value)
  const low = Math.min(...values)
  const high = Math.max(...values)
  // A tenth of the range above and below, at least 1 unit, so small changes still show and a flat line is centred.
  const pad = Math.max((high - low) * 0.1, 1)
  const min = low - pad
  const max = high + pad
  return {
    min,
    max,
    points: shown.map((point, index) => ({
      ...point,
      x: shown.length === 1 ? 0.5 : index / (shown.length - 1),
      y: 1 - (point.value - min) / (max - min),
    })),
  }
}

/** "−2,4 kg" since the first point, "" with a single point. */
export function changeText(points: readonly TrendPoint[], unit: string): string {
  if (points.length < 2) return ''
  const delta = Math.round((points[points.length - 1].value - points[0].value) * 10) / 10
  const sign = delta > 0 ? '+' : delta < 0 ? '−' : '±'
  return `${sign}${decimalText(Math.abs(delta))} ${unit}`
}
