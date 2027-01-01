import { shift } from '@/lib/tracking'
import { shortDate } from '@/lib/workout'
import { CHECK_IN_SCALES, type CheckIn } from '@/types/checkIn'
import { MAX_PER_MONTH } from '@/types/monthlyRecord'

/**
 * The rhythm of body checks: every two weeks, at most {@link MAX_PER_MONTH} days a month. A check is a day with a weight
 * or a table of measures; both on one day are one check. The server holds the same limit (`BodyCheckLimit`).
 */
export const CHECK_EVERY_DAYS = 14

/** The days that were checks, newest first. */
export function checkDays(measurements: readonly { measuredOn: string }[], records: readonly { recordedOn: string }[]): string[] {
  const days = new Set([...measurements.map((row) => row.measuredOn), ...records.map((row) => row.recordedOn)])
  return [...days].sort((a, b) => b.localeCompare(a))
}

export function checksInMonth(days: readonly string[], month: string): number {
  return days.filter((day) => day.startsWith(month)).length
}

/** Whether `date` can take figures: it is a check already, or its month has room for one more. */
export function canCheckOn(days: readonly string[], date: string): boolean {
  return days.includes(date) || checksInMonth(days, date.slice(0, 7)) < MAX_PER_MONTH
}

/** The day of the next check: two weeks after the last one, never before today, in a month that has room. */
export function nextCheckOn(days: readonly string[], today: string): string {
  const due = days.length === 0 ? today : shift(days[0], CHECK_EVERY_DAYS)
  const day = due > today ? due : today
  if (checksInMonth(days, day.slice(0, 7)) < MAX_PER_MONTH) return day
  const [year, month] = day.split('-').map(Number)
  return new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10)
}

/** One line on where the member is: "Sonraki kontrol 15 Oca." */
export function checkText(days: readonly string[], today: string): string {
  if (days.length === 0) return 'İlk kontrolünü bugün yapabilirsin; sonra 2 haftada bir.'
  const next = nextCheckOn(days, today)
  const used = `Bu ay ${checksInMonth(days, today.slice(0, 7))} / ${MAX_PER_MONTH} kontrol.`
  if (days[0] === today) return `Bugünkü kontrolün kayıtlı. ${used} Sonraki kontrol ${shortDate(next)}.`
  return next === today ? `Kontrol zamanı: sonuncusu ${shortDate(days[0])}. ${used}` : `${used} Sonraki kontrol ${shortDate(next)}.`
}

export interface CheckInAverages {
  /** How many weeks the averages are made of. */
  weeks: number
  scales: { key: string; label: string; low: string; high: string; average: number }[]
}

/** The average of each 1–5 score over the weeks that started in the last 30 days; null when there is none. */
export function monthAverages(checkIns: readonly CheckIn[], today: string): CheckInAverages | null {
  const from = shift(today, -30)
  const recent = checkIns.filter((checkIn) => checkIn.weekStart >= from && checkIn.weekStart <= today)
  if (recent.length === 0) return null
  return {
    weeks: recent.length,
    scales: CHECK_IN_SCALES.map((scale) => ({
      ...scale,
      average: Math.round((recent.reduce((sum, checkIn) => sum + checkIn[scale.key], 0) / recent.length) * 10) / 10,
    })),
  }
}

/** The oldest and the newest photo of a pose, for side by side; null with fewer than two different days. */
export function firstAndLast<T extends { takenOn: string; pose: string }>(photos: readonly T[], pose: string): { first: T; last: T } | null {
  const own = photos.filter((photo) => photo.pose === pose).sort((a, b) => a.takenOn.localeCompare(b.takenOn))
  const first = own[0]
  const last = own[own.length - 1]
  return first && last && first.takenOn !== last.takenOn ? { first, last } : null
}
