import { parseFigure, FIGURES, MAX_PER_MONTH, formatDay, formatPeriod, type FigureKey, type MonthlyRecord, type MonthlyRecordInput } from '@/types/monthlyRecord'
import { todayIso } from '@/lib/workout'
import { CHECK_IN_SCALES } from '@/types/checkIn'

/**
 * Weeks, months and the checks of the member's tracking forms, as the website does them
 * (s2000Coaching → frontend/src/lib/weeks.ts, components/member/WeeklyCheckForm.tsx, components/records/MonthlyRecordsPanel.tsx).
 */

export interface WeekRange {
  start: string
  end: string
}

const DAY_MS = 24 * 60 * 60 * 1000

export function shift(iso: string, days: number): string {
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

/** The weekly form's four scores; null while not picked. */
export type WeeklyScores = Record<(typeof CHECK_IN_SCALES)[number]['key'], number | null>

/** The week as it is sent: every score picked by the member, the diet percentage optional. Nothing is filled in for them. */
export function validateWeeklyCheck(scores: WeeklyScores, diet: string): { scores: Record<keyof WeeklyScores, number>; dietAdherencePercent: number | null } | { error: string } {
  const missing = CHECK_IN_SCALES.filter((scale) => scores[scale.key] === null)
  if (missing.length > 0) return { error: `${missing.map((scale) => scale.label).join(', ')} için 1 ile 5 arasında bir puan seç.` }
  const dietText = diet.trim()
  const percent = dietText === '' ? null : Number(dietText.replace(',', '.'))
  if (percent !== null && !(Number.isFinite(percent) && percent >= 0 && percent <= 100)) {
    return { error: 'Beslenmeye uyum 0 ile 100 arasında olmalı.' }
  }
  return { scores: scores as Record<keyof WeeklyScores, number>, dietAdherencePercent: percent === null ? null : Math.round(percent) }
}

/** A weight typed by hand, in the range the server takes; null otherwise. */
export function parseWeight(text: string): number | null {
  const weight = parseFigure(text)
  if (weight === null || weight === 'invalid' || weight < 30 || weight > 300) return null
  return Math.round(weight * 10) / 10
}

/** "2026-12" for the month of `today`. */
export function monthOf(today: string = todayIso()): string {
  return today.slice(0, 7)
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
 * A body table: every figure is optional but at least one is needed. A day that already has a table is refused, and
 * so is a day for which the month has no check left (`checks`: the days with a weight or a table); the server checks the same.
 */
export function validateMonthly(
  date: string,
  draft: MonthlyDraft,
  existing: readonly Pick<MonthlyRecord, 'recordedOn'>[],
  checks: readonly string[],
  today: string = todayIso(),
): { input: MonthlyRecordInput } | { error: string } {
  if (!/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(date)) return { error: 'Ölçümü yaptığın günü seç.' }
  if (date > today) return { error: 'Gelecekteki bir gün için veri girilemez.' }
  if (existing.some((row) => row.recordedOn === date)) {
    return { error: `${formatDay(date)} için zaten kayıt var; kaydedilen veriler değiştirilemez. Düzeltme için koçuna yaz.` }
  }
  if (!checks.includes(date) && checks.filter((day) => day.startsWith(date.slice(0, 7))).length >= MAX_PER_MONTH) {
    return { error: `${formatPeriod(date.slice(0, 7))} için en fazla ${MAX_PER_MONTH} kontrol olabilir; kontroller 2 haftada bir yapılır.` }
  }
  const input = { recordedOn: date } as MonthlyRecordInput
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
