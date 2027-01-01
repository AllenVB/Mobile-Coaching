import { bestCell, bestSet, type BestSet } from '@/lib/oneRepMax'
import { exercisesOf } from '@/lib/plan'
import { volumeChangeText, workoutProgress } from '@/lib/setEntry'
import { weekStreak, type WeekStreak } from '@/lib/streak'
import { kgText, previousSets, type Cell } from '@/lib/workout'
import type { PlanDay, TrainingStats, WorkoutLog } from '@/types/training'

/** When the first and the last set of a workout were written down (ms), as it is being done. */
export interface WorkoutClock {
  startedAt: number
  lastSetAt: number
}

/** Under this it was typed in afterwards, over the other it was left open: neither is how long the workout took. */
const SHORTEST_MINUTES = 5
const LONGEST_MINUTES = 300

/** From the first set to the last, in minutes; null when that says nothing about the workout. */
export function workoutMinutes(clock: WorkoutClock | null): number | null {
  if (!clock) return null
  const minutes = Math.round((clock.lastSetAt - clock.startedAt) / 60_000)
  return minutes >= SHORTEST_MINUTES && minutes <= LONGEST_MINUTES ? minutes : null
}

/** "48 dk" / "1 sa 12 dk" */
export function minutesText(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return hours === 0 ? `${rest} dk` : rest === 0 ? `${hours} sa` : `${hours} sa ${rest} dk`
}

/** One exercise's strongest set of the workout, against the last time. */
export interface LiftResult {
  name: string
  weightKg: number
  reps: number
  /** Estimated 1RM against last time, kg; null the first time. */
  changeKg: number | null
  /** Stronger than every earlier workout on this exercise. */
  record: boolean
}

export interface WorkoutResult {
  dayName: string
  date: string
  minutes: number | null
  doneSets: number
  volumeKg: number
  /** "Geçen seferden 250 kg fazla"; empty without a last time. */
  volumeChange: string
  lifts: LiftResult[]
  streak: WeekStreak
  /** This workout is the one that made the week count. */
  streakGrew: boolean
  /** No connection: it waits on the phone. */
  queued: boolean
}

/** What "Bitir" shows: how long, the records, the difference from last time and the streak. */
export function workoutResult(input: {
  day: PlanDay
  date: string
  cells: Record<string, readonly Cell[]>
  logs: readonly WorkoutLog[]
  /** The server's records, which outlive changed programmes; missing offline. */
  stats: TrainingStats | undefined
  clock: WorkoutClock | null
  plannedDays: number
  today: string
  queued: boolean
}): WorkoutResult {
  const { day, date, cells, logs, stats, clock, plannedDays, today, queued } = input
  const progress = workoutProgress(day, cells, logs, date)
  const lifts = exercisesOf(day).flatMap(({ exercise }): LiftResult[] => {
    const name = exercise.exercise.name
    const best = bestCell([...(cells[exercise.id] ?? [])])
    if (!best) return []
    const last = previousSets([...logs], { planExerciseId: exercise.id, name }, date)
    const before = last ? bestSet(last.sets) : null
    const earlier = earlierBest(name, exercise.id, date, logs, stats)
    return [
      {
        name,
        weightKg: best.weightKg,
        reps: best.reps,
        changeKg: before ? round(best.estimateKg - before.estimateKg) : null,
        record: earlier !== null && best.estimateKg > earlier,
      },
    ]
  })
  const others = logs.filter((log) => !(log.dayId === day.id && log.performedOn === date))
  const before = weekStreak(others, today, plannedDays)
  const streak = weekStreak([...others, { performedOn: date }], today, plannedDays)
  return {
    dayName: day.name,
    date,
    minutes: date === today ? workoutMinutes(clock) : null,
    doneSets: progress.doneSets,
    volumeKg: progress.volumeKg,
    volumeChange: volumeChangeText(progress),
    lifts,
    streak,
    streakGrew: streak.weeks > before.weeks,
    queued,
  }
}

/** The highest estimated 1RM on the exercise before this date; null when it is the first time. */
function earlierBest(name: string, planExerciseId: string, date: string, logs: readonly WorkoutLog[], stats: TrainingStats | undefined): number | null {
  const same = (text: string) => text.trim().toLocaleLowerCase('tr-TR') === name.trim().toLocaleLowerCase('tr-TR')
  const estimates = logs
    .filter((log) => log.performedOn < date)
    .map((log) => bestSet(log.sets.filter((set) => set.planExerciseId === planExerciseId || same(set.exerciseName))))
    .filter((best): best is BestSet => best !== null)
    .map((best) => best.estimateKg)
  const kept = stats?.exercises.find((entry) => same(entry.name))
  if (kept?.best && kept.best.on < date) estimates.push(kept.best.estimatedOneRepMaxKg)
  else if (kept) {
    // Today's own set is already the server's best: the points before it say what it had to beat.
    estimates.push(...kept.progress.filter((point) => point.on < date && (point.reps === undefined || point.reps <= 12)).map((point) => point.estimatedOneRepMaxKg))
  }
  return estimates.length > 0 ? Math.max(...estimates) : null
}

const round = (value: number) => Math.round(value * 10) / 10

/** "2,5 kg daha güçlü" / "1 kg geride" / "Geçen seferle aynı" / "İlk kayıt" — in estimated 1RM. */
export function liftChangeText(changeKg: number | null): string {
  if (changeKg === null) return 'İlk kayıt'
  if (changeKg === 0) return 'Geçen seferle aynı'
  return changeKg > 0 ? `+${kgText(changeKg)} kg` : `−${kgText(-changeKg)} kg`
}

/** Months between two rating questions; the phone itself shows at most three a year. */
const ASK_AGAIN_DAYS = 120

/** A good moment to ask for a rating: a record, or the week that carries a streak to four or more; and not often. */
export function goodMomentToRate(result: WorkoutResult, lastAskedAt: number | null, now: number): boolean {
  const proud = result.lifts.some((lift) => lift.record) || (result.streakGrew && result.streak.weeks >= 4)
  return proud && !result.queued && (lastAskedAt === null || now - lastAskedAt > ASK_AGAIN_DAYS * 24 * 60 * 60 * 1000)
}

/** The workout just finished, for the summary screen; kept only while the app is open. */
let finished: WorkoutResult | null = null
export const keepResult = (result: WorkoutResult) => {
  finished = result
}
export const lastResult = () => finished
