import type { BodyAnalysis, TdeeWindow } from '@/types/caseStudy'

/**
 * Words for the coach's "Analiz" (website: AnalysisReport). The running rule there: where the server returned no
 * number it returned a reason, and the reason is shown in the number's place, never an empty space.
 */

/** "12 Eki 2026", or "—". */
export function analysisDate(date: string | null): string {
  return date ? new Date(`${date.slice(0, 10)}T12:00:00Z`).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—'
}

export const signedFixed = (value: number, decimals: number) => `${value > 0 ? '+' : ''}${value.toFixed(decimals).replace('.', ',')}`
export const fixedOrDash = (value: number | null, decimals: number) => (value === null ? '—' : value.toFixed(decimals).replace('.', ','))

/** A correlation with no sample behind it is not reported as a number at all. */
export const correlationText = (value: number | null) => (value === null ? 'Yeterli veri yok' : value.toFixed(2).replace('.', ','))

export interface CoverageStat {
  term: string
  value: string
  hint?: string
}

/** What each part of the analysis covers, so a figure from four logged months is not read against two years. */
export function coverageStats({ coverage }: Pick<BodyAnalysis, 'coverage'>): CoverageStat[] {
  return [
    {
      term: 'Ölçüm (kilo / çevre)',
      value: coverage.measurementFirst ? `${analysisDate(coverage.measurementFirst)} – ${analysisDate(coverage.measurementLast)}` : 'Veri yok',
      hint: `${coverage.measurementDays} gün kayıt`,
    },
    {
      term: 'Beslenme kaydı',
      value: coverage.intakeFirst ? `${analysisDate(coverage.intakeFirst)} – ${analysisDate(coverage.intakeLast)}` : 'Veri yok',
      hint:
        coverage.intakeDays === 0
          ? 'Kalori analizi yapılamaz'
          : `${coverage.intakeDays} gün kayıt${coverage.intakeMissingDays > 0 ? `, aralıkta ${coverage.intakeMissingDays} gün boş` : ''}`,
    },
    {
      term: 'Sodyum',
      value: coverage.sodiumDays === 0 ? 'Veri yok' : `${coverage.sodiumDays} gün`,
      hint: coverage.sodiumDays > 0 ? 'Yalnızca ön bulgu için yeterli' : undefined,
    },
    {
      term: 'Çevre ölçümü',
      value: [coverage.hasNeck ? 'boyun' : null, coverage.hasWaist ? 'bel' : null].filter(Boolean).join(', ') || 'Yok',
      hint: coverage.hasNeck ? 'Navy formülü kullanılabilir' : 'Navy formülü için boyun gerekir',
    },
  ]
}

/** The latest maintenance-calorie window and the spread across all of them; null when there is none. */
export function tdeeStats(windows: readonly TdeeWindow[]): CoverageStat[] | null {
  const latest = windows[windows.length - 1]
  if (!latest) return null
  const values = windows.map((window) => window.estimatedTdee)
  return [
    {
      term: 'Son pencere',
      value: `${Math.round(latest.estimatedTdee)} kcal`,
      hint: `${analysisDate(latest.windowStart)} – ${analysisDate(latest.windowEnd)} (${latest.days} gün)`,
    },
    { term: 'Pencereler arası aralık', value: `${Math.round(Math.min(...values))} – ${Math.round(Math.max(...values))} kcal`, hint: `${windows.length} pencere` },
    { term: 'Son pencerede alım', value: `${Math.round(latest.avgCalories)} kcal`, hint: `trend kilo ${signedFixed(latest.trendWeightChangeKg, 2)} kg` },
  ]
}

/** Which week the intake shows up on the scale. */
export function betterFitText(fit: 'AYNI_HAFTA' | 'SONRAKI_HAFTA' | null): string {
  return fit === null ? '—' : fit === 'AYNI_HAFTA' ? 'Aynı hafta' : 'Sonraki hafta'
}
