import type { WorkoutLog } from '@/types/training'

/**
 * The coach's weight tracking per training day and exercise. Copy of the site's `lib/weightTracking.ts` (with its two
 * date helpers); keep the two the same.
 */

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

/** The periods the coach can look at, in calendar months. */
export const WEIGHT_RANGES = [1, 3, 6] as const
export type WeightRange = (typeof WEIGHT_RANGES)[number]

/** One workout of one exercise: the heaviest set, with the most reps done at that weight. */
export interface WeightPoint {
  /** ISO date of the workout. */
  on: string
  weightKg: number
  reps: number
}

export interface TrackedExercise {
  key: string
  name: string
  /** One per workout, oldest first. Empty when no set of the exercise ever had a weight. */
  points: WeightPoint[]
}

export interface TrackedDay {
  key: string
  name: string
  /** Date of the latest workout of this day. */
  lastOn: string
  exercises: TrackedExercise[]
}

const keyOf = (name: string) => name.trim().toLocaleLowerCase('tr-TR')

/**
 * The logged workouts by training day, the latest trained first, each with its exercises in the order they were last
 * done. Days and exercises are matched by name: a new programme gives the same day and movement new ids, and the line
 * should carry on across it.
 */
export function trackedDays(logs: readonly WorkoutLog[]): TrackedDay[] {
  const days = new Map<string, { name: string; lastOn: string; exercises: Map<string, { name: string; points: Map<string, WeightPoint> }> }>()
  // Newest first, so names and order come from the latest workout.
  for (const log of [...logs].sort((a, b) => b.performedOn.localeCompare(a.performedOn))) {
    const dayKey = keyOf(log.dayName)
    const day = days.get(dayKey) ?? { name: log.dayName.trim(), lastOn: log.performedOn, exercises: new Map() }
    days.set(dayKey, day)
    for (const set of log.sets) {
      const key = keyOf(set.exerciseName)
      const exercise = day.exercises.get(key) ?? { name: set.exerciseName.trim(), points: new Map<string, WeightPoint>() }
      day.exercises.set(key, exercise)
      if (set.weightKg == null || set.weightKg <= 0 || set.reps < 1) continue
      const best = exercise.points.get(log.performedOn)
      if (!best || set.weightKg > best.weightKg || (set.weightKg === best.weightKg && set.reps > best.reps)) {
        exercise.points.set(log.performedOn, { on: log.performedOn, weightKg: set.weightKg, reps: set.reps })
      }
    }
  }
  return [...days.entries()]
    .map(([key, day]) => ({
      key,
      name: day.name,
      lastOn: day.lastOn,
      exercises: [...day.exercises.entries()].map(([exerciseKey, exercise]) => ({
        key: exerciseKey,
        name: exercise.name,
        points: [...exercise.points.values()].sort((a, b) => a.on.localeCompare(b.on)),
      })),
    }))
    .filter((day) => day.exercises.length > 0)
}

/** The points of the last `months` months, up to and including today. */
export function pointsInRange(points: readonly WeightPoint[], today: string, months: WeightRange): WeightPoint[] {
  const from = monthsBefore(today, months)
  return points.filter((point) => point.on >= from && point.on <= today)
}

export interface WeightSummary {
  first: WeightPoint
  last: WeightPoint
  highest: WeightPoint
  /** Last minus first, in kg. */
  change: number
  /** The change as a whole percentage of the first weight. */
  percent: number
}

/** Where the weight started and where it is; null without a point. */
export function weightSummary(points: readonly WeightPoint[]): WeightSummary | null {
  if (points.length === 0) return null
  const first = points[0]
  const last = points[points.length - 1]
  const highest = points.reduce((best, point) => (point.weightKg > best.weightKg ? point : best))
  const change = Math.round((last.weightKg - first.weightKg) * 100) / 100
  return { first, last, highest, change, percent: Math.round((change / first.weightKg) * 100) }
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
