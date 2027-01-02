import { mondayOf } from '@/lib/tracking'
import { shiftDay } from '@/lib/workout'
import type { Intake, IntakeDayType } from '@/types/intake'
import type { Membership } from '@/types/membership'
import { targetsOf, type NutritionPlan } from '@/types/nutrition'
import type { WorkoutLog } from '@/types/training'

/**
 * What Ana Menü shows besides its tiles, worked out from what the member already entered (website: TodayCard,
 * WeekTracker, RecentRecordsCard, MonthSummaryCard, RenewalNotice). Nothing here is stored.
 */

// ---------------------------------------------------------------------------------------------------- membership

/** Days before the end at which the member is told the period is ending. */
export const RENEWAL_NOTICE_DAYS = 14

/** The period the member is in now: the server lists the newest first. */
export function currentMembership(memberships: readonly Membership[] | undefined): Membership | null {
  return memberships?.[0] ?? null
}

/** "12 gün kaldı.", "Süren bugün doluyor.", "Süren 3 gün önce doldu." */
export function membershipStatus(membership: Pick<Membership, 'daysLeft'>): string {
  if (membership.daysLeft < 0) return `Süren ${-membership.daysLeft} gün önce doldu.`
  if (membership.daysLeft === 0) return 'Süren bugün doluyor.'
  return `${membership.daysLeft} gün kaldı.`
}

/**
 * Whether Ana Menü shows the ending notice, and how loudly. Only the dates: the store apps point nowhere to pay
 * (Apple 3.1.1, Google Play payments), so renewing is left to the coach and the website.
 */
export function renewalTone(membership: Pick<Membership, 'daysLeft'> | null): 'ended' | 'ending' | null {
  if (!membership || membership.daysLeft > RENEWAL_NOTICE_DAYS) return null
  return membership.daysLeft < 0 ? 'ended' : 'ending'
}

// ---------------------------------------------------------------------------------------------------- today

/** Calories by the macros when they are written (4/4/9 per gram), else the calorie figure: the daily form's rule. */
export function caloriesOf(row: Pick<Intake, 'calories' | 'proteinG' | 'carbsG' | 'fatG'>): number {
  const macros = (row.proteinG ?? 0) * 4 + (row.carbsG ?? 0) * 4 + (row.fatG ?? 0) * 9
  return macros > 0 ? Math.round(macros) : row.calories
}

export type TodayCalories =
  | { state: 'no-plan' }
  /** No kind of day chosen yet: both targets. */
  | { state: 'both'; training: number | null; rest: number | null }
  /** The day's target, and what is left of it once something is written for today. */
  | { state: 'day'; kind: IntakeDayType; target: number | null; eaten: number | null; left: number | null }

/**
 * "Bugünün kalorisi": the kind of day is what the member chose in today's entry, or a training day once today's
 * workout is logged. The target follows it; what is left is the target minus what is written.
 */
export function todayCalories(plan: NutritionPlan | null | undefined, intakes: readonly Intake[], today: string, trainedToday: boolean): TodayCalories {
  if (!plan) return { state: 'no-plan' }
  const intake = intakes.find((row) => row.consumedOn === today)
  const kind: IntakeDayType | null = intake?.dayType ?? (trainedToday ? 'ANTRENMAN' : null)
  if (!kind) return { state: 'both', training: targetsOf(plan, 'TRAINING').calories, rest: targetsOf(plan, 'REST').calories }
  const target = targetsOf(plan, kind === 'DINLENME' ? 'REST' : 'TRAINING').calories
  const eaten = intake ? caloriesOf(intake) : null
  return { state: 'day', kind, target, eaten, left: target !== null && eaten !== null ? target - eaten : null }
}

/** The calorie tile: what is left once something is written today, otherwise the day's target. */
export function calorieTile(calories: TodayCalories): { value: string; unit?: string; hint: string } {
  if (calories.state === 'no-plan') return { value: '—', hint: 'Kalorini gir' }
  if (calories.state === 'both') {
    const { training, rest } = calories
    if (training === null && rest === null) return { value: '—', hint: 'Kalorini gir' }
    if (training === null || rest === null || training === rest) return { value: amountText((training ?? rest)!), unit: 'kcal', hint: 'Bugünün hedefi' }
    return { value: amountText(training), unit: 'kcal', hint: `Dinlenme günü ${amountText(rest)}` }
  }
  if (calories.left !== null) return { value: amountText(Math.abs(calories.left)), unit: 'kcal', hint: calories.left >= 0 ? 'Bugün kalan' : 'Hedefi aştın' }
  if (calories.eaten !== null) return { value: amountText(calories.eaten), unit: 'kcal', hint: 'Bugün yediğin' }
  return calories.target === null ? { value: '—', hint: 'Kalorini gir' } : { value: amountText(calories.target), unit: 'kcal', hint: 'Bugünün hedefi' }
}

