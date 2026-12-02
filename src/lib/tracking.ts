import { parseFigure, FIGURES, type FigureKey, type MonthlyRecord, type MonthlyRecordInput } from '@/types/monthlyRecord'
import { todayIso } from '@/lib/workout'
import type { UpsertMeasurementInput } from '@/types/measurement'

/**
 * Weeks, months and the checks of the member's tracking forms, as the website does them
 * (s2000Coaching → frontend/src/lib/weeks.ts, components/member/WeeklyCheckForm.tsx, components/records/MonthlyRecordsPanel.tsx).
 */

export interface WeekRange {
  start: string
  end: string
}

const DAY_MS = 24 * 60 * 60 * 1000

function shift(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d) + days * DAY_MS).toISOString().slice(0, 10)
}

/** The Monday of the week containing `iso`. */
export function mondayOf(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay() // 0 = Sunday
  return shift(iso, -((weekday + 6) % 7))
}

/** The current week and the `count - 1` before it, newest first; never a week that starts after today. */
export function recentWeeks(count: number, today: string = todayIso()): WeekRange[] {
  const thisMonday = mondayOf(today)
  return Array.from({ length: count }, (_, index) => {
    const start = shift(thisMonday, -7 * index)
    return { start, end: shift(start, 6) }
  })
}

export function weekEnd(start: string): string {
  return shift(start, 6)
}

/** The day a week's weight is recorded on: today for the current week, otherwise the week's last day. */
export function weighInDate(week: WeekRange, today: string = todayIso()): string {
  return week.end > today ? today : week.end
}

/** "24 Kasım – 30 Kasım 2026" */
export function formatWeek(week: WeekRange): string {
  const fmt = (iso: string, withYear: boolean) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
      ...(withYear ? { year: 'numeric' } : {}),
    })
  return `${fmt(week.start, false)} – ${fmt(week.end, true)}`
}

export interface WeeklyCheckDraft {
  weight: string
  diet: string
}

/** The weekly form's own checks; the 1–5 answers cannot be wrong, they are picked. */
export function validateWeeklyCheck(draft: WeeklyCheckDraft): { weightKg: number; dietAdherencePercent: number | null } | { error: string } {
  const weight = parseFigure(draft.weight)
  if (weight === null || weight === 'invalid' || weight < 30 || weight > 300) {
    return { error: 'Seçtiğin haftanın kilosunu 30 ile 300 kg arasında gir.' }
  }
  const dietText = draft.diet.trim()
  const diet = dietText === '' ? null : Number(dietText.replace(',', '.'))
  if (diet !== null && !(Number.isFinite(diet) && diet >= 0 && diet <= 100)) {
    return { error: 'Beslenmeye uyum 0 ile 100 arasında olmalı.' }
  }
  return { weightKg: weight, dietAdherencePercent: diet === null ? null : Math.round(diet) }
}

/** "2026-12" for the month of `today`. */
export function monthOf(today: string = todayIso()): string {
  return today.slice(0, 7)
}

/** This month and the `count - 1` before it, newest first ("2026-12", "2026-11", …). The future cannot be entered. */
export function recentMonths(count: number, today: string = todayIso()): string[] {
  const [year, month] = monthOf(today).split('-').map(Number)
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - index, 1))
    return date.toISOString().slice(0, 7)
  })
}

/** The newest month that has no table yet. */
export function firstFreeMonth(existing: readonly Pick<MonthlyRecord, 'period'>[], today: string = todayIso()): string {
  const taken = new Set(existing.map((row) => row.period))
  return recentMonths(240, today).find((month) => !taken.has(month)) ?? monthOf(today)
}

