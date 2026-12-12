import { decimalText, mondayOf } from '@/lib/tracking'
import { shiftDay, todayIso } from '@/lib/workout'
import type { WeeklyReportRow } from '@/types/weeklyReport'

/**
 * The coach's weekly report screen: how each student's week went against their plan, who to look at first, and the
 * week to show (the last finished one unless the coach steps to another).
 */

export type ReportOrder = 'dikkat' | 'isim'

export type RowTone = 'good' | 'warn' | 'bad'

/** The last finished week's Monday: the week the coach looks back on. */
export function lastWeekStart(today: string = todayIso()): string {
  return shiftDay(mondayOf(today), -7)
}

/** The Monday `weeks` weeks away, never past the current week. */
export function stepWeek(monday: string, weeks: number, today: string = todayIso()): string {
  const next = shiftDay(monday, weeks * 7)
  const current = mondayOf(today)
  return next > current ? current : next
}

export function isCurrentWeek(monday: string, today: string = todayIso()): boolean {
  return monday >= mondayOf(today)
}

/** Workouts done against the plan, 0…1; null without a plan to compare with. */
export function completion(row: WeeklyReportRow): number | null {
  if (!row.plannedDays) return null
  return Math.min(1, row.workouts / row.plannedDays)
}

/**
 * Green when the plan was followed (or, without a plan, at least one workout) and the check-in was sent; red with no
 * workout at all; amber in between.
 */
export function rowTone(row: WeeklyReportRow): RowTone {
  if (row.workouts === 0) return 'bad'
  const done = completion(row)
  return (done === null || done >= 1) && row.checkInSent ? 'good' : 'warn'
}

const TONE_RANK: Record<RowTone, number> = { bad: 0, warn: 1, good: 2 }

/** "Dikkat": red first, then amber, the least done first within each; "İsim": alphabetical, as the server sends. */
export function sortRows(rows: readonly WeeklyReportRow[], order: ReportOrder): WeeklyReportRow[] {
  if (order === 'isim') return [...rows]
  return [...rows].sort(
    (a, b) =>
      TONE_RANK[rowTone(a)] - TONE_RANK[rowTone(b)] ||
      (completion(a) ?? (a.workouts > 0 ? 1 : 0)) - (completion(b) ?? (b.workouts > 0 ? 1 : 0)) ||
      a.fullName.localeCompare(b.fullName, 'tr'),
  )
}

/** "3/4 antrenman", or "2 antrenman" without a plan. */
export function workoutsText(row: WeeklyReportRow): string {
  return row.plannedDays ? `${row.workouts}/${row.plannedDays} antrenman` : `${row.workouts} antrenman`
}

/** "82,2 kg (−0,8)", "82,2 kg", or null without a weight that week. */
export function weightText(row: WeeklyReportRow): string | null {
  if (row.weightKg === null) return null
  if (row.weightChangeKg === null) return `${decimalText(row.weightKg)} kg`
  const change = Math.round(row.weightChangeKg * 10) / 10
  const sign = change > 0 ? '+' : change < 0 ? '−' : '±'
  return `${decimalText(row.weightKg)} kg (${sign}${decimalText(Math.abs(change))})`
}

/** How long before the week's end the student last trained: "bu hafta", "12 gündür yok", "hiç antrenman yok". */
export function lastWorkoutText(row: WeeklyReportRow, weekEnd: string, weekStart: string): string {
  if (!row.lastWorkoutOn) return 'Hiç antrenman kaydı yok'
  if (row.lastWorkoutOn >= weekStart) return ''
  const days = Math.round((Date.parse(`${weekEnd}T12:00:00Z`) - Date.parse(`${row.lastWorkoutOn}T12:00:00Z`)) / 86_400_000)
  return `Son antrenman ${days} gün önce`
}