/** 2450 → "2.450", 2,5 → "2,5". */
export function amountText(value: number): string {
  return value.toLocaleString('tr-TR', { maximumFractionDigits: 1 })
}

const DAY_NAMES = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']

export interface WeekCircle {
  name: string
  date: string
  trained: boolean
  future: boolean
  today: boolean
}

/** Monday to Sunday of the week `weeksBack` weeks before this one, each marked trained or not. */
export function weekCircles(trainedDates: ReadonlySet<string>, today: string, weeksBack = 0): { start: string; end: string; days: WeekCircle[] } {
  const start = shiftDay(mondayOf(today), -7 * weeksBack)
  const days = DAY_NAMES.map((name, index) => {
    const date = shiftDay(start, index)
    return { name, date, trained: trainedDates.has(date), future: date > today, today: date === today }
  })
  return { start, end: shiftDay(start, 6), days }
}

// ---------------------------------------------------------------------------------------------------- recent records

/** "28 Kas Cum": short enough for a row on a phone. */
export function shortDay(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', weekday: 'short', timeZone: 'UTC' })
}

export interface WorkoutRow {
  id: string
  date: string
  dayName: string
  exercises: number
  sets: number
  reaction: string | null
}

/** The newest workouts first, at most `limit`. */
export function recentWorkouts(logs: readonly WorkoutLog[], limit = 5): WorkoutRow[] {
  return [...logs]
    .sort((a, b) => b.performedOn.localeCompare(a.performedOn))
    .slice(0, limit)
    .map((log) => ({
      id: log.id,
      date: log.performedOn,
      dayName: log.dayName,
      exercises: new Set(log.sets.map((set) => set.planExerciseId)).size,
      sets: log.sets.length,
      reaction: log.coachReaction ?? null,
    }))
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
  return Array.from({ length: days }, (_v, index) => shiftDay(today, -index)).flatMap((date) => {
    const intake = byDay.get(date)
    const count = meals.get(date) ?? 0
    if (!intake && count === 0) return []
    return [{ date, calories: intake ? caloriesOf(intake) : null, waterLiters: intake?.waterLiters ?? null, meals: count }]
  })
}

// ---------------------------------------------------------------------------------------------------- last 30 days

export interface MonthSummary {
  workoutDays: number
  previousWorkoutDays: number
  /** Of the last four seven-day blocks, how many had at least one workout. */
  activeWeeks: number
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

/** Days trained in the last thirty (and the thirty before), and in how many of the last four weeks at all. */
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
    } else if (age <= 59) previousWorkoutDays++
  }
  return { workoutDays, previousWorkoutDays, activeWeeks: activeBlocks.size }
}

/** "önceki 30 güne göre +3", "önceki 30 günle aynı". */
export function comparisonText(summary: MonthSummary): string | null {
  if (summary.workoutDays === 0 && summary.previousWorkoutDays === 0) return null
  const delta = summary.workoutDays - summary.previousWorkoutDays
  if (delta === 0) return 'önceki 30 günle aynı'
  return delta > 0 ? `önceki 30 güne göre +${delta}` : `önceki 30 güne göre ${delta}`
}

/** +1,5 / −0,8 / 0: the sign is always written, with a real minus. */
export function signedText(change: number): string {
  const rounded = Math.round(change * 10) / 10
  if (rounded === 0) return '0'
  const text = Math.abs(rounded).toLocaleString('tr-TR', { maximumFractionDigits: 1 })
  return `${rounded > 0 ? '+' : '−'}${text}`
}

/**
 * The weight tile: the change from the previous body table to the last one, or the last value when there is one
 * only (website: the monthly table's weight trend). `values` is oldest first.
 */
export function weightTile(values: readonly number[]): { value: string; hint: string } {
  if (values.length === 0) return { value: '—', hint: 'ölçü kaydı gerekir' }
  const latest = values[values.length - 1]
  if (values.length === 1) return { value: `${amountText(latest)} kg`, hint: 'son kayıt' }
  return { value: `${signedText(latest - values[values.length - 2])} kg`, hint: 'önceki kayda göre' }
}
