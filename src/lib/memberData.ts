import { derive, type DerivedMetrics } from '@/lib/bodyMetrics'
import { amountText } from '@/lib/home'
import { trendOf, type FigureTrend, type ProgressPoint } from '@/lib/progressSummary'
import type { TrendSeries } from '@/lib/trend'
import type { Activity } from '@/types/activity'
import { CHECK_IN_SCALES, type CheckIn } from '@/types/checkIn'
import type { Intake } from '@/types/intake'
import type { Measurement } from '@/types/measurement'
import type { MemberGender } from '@/types/member'
import { FIGURES, type MonthlyRecord } from '@/types/monthlyRecord'
import { targetsOf, type NutritionPlan } from '@/types/nutrition'

/**
 * A student's data, figure by figure, as the website's "Üye Verileri" (MemberDataPage) and its "Gelişim Özeti"
 * (ProgressSummary): every figure the student entered, monthly, weekly or daily, with the body-fat family worked out
 * from the tape figures (estimates, `lib/bodyMetrics`).
 */

export type MetricGroup = 'Aylık' | 'Haftalık' | 'Günlük'
export const METRIC_GROUPS: readonly MetricGroup[] = ['Aylık', 'Haftalık', 'Günlük']

export interface Metric {
  key: string
  label: string
  unit: string
  group: MetricGroup
  /** Worked out from the tape figures rather than measured. */
  estimate?: boolean
  decimals: number
  /** Oldest first. */
  points: ProgressPoint[]
}

export interface MemberDataInput {
  gender: MemberGender | null
  heightCm: number | null
  monthly: readonly MonthlyRecord[]
  measurements: readonly Measurement[]
  checkIns: readonly CheckIn[]
  activity: readonly Activity[]
  intakes: readonly Intake[]
  activePlan: NutritionPlan | null
}

/** The day a monthly table was taken; older servers only send its month. */
export const recordDay = (record: Pick<MonthlyRecord, 'period' | 'recordedOn'>) => record.recordedOn ?? `${record.period}-01`

const byDate = (points: ProgressPoint[]) => [...points].sort((a, b) => a.date.localeCompare(b.date))

/** The monthly tables, oldest first, each with what its tape figures yield. */
export function monthlyRows(input: Pick<MemberDataInput, 'monthly' | 'gender' | 'heightCm'>): { record: MonthlyRecord; derived: DerivedMetrics }[] {
  return [...input.monthly]
    .sort((a, b) => recordDay(a).localeCompare(recordDay(b)))
    .map((record) => ({ record, derived: derive(record, input.gender, input.heightCm) }))
}

export function buildMetrics(input: MemberDataInput): Metric[] {
  const rows = monthlyRows(input)
  const list: Metric[] = FIGURES.map((figure) => ({
    key: `m-${figure.key}`,
    label: figure.label,
    unit: figure.unit,
    group: 'Aylık' as const,
    decimals: 1,
    points: rows.flatMap(({ record }) => (record[figure.key] === null ? [] : [{ date: recordDay(record), value: Number(record[figure.key]) }])),
  }))
  const fromDerived = (key: string, label: string, unit: string, decimals: number, pick: (d: DerivedMetrics) => number | null): Metric => ({
    key,
    label,
    unit,
    group: 'Aylık',
    estimate: true,
    decimals,
    points: rows.flatMap(({ record, derived }) => {
      const value = pick(derived)
      return value === null ? [] : [{ date: recordDay(record), value }]
    }),
  })
  list.push(
    fromDerived('d-fat', 'Yağ yüzdesi', '%', 1, (d) => d.bodyFatPercent),
    fromDerived('d-leanpct', 'Yağsız kütle yüzdesi', '%', 1, (d) => d.leanMassPercent),
    fromDerived('d-leankg', 'Yağsız kütle', 'kg', 1, (d) => d.leanMassKg),
    fromDerived('d-ratio', 'Omuz / bel oranı', '', 2, (d) => d.shoulderWaistRatio),
    fromDerived('d-ffmi', 'FFMI', 'kg/m²', 1, (d) => d.ffmi),
    fromDerived('d-nffmi', 'FFMI (1,80 m’ye göre)', 'kg/m²', 1, (d) => d.normalizedFfmi),
  )
  list.push({
    key: 'w-weight',
    label: 'Kilo (haftalık tartı)',
    unit: 'kg',
    group: 'Haftalık',
    decimals: 1,
    points: byDate(input.measurements.map((row) => ({ date: row.measuredOn, value: Number(row.weightKg) }))),
  })
  for (const scale of CHECK_IN_SCALES) {
    list.push({
      key: `w-${scale.key}`,
      label: `${scale.label} (1–5)`,
      unit: '',
      group: 'Haftalık',
      decimals: 0,
      points: byDate(input.checkIns.map((row) => ({ date: row.weekStart, value: row[scale.key] }))),
    })
  }
  list.push({
    key: 'w-diet',
    label: 'Beslenmeye uyum',
    unit: '%',
    group: 'Haftalık',
    decimals: 0,
    points: byDate(input.checkIns.flatMap((row) => (row.dietAdherencePercent === null ? [] : [{ date: row.weekStart, value: row.dietAdherencePercent }]))),
  })
  const plan = input.activePlan
  list.push(
    {
      key: 'd-steps',
      label: 'Günlük adım',
      unit: 'adım',
      group: 'Günlük',
      decimals: 0,
      points: byDate(input.activity.flatMap((row) => (row.steps === null ? [] : [{ date: row.performedOn, value: row.steps }]))),
    },
    {
      key: 'd-cardio',
      label: 'Kardiyo süresi',
      unit: 'dk',
      group: 'Günlük',
      decimals: 0,
      points: byDate(input.activity.flatMap((row) => (row.cardioMinutes === null ? [] : [{ date: row.performedOn, value: row.cardioMinutes }]))),
    },
    {
      key: 'd-kcal',
      label: 'Günlük kalori',
      unit: 'kcal',
      group: 'Günlük',
      decimals: 0,
      points: byDate(input.intakes.map((row) => ({ date: row.consumedOn, value: row.calories }))),
    },
    {
      // Positive = over the target of the day type the student chose; days without a type or a target are left out.
      key: 'd-kcal-gap',
      label: 'Kalori − hedef (gün türüne göre)',
      unit: 'kcal',
      group: 'Günlük',
      decimals: 0,
      points: byDate(
        input.intakes.flatMap((row) => {
          const target = plan && row.dayType ? targetsOf(plan, row.dayType === 'DINLENME' ? 'REST' : 'TRAINING').calories : null
          return target === null ? [] : [{ date: row.consumedOn, value: row.calories - target }]
        }),
      ),
    },
    {
      key: 'd-water',
      label: 'Su',
      unit: 'L',
      group: 'Günlük',
      decimals: 1,
      points: byDate(input.intakes.flatMap((row) => (row.waterLiters === null ? [] : [{ date: row.consumedOn, value: Number(row.waterLiters) }]))),
    },
  )
  return list
}

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

