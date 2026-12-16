import { decimalText } from '@/lib/tracking'
import { FIGURES, type FigureKey, type MonthlyRecord } from '@/types/monthlyRecord'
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

/** One series per measure the member actually entered, oldest first; weight first. */
export function measurementSeries(rows: readonly Measurement[]): TrendSeries[] {
  const sorted = [...rows].sort((a, b) => a.measuredOn.localeCompare(b.measuredOn))
  return MEASURE_FIELDS.map((field) => ({
    key: field.key,
    label: field.label,
    unit: field.unit,
    points: sorted
      .filter((row) => row[field.key as MeasureKey] !== null)
      .map((row) => ({ label: dayLabel(row.measuredOn), value: Number(row[field.key as MeasureKey]) })),
  })).filter((series) => series.points.length > 0)
}

/** The monthly table's figures as series, height left out (it does not change). */
export function monthlySeries(records: readonly MonthlyRecord[]): TrendSeries[] {
  const sorted = [...records].sort((a, b) => a.recordedOn.localeCompare(b.recordedOn))
  return FIGURES.filter((figure) => figure.key !== 'heightCm')
    .map((figure) => ({
      key: figure.key,
      label: figure.label.replace(' Çevresi', ''),
      unit: figure.unit,
      points: sorted
        .filter((record) => record[figure.key as FigureKey] !== null)
        .map((record) => ({ label: `${record.recordedOn.slice(8, 10)}.${record.recordedOn.slice(5, 7)}`, value: Number(record[figure.key as FigureKey]) })),
    }))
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
