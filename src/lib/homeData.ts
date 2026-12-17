import { mondayOf, shift } from '@/lib/tracking'
import { shiftDay } from '@/lib/workout'
import type { Intake } from '@/types/intake'
import type { Membership } from '@/types/membership'
import type { WorkoutLog } from '@/types/training'

/**
 * What Ana Menü shows beyond the section tiles, as on the website's home (s2000Coaching → MemberHomePage): today's
 * workout and calories, the week's circles, the last records, the last thirty days and the membership notice. All of it
 * is worked out from what the member already entered. Pure, so the rules are testable without a clock.
 */

/** "28,5": numbers the Turkish way, at most one decimal. */
export function formatAmount(value: number): string {
  return value.toLocaleString('tr-TR', { maximumFractionDigits: 1 })
}

/** "28 Kas Cum": short enough for a row on a phone. */
export function shortDay(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', weekday: 'short', timeZone: 'UTC' })
}

/** Calories from the macros when they are written (4/4/9 per gram), else the calorie figure: the daily form's rule. */
export function caloriesOf(row: Pick<Intake, 'calories' | 'proteinG' | 'carbsG' | 'fatG'>): number {
  const macros = (row.proteinG ?? 0) * 4 + (row.carbsG ?? 0) * 4 + (row.fatG ?? 0) * 9
  return macros > 0 ? Math.round(macros) : row.calories
}

/** How many different exercises a session had a set for. */
export function exerciseCount(log: Pick<WorkoutLog, 'sets'>): number {
  return new Set(log.sets.map((set) => set.planExerciseId)).size
}

export interface WorkoutRow {
  id: string
  date: string
  dayName: string
  exercises: number
  sets: number
  reaction: string | null
}

/** The newest sessions first, at most `limit`. */
export function recentWorkouts(logs: readonly WorkoutLog[], limit = 5): WorkoutRow[] {
  return [...logs]
    .sort((a, b) => b.performedOn.localeCompare(a.performedOn))
    .slice(0, limit)
    .map((log) => ({ id: log.id, date: log.performedOn, dayName: log.dayName, exercises: exerciseCount(log), sets: log.sets.length, reaction: log.coachReaction ?? null }))
}

export interface NutritionRow {
  date: string
  calories: number | null
  waterLiters: number | null
  meals: number
}

/** One row per day of the last `days` days that has an intake entry or a meal photo, newest first. */
export function recentNutrition(today: string, intakes: readonly Intake[], mealDays: readonly string[], days = 7): NutritionRow[] {
  const byDay = new Map(intakes.map((row) => [row.consumedOn, row]))
  const meals = new Map<string, number>()
  for (const day of mealDays) meals.set(day, (meals.get(day) ?? 0) + 1)
  return Array.from({ length: days }, (_, index) => shiftDay(today, -index)).flatMap((date) => {
    const intake = byDay.get(date)
    const count = meals.get(date) ?? 0
    if (!intake && count === 0) return []
    return [{ date, calories: intake ? caloriesOf(intake) : null, waterLiters: intake?.waterLiters ?? null, meals: count }]
  })
}

export interface WeekDay {
  name: string
  date: string
  trained: boolean
  future: boolean
  today: boolean
}

const DAY_NAMES = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']

/** The Monday-to-Sunday week `weeksBack` weeks before this one, with the days a workout was logged marked. */
export function weekDays(trainedDates: ReadonlySet<string>, today: string, weeksBack = 0): WeekDay[] {
  const start = shift(mondayOf(today), -7 * weeksBack)
  return DAY_NAMES.map((name, index) => {
    const date = shift(start, index)
    return { name, date, trained: trainedDates.has(date), future: date > today, today: date === today }
  })
}

/** Whole days from `from` to `to`, both ISO dates; positive when `to` is later. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

export interface MonthSummary {
  workoutDays: number
  previousWorkoutDays: number
  /** Of the last four seven-day blocks, how many had at least one workout. */
  activeWeeks: number
}

/** The last thirty days against the thirty before: days trained, and in how many of the last four weeks. */
export function summariseMonth(workoutDates: readonly string[], today: string): MonthSummary {
  let workoutDays = 0
  let previousWorkoutDays = 0
  const activeBlocks = new Set<number>()
  for (const day of new Set(workoutDates)) {
    const age = daysBetween(day, today)
    if (age < 0) continue
    if (age <= 29) {
      workoutDays++
      if (age <= 27) activeBlocks.add(Math.floor(age / 7))
    } else if (age <= 59) {
      previousWorkoutDays++
    }
  }
  return { workoutDays, previousWorkoutDays, activeWeeks: activeBlocks.size }
}

/** "önceki 30 günle aynı" / "önceki 30 güne göre +2". */
export function comparisonText(delta: number): string {
  if (delta === 0) return 'önceki 30 günle aynı'
  return delta > 0 ? `önceki 30 güne göre +${delta}` : `önceki 30 güne göre ${delta}`
}

/** Days before the end at which the member is told the membership is ending. */
export const RENEWAL_NOTICE_DAYS = 14

/** "Süren 3 gün önce doldu." / "Süren bugün doluyor." / "12 gün kaldı." */
export function membershipStatus(membership: Pick<Membership, 'daysLeft'>): string {
  if (membership.daysLeft < 0) return `Süren ${-membership.daysLeft} gün önce doldu.`
  if (membership.daysLeft === 0) return 'Süren bugün doluyor.'
  return `${membership.daysLeft} gün kaldı.`
}