const withUnit = (value: number, metric: Pick<Metric, 'unit' | 'decimals'>) => `${amountText(roundTo(value, metric.decimals))}${metric.unit ? ` ${metric.unit}` : ''}`

/** "07.10.2026" */
export const dayText = (date: string) => `${date.slice(8, 10)}.${date.slice(5, 7)}.${date.slice(0, 4)}`

/** "Son: 82,4 kg · 07.10.2026 · 5 kayıt", or "Veri yok". */
export function lastText(metric: Metric): string {
  const last = metric.points[metric.points.length - 1]
  return last ? `Son: ${withUnit(last.value, metric)} · ${dayText(last.date)} · ${metric.points.length} kayıt` : 'Veri yok'
}

const signedText = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${amountText(Math.abs(value))}`

/** "5 hafta" rather than "35 gün" once it is more than a fortnight; months past two of them (website: spanLabel). */
export function spanLabel(days: number): string {
  if (days < 14) return `${days} gün`
  if (days < 60) return `${Math.round(days / 7)} hafta`
  return `${Math.round(days / 30)} ay`
}

export interface SummaryRow {
  metric: Metric
  trend: FigureTrend
  /** "−2,4 kg (−2,9%)" or "Değişmedi". */
  change: string
  /** "84,8 kg → 82,4 kg · 6 hafta · 5 kayıt" */
  detail: string
}

/** Every figure with at least two records, and how many have only one (counted, not hidden). */
export function progressSummary(metrics: readonly Metric[]): { rows: SummaryRow[]; single: number } {
  const rows = metrics.flatMap((metric) => {
    const trend = trendOf(metric.points)
    if (!trend) return []
    const unit = metric.unit ? ` ${metric.unit}` : ''
    const change =
      trend.direction === 'flat'
        ? 'Değişmedi'
        : `${signedText(roundTo(trend.change, metric.decimals))}${unit}${trend.percent === null ? '' : ` (${signedText(roundTo(trend.percent, 1))}%)`}`
    const detail = `${withUnit(trend.first.value, metric)} → ${withUnit(trend.last.value, metric)} · ${spanLabel(trend.days)} · ${trend.count} kayıt`
    return [{ metric, trend, change, detail }]
  })
  return { rows, single: metrics.filter((metric) => metric.points.length === 1).length }
}

/** A figure as the app's line chart draws it (by order; dd.mm under each point). */
export function metricSeries(metric: Metric): TrendSeries {
  return {
    key: metric.key,
    label: metric.label,
    unit: metric.unit,
    points: metric.points.map((point) => ({ label: `${point.date.slice(8, 10)}.${point.date.slice(5, 7)}`, value: roundTo(point.value, metric.decimals) })),
  }
}
