import { kgText } from '@/lib/workout'
import type { ExerciseStats } from '@/types/training'

/**
 * The 1RM progress line per exercise, from the server's training statistics. The server keeps one record per workout
 * and exercise apart from the programme, so the line carries on when the programme is changed or deleted.
 */

/** Past this many reps the estimate is rough, and the server does not count the set as a record. */
export const RELIABLE_REPS = 12

/** The ISO date `months` calendar months before `today` (the 31st falls back to the month's last day). */
export function monthsBefore(today: string, months: number): string {
  const [year, month, day] = today.split('-').map(Number)
  const target = new Date(Date.UTC(year, month - 1 - months, 1))
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(day, lastDay))
  return target.toISOString().slice(0, 10)
}

/** Whole days from one "YYYY-MM-DD" to a later one. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

/** The periods to look at, in calendar months; 0 is everything. */
export const LIFT_RANGES = [
  { value: '1', label: '1 ay' },
  { value: '3', label: '3 ay' },
  { value: '6', label: '6 ay' },
  { value: '0', label: 'Tümü' },
] as const
export type LiftRange = (typeof LIFT_RANGES)[number]['value']

/** One workout: its strongest set's estimated 1RM, and the weight and reps it comes from. */
export type LiftPoint = ExerciseStats['progress'][number]

export interface Lift {
  id: string
  name: string
  /** One per workout, oldest first; never empty. */
  points: LiftPoint[]
}

const keyOf = (name: string) => name.trim().toLocaleLowerCase('tr-TR')

/** The exercises with progress, latest trained first; with a day given, only what was done on days of that name. */
export function liftsOf(exercises: readonly ExerciseStats[], dayName: string | null = null): Lift[] {
  return exercises
    .map((exercise) => ({
      id: exercise.exerciseId,
      name: exercise.name,
      points: dayName === null ? exercise.progress : exercise.progress.filter((point) => point.dayName !== undefined && keyOf(point.dayName) === keyOf(dayName)),
    }))
    .filter((lift) => lift.points.length > 0)
}

/** The training days the progress was made on, the latest trained first. Empty from a server that does not say. */
export function liftDays(exercises: readonly ExerciseStats[]): string[] {
  const days = new Map<string, { name: string; on: string }>()
  for (const point of exercises.flatMap((exercise) => exercise.progress)) {
    if (!point.dayName) continue
    const known = days.get(keyOf(point.dayName))
    if (!known || point.on > known.on) days.set(keyOf(point.dayName), { name: point.dayName.trim(), on: point.on })
  }
  return [...days.values()].sort((a, b) => b.on.localeCompare(a.on) || a.name.localeCompare(b.name, 'tr-TR')).map((day) => day.name)
}

/** The points of the period, up to and including today. */
export function pointsInRange(points: readonly LiftPoint[], today: string, range: LiftRange): LiftPoint[] {
  const months = Number(range)
  const from = months === 0 ? '' : monthsBefore(today, months)
  return points.filter((point) => point.on >= from && point.on <= today)
}

/** b − a in kg, to one decimal like the estimates themselves. */
export const stepKg = (a: LiftPoint, b: LiftPoint) => Math.round((b.estimatedOneRepMaxKg - a.estimatedOneRepMaxKg) * 10) / 10

export interface LiftSummary {
  first: LiftPoint
  last: LiftPoint
  highest: LiftPoint
  /** Last minus first, in kg. */
  change: number
  /** The change as a whole percentage of the first estimate. */
  percent: number
}

/** Where the 1RM started and where it is; null without a point. */
export function liftSummary(points: readonly LiftPoint[]): LiftSummary | null {
  if (points.length === 0) return null
  const first = points[0]
  const last = points[points.length - 1]
  const highest = points.reduce((best, point) => (point.estimatedOneRepMaxKg > best.estimatedOneRepMaxKg ? point : best))
  const change = stepKg(first, last)
  return { first, last, highest, change, percent: Math.round((change / first.estimatedOneRepMaxKg) * 100) }
}

/** "Not: 100 kg × 5 · Gün 1": what was lifted; null from a server that does not send the set. */
export function liftNote(point: LiftPoint): string | null {
  if (point.weightKg === undefined || point.reps === undefined) return null
  const rough = point.reps > RELIABLE_REPS ? ` (${RELIABLE_REPS} tekrardan fazla: 1RM kabaca)` : ''
  return `Not: ${kgText(point.weightKg)} kg × ${point.reps}${rough}${point.dayName ? ` · ${point.dayName}` : ''}`
}

/**
 * Which of the marks at these x positions have room for a label: left to right wherever the gap allows, always the
 * first and the last (the last takes the place of a label it would sit on).
 */
export function labelledMarks(xs: readonly number[], minGap: number): Set<number> {
  const kept: number[] = []
  xs.forEach((x, index) => {
    if (kept.length === 0 || x - xs[kept[kept.length - 1]] >= minGap) kept.push(index)
  })
  const final = xs.length - 1
  if (final > 0 && kept[kept.length - 1] !== final) {
    if (kept.length > 1) kept.pop()
    kept.push(final)
  }
  return new Set(kept)
}