/** "Aralık 2026" */
export function monthLabel(period: string): string {
  return new Date(`${period}-15T12:00:00Z`).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

export type MonthlyDraft = Record<FigureKey, string>

export function emptyMonthlyDraft(): MonthlyDraft {
  return Object.fromEntries(FIGURES.map((figure) => [figure.key, ''])) as MonthlyDraft
}

/**
 * The monthly table: every figure is optional but at least one is needed, and a month that already has a table is
 * refused (a saved table can only be corrected by the coach).
 */
export function validateMonthly(
  period: string,
  draft: MonthlyDraft,
  existing: readonly Pick<MonthlyRecord, 'period'>[],
): { input: MonthlyRecordInput } | { error: string } {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return { error: 'Bir ay seç.' }
  if (existing.some((row) => row.period === period)) {
    return { error: `${monthLabel(period)} için zaten kayıt var; kaydedilen veriler değiştirilemez. Düzeltme için koçuna yaz.` }
  }
  const input = { period } as MonthlyRecordInput
  let filled = 0
  for (const figure of FIGURES) {
    const parsed = parseFigure(draft[figure.key])
    if (parsed === 'invalid') return { error: `${figure.label} için geçerli bir sayı gir.` }
    input[figure.key] = parsed
    if (parsed !== null) filled += 1
  }
  if (filled === 0) return { error: 'En az bir değer gir.' }
  return { input }
}

/** "82,5" */
export function decimalText(value: number): string {
  return String(value).replace('.', ',')
}

/** The poses still to photograph this month; a pose already sent this month is not asked for again. */
export function missingPoses<P extends string>(
  poses: readonly { value: P; label: string }[],
  photos: readonly { takenOn: string; pose: P }[],
  today: string = todayIso(),
): { value: P; label: string }[] {
  const month = monthOf(today)
  const done = new Set(photos.filter((photo) => photo.takenOn.startsWith(month)).map((photo) => photo.pose))
  return poses.filter((pose) => !done.has(pose.value))
}

/** Progress photos by month, newest month first ("2026-12" → photos). */
export function photosByMonth<T extends { takenOn: string }>(photos: readonly T[]): { month: string; photos: T[] }[] {
  const months = new Map<string, T[]>()
  for (const photo of photos) months.set(photo.takenOn.slice(0, 7), [...(months.get(photo.takenOn.slice(0, 7)) ?? []), photo])
  return [...months.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([month, list]) => ({ month, photos: list }))
}

/** The days a meal photo can be added for: today and the `daysBack` before it, newest first. */
export function mealDays(daysBack: number, today: string = todayIso()): string[] {
  return Array.from({ length: daysBack + 1 }, (_, index) => shift(today, -index))
}

/** The limits the server sets on a day's measurement (UpsertMeasurementRequest). */
export const MEASUREMENT_LIMITS = {
  weightKg: [30, 300],
  waistCm: [30, 250],
  chestCm: [30, 250],
  hipCm: [30, 250],
  armCm: [15, 100],
  thighCm: [20, 150],
} as const

export type MeasurementDraft = Record<keyof typeof MEASUREMENT_LIMITS, string> & { note: string }

export function emptyMeasurementDraft(): MeasurementDraft {
  return { weightKg: '', waistCm: '', chestCm: '', hipCm: '', armCm: '', thighCm: '', note: '' }
}

/** A day's measurement: the weight is required, the circumferences optional, each within the server's range. */
export function validateMeasurement(
  measuredOn: string,
  draft: MeasurementDraft,
  labels: Record<keyof typeof MEASUREMENT_LIMITS, string>,
): { input: UpsertMeasurementInput } | { error: string } {
  const input: UpsertMeasurementInput = { measuredOn, weightKg: 0, note: draft.note.trim() || null }
  for (const key of Object.keys(MEASUREMENT_LIMITS) as (keyof typeof MEASUREMENT_LIMITS)[]) {
    const [min, max] = MEASUREMENT_LIMITS[key]
    const parsed = parseFigure(draft[key])
    if (parsed === null) {
      if (key === 'weightKg') return { error: 'Kilonu gir.' }
      input[key] = null
      continue
    }
    if (parsed === 'invalid' || parsed < min || parsed > max) return { error: `${labels[key]} ${min} ile ${max} arasında olmalı.` }
    input[key] = parsed
  }
  if ((input.note?.length ?? 0) > 2000) return { error: 'Not en fazla 2000 karakter olabilir.' }
  return { input }
}
